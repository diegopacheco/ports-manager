import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AppInfo, Listener } from "../../contract/types";
import { detectStack, folderCandidates, projectRoot, readmeSummary, treeUrl, webUrl } from "../src/projects/detect";
import { createProjects, type PathMemory } from "../src/projects/service";
import type { CommandRunner } from "../src/scanners/command";

describe("stack detection", () => {
  test("build files and package dependencies both count, so a Bun + React + Electron app is not reported as plain Node.js", () => {
    expect(detectStack(["package.json", "bun.lock", "ui/vite.config.ts", "backend/Cargo.toml"], ["react", "electron", "left-pad"])).toEqual(["Node.js", "Bun", "Rust", "React", "Electron"]);
  });

  test("a label appears once even when two files point to it", () => {
    expect(detectStack(["pyproject.toml", "requirements.txt"], [])).toEqual(["Python"]);
  });
});

describe("repository links", () => {
  test("ssh and https remotes become the same browsable url", () => {
    expect(webUrl("git@github.com:diego/ports.git")).toBe("https://github.com/diego/ports");
    expect(webUrl("https://github.com/diego/ports.git")).toBe("https://github.com/diego/ports");
    expect(webUrl("ssh://git@gitlab.com:22/team/app")).toBe("https://gitlab.com/team/app");
    expect(webUrl("/local/bare/repo")).toBeNull();
  });

  test("an app inside a monorepo links to its own folder, not the repo home", () => {
    expect(treeUrl("https://github.com/d/pps", "main", "/g/pps", "/g/pps/agents-ci")).toBe("https://github.com/d/pps/tree/main/agents-ci");
    expect(treeUrl("https://github.com/d/pps", "main", "/g/pps", "/g/pps")).toBe("https://github.com/d/pps");
  });
});

describe("readme summary", () => {
  test("skips logos, headings and badges and returns the first real sentence", () => {
    const md = '<p align="center"><img src="logo.svg"></p>\n\n# Title\n\n![badge](x.svg)\n\nTracks every **port** on the [machine](http://x) so two apps never collide.\n\n## More';
    expect(readmeSummary(md)).toBe("Tracks every port on the machine so two apps never collide.");
  });
});

describe("folder matching", () => {
  const dirs = ["/g/pps", "/g/pps/agents-ci", "/g/pps/agents-ci/backend", "/g/other/agents", "/g/x/agents-ci"];

  test("service suffixes map to the app folder, preferring the longest folder name", () => {
    expect(folderCandidates("agents-ci-api", dirs)).toEqual(["/g/pps/agents-ci", "/g/x/agents-ci"]);
  });

  test("a running process inside a subfolder resolves to the app folder above it", () => {
    expect(projectRoot("agents-ci-api", "/g/pps/agents-ci/backend", "/g/pps")).toBe("/g/pps/agents-ci");
    expect(projectRoot("unrelated", "/g/pps/agents-ci/backend", "/g/pps")).toBe("/g/pps");
  });
});

function memory(): PathMemory & { saved: Map<string, string> } {
  const saved = new Map<string, string>();
  return { saved, projectPath: (a) => saved.get(a) ?? null, putProjectPath: (a, p) => void saved.set(a, p), deleteProjectPath: (a) => void saved.delete(a) };
}

const listener = (port: number, pid: number): Listener => ({ port, protocol: "tcp", address: "*", pid, process: "node", app: "shop", source: "host", cluster: null, namespace: null });

