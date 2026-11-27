import { describe, expect, test } from "bun:test";
import { PRODUCTION_VARS, ParseError, isProduction, parseAppPort, parseEntries, parseReservation, validatePort } from "../src/types";
import { Client } from "../src/client";

const BODY = "5000\ttcp\t*\t698\tControlCenter\tControlCenter\thost\t-\t-\n30080\ttcp\t10.96.0.5\t-\tsvc/NodePort\tweb\tkind\tdev\tshop\n";
const eq = (a: unknown, b: unknown) => expect(a).toEqual(b);
const throws = (fn: () => unknown, type: Function) => expect(fn).toThrow(type as never);
const rejects = (p: Promise<unknown>, type: Function) => expect(p).rejects.toThrow(type as never);

describe("parseEntries", () => {
  test("parses host and cluster lines", () => {
    eq(parseEntries(BODY), [
      { port: 5000, protocol: "tcp", address: "*", pid: 698, process: "ControlCenter", app: "ControlCenter", source: "host", cluster: null, namespace: null },
      { port: 30080, protocol: "tcp", address: "10.96.0.5", pid: null, process: "svc/NodePort", app: "web", source: "kind", cluster: "dev", namespace: "shop" },
    ]);
  });

  test("dash means null only for optional fields", () => {
    const [entry] = parseEntries("80\ttcp\t-\t-\t-\t-\tminikube\t-\t-\n");
    eq([entry!.pid, entry!.cluster, entry!.namespace, entry!.address], [null, null, null, "-"]);
  });

  test("empty body is an empty list", () => {
    eq(parseEntries(""), []);
  });

  test("malformed lines are rejected", () => {
    for (const line of [
      "5000\ttcp\t*\t698\tControlCenter\tControlCenter\thost\t-\n",
      "5000\ttcp\t*\t698\tControlCenter\tControlCenter\thost\t-\t-\textra\n",
      "abc\ttcp\t*\t698\tp\ta\thost\t-\t-\n",
      "80\ttcp\t*\tx1\tp\ta\thost\t-\t-\n",
      "80\ttcp\t*\t1\tp\ta\tdocker\t-\t-\n",
    ]) {
      throws(() => parseEntries(line), ParseError);
    }
  });
});

describe("parseReservation", () => {
  test("parses port and app", () => {
    eq(parseReservation("4100\tsdk\n"), { port: 4100, app: "sdk" });
  });

  test("malformed reservation is rejected", () => {
    for (const body of ["", "4100\n", "x\tapp\n", "1\ta\n2\tb\n"]) {
      throws(() => parseReservation(body), ParseError);
    }
  });
});

describe("validatePort", () => {
  test("accepts bounds", () => {
    eq([validatePort(1), validatePort(65535)], [1, 65535]);
  });

  test("rejects out of range and non integers", () => {
    for (const port of [0, -1, 65536, 1.5, Number.NaN]) {
      throws(() => validatePort(port), RangeError);
    }
  });

  test("getPort validates before any request", async () => {
    await rejects(new Client("http://127.0.0.1:1").getPort(0), RangeError);
  });
});

describe("parseAppPort", () => {
  test("parses the normal port, the production port and the app", () => {
    eq(parseAppPort("4100\t8080\tsdk\n"), { port: 4100, productionPort: 8080, app: "sdk" });
  });

  test("malformed app port is rejected", () => {
    for (const body of ["", "4100\tsdk\n", "4100\tx\tsdk\n", "1\t2\ta\n3\t4\tb\n"]) {
      throws(() => parseAppPort(body), ParseError);
    }
  });
});

describe("isProduction", () => {
  test("every supported variable set to prod or production, in any case, means production", () => {
    for (const name of PRODUCTION_VARS) {
      for (const value of ["prod", "production", " PROD "]) {
        eq(isProduction({ [name]: value }), true);
      }
    }
  });

  test("other values and other variables are not production", () => {
    for (const env of [{}, { ENV: "staging" }, { ENV: "preprod" }, { NODE_ENV: "development" }, { PROD: "true" }]) {
      eq(isProduction(env), false);
    }
  });

  test("setProductionPort validates both ports before any request", async () => {
    await rejects(new Client("http://127.0.0.1:1").setProductionPort(0, 80), RangeError);
    await rejects(new Client("http://127.0.0.1:1").setProductionPort(80, 70000), RangeError);
  });
});
