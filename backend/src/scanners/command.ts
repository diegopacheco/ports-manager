export type CommandResult = { readonly code: number; readonly stdout: string; readonly stderr: string };

export type CommandRunner = { readonly run: (cmd: readonly string[], timeoutMs: number) => Promise<CommandResult> };

export const bunRunner: CommandRunner = {
  run: async (cmd, timeoutMs) => {
    try {
      const proc = Bun.spawn([...cmd], { stdout: "pipe", stderr: "pipe", timeout: timeoutMs, killSignal: "SIGKILL" });
      const [stdout, stderr, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
      return { code, stdout, stderr };
    } catch (e) {
      return { code: 127, stdout: "", stderr: e instanceof Error ? e.message : String(e) };
    }
  },
};
