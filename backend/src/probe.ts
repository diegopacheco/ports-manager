export type PortProbe = { readonly isFree: (port: number) => Promise<boolean> };

function canBind(hostname: string, port: number): boolean {
  try {
    const server = Bun.listen({ hostname, port, socket: { data: () => {} } });
    server.stop(true);
    return true;
  } catch {
    return false;
  }
}

export const bindProbe: PortProbe = {
  isFree: async (port) => canBind("127.0.0.1", port) && canBind("0.0.0.0", port),
};
