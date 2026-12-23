import { describe, expect, it } from "vitest";
import { buildIndexes } from "@shared/family/indexes";
import type { FamilyData } from "@shared/family/types";
import demo from "@shared/family/testdata/karmi.json";
import { buildTreeGraph } from "./graph";
import { layoutTree } from "./layout";
import { COL, metricsFor, toScreen } from "./orient";
import { SCALE } from "./camera";
import {
  CARD_WORLD,
  LEVELS,
  badgeFor,
  cardSize,
  exitScale,
  levelFor,
  levelStyle,
  shrinkFor,
  type Level,
} from "./zoomLevels";

const ALL: Level[] = [1, 2, 3, 4];

/** Every zoom from the least to the most, in small steps. */
const SCALES = Array.from(
  { length: Math.round((SCALE.max - SCALE.min) / 0.01) + 1 },
  (_, i) => SCALE.min + i * 0.01,
);

describe("levelFor", () => {
  it("picks the highest level whose threshold is reached", () => {
    expect(levelFor(0.4)).toBe(1);
    expect(levelFor(0.3)).toBe(1);
    expect(levelFor(0.49)).toBe(1);
    expect(levelFor(0.5)).toBe(2);
    expect(levelFor(0.59)).toBe(2);
    expect(levelFor(0.6)).toBe(3);
    expect(levelFor(0.69)).toBe(3);
    expect(levelFor(0.7)).toBe(4);
    expect(levelFor(1.5)).toBe(4);
  });
  it("holds the previous level until the exit scale", () => {
    expect(levelFor(0.58, 3)).toBe(3);
    expect(levelFor(0.56, 3)).toBe(2);
    expect(levelFor(0.67, 4)).toBe(4);
    expect(levelFor(0.66, 4)).toBe(3);
    expect(levelFor(0.3, 4)).toBe(1);
    expect(levelFor(0.48, 2)).toBe(2);
    expect(levelFor(0.47, 2)).toBe(1);
  });
});

describe("exitScale", () => {
  it("level 1 never exits", () => {
    expect(exitScale(1)).toBe(SCALE.min);
  });
});

describe("cardSize", () => {
  it("follows the zoom, in whole even pixels", () => {
    expect(cardSize(1)).toEqual(CARD_WORLD);
    expect(cardSize(0.5)).toEqual({ w: 90, h: 24 });
    for (const s of SCALES) {
      const { w, h } = cardSize(s);
      expect(w % 2, `w at ${s}`).toBe(0);
      expect(h % 2, `h at ${s}`).toBe(0);
      expect(Math.abs(w - CARD_WORLD.w * s), `w at ${s}`).toBeLessThanOrEqual(
        1,
      );
    }
  });
  it("never shrinks as the zoom grows", () => {
    for (let i = 1; i < SCALES.length; i++) {
      const a = cardSize(SCALES[i - 1]!);
      const b = cardSize(SCALES[i]!);
      expect(b.w).toBeGreaterThanOrEqual(a.w);
      expect(b.h).toBeGreaterThanOrEqual(a.h);
    }
  });
});

// The app lays the tree out sideways only (TREE_ORIENTATION): the cards are
// sized for that, and are too wide for the vertical layout's slots.
const SIDEWAYS = ["left", "right"] as const;

describe("slots", () => {
  it("every card fits its slot at every zoom", () => {
    for (const s of SCALES) {
      const box = cardSize(s);
      expect(box.h, `h at ${s}`).toBeLessThanOrEqual((44 + 16) * s);
      // Room between generations for the lines: 10px at the least zoom.
      expect(box.w, `w at ${s}`).toBeLessThanOrEqual(COL * s - 10);
    }
  });
  it("every level's lines fit the card, down to its exit scale", () => {
    for (const l of ALL)
      expect(cardSize(exitScale(l)).h, `level ${l}`).toBeGreaterThanOrEqual(
        LEVELS[l].content * shrinkFor(exitScale(l)),
      );
  });
  it("badges fit between partners", () => {
    for (const l of ALL) {
      for (const o of SIDEWAYS) {
        const m = metricsFor(o);
        const s = exitScale(l);
        const free = (m.cardCross + m.coupleGap) * s - cardSize(s).h;
        const b = badgeFor(l, o);
        const shrink = shrinkFor(s);
        expect(b.full, `${l} ${o}`).toBe(l >= 4);
        if (b.full) expect(free).toBeGreaterThanOrEqual(26);
        else if (shrink < 1) {
          // Shrunk with the text, it still fits, if snugly.
          expect(b.size * shrink).toBeLessThanOrEqual(free);
        } else {
          expect(b.size).toBeLessThanOrEqual(free - 2);
          expect(b.size).toBeGreaterThanOrEqual(6);
          // Even, so centring it on a whole pixel keeps it on whole pixels.
          expect(b.size % 2, `${l} ${o} size ${b.size}`).toBe(0);
        }
      }
    }
  });
});

describe("levelStyle", () => {
  it("gives the badge's size and style for a level", () => {
    expect(levelStyle(4, "left")).toEqual({
      "--badge": "22px",
      "data-badge": "full",
    });
  });
  it("makes the badge compact when zoomed out", () => {
    expect(levelStyle(1, "left")["data-badge"]).toBe("compact");
    expect(levelStyle(1, "left")["--badge"]).toBe(
      `${badgeFor(1, "left").size}px`,
    );
  });
});

type Rect = { x0: number; x1: number; y0: number; y1: number; k: string };

describe("whole family", () => {
  it("screen boxes never overlap, at each level's exit scale and the closest zoom", () => {
    const data = demo as unknown as FamilyData;
    const graph = buildTreeGraph(data, buildIndexes(data));
    const allU = Object.keys(graph.unions);
    const checks: [Level, number][] = [
      ...ALL.map((l) => [l, exitScale(l)] as [Level, number]),
      [4, SCALE.max],
    ];
    for (const focus of Object.keys(graph.people)) {
      for (const open of [[], allU]) {
        for (const o of SIDEWAYS) {
          const items = layoutTree(
            graph,
            {
              focus,
              open: new Set(open),
              openMarriages: new Set(
                open.length ? Object.keys(graph.people) : [],
              ),
            },
            metricsFor(o),
          );
          for (const [l, s] of checks) {
            const card = cardSize(s);
            const rects: Rect[] = items.map((it) => {
              const p = toScreen(it.x, it.g, o, "he");
              let w: number;
              let h: number;
              if (it.kind === "person") {
                w = card.w;
                h = card.h;
              } else {
                w = h =
                  it.count > 0 && !it.ghost
                    ? badgeFor(l, o).size * shrinkFor(s)
                    : 0;
              }
              return {
                x0: p.x * s - w / 2,
                x1: p.x * s + w / 2,
                y0: p.y * s - h / 2,
                y1: p.y * s + h / 2,
                k: it.key,
              };
            });
            rects.sort((a, b) => a.x0 - b.x0);
            for (let i = 0; i < rects.length; i++) {
              const a = rects[i]!;
              for (let j = i + 1; j < rects.length; j++) {
                const b = rects[j]!;
                if (b.x0 >= a.x1) break;
                if (b.y0 < a.y1 && a.y0 < b.y1)
                  expect.fail(
                    `${focus} ${o} scale ${s} open ${open.length}: ${a.k} overlaps ${b.k}`,
                  );
              }
            }
          }
        }
      }
    }
  });
});
