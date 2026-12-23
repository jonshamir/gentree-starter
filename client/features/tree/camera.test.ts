import { describe, expect, it } from "vitest";
import {
  fitCamera,
  panBy,
  SCALE,
  screenToWorld,
  worldToScreen,
  zoomAt,
} from "./camera";

const VW = 800;
const VH = 600;

describe("camera", () => {
  it("zoomAt keeps the world point under the cursor fixed", () => {
    const c = { x: 40, y: -20, scale: 1 };
    const cursor = { x: 210, y: 130 };
    const w = screenToWorld(c, cursor, VW, VH);
    const z = zoomAt(c, cursor, 1.5, VW, VH);
    expect(z.scale).toBeCloseTo(1.5);
    const back = worldToScreen(z, w, VW, VH);
    expect(back.x).toBeCloseTo(cursor.x);
    expect(back.y).toBeCloseTo(cursor.y);
  });

  it("zoomAt clamps to SCALE", () => {
    const c = { x: 0, y: 0, scale: 1 };
    const p = { x: 100, y: 100 };
    expect(zoomAt(c, p, 100, VW, VH).scale).toBe(SCALE.max);
    expect(zoomAt(c, p, 0.0001, VW, VH).scale).toBe(SCALE.min);
  });

  it("panBy moves the screen image by exactly (dx, dy)", () => {
    const c = { x: 10, y: 20, scale: 0.5 };
    const p = { x: 33, y: -44 };
    const before = worldToScreen(c, p, VW, VH);
    const after = worldToScreen(panBy(c, 30, -12), p, VW, VH);
    expect(after.x - before.x).toBeCloseTo(30);
    expect(after.y - before.y).toBeCloseTo(-12);
  });

  it("fitCamera centres small bounds at scale 1", () => {
    const c = fitCamera(
      { minX: 0, minY: 0, maxX: 200, maxY: 100 },
      { x: 0, y: 0 },
      VW,
      VH,
    );
    expect(c).toEqual({ x: 100, y: 50, scale: 1 });
  });

  it("fitCamera keeps huge bounds readable at 0.75, the focus on screen and no margin past the padded bounds", () => {
    // About the size of the real default tree, the focus near its bottom.
    const b = { minX: 0, minY: 0, maxX: 3622, maxY: 1190 };
    const focus = { x: 1800, y: 1150 };
    const vw = 1280;
    const vh = 720;
    const c = fitCamera(b, focus, vw, vh);
    expect(c.scale).toBe(0.75);
    // x follows the focus; y stops where the bottom padding meets the screen.
    expect(c.x).toBe(1800);
    expect(c.y).toBeCloseTo(1190 + 48 / 0.75 - vh / 2 / 0.75);
    const f = worldToScreen(c, focus, vw, vh);
    expect(f.x).toBeGreaterThan(0);
    expect(f.x).toBeLessThan(vw);
    expect(f.y).toBeGreaterThan(0);
    expect(f.y).toBeLessThan(vh);
    const topLeft = worldToScreen(c, { x: b.minX, y: b.minY }, vw, vh);
    const bottomRight = worldToScreen(c, { x: b.maxX, y: b.maxY }, vw, vh);
    expect(topLeft.x).toBeLessThanOrEqual(48 + 1e-9);
    expect(topLeft.y).toBeLessThanOrEqual(48 + 1e-9);
    expect(bottomRight.x).toBeGreaterThanOrEqual(vw - 48 - 1e-9);
    expect(bottomRight.y).toBeCloseTo(vh - 48);
  });

  it("fitCamera clamps a focus in a corner so the padded bounds fill the screen", () => {
    const b = { minX: -5000, minY: -5000, maxX: 5000, maxY: 5000 };
    const c = fitCamera(b, { x: -5000, y: 5000 }, VW, VH);
    expect(c.scale).toBe(0.75);
    const tl = worldToScreen(c, { x: b.minX, y: b.minY }, VW, VH);
    const br = worldToScreen(c, { x: b.maxX, y: b.maxY }, VW, VH);
    expect(tl.x).toBeCloseTo(48);
    expect(br.y).toBeCloseTo(VH - 48);
    // A focus well inside stays centred.
    expect(fitCamera(b, { x: 123, y: -45 }, VW, VH)).toEqual({
      x: 123,
      y: -45,
      scale: 0.75,
    });
  });

  it("fitCamera centres an axis that fits while the other follows the focus", () => {
    const c = fitCamera(
      { minX: 0, minY: 0, maxX: 5000, maxY: 200 },
      { x: 4000, y: 190 },
      VW,
      VH,
    );
    expect(c).toEqual({ x: 4000, y: 100, scale: 0.75 });
    const tall = fitCamera(
      { minX: 0, minY: 0, maxX: 300, maxY: 5000 },
      { x: 10, y: 2500 },
      VW,
      VH,
    );
    expect(tall).toEqual({ x: 150, y: 2500, scale: 0.75 });
  });

  it("fitCamera centres the bounds, not the focus, when they fit exactly between 0.75 and 1", () => {
    // fit = 704 / w runs from about 1 down to 0.75 (at w = 938.67).
    for (let w = 700; w <= 938; w += 1) {
      const vw = 800;
      const c = fitCamera(
        { minX: 0, minY: 0, maxX: w, maxY: 100 },
        { x: -999, y: -999 },
        vw,
        600,
      );
      expect(c.x).toBe(w / 2);
      expect(c.y).toBe(50);
    }
  });

  it("fitCamera has no jump at the 0.75 edge", () => {
    // Viewports a hair either side of an exact 0.75 fit land on the centre.
    for (let i = 0; i < 200; i++) {
      const w = 500 + i * 3.7;
      const edge = w * 0.75 + 96;
      for (const vw of [edge - 1e-9, edge, edge + 1e-9]) {
        const c = fitCamera(
          { minX: 0, minY: 0, maxX: w, maxY: 100 },
          { x: -999, y: -999 },
          vw,
          600,
        );
        expect(c.x).toBeCloseTo(w / 2, 6);
      }
    }
  });
});
