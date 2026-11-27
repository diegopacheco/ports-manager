import { createFileRoute } from "@tanstack/react-router";
import { ContainersView } from "../features/catalog/components/ContainersView";

export const Route = createFileRoute("/containers")({ component: ContainersView });
