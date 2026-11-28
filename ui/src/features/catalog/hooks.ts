import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Engine, Mode } from "../../../../contract/types";
import { config } from "../../config";
import { catalogApi } from "./api";

export const catalogKeys = {
  all: ["catalog"] as const,
  health: () => [...catalogKeys.all, "health"] as const,
  ports: () => [...catalogKeys.all, "ports"] as const,
  port: (port: number) => [...catalogKeys.all, "port", port] as const,
  apps: () => [...catalogKeys.all, "apps"] as const,
  app: (name: string) => [...catalogKeys.all, "app", name] as const,
  project: (name: string) => [...catalogKeys.all, "project", name] as const,
  history: (limit: number) => [...catalogKeys.all, "history", limit] as const,
  registry: () => [...catalogKeys.all, "registry"] as const,
  clusters: () => [...catalogKeys.all, "clusters"] as const,
  mode: () => [...catalogKeys.all, "mode"] as const,
  containers: () => [...catalogKeys.all, "containers"] as const,
  container: (engine: Engine, id: string) => [...catalogKeys.all, "container", engine, id] as const,
  containerHistory: (limit: number) => [...catalogKeys.all, "container-history", limit] as const,
};

const live = { refetchInterval: config.livePollMs } as const;

export const useHealth = () => useQuery({ queryKey: catalogKeys.health(), queryFn: catalogApi.health, ...live });
export const usePorts = () => useQuery({ queryKey: catalogKeys.ports(), queryFn: catalogApi.ports, ...live });
export const usePort = (port: number) => useQuery({ queryKey: catalogKeys.port(port), queryFn: () => catalogApi.port(port), ...live });
export const useApps = () => useQuery({ queryKey: catalogKeys.apps(), queryFn: catalogApi.apps, ...live });
export const useApp = (name: string) => useQuery({ queryKey: catalogKeys.app(name), queryFn: () => catalogApi.app(name), ...live });
export const useProject = (name: string) => useQuery({ queryKey: catalogKeys.project(name), queryFn: () => catalogApi.project(name, false), staleTime: 30_000 });
export const useRediscover = (name: string) => {
  const client = useQueryClient();
  return useMutation({ mutationFn: () => catalogApi.project(name, true), onSuccess: (data) => client.setQueryData(catalogKeys.project(name), data) });
};
export const useHistory = (limit: number) => useQuery({ queryKey: catalogKeys.history(limit), queryFn: () => catalogApi.history(limit), ...live });
export const useRegistry = () => useQuery({ queryKey: catalogKeys.registry(), queryFn: catalogApi.registry, ...live });
export const useClusters = () => useQuery({ queryKey: catalogKeys.clusters(), queryFn: catalogApi.clusters, refetchInterval: config.clusterPollMs });
export const useContainers = () => useQuery({ queryKey: catalogKeys.containers(), queryFn: catalogApi.containers, ...live });
export const useContainer = (engine: Engine, id: string) => useQuery({ queryKey: catalogKeys.container(engine, id), queryFn: () => catalogApi.container(engine, id) });
export const useContainerHistory = (limit: number) => useQuery({ queryKey: catalogKeys.containerHistory(limit), queryFn: () => catalogApi.containerHistory(limit), ...live });
export const useMode = () => useQuery({ queryKey: catalogKeys.mode(), queryFn: catalogApi.mode });

function useCatalogMutation<TInput, TResult>(fn: (input: TInput) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: fn, onSettled: () => queryClient.invalidateQueries({ queryKey: catalogKeys.all }) });
}

export const useKill = () => useCatalogMutation((input: { port: number; force: boolean }) => catalogApi.kill(input.port, input.force));
export const useNextPort = () => useCatalogMutation((input: { app: string; productionPort: number | null }) => catalogApi.next(input.app, input.productionPort));
export const useRegister = () => useCatalogMutation((input: { app: string; port: number; productionPort: number | null }) => catalogApi.register(input.app, input.port, input.productionPort));
export const useSetProductionPort = () => useCatalogMutation((input: { port: number; productionPort: number }) => catalogApi.setProductionPort(input.port, input.productionPort));
export const useRelease = () => useCatalogMutation((port: number) => catalogApi.release(port));
export const useSetMode = () => useCatalogMutation((mode: Mode) => catalogApi.setMode(mode));
export const useStopContainer = () => useCatalogMutation((input: { engine: Engine; id: string }) => catalogApi.stopContainer(input.engine, input.id));
export const useDeleteImage = () => useCatalogMutation((input: { engine: Engine; image: string; force: boolean }) => catalogApi.deleteImage(input.engine, input.image, input.force));
export const useScan = () => useCatalogMutation(() => catalogApi.scan());
