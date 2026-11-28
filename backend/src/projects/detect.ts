import { basename, dirname, relative } from "node:path";

const FILE_STACK: readonly (readonly [string, string])[] = [
  ["package.json", "Node.js"],
  ["bun.lock", "Bun"],
  ["bun.lockb", "Bun"],
  ["deno.json", "Deno"],
  ["tsconfig.json", "TypeScript"],
  ["Cargo.toml", "Rust"],
  ["go.mod", "Go"],
  ["pom.xml", "Java (Maven)"],
  ["build.gradle", "Gradle"],
  ["build.gradle.kts", "Kotlin (Gradle)"],
  ["build.sbt", "Scala (sbt)"],
  ["pyproject.toml", "Python"],
  ["requirements.txt", "Python"],
  ["Gemfile", "Ruby"],
  ["composer.json", "PHP"],
  ["deps.edn", "Clojure"],
  ["project.clj", "Clojure"],
  ["Package.swift", "Swift"],
  ["mix.exs", "Elixir"],
  ["build.zig", "Zig"],
  ["Containerfile", "Podman"],
  ["Dockerfile", "Docker"],
  ["podman-compose.yml", "podman-compose"],
  ["docker-compose.yml", "docker-compose"],
];

const DEP_STACK: readonly (readonly [string, string])[] = [
  ["react", "React"],
  ["vue", "Vue"],
  ["svelte", "Svelte"],
  ["next", "Next.js"],
  ["vite", "Vite"],
  ["electron", "Electron"],
  ["express", "Express"],
  ["hono", "Hono"],
  ["fastify", "Fastify"],
  ["@tanstack/react-router", "TanStack Router"],
  ["@tanstack/react-query", "TanStack Query"],
  ["tailwindcss", "Tailwind"],
  ["@playwright/test", "Playwright"],
  ["typescript", "TypeScript"],
];

export const RUN_SCRIPTS = ["start.sh", "run.sh", "stop.sh", "install.sh", "scripts/start-all.sh", "scripts/stop-all.sh", "scripts/status.sh", "scripts/test-all.sh", "scripts/build-all.sh"] as const;

export function detectStack(files: readonly string[], deps: readonly string[]): readonly string[] {
  const names = new Set(files.map((f) => basename(f)));
  const depSet = new Set(deps);
  const found = [...FILE_STACK.filter(([f]) => names.has(f)), ...DEP_STACK.filter(([d]) => depSet.has(d))].map(([, label]) => label);
  return [...new Set(found)];
}

export function webUrl(remote: string): string | null {
  const r = remote.trim().replace(/\.git$/, "");
  const scp = /^[\w.-]+@([\w.-]+):(.+)$/.exec(r);
  if (scp) return `https://${scp[1]}/${scp[2]}`;
  const url = /^(?:https?|ssh|git):\/\/(?:[^@/]+@)?([\w.-]+)(?::\d+)?\/(.+)$/.exec(r);
  return url ? `https://${url[1]}/${url[2]}` : null;
}

export function treeUrl(web: string, branch: string | null, root: string, path: string): string {
  const rel = relative(root, path);
  return rel === "" || branch === null ? web : `${web}/tree/${branch}/${rel}`;
}

export function readmeSummary(text: string): string | null {
  const paragraphs = text.replace(/```[\s\S]*?```/g, "").split(/\n\s*\n/);
  for (const p of paragraphs) {
    const lines = p.split("\n").map((l) => l.trim()).filter((l) => l !== "" && !/^(#|<|!\[|\||>|\*\s|-\s|\d+\.\s|\[!)/.test(l));
    if (lines.length === 0) continue;
    const plain = lines.join(" ").replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*_`]/g, "").replace(/\s+/g, " ").trim();
    if (plain.length < 20) continue;
    return plain.length > 300 ? `${plain.slice(0, 297).trimEnd()}...` : plain;
  }
  return null;
}

export function nameMatches(app: string, folder: string): boolean {
  return app === folder || app.startsWith(`${folder}-`);
}

export function folderCandidates(app: string, dirs: readonly string[]): readonly string[] {
  const hits = dirs.filter((d) => nameMatches(app, basename(d)));
  const best = Math.max(0, ...hits.map((d) => basename(d).length));
  return hits.filter((d) => basename(d).length === best).sort((a, b) => a.split("/").length - b.split("/").length || a.localeCompare(b));
}

export function projectRoot(app: string, cwd: string, stop: string | null): string {
  let dir = cwd;
  while (true) {
    if (nameMatches(app, basename(dir))) return dir;
    if (dir === stop || dirname(dir) === dir) return stop ?? cwd;
    dir = dirname(dir);
  }
}
