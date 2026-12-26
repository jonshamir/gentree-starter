import { describe, expect, it } from "vitest";
import { buildIndexes } from "@shared/family/indexes";
import type { FamilyData, Id } from "@shared/family/types";
import demo from "@shared/family/testdata/karmi.json";
import { buildTreeGraph } from "./graph";
import {
  intentsFrom,
  togglesFrom,
  withChildrenOf,
  type Toggles,
} from "./intents";
import { layoutTree, type LayoutItem, type PersonItem } from "./layout";
import { TREE_ORIENTATION, metricsFor } from "./orient";
import { makeFamily } from "./testFamily";

const M = metricsFor(TREE_ORIENTATION);
const NONE: Toggles = {
  toggledUnions: [],
  toggledMarriages: [],
  toggledAncestors: [],
};

// f has two marriages; his child k is married with a child, and his wife w
// has a child from another marriage.
const data = makeFamily({
  root: "gk",
  people: {
    f: { sex: "M", born: 1950 },
    ex: { sex: "F", born: 1951 },
    w: { sex: "F", born: 1955 },
    wx: { sex: "M", born: 1950 },
    h: { sex: "F", born: 1972 },
    k: { sex: "M", born: 1980 },
    ws: { sex: "M", born: 1975 },
    ks: { sex: "F", born: 1981 },
    gk: { sex: "M", born: 2010 },
  },
  unions: {
    u_ex: { partners: ["f", "ex"], kids: ["h"], married: 1970 },
    u_wx: { partners: ["w", "wx"], kids: ["ws"], married: 1974 },
    u_w: { partners: ["f", "w"], kids: ["k"], married: 1979 },
    u_k: { partners: ["k", "ks"], kids: ["gk"], married: 2005 },
  },
});
const g = buildTreeGraph(data, buildIndexes(data));
const ids = (items: LayoutItem[]) =>
  items
    .flatMap((it) => (it.kind === "person" ? [it.id] : []))
    .sort()
    .join(" ");
const card = (items: LayoutItem[], id: Id) =>
  items.find((it): it is PersonItem => it.key === `p:${id}`)!;

describe("what a new focus opens", () => {
  it("shows every spouse and child of the focus, and no grandchildren", () => {
    expect(ids(layoutTree(g, intentsFrom(g, "f", NONE), M))).toBe("ex f h k w");
  });

  it("a toggle closes what started open", () => {
    const at = (t: Partial<Toggles>) =>
      ids(layoutTree(g, intentsFrom(g, "f", { ...NONE, ...t }), M));
    expect(at({ toggledUnions: ["u_w"] })).toBe("ex f h w");
    expect(at({ toggledMarriages: ["f"] })).toBe("f k w");
  });

  it("togglesFrom undoes intentsFrom", () => {
    const t = {
      toggledUnions: ["u_w", "u_k"],
      toggledMarriages: ["f", "k"],
      toggledAncestors: ["w"],
    };
    const back = togglesFrom(g, intentsFrom(g, "f", t));
    expect(back.toggledUnions.sort()).toEqual(["u_k", "u_w"]);
    expect(back.toggledMarriages.sort()).toEqual(["f", "k"]);
    expect(back.toggledAncestors).toEqual(["w"]);
  });
});

describe("hidden children", () => {
  it("counts the ones no drawn marriage has a badge for", () => {
    const items = layoutTree(g, intentsFrom(g, "f", NONE), M);
    expect(card(items, "k").hiddenKids).toBe(1);
    expect(card(items, "w").hiddenKids).toBe(1); // her other marriage
    expect(card(items, "f").hiddenKids).toBe(0);
    const closed = intentsFrom(g, "f", { ...NONE, toggledMarriages: ["f"] });
    expect(card(layoutTree(g, closed, M), "f").hiddenKids).toBe(1);
  });

  it("opens a child's whole family at once", () => {
    const next = withChildrenOf(g, intentsFrom(g, "f", NONE), "k");
    const items = layoutTree(g, next, M);
    expect(ids(items)).toBe("ex f gk h k ks w");
    expect(card(items, "k").hiddenKids).toBe(0);
  });

  it("in the demo family, everyone's children show or can be opened", () => {
    const rg = buildTreeGraph(
      demo as unknown as FamilyData,
      buildIndexes(demo as unknown as FamilyData),
    );
    for (const focus of Object.keys(rg.people)) {
      const items = layoutTree(rg, intentsFrom(rg, focus, NONE), M);
      const cards = new Set(
        items.flatMap((it) => (it.kind === "person" ? [it.id] : [])),
      );
      const unions = new Map(
        items.flatMap((it) =>
          it.kind === "union" && !it.ghost ? [[it.id, it] as const] : [],
        ),
      );
      for (const uid of rg.unionsOf[focus] ?? []) {
        const u = rg.unions[uid]!;
        for (const p of [u.a, u.b, ...u.kids])
          if (p !== null) expect(cards.has(p), `${focus}: ${p}`).toBe(true);
      }
      for (const it of items) {
        if (it.kind !== "person" || it.ghost) continue;
        for (const uid of rg.unionsOf[it.id] ?? []) {
          if (rg.unions[uid]!.kids.every((k) => cards.has(k))) continue;
          expect(
            it.hiddenKids > 0 || (unions.get(uid)?.count ?? 0) > 0,
            `${focus}: ${it.id} ${uid}`,
          ).toBe(true);
        }
      }
      // Nobody is on top of anybody.
      const rows = new Map<number, number[]>();
      for (const it of items)
        if (it.kind === "person")
          rows.set(it.g, [...(rows.get(it.g) ?? []), it.x]);
      for (const xs of rows.values()) {
        xs.sort((a, b) => a - b);
        for (let i = 1; i < xs.length; i++)
          expect(xs[i]! - xs[i - 1]!, focus).toBeGreaterThanOrEqual(
            M.cardCross - 1e-6,
          );
      }
    }
  });
});
