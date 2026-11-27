import { config } from "./config";
import { CORRELATION_HEADER, currentCorrelationId, logger } from "./logger";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

function errorMessage(status: number, text: string): string {
  try {
    const body: unknown = JSON.parse(text);
    if (typeof body === "object" && body !== null && "message" in body && typeof body.message === "string") return body.message;
  } catch {
    return text || `HTTP ${status}`;
  }
  return text;
}

async function request<T>(method: string, path: string, parse: (raw: unknown) => T, body?: unknown): Promise<T> {
  const res = await fetch(`${config.apiUrl}${path}`, {
    method,
    headers: { "Content-Type": "application/json", [CORRELATION_HEADER]: currentCorrelationId() },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) {
    const message = errorMessage(res.status, text);
    logger.warn("api error", { path, status: res.status, message });
    throw new ApiError(res.status, message);
  }
  return parse(text === "" ? null : JSON.parse(text));
}

export const http = {
  get: <T>(path: string, parse: (raw: unknown) => T) => request("GET", path, parse),
  post: <T>(path: string, body: unknown, parse: (raw: unknown) => T) => request("POST", path, parse, body),
  put: <T>(path: string, body: unknown, parse: (raw: unknown) => T) => request("PUT", path, parse, body),
  delete: (path: string) => request("DELETE", path, () => undefined),
};
