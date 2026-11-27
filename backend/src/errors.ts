export type ErrorCode = "not_found" | "conflict" | "invalid" | "exhausted";

export class DomainError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
}

export function httpStatus(code: ErrorCode): number {
  switch (code) {
    case "not_found":
      return 404;
    case "conflict":
      return 409;
    case "invalid":
      return 400;
    case "exhausted":
      return 503;
    default: {
      const unreachable: never = code;
      return unreachable;
    }
  }
}
