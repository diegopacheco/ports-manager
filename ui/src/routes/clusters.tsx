import { createFileRoute } from "@tanstack/react-router";
import { ClustersView } from "../features/catalog/components/ClustersView";

export const Route = createFileRoute("/clusters")({ component: ClustersView });
