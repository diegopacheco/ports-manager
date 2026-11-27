export type Args = { readonly positional: readonly string[]; readonly flags: ReadonlyMap<string, string | true> };

export class UsageError extends Error {}

export function parseArgs(argv: readonly string[]): Args {
  const positional: string[] = [];
  const flags = new Map<string, string | true>();
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i] ?? "";
    if (!a.startsWith("--")) {
      positional.push(a);
      continue;
    }
    const [name, inline] = a.slice(2).split("=", 2);
    const next = argv[i + 1];
    if (inline !== undefined) flags.set(name ?? "", inline);
    else if (["source", "from", "to", "limit", "prod-port"].includes(name ?? "") && next !== undefined) {
      flags.set(name ?? "", next);
      i++;
    } else flags.set(name ?? "", true);
  }
  return { positional, flags };
}

export function flagString(args: Args, name: string): string | null {
  const v = args.flags.get(name);
  if (v === undefined) return null;
  if (v === true) throw new UsageError(`--${name} needs a value`);
  return v;
}

export function flagInt(args: Args, name: string): number | null {
  const v = flagString(args, name);
  if (v === null) return null;
  const n = Number(v);
  if (!Number.isInteger(n)) throw new UsageError(`--${name} must be an integer`);
  return n;
}

export function required(args: Args, index: number, what: string): string {
  const v = args.positional[index];
  if (v === undefined) throw new UsageError(`missing <${what}>`);
  return v;
}
