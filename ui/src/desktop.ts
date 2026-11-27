type Desktop = { readonly toggleMaximize: () => void };

declare global {
  interface Window {
    readonly pm?: Desktop;
  }
}

export const desktop = {
  isDesktop: () => window.pm !== undefined,
  toggleMaximize: () => window.pm?.toggleMaximize(),
};
