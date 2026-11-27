type Value = string | number | boolean | null | undefined;
export type Fields = Readonly<Record<string, Value>>;
type Level = "info" | "warn" | "error";

export type Logger = {
  readonly info: (event: string, fields?: Fields) => void;
  readonly warn: (event: string, fields?: Fields) => void;
  readonly error: (event: string, fields?: Fields) => void;
  readonly child: (fields: Fields) => Logger;
};

export type Sink = (line: string) => void;

const stdoutSink: Sink = (line) => {
  process.stdout.write(line + "\n");
};

export function createLogger(service: string, base: Fields = {}, sink: Sink = stdoutSink): Logger {
  const write = (level: Level, event: string, fields: Fields) =>
    sink(JSON.stringify({ at: new Date().toISOString(), level, service, event, correlationId: null, path: null, userId: null, ...base, ...fields }));
  return {
    info: (event, fields = {}) => write("info", event, fields),
    warn: (event, fields = {}) => write("warn", event, fields),
    error: (event, fields = {}) => write("error", event, fields),
    child: (fields) => createLogger(service, { ...base, ...fields }, sink),
  };
}

export const silentLogger: Logger = createLogger("silent", {}, () => {});
