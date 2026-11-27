import { createFileRoute } from "@tanstack/react-router";
import { AppsView } from "../features/catalog/components/AppsView";

export const Route = createFileRoute("/apps")({ component: AppsView });
