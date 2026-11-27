import { createHttpApi } from "./api";
import { run } from "./commands";
import { loadConfig } from "./config";

async function confirm(question: string): Promise<boolean> {
  process.stdout.write(question);
  for await (const line of console) return /^y(es)?$/i.test(line.trim());
  return false;
}

const code = await run(Bun.argv.slice(2), createHttpApi(loadConfig().apiUrl), {
  out: (s) => process.stdout.write(s + "\n"),
  err: (s) => process.stderr.write(s + "\n"),
  confirm,
  env: Bun.env,
});
process.exit(code);
