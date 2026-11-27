import { describe, expect, test } from "bun:test";
import { parseWindowState, underTray, visibleOn } from "../src/bounds";

describe("window placement", () => {
  test("opens under the tray icon but never past the screen edge", () => {
    const work = { x: 0, y: 25, width: 1440, height: 875 };
    expect(underTray({ x: 1400, y: 0, width: 24, height: 24 }, work).x).toBe(1440 - 920 - 8);
    expect(underTray({ x: 700, y: 0, width: 24, height: 24 }, work)).toEqual({ x: 252, y: 31, width: 920, height: 640 });
  });

  test("a saved position on an unplugged monitor is ignored so the window is never lost off screen", () => {
    const main = [{ x: 0, y: 0, width: 1440, height: 900 }];
    expect(visibleOn({ x: 100, y: 100, width: 800, height: 600 }, main)).toBe(true);
    expect(visibleOn({ x: 2000, y: 100, width: 800, height: 600 }, main)).toBe(false);
  });

  test("restores bounds and maximized flag and rejects garbage", () => {
    expect(parseWindowState(JSON.stringify({ bounds: { x: 1, y: 2, width: 3, height: 4 }, maximized: true }))).toEqual({ bounds: { x: 1, y: 2, width: 3, height: 4 }, maximized: true });
    expect(parseWindowState("{")).toBeNull();
    expect(parseWindowState(JSON.stringify({ bounds: { x: "a" } }))).toBeNull();
  });
});
