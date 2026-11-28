import { ContractError, isObj, parseAppName, parseContainerId, parseEngine, parseImageRef, parseModeBody, parseOptionalPort, parsePortNumber } from "../../../contract/parse";
import { SOURCES, type Source } from "../../../contract/types";
import type { Catalog, Range } from "../catalog/service";
import type { ContainerService } from "../containers/service";
import { DomainError, httpStatus } from "../errors";
import type { Logger } from "../logger";
import type { Projects } from "../projects/service";
import { appPortTsv, listenersTsv, reservationTsv } from "./tsv";

export const CORRELATION_HEADER = "X-Correlation-Id";

type Ctx = { readonly url: URL; readonly req: Request; readonly params: readonly string[] };
type Handler = (ctx: Ctx) => Promise<Response> | Response;
type Route = { readonly method: string; readonly pattern: RegExp; readonly handler: Handler };

const json = (data: unknown, status = 200) => Response.json(data, { status });
const tsv = (body: string) => new Response(body, { headers: { "Content-Type": "text/tab-separated-values; charset=utf-8" } });
const wantsTsv = (url: URL) => url.searchParams.get("format") === "tsv";

async function body(req: Request): Promise<Readonly<Record<string, unknown>>> {
  const text = await req.text();
  if (text.trim() === "") return {};
  const parsed: unknown = JSON.parse(text);
  if (!isObj(parsed)) throw new ContractError("body must be a JSON object");
  return parsed;
}

function source(url: URL): Source | null {
  const raw = url.searchParams.get("source");
  if (raw === null || raw === "") return null;
  const found = SOURCES.find((s) => s === raw);
  if (found === undefined) throw new ContractError(`source must be one of ${SOURCES.join(", ")}`);
  return found;
}

function range(b: Readonly<Record<string, unknown>>, url: URL): Range | null {
  const from = b["from"] ?? url.searchParams.get("from");
  const to = b["to"] ?? url.searchParams.get("to");
  if ((from === undefined || from === null) && (to === undefined || to === null)) return null;
  return { from: parsePortNumber(from ?? 1), to: parsePortNumber(to ?? 65535) };
}

function limit(url: URL): number {
  const raw = url.searchParams.get("limit");
  const n = raw === null ? 200 : Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > 5000) throw new ContractError("limit must be between 1 and 5000");
  return n;
}

function param(ctx: Ctx, i: number): string {
  return decodeURIComponent(ctx.params[i] ?? "");
}

