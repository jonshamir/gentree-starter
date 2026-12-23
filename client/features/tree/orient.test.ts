import { describe, expect, it } from "vitest";
import { buildIndexes } from "@shared/family/indexes";
import type { FamilyData } from "@shared/family/types";
import type { Orientation } from "@/features/explorer/store";
import demo from "@shared/family/testdata/karmi.json";
import { buildTreeGraph } from "./graph";
import { layoutTree } from "./layout";
import {
  CARD,
  ancestorSide,
  genAxis,
  markerSide,
  metricsFor,
  TREE_ORIENTATION,
  toScreen,
} from "./orient";

const ORIENTS: Orientation[] = ["up", "down", "left", "right"];

describe("toScreen", () => {
  it("up: ancestors above, paternal right in Hebrew and left in English", () => {
    expect(toScreen(10, -1, "up", "he")).toEqual({ x: 10, y: -126 });
    expect(toScreen(10, -1, "up", "en")).toEqual({ x: -10, y: -126 });
  });
  it("down puts ancestors below", () => {
    expect(toScreen(10, -1, "down", "he").y).toBe(126);
  });
  it("sideways: paternal on top, the same in both locales", () => {
    for (const l of ["he", "en"] as const) {
      expect(toScreen(10, -1, "left", l)).toEqual({ x: -260, y: -10 });
      expect(toScreen(10, -1, "right", l)).toEqual({ x: 260, y: -10 });
    }
  });
  it("genAxis and metricsFor follow the orientation", () => {
    expect(genAxis("up")).toBe("y");
    expect(genAxis("right")).toBe("x");
    expect(metricsFor("down")).toEqual({
      cardCross: 180,
      gap: 16,
      coupleGap: 40,
      familyGap: 60,
    });
    expect(metricsFor("left")).toEqual({
      cardCross: 44,
      gap: 16,
      coupleGap: 44,
      familyGap: 80,
    });
  });
});

describe("markerSide", () => {
  it("maps the free side to a screen side", () => {
    expect(markerSide(1, "up", "he")).toBe("right");
    expect(markerSide(1, "up", "en")).toBe("left");
    expect(markerSide(-1, "down", "he")).toBe("left");
  });

  it("sideways, keeps it on top whichever side is free", () => {
    for (const dir of [1, -1] as const) {
      expect(markerSide(dir, "left", "he")).toBe("top");
      expect(markerSide(dir, "right", "en")).toBe("top");
    }
  });
});

describe("ancestorSide", () => {
  it("ancestorSide follows the generations", () => {
    for (const locale of ["he", "en"] as const) {
      expect(ancestorSide("left", locale)).toBe("left");
      expect(ancestorSide("right", locale)).toBe("right");
      expect(ancestorSide("up", locale)).toBe("top");
      expect(ancestorSide("down", locale)).toBe("bottom");
    }
    for (const o of ORIENTS) {
      const a = toScreen(0, -1, o, "he");
      const side = ancestorSide(o, "he");
      if (side === "left") expect(a.x).toBeLessThan(0);
      if (side === "right") expect(a.x).toBeGreaterThan(0);
      if (side === "top") expect(a.y).toBeLessThan(0);
      if (side === "bottom") expect(a.y).toBeGreaterThan(0);
    }
  });
});

describe("no overlap on screen", () => {
  const data = demo as unknown as FamilyData;
  const graph = buildTreeGraph(data, buildIndexes(data));
  it("never overlaps cards on screen in any orientation or locale", () => {
    const allU = Object.keys(graph.unions);
    const allP = Object.keys(graph.people);
    for (const focus of ["maya", "zvi"]) {
      for (const [open, om] of [
        [[], []],
        [allU, allP],
      ] as const) {
        for (const o of ORIENTS) {
          for (const locale of ["he", "en"] as const) {
            const items = layoutTree(
              graph,
              { focus, open: new Set(open), openMarriages: new Set(om) },
              metricsFor(o),
            ).filter((i) => i.kind === "person");
            const pts = items.map((i) => toScreen(i.x, i.g, o, locale));
            const bad: string[] = [];
            for (let i = 0; i < pts.length; i++)
              for (let j = i + 1; j < pts.length; j++)
                if (
                  Math.abs(pts[i]!.x - pts[j]!.x) < CARD.w &&
                  Math.abs(pts[i]!.y - pts[j]!.y) < CARD.h
                )
                  bad.push(`${items[i]!.key}|${items[j]!.key}`);
            expect(bad, `${focus} ${o} ${locale} open=${open.length}`).toEqual(
              [],
            );
          }
        }
      }
    }
  });
});

describe("TREE_ORIENTATION", () => {
  it("puts the ancestors on the left, in both languages", () => {
    expect(TREE_ORIENTATION).toBe("left");
  });
});
