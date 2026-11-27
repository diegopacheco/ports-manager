import { createFileRoute } from "@tanstack/react-router";
import { HistoryView } from "../features/catalog/components/HistoryView";

export const Route = createFileRoute("/history")({ component: HistoryView });
