import { Client } from "../src/index.js";

try {
  const client = new Client();
  console.log((await client.listPorts()).length);
  const reservation = await client.nextFreePort("sdk-js");
  console.log(`reserved ${reservation.port}`);
  await client.setProductionPort(reservation.port, 18080);
  console.log(`resolved ${await client.resolvePort("sdk-js")}`);
} catch (error) {
  console.error("check failed:", error.message);
  process.exit(1);
}
