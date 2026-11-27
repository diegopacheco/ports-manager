import { createRootRoute, type ErrorComponentProps } from "@tanstack/react-router";
import { Shell } from "../features/shell/Shell";

function RouteError({ error }: ErrorComponentProps) {
  return <p className="error">{error instanceof Error ? error.message : String(error)}</p>;
}

export const Route = createRootRoute({ component: Shell, errorComponent: RouteError });
