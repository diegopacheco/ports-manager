import { createFileRoute } from "@tanstack/react-router";
import { LiveView } from "../features/catalog/components/LiveView";

export const Route = createFileRoute("/")({ component: LiveView });
