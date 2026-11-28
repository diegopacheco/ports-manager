import { createCatalog } from "./catalog/service";
import { openStore } from "./catalog/store";
import { createContainerEngines } from "./containers/engine";
import { createContainerService } from "./containers/service";
import { openContainerStore } from "./containers/store";
import { openDatabase } from "./db";
import { systemClock } from "./clock";
import { loadConfig } from "./config";
import { createHandler, createStaticFiles } from "./http/router";
import { systemKiller } from "./killer";
import { createLogger } from "./logger";
import { bindProbe } from "./probe";
import { bunRunner } from "./scanners/command";
import { createHostScanner } from "./scanners/host";
import { createKubeScanner } from "./scanners/kube";
import { createProjects } from "./projects/service";

const config = loadConfig();
const logger = createLogger(config.appName);
const db = openDatabase(config.dbPath);
const store = openStore(db);
const catalog = createCatalog({
  store,
  host: createHostScanner(bunRunner),
  kube: createKubeScanner(bunRunner),
  probe: bindProbe,
  killer: systemKiller,
  clock: systemClock,
  logger,
  range: { from: config.rangeFrom, to: config.rangeTo },
});

function every(ms: number, task: () => Promise<void>, name: string): void {
  let busy = false;
  const tick = async () => {
    if (busy) return;
    busy = true;
    try {
      await task();
    } catch (e) {
      logger.warn(`${name} scan failed`, { message: e instanceof Error ? e.message : String(e) });
    } finally {
      busy = false;
    }
  };
  void tick();
  setInterval(tick, ms);
}

const containers = createContainerService({ engines: createContainerEngines(bunRunner), store: openContainerStore(db), clock: systemClock, logger });

const projects = createProjects({ runner: bunRunner, roots: config.projectRoots, memory: store, app: catalog.app, clock: systemClock });

const server = Bun.serve({ hostname: config.host, port: config.port, fetch: createHandler(catalog, containers, projects, logger, createStaticFiles(config.uiDir)) });
logger.info("api started", { url: `http://${config.host}:${server.port}/v1`, db: config.dbPath });
every(config.hostScanMs, catalog.refreshHost, "host");
every(config.clusterScanMs, catalog.refreshClusters, "cluster");
every(config.containerScanMs, containers.refresh, "container");

const shutdown = () => {
  logger.info("api stopping");
  void server.stop(true);
  db.close();
  process.exit(0);
};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
