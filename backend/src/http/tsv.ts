import type { AppPort, Listener, Reservation } from "../../../contract/types";

function cell(v: string | number | null): string {
  if (v === null || v === "") return "-";
  return String(v).replace(/[\t\r\n]/g, " ");
}

export function listenerRow(l: Listener): string {
  return [l.port, l.protocol, l.address, l.pid, l.process, l.app, l.source, l.cluster, l.namespace].map(cell).join("\t");
}

export function listenersTsv(list: readonly Listener[]): string {
  return list.map(listenerRow).join("\n") + (list.length > 0 ? "\n" : "");
}

export function reservationTsv(r: Reservation): string {
  return `${r.port}\t${cell(r.app)}\n`;
}

export function appPortTsv(a: AppPort): string {
  return `${a.port}\t${a.productionPort}\t${cell(a.app)}\n`;
}