export function createRoutes(catalog: Catalog, containers: ContainerService, projects: Projects): readonly Route[] {
  return [
    { method: "GET", pattern: /^\/v1\/containers$/, handler: () => json(containers.list()) },
    { method: "GET", pattern: /^\/v1\/containers\/history$/, handler: ({ url }) => json(containers.history(limit(url))) },
    {
      method: "GET",
      pattern: /^\/v1\/containers\/([^/]+)\/([^/]+)$/,
      handler: async (ctx) => json(await containers.detail(parseEngine(param(ctx, 0)), parseContainerId(param(ctx, 1)))),
    },
    {
      method: "POST",
      pattern: /^\/v1\/containers\/([^/]+)\/([^/]+)\/stop$/,
      handler: async (ctx) => json(await containers.stop(parseEngine(param(ctx, 0)), parseContainerId(param(ctx, 1)))),
    },
    {
      method: "POST",
      pattern: /^\/v1\/images\/([^/]+)\/delete$/,
      handler: async (ctx) => {
        const b = await body(ctx.req);
        const image = parseImageRef(b["image"]);
        await containers.removeImage(parseEngine(param(ctx, 0)), image, b["force"] === true);
        return json({ image, deleted: true });
      },
    },
    { method: "GET", pattern: /^\/v1\/health$/, handler: () => json(catalog.health()) },
    {
      method: "GET",
      pattern: /^\/v1\/ports$/,
      handler: ({ url }) => {
        const list = catalog.ports(source(url));
        return wantsTsv(url) ? tsv(listenersTsv(list)) : json(list);
      },
    },
    {
      method: "POST",
      pattern: /^\/v1\/ports\/next$/,
      handler: async ({ req, url }) => {
        const b = await body(req);
        const r = await catalog.nextFree(parseAppName(b["app"] ?? url.searchParams.get("app")), range(b, url), parseOptionalPort(b["productionPort"]));
        return wantsTsv(url) ? tsv(reservationTsv(r)) : json(r, 201);
      },
    },
    {
      method: "GET",
      pattern: /^\/v1\/ports\/([^/]+)$/,
      handler: async (ctx) => {
        const info = await catalog.port(parsePortNumber(param(ctx, 0)));
        return wantsTsv(ctx.url) ? tsv(listenersTsv(info.live)) : json(info);
      },
    },
    {
      method: "POST",
      pattern: /^\/v1\/ports\/([^/]+)\/kill$/,
      handler: async (ctx) => {
        const b = await body(ctx.req);
        const result = await catalog.kill(parsePortNumber(param(ctx, 0)), b["force"] === true);
        void catalog.refreshHost().catch(() => undefined);
        return json(result);
      },
    },
    { method: "GET", pattern: /^\/v1\/apps$/, handler: () => json(catalog.apps()) },
    {
      method: "GET",
      pattern: /^\/v1\/apps\/([^/]+)$/,
      handler: (ctx) => {
        const info = catalog.app(parseAppName(param(ctx, 0)));
        return wantsTsv(ctx.url) ? tsv(listenersTsv(info.live)) : json(info);
      },
    },
    {
      method: "GET",
      pattern: /^\/v1\/apps\/([^/]+)\/port$/,
      handler: (ctx) => {
        const a = catalog.appPort(parseAppName(param(ctx, 0)));
        return wantsTsv(ctx.url) ? tsv(appPortTsv(a)) : json(a);
      },
    },
    {
      method: "GET",
      pattern: /^\/v1\/apps\/([^/]+)\/project$/,
      handler: async (ctx) => json(await projects.project(parseAppName(param(ctx, 0)), ctx.url.searchParams.get("refresh") === "1")),
    },
    { method: "GET", pattern: /^\/v1\/history$/, handler: ({ url }) => json(catalog.history(limit(url))) },
    { method: "GET", pattern: /^\/v1\/registry$/, handler: () => json(catalog.registry()) },
    {
      method: "POST",
      pattern: /^\/v1\/registry$/,
      handler: async ({ req }) => {
        const b = await body(req);
        return json(await catalog.register(parseAppName(b["app"]), parsePortNumber(b["port"]), parseOptionalPort(b["productionPort"])), 201);
      },
    },
    {
      method: "PUT",
      pattern: /^\/v1\/registry\/([^/]+)\/production$/,
      handler: async (ctx) => {
        const b = await body(ctx.req);
        const entry = await catalog.setProductionPort(parsePortNumber(param(ctx, 0)), parsePortNumber(b["productionPort"]));
        return wantsTsv(ctx.url) ? tsv(appPortTsv(entry)) : json(entry);
      },
    },
    {
      method: "DELETE",
      pattern: /^\/v1\/registry\/([^/]+)$/,
      handler: async (ctx) => {
        await catalog.release(parsePortNumber(param(ctx, 0)));
        return new Response(null, { status: 204 });
      },
    },
    { method: "GET", pattern: /^\/v1\/clusters$/, handler: () => json(catalog.clusters()) },
    { method: "GET", pattern: /^\/v1\/mode$/, handler: () => json({ mode: catalog.mode() }) },
    {
      method: "PUT",
      pattern: /^\/v1\/mode$/,
      handler: async ({ req }) => json({ mode: await catalog.setMode(parseModeBody(await body(req))) }),
    },
    {
      method: "POST",
      pattern: /^\/v1\/scan$/,
      handler: async () => {
        await Promise.all([catalog.refreshHost(), catalog.refreshClusters()]);
        return json(catalog.health());
      },
    },
  ];
}

function errorResponse(e: unknown, logger: Logger): Response {
  if (e instanceof DomainError) return json({ error: e.code, message: e.message }, httpStatus(e.code));
  if (e instanceof ContractError || e instanceof SyntaxError) return json({ error: "invalid", message: e.message }, 400);
  logger.error("unhandled error", { message: e instanceof Error ? e.message : String(e) });
  return json({ error: "internal", message: "internal error" }, 500);
}

export type StaticFiles = (path: string) => Promise<Response | null>;

export function createStaticFiles(dir: string | null): StaticFiles {
  return async (path) => {
    if (dir === null) return null;
    const safe = path.split("/").filter((p) => p !== ".." && p !== "").join("/");
    const file = Bun.file(`${dir}/${safe === "" ? "index.html" : safe}`);
    if (await file.exists()) return new Response(file);
    const index = Bun.file(`${dir}/index.html`);
    return (await index.exists()) ? new Response(index) : null;
  };
}

export function createHandler(catalog: Catalog, containers: ContainerService, projects: Projects, logger: Logger, statics: StaticFiles) {
  const routes = createRoutes(catalog, containers, projects);
  return async (req: Request): Promise<Response> => {
    const url = new URL(req.url);
    const correlationId = req.headers.get(CORRELATION_HEADER) || crypto.randomUUID();
    const log = logger.child({ correlationId, path: url.pathname });
    const respond = (res: Response) => {
      res.headers.set(CORRELATION_HEADER, correlationId);
      return res;
    };
    try {
      for (const route of routes) {
        const m = route.pattern.exec(url.pathname);
        if (m === null || route.method !== req.method) continue;
        return respond(await route.handler({ url, req, params: m.slice(1) }));
      }
      if (!url.pathname.startsWith("/v1/") && req.method === "GET") {
        const file = await statics(url.pathname);
        if (file !== null) return respond(file);
      }
      return respond(json({ error: "not_found", message: `${req.method} ${url.pathname} not found` }, 404));
    } catch (e) {
      return respond(errorResponse(e, log));
    }
  };
}
