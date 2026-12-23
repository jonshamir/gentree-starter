import { describe, expect, it } from "vitest";
import { clusterPoints, placeLabels, shortPlaceName } from "./labels";
import {
  MAX_SCALE,
  boundsOf,
  clampCamera,
  fitBounds,
  minScale,
  toScreen,
  zoomAt,
} from "./mapCamera";
import { WORLD, project } from "./projection";

describe("project", () => {
  it("puts lon 0 lat 0 at the centre and east to the right, north up", () => {
    const c = project(0, 0);
    expect(c.x).toBeCloseTo(WORLD / 2);
    expect(c.y).toBeCloseTo(WORLD / 2);
    const haifa = project(34.99, 32.79);
    expect(haifa.x).toBeGreaterThan(c.x);
    expect(haifa.y).toBeLessThan(c.y);
  });
});

describe("map camera", () => {
  it("fits the bounds into the viewport, with a margin", () => {
    const b = { minX: 100, minY: 100, maxX: 300, maxY: 200 };
    const cam = fitBounds(b, 400, 300);
    const tl = toScreen(cam, { x: 100, y: 100 }, 400, 300);
    const br = toScreen(cam, { x: 300, y: 200 }, 400, 300);
    expect(tl.x).toBeGreaterThanOrEqual(39.9);
    expect(br.x).toBeLessThanOrEqual(360.1);
    expect(br.y).toBeLessThanOrEqual(260.1);
  });

  it("does not dive in on a single place", () => {
    const cam = fitBounds(boundsOf([{ x: 500, y: 400 }]), 400, 300);
    expect(cam.scale).toBeLessThan(MAX_SCALE);
    expect(cam).toMatchObject({ x: 500, y: 400 });
  });

  it("shows the whole world when there is nothing to fit", () => {
    expect(fitBounds(null, 400, 300).scale).toBe(minScale(400));
  });

  it("never shows past the world's edge", () => {
    const c = clampCamera({ x: -100, y: 2000, scale: 0.01 }, 400, 300);
    expect(c.scale).toBe(minScale(400));
    const tl = toScreen(c, { x: 0, y: 0 }, 400, 300);
    const br = toScreen(c, { x: WORLD, y: WORLD }, 400, 300);
    expect(tl.x).toBeLessThanOrEqual(0);
    expect(tl.y).toBeLessThanOrEqual(0);
    expect(br.x).toBeGreaterThanOrEqual(400);
    expect(br.y).toBeGreaterThanOrEqual(300);
  });

  it("centres the world in a viewport taller than it", () => {
    const c = clampCamera({ x: 500, y: 100, scale: 0.01 }, 300, 900);
    expect(c.scale).toBe(minScale(300));
    expect(c.y).toBe(WORLD / 2);
  });

  it("fits places far apart in a tall, narrow viewport", () => {
    const berkeley = { x: 160, y: 380 };
    const jerusalem = { x: 597, y: 410 };
    const cam = fitBounds(boundsOf([berkeley, jerusalem]), 336, 891);
    for (const p of [berkeley, jerusalem]) {
      const s = toScreen(cam, p, 336, 891);
      expect(s.x).toBeGreaterThanOrEqual(0);
      expect(s.x).toBeLessThanOrEqual(336);
    }
  });

  it("zooms about the cursor and stays inside its limits", () => {
    const cam = { x: 500, y: 500, scale: 2 };
    const p = { x: 50, y: 60 };
    const before = { x: (50 - 200) / 2 + 500, y: (60 - 150) / 2 + 500 };
    const z = zoomAt(cam, p, 2, 400, 300);
    const after = toScreen(z, before, 400, 300);
    expect(after.x).toBeCloseTo(50);
    expect(after.y).toBeCloseTo(60);
    expect(zoomAt(cam, p, 1e6, 400, 300).scale).toBe(MAX_SCALE);
    expect(zoomAt(cam, p, 1e-6, 400, 300).scale).toBe(minScale(400));
  });
});

describe("placeLabels", () => {
  it("drops a label that would cover another label", () => {
    const sides = placeLabels(
      [
        { id: "a", x: 100, y: 50, width: 40 },
        { id: "b", x: 130, y: 62, width: 40 },
      ],
      300,
      100,
    );
    expect(sides.get("a")).toBe("right");
    expect(sides.has("b")).toBe(false);
  });

  it("keeps a label off another pin", () => {
    const sides = placeLabels(
      [
        { id: "a", x: 100, y: 50, width: 40 },
        { id: "b", x: 120, y: 50, width: 10 },
      ],
      300,
      100,
    );
    expect(sides.get("a")).toBe("left");
    expect(sides.get("b")).toBe("right");
  });

  it("moves a label left at the right edge and skips one off screen", () => {
    const sides = placeLabels(
      [
        { id: "edge", x: 290, y: 50, width: 40 },
        { id: "off", x: 100, y: -20, width: 40 },
      ],
      300,
      100,
    );
    expect(sides.get("edge")).toBe("left");
    expect(sides.has("off")).toBe(false);
  });
});

describe("clusterPoints", () => {
  it("merges points on top of each other under the heaviest", () => {
    const clusters = clusterPoints(
      [
        { id: "netanya", x: 100, y: 100, weight: 1 },
        { id: "jerusalem", x: 101, y: 102, weight: 5 },
        { id: "berkeley", x: 10, y: 90, weight: 1 },
      ],
      10,
    );
    expect(clusters).toEqual([
      { ids: ["jerusalem", "netanya"], x: 101, y: 102 },
      { ids: ["berkeley"], x: 10, y: 90 },
    ]);
  });
});

describe("shortPlaceName", () => {
  it("keeps the name up to the first comma or bracket", () => {
    expect(shortPlaceName("Evanston, Illinois (Northwestern University)")).toBe(
      "Evanston",
    );
    expect(shortPlaceName("Kibbutz Alonim (Jezreel Valley)")).toBe(
      "Kibbutz Alonim",
    );
    expect(shortPlaceName("ירושלים")).toBe("ירושלים");
  });
});
