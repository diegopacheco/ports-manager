export type CliConfig = { readonly apiUrl: string };

export function loadConfig(env: Readonly<Record<string, string | undefined>> = Bun.env): CliConfig {
  return { apiUrl: (env["PM_URL"] || "http://127.0.0.1:4747").replace(/\/$/, "") };
}
