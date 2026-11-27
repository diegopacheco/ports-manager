export type Signal = "SIGTERM" | "SIGKILL";

export type ProcessKiller = { readonly kill: (pid: number, signal: Signal) => void; readonly selfPid: number };

export const systemKiller: ProcessKiller = {
  kill: (pid, signal) => {
    process.kill(pid, signal);
  },
  selfPid: process.pid,
};
