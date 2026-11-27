import { PortsManagerError, isProduction, parseAppPort, parseEntries, parseReservation, validatePort } from "./types.js";

const DEFAULT_URL = "http://127.0.0.1:4747";

export class Client {
  constructor(baseUrl) {
    this.baseUrl = (baseUrl ?? process.env.PM_URL ?? DEFAULT_URL).replace(/\/+$/, "");
    this.correlationId = crypto.randomUUID();
  }

  async listPorts() {
    return parseEntries(await this.request("GET", "/v1/ports"));
  }

  async getPort(port) {
    return parseEntries(await this.request("GET", `/v1/ports/${validatePort(port)}`));
  }

  async getApp(name) {
    return parseEntries(await this.request("GET", `/v1/apps/${encodeURIComponent(name)}`));
  }

  async nextFreePort(app) {
    return parseReservation(await this.request("POST", "/v1/ports/next", JSON.stringify({ app })));
  }

  async setProductionPort(port, productionPort) {
    const body = JSON.stringify({ productionPort: validatePort(productionPort) });
    return parseAppPort(await this.request("PUT", `/v1/registry/${validatePort(port)}/production`, body));
  }

  async resolvePort(app) {
    const found = parseAppPort(await this.request("GET", `/v1/apps/${encodeURIComponent(app)}/port`));
    return isProduction(process.env) ? found.productionPort : found.port;
  }

  async request(method, path, body) {
    const headers = { "X-Correlation-Id": this.correlationId };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const response = await fetch(`${this.baseUrl}${path}?format=tsv`, { method, headers, body });
    const text = await response.text();
    if (!response.ok) throw new PortsManagerError(response.status, text);
    return text;
  }
}
