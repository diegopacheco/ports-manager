import { Client } from "./src/index";

try {
  const client = new Client();
  console.log((await client.listPorts()).length);
  console.log(`reserved ${(await client.nextFreePort("sdk-ts")).port}`);
} catch (error) {
  console.error("check failed:", error instanceof Error ? error.message : error);
  process.exit(1);
}
