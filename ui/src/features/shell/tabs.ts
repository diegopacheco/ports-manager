import type { IconName } from "../../components/Icon";

export type Tab = { readonly to: "/" | "/apps" | "/history" | "/clusters" | "/registry" | "/containers" | "/settings"; readonly label: string; readonly icon: IconName };

export const TABS: readonly Tab[] = [
  { to: "/", label: "Live", icon: "live" },
  { to: "/apps", label: "Apps", icon: "apps" },
  { to: "/history", label: "History", icon: "history" },
  { to: "/clusters", label: "Clusters", icon: "clusters" },
  { to: "/registry", label: "Registry", icon: "registry" },
  { to: "/containers", label: "Containers", icon: "containers" },
  { to: "/settings", label: "Settings", icon: "settings" },
];
