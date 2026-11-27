export const config = {
  appName: "ports-manager-ui",
  apiUrl: (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, ""),
  livePollMs: 3000,
  clusterPollMs: 10000,
} as const;
