import { Client } from "./src/index";

try {
  const client = new Client();
  console.log((await client.listPorts()).length);
  const reservation = await client.nextFreePort("sdk-ts");
  console.log(`reserved ${reservation.port}`);
  await client.setProductionPort(reservation.port, 18080);
  console.log(`resolved ${await client.resolvePort("sdk-ts")}`);
} catch (error) {
  console.error("check failed:", error instanceof Error ? error.message : error);
  process.exit(1);
}
