import { PortsManagerError, isProduction, parseAppPort, parseEntries, parseReservation, validatePort, type AppPort, type PortEntry, type Reservation } from "./types";

const DEFAULT_URL = "http://127.0.0.1:4747";

export class Client {
  readonly baseUrl: string;
  readonly correlationId: string;

  constructor(baseUrl?: string) {
    this.baseUrl = (baseUrl ?? process.env.PM_URL ?? DEFAULT_URL).replace(/\/+$/, "");
    this.correlationId = crypto.randomUUID();
  }

  async listPorts(): Promise<PortEntry[]> {
    return parseEntries(await this.request("GET", "/v1/ports"));
  }

  async getPort(port: number): Promise<PortEntry[]> {
    return parseEntries(await this.request("GET", `/v1/ports/${validatePort(port)}`));
  }

  async getApp(name: string): Promise<PortEntry[]> {
    return parseEntries(await this.request("GET", `/v1/apps/${encodeURIComponent(name)}`));
  }

  async nextFreePort(app: string): Promise<Reservation> {
    return parseReservation(await this.request("POST", "/v1/ports/next", JSON.stringify({ app })));
  }

  async setProductionPort(port: number, productionPort: number): Promise<AppPort> {
    const body = JSON.stringify({ productionPort: validatePort(productionPort) });
    return parseAppPort(await this.request("PUT", `/v1/registry/${validatePort(port)}/production`, body));
  }

  async resolvePort(app: string): Promise<number> {
    const found = parseAppPort(await this.request("GET", `/v1/apps/${encodeURIComponent(app)}/port`));
    return isProduction(process.env) ? found.productionPort : found.port;
  }

  private async request(method: string, path: string, body?: string): Promise<string> {
    const headers: Record<string, string> = { "X-Correlation-Id": this.correlationId };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const response = await fetch(`${this.baseUrl}${path}?format=tsv`, { method, headers, body });
    const text = await response.text();
    if (!response.ok) throw new PortsManagerError(response.status, text);
    return text;
  }
}
