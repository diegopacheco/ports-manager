import { Client } from "../src/index.js";

try {
  const client = new Client();
  console.log((await client.listPorts()).length);
  console.log(`reserved ${(await client.nextFreePort("sdk-js")).port}`);
} catch (error) {
  console.error("check failed:", error.message);
  process.exit(1);
}
