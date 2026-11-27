const PATHS = {
  live: "M3 12h4l3-7 4 14 3-7h4",
  apps: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  history: "M3 4v5h5M3.5 13a8.5 8.5 0 1 0 1.9-7.1L3 9M12 8v4l3 2",
  clusters: "M12 2.5l8 4.6v9.8l-8 4.6-8-4.6V7.1zM12 21.5V12M20 7.1L12 12 4 7.1",
  registry: "M6 3h10a3 3 0 0 1 3 3v15H8a3 3 0 0 1-3-3V4a1 1 0 0 1 1-1zM5 18a3 3 0 0 1 3-3h11M9 7h6",
  settings: "M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4M4 12h16",
  expand: "M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7",
  collapse: "M20 4l-6 6M14 4v6h6M4 20l6-6M10 20v-6H4",
  hide: "M3 3l18 18M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 9 6 9 6a16 16 0 0 1-3.2 3.6M6.5 6.6C4.2 8.1 3 12 3 12s4 6 9 6a8.8 8.8 0 0 0 4.3-1.1",
  arrowLeft: "M15 5l-7 7 7 7",
  arrowRight: "M9 5l7 7-7 7",
  kill: "M12 3v8M6.2 6.6a8 8 0 1 0 11.6 0",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7.5v.5",
  refresh: "M20 11a8 8 0 1 0-2.4 6.3M20 4v7h-7",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4",
  close: "M6 6l12 12M18 6L6 18",
  plus: "M12 5v14M5 12h14",
  release: "M9 14l-5-5 5-5M4 9h11a5 5 0 0 1 0 10h-3",
  port: "M8 3v5M16 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4",
  containers: "M21 8l-9-5-9 5 9 5zM3 8v8l9 5 9-5V8M12 13v8",
  stop: "M7 7h10v10H7z",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  production: "M4 4h16v6H4zM4 14h16v6H4zM8 7h.01M8 17h.01",
} as const;

export type IconName = keyof typeof PATHS;

type IconProps = { readonly name: IconName; readonly size?: number };

export function Icon({ name, size = 16 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
