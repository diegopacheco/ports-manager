import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import type { AppInfo, ProjectCommit, ProjectFoundBy, ProjectInfo, ProjectRepo } from "../../../contract/types";
import type { Clock } from "../clock";
import type { CommandRunner } from "../scanners/command";
import { parseCwd } from "../scanners/host";
import { detectStack, folderCandidates, projectRoot, readmeSummary, RUN_SCRIPTS, treeUrl, webUrl } from "./detect";

export type PathMemory = {
  readonly projectPath: (app: string) => string | null;
  readonly putProjectPath: (app: string, path: string, at: string) => void;
  readonly deleteProjectPath: (app: string) => void;
};

export type ProjectDeps = {
  readonly runner: CommandRunner;
  readonly roots: readonly string[];
  readonly memory: PathMemory;
  readonly app: (name: string) => AppInfo;
  readonly clock: Clock;
  readonly folderCacheMs?: number;
};

export type Projects = { readonly project: (app: string, refresh: boolean) => Promise<ProjectInfo> };

const SKIP = new Set(["node_modules", ".git", "target", "dist", "build", ".venv", ".build", "vendor"]);
const READMES = ["README.md", "readme.md", "Readme.md"];

const isDir = (p: string) => {
  try {
    return statSync(p).isDirectory();
  } catch {
    return false;
  }
};

const entries = (dir: string): readonly string[] => {
  try {
    return readdirSync(dir).filter((n) => !n.startsWith(".") && !SKIP.has(n));
  } catch {
    return [];
  }
};

const readText = (p: string): string | null => {
  try {
    return readFileSync(p, "utf8");
  } catch {
    return null;
  }
};

function projectFiles(path: string): readonly string[] {
  const top = entries(path);
  const nested = top.filter((n) => isDir(join(path, n))).flatMap((d) => entries(join(path, d)).map((n) => `${d}/${n}`));
  return [...top, ...nested];
}

function dependencies(path: string, files: readonly string[]): readonly string[] {
  return files
    .filter((f) => f === "package.json" || f.endsWith("/package.json"))
    .flatMap((f) => {
      try {
        const pkg: unknown = JSON.parse(readText(join(path, f)) ?? "{}");
        if (typeof pkg !== "object" || pkg === null) return [];
        const o = pkg as Record<string, unknown>;
        return ["dependencies", "devDependencies"].flatMap((k) => (typeof o[k] === "object" && o[k] !== null ? Object.keys(o[k] as object) : []));
      } catch {
        return [];
      }
    });
}

export function createProjects(deps: ProjectDeps): Projects {
  const { runner } = deps;
  const cacheMs = deps.folderCacheMs ?? 60_000;
  let folders: { at: number; dirs: readonly string[] } | null = null;

  const git = async (path: string, args: readonly string[]): Promise<string | null> => {
    const res = await runner.run(["git", "-C", path, ...args], 3000);
    const out = res.stdout.trim();
    return res.code === 0 && out !== "" ? out : null;
  };

  const allFolders = async (): Promise<readonly string[]> => {
    if (folders !== null && Date.now() - folders.at < cacheMs) return folders.dirs;
    const lists = await Promise.all(
      deps.roots.filter(isDir).map(async (root) => {
        const prune = [...SKIP].flatMap((n, i) => (i === 0 ? ["-name", n] : ["-o", "-name", n]));
        const res = await runner.run(["find", root, "-maxdepth", "3", "(", ...prune, ")", "-prune", "-o", "-type", "d", "-print"], 10_000);
        return res.stdout.split("\n").filter((l) => l !== "");
      }),
    );
    folders = { at: Date.now(), dirs: lists.flat() };
    return folders.dirs;
  };

  const mentionsPort = async (dir: string, ports: readonly number[]): Promise<boolean> => {
    if (ports.length === 0) return false;
    const excludes = [...SKIP].map((n) => `--exclude-dir=${n}`);
    const res = await runner.run(["grep", "-rIlqE", ...excludes, `(^|[^0-9])(${ports.join("|")})([^0-9]|$)`, dir], 5000);
    return res.code === 0;
  };

  const fromProcess = async (app: string, info: AppInfo): Promise<string | null> => {
    const pids = [...new Set(info.live.flatMap((l) => (l.source === "host" && l.pid !== null ? [l.pid] : [])))];
    if (pids.length === 0) return null;
    const res = await runner.run(["lsof", "-a", "-d", "cwd", "-F", "pn", "-p", pids.join(",")], 5000);
    for (const cwd of parseCwd(res.stdout).values()) {
      if (cwd === "/" || !isDir(cwd)) continue;
      return projectRoot(app, cwd, await git(cwd, ["rev-parse", "--show-toplevel"]));
    }
    return null;
  };

  const fromSearch = async (app: string, ports: readonly number[]): Promise<string | null> => {
    const candidates = folderCandidates(app, await allFolders());
    if (candidates.length <= 1) return candidates[0] ?? null;
    for (const dir of candidates) if (await mentionsPort(dir, ports)) return dir;
    return candidates[0] ?? null;
  };

  const locate = async (app: string, info: AppInfo, ports: readonly number[], refresh: boolean): Promise<{ path: string; foundBy: ProjectFoundBy } | null> => {
    const live = await fromProcess(app, info);
    if (live !== null) return { path: live, foundBy: "process" };
    const remembered = deps.memory.projectPath(app);
    if (remembered !== null && !refresh && isDir(remembered)) return { path: remembered, foundBy: "remembered" };
    const found = await fromSearch(app, ports);
    return found === null ? null : { path: found, foundBy: "search" };
  };

  const repoOf = async (path: string): Promise<ProjectRepo | null> => {
    const root = await git(path, ["rev-parse", "--show-toplevel"]);
    if (root === null) return null;
    const [remote, branch, log] = await Promise.all([git(path, ["remote", "get-url", "origin"]), git(path, ["rev-parse", "--abbrev-ref", "HEAD"]), git(path, ["log", "-1", "--format=%h%x1f%s%x1f%cI", "--", "."])]);
    const web = remote === null ? null : webUrl(remote);
    const parts = log?.split("\x1f") ?? [];
    const commit: ProjectCommit | null = parts.length === 3 ? { hash: parts[0] ?? "", subject: parts[1] ?? "", date: parts[2] ?? "" } : null;
    return { root, url: web === null ? null : treeUrl(web, branch, root, path), branch, commit };
  };

  return {
    project: async (app, refresh) => {
      const info = deps.app(app);
      const ports = [...new Set([...info.registry.map((r) => r.port), ...info.live.map((l) => l.port)])].sort((a, b) => a - b);
      const located = await locate(app, info, ports, refresh);
      if (located === null) {
        if (refresh) deps.memory.deleteProjectPath(app);
        return { app, ports, path: null, foundBy: null, stack: [], description: null, scripts: [], repo: null };
      }
      const { path, foundBy } = located;
      if (foundBy !== "remembered") deps.memory.putProjectPath(app, path, deps.clock.now());
      const files = projectFiles(path);
      const readme = READMES.map((f) => readText(join(path, f))).find((t) => t !== null) ?? null;
      return {
        app,
        ports,
        path,
        foundBy,
        stack: detectStack(files, dependencies(path, files)),
        description: readme === null ? null : readmeSummary(readme),
        scripts: RUN_SCRIPTS.filter((s) => existsSync(join(path, s))),
        repo: await repoOf(path),
      };
    },
  };
}
