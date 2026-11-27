import { createFileRoute } from "@tanstack/react-router";
import { RegistryView } from "../features/catalog/components/RegistryView";

export const Route = createFileRoute("/registry")({ component: RegistryView });
