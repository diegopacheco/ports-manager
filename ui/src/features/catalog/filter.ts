import type { Listener, Source } from "../../../../contract/types";

export type SourceFilter = Source | "all";

export function filterListeners(list: readonly Listener[], query: string, source: SourceFilter): readonly Listener[] {
  const q = query.trim().toLowerCase();
  return list.filter((l) => {
    if (source !== "all" && l.source !== source) return false;
    if (q === "") return true;
    return [String(l.port), l.app, l.process, l.cluster ?? "", l.namespace ?? "", String(l.pid ?? "")].some((v) => v.toLowerCase().includes(q));
  });
}

export function filterByText<T>(list: readonly T[], query: string, fields: (item: T) => readonly (string | number | null)[]): readonly T[] {
  const q = query.trim().toLowerCase();
  if (q === "") return list;
  return list.filter((item) => fields(item).some((v) => v !== null && String(v).toLowerCase().includes(q)));
}

export function canKill(l: Listener): boolean {
  return l.source === "host" && l.pid !== null;
}

export function countBySource(list: readonly Listener[]): Readonly<Record<SourceFilter, number>> {
  return {
    all: list.length,
    host: list.filter((l) => l.source === "host").length,
    kind: list.filter((l) => l.source === "kind").length,
    minikube: list.filter((l) => l.source === "minikube").length,
  };
}
