type Tone = "host" | "kind" | "minikube" | "ok" | "warn" | "muted" | "accent";

export function Badge({ text, tone }: { readonly text: string; readonly tone: Tone }) {
  return <span className={`badge badge-${tone}`}>{text}</span>;
}