describe("project discovery", () => {
  const root = mkdtempSync(join(tmpdir(), "pm-projects-"));
  const shop = join(root, "repo", "shop");
  const decoy = join(root, "old", "shop");
  mkdirSync(join(shop, "web"), { recursive: true });
  mkdirSync(decoy, { recursive: true });
  writeFileSync(join(shop, "package.json"), JSON.stringify({ dependencies: { react: "19" } }));
  writeFileSync(join(shop, "README.md"), "# Shop\n\nSells things to people who want things.\n");
  writeFileSync(join(shop, "start.sh"), "PORT=4321\n");

  const runner = (cwd: Map<number, string>): CommandRunner => ({
    run: async (cmd) => {
      if (cmd[0] === "find") return { code: 0, stdout: [root, join(root, "repo"), shop, join(shop, "web"), join(root, "old"), decoy].join("\n"), stderr: "" };
      if (cmd[0] === "grep") return { code: cmd[cmd.length - 1] === shop ? 0 : 1, stdout: "", stderr: "" };
      if (cmd[0] === "lsof") return { code: 0, stdout: [...cwd].map(([p, d]) => `p${p}\nn${d}`).join("\n"), stderr: "" };
      if (cmd[0] === "git" && cmd.includes("--show-toplevel")) return { code: 0, stdout: join(root, "repo"), stderr: "" };
      if (cmd[0] === "git" && cmd.includes("get-url")) return { code: 0, stdout: "git@github.com:me/repo.git", stderr: "" };
      if (cmd[0] === "git" && cmd.includes("--abbrev-ref")) return { code: 0, stdout: "main", stderr: "" };
      if (cmd[0] === "git" && cmd.includes("log")) return { code: 0, stdout: "abc123\x1ffix it\x1f2026-01-01T00:00:00Z", stderr: "" };
      return { code: 1, stdout: "", stderr: "" };
    },
  });

  const stopped: AppInfo = { app: "shop", live: [], registry: [{ port: 4321, app: "shop", kind: "manual", productionPort: 4321, createdAt: "t" }], sightings: [] };

  test("a stopped app is found by folder name, and the folder that declares its port wins over a same-named one", async () => {
    const mem = memory();
    const p = createProjects({ runner: runner(new Map()), roots: [root], memory: mem, app: () => stopped, clock: { now: () => "t" } });
    const info = await p.project("shop", false);
    expect(info.path).toBe(shop);
    expect(info.foundBy).toBe("search");
    expect(info.stack).toEqual(["Node.js", "React"]);
    expect(info.description).toBe("Sells things to people who want things.");
    expect(info.scripts).toEqual(["start.sh"]);
    expect(info.repo).toEqual({ root: join(root, "repo"), url: "https://github.com/me/repo/tree/main/shop", branch: "main", commit: { hash: "abc123", subject: "fix it", date: "2026-01-01T00:00:00Z" } });
    expect(mem.saved.get("shop")).toBe(shop);
  });

  test("the folder of the running process beats a remembered path, because the app may have moved", async () => {
    const mem = memory();
    mem.saved.set("shop", decoy);
    const running: AppInfo = { ...stopped, live: [listener(4321, 77)] };
    const p = createProjects({ runner: runner(new Map([[77, join(shop, "web")]])), roots: [root], memory: mem, app: () => running, clock: { now: () => "t" } });
    const info = await p.project("shop", false);
    expect(info.path).toBe(shop);
    expect(info.foundBy).toBe("process");
    expect(mem.saved.get("shop")).toBe(shop);
  });

  test("a remembered path is reused without searching, and refresh searches again", async () => {
    const mem = memory();
    mem.saved.set("shop", decoy);
    const p = createProjects({ runner: runner(new Map()), roots: [root], memory: mem, app: () => stopped, clock: { now: () => "t" } });
    expect((await p.project("shop", false)).foundBy).toBe("remembered");
    const again = await p.project("shop", true);
    expect(again.path).toBe(shop);
    expect(again.foundBy).toBe("search");
  });

  test("an app with no matching folder says so instead of guessing", async () => {
    const p = createProjects({ runner: runner(new Map()), roots: [root], memory: memory(), app: () => ({ ...stopped, app: "nothing" }), clock: { now: () => "t" } });
    const info = await p.project("nothing", false);
    expect(info.path).toBeNull();
    expect(info.repo).toBeNull();
  });
});
