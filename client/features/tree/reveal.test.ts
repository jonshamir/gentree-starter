import { describe, expect, it } from "vitest";
import { buildIndexes } from "@shared/family/indexes";
import type { FamilyData, Id } from "@shared/family/types";
import demo from "@shared/family/testdata/karmi.json";
import { buildTreeGraph } from "./graph";
import { layoutTree, type Metrics, type TreeIntents } from "./layout";
import { revealIntents, revealNearest } from "./reveal";
import { makeFamily } from "./testFamily";

const V: Metrics = { cardCross: 180, gap: 16, coupleGap: 40, familyGap: 60 };
const build = (data: FamilyData) => buildTreeGraph(data, buildIndexes(data));
const intents = (
  focus: Id,
  open: Id[] = [],
  openMarriages: Id[] = [],
  toggled: Id[] = [],
): TreeIntents => ({
  focus,
  open: new Set(open),
  openMarriages: new Set(openMarriages),
  toggledAncestors: new Set(toggled),
});
const shows = (g: ReturnType<typeof build>, i: TreeIntents, id: Id) =>
  layoutTree(g, i, V).some((it) => it.kind === "person" && it.id === id);

// f's family: siblings, two marriages, a grandfather's second marriage, a
// grandchild.
const g = build(
  makeFamily({
    root: "k1", // not the focus: a spouse's family starts closed
    people: {
      f: { sex: "M", born: 1980 },
      w: { sex: "F", born: 1982 },
      ex: { sex: "F", born: 1979 },
      k1: { sex: "M", born: 2006 },
      k2: { sex: "F", born: 2008 },
      h1: { sex: "F", born: 2001 },
      k1s: { sex: "F", born: 2007 },
      gk1: { sex: "M", born: 2030 },
      s1: { sex: "F", born: 1978 },
      dad: { sex: "M", born: 1950 },
      mom: { sex: "F", born: 1952 },
      aunt: { sex: "F", born: 1955 },
      gd: { sex: "M", born: 1920 },
      gm: { sex: "F", born: 1922 },
      md: { sex: "M", born: 1921 },
      mm: { sex: "F", born: 1925 },
      md2: { sex: "F", born: 1930 },
      hh: { sex: "M", born: 1962 },
      wd: { sex: "M", born: 1950 },
      wm: { sex: "F", born: 1953 },
    },
    unions: {
      u_fex: { partners: ["f", "ex"], kids: ["h1"], married: 2000 },
      u_fw: { partners: ["f", "w"], kids: ["k1", "k2"], married: 2005 },
      u_k1: { partners: ["k1", "k1s"], kids: ["gk1"], married: 2028 },
      u_p: { partners: ["dad", "mom"], kids: ["s1", "f"] },
      u_dp: { partners: ["gd", "gm"], kids: ["dad", "aunt"] },
      u_mp: { partners: ["md", "mm"], kids: ["mom"], married: 1945 },
      u_md2: { partners: ["md", "md2"], kids: ["hh"], married: 1960 },
      u_w: { partners: ["wd", "wm"], kids: ["w"] },
    },
  }),
);

describe("revealIntents", () => {
  it("changes nothing for someone already shown", () => {
    const i = intents("f");
    expect(revealIntents(g, i, V, "dad")).toBe(i);
  });

  it("opens the parents' union for a hidden sibling or aunt", () => {
    const s1 = revealIntents(g, intents("f"), V, "s1")!;
    expect([...s1.open]).toEqual(["u_p"]);
    expect(shows(g, s1, "s1")).toBe(true);
    const aunt = revealIntents(g, intents("f"), V, "aunt")!;
    expect([...aunt.open]).toEqual(["u_dp"]);
  });

  it("opens each union down to a grandchild, keeping the focus", () => {
    const r = revealIntents(g, intents("f"), V, "gk1")!;
    expect(r.focus).toBe("f");
    expect([...r.open].sort()).toEqual(["u_fw", "u_k1"]);
    // Only the marriage on the way: not f's other one.
    expect([...r.openMarriages]).toEqual(["k1"]);
    expect(shows(g, r, "gk1")).toBe(true);
  });

  it("shows another marriage when the way runs through it", () => {
    const hh = revealIntents(g, intents("f"), V, "hh")!;
    expect(shows(g, hh, "hh")).toBe(true);
    expect([...hh.openMarriages]).toEqual(["md"]);
    const h1 = revealIntents(g, intents("f"), V, "h1")!;
    expect(shows(g, h1, "h1")).toBe(true);
  });

  it("keeps what was already open", () => {
    const r = revealIntents(g, intents("f", ["u_dp"]), V, "s1")!;
    expect([...r.open].sort()).toEqual(["u_dp", "u_p"]);
  });

  it("is null for someone not in the family", () => {
    expect(revealIntents(g, intents("f"), V, "nobody")).toBeNull();
  });

  it("reveals the focus's spouse's parents by opening the spouse's toggle", () => {
    const r = revealIntents(g, intents("f"), V, "wd")!;
    expect([...r.toggledAncestors!]).toEqual(["w"]);
    expect(r.focus).toBe("f");
    expect(shows(g, r, "wd")).toBe(true);
    expect(revealNearest(g, intents("f"), V, "wd")?.id).toBe("wd");
    expect(revealNearest(g, intents("f"), V, "s1")?.id).toBe("s1");
    expect(revealNearest(g, intents("f"), V, "nobody")).toBeNull();
  });

  it("opens a closed person in the line", () => {
    const r = revealIntents(g, intents("f", [], [], ["dad"]), V, "gd")!;
    expect([...r.toggledAncestors!]).toEqual([]);
    expect(shows(g, r, "gd")).toBe(true);
  });

  it("opens nested toggles on the way", () => {
    const n = build(
      makeFamily({
        root: "ws", // not the focus: a spouse's family starts closed
        people: {
          f: { sex: "M" },
          w: { sex: "F" },
          ws: { sex: "M" },
          wd: { sex: "M" },
          wm: { sex: "F" },
          wgd: { sex: "M" },
          wgm: { sex: "F" },
        },
        unions: {
          u_fw: { partners: ["f", "w"] },
          u_w: { partners: ["wd", "wm"], kids: ["w", "ws"] },
          u_wd: { partners: ["wgd", "wgm"], kids: ["wd"] },
        },
      }),
    );
    const r = revealIntents(n, intents("f", [], [], ["w", "wd"]), V, "wgd")!;
    expect([...r.toggledAncestors!]).toEqual(["w"]);
    expect(shows(n, r, "wgd")).toBe(true);
    const fromClosed = revealIntents(n, intents("f"), V, "wgd")!;
    expect([...fromClosed.toggledAncestors!]).toEqual(["w"]);
    // A spouse's sibling: the toggle and the parents' union.
    const ws = revealIntents(n, intents("f"), V, "ws")!;
    expect([...ws.toggledAncestors!]).toEqual(["w"]);
    expect([...ws.open]).toEqual(["u_w"]);
    expect(shows(n, ws, "ws")).toBe(true);
  });

  it("opens only the toggles on the way", () => {
    const r = revealIntents(g, intents("f", [], [], ["dad", "mom"]), V, "mm")!;
    expect([...r.toggledAncestors!]).toEqual(["dad"]);
    expect(shows(g, r, "mm")).toBe(true);
  });

  it("reopens the root's spouse's family, which starts open", () => {
    const rg = build(demo as unknown as FamilyData);
    const sp = "itamar";
    const parent = rg.unions[rg.parentUnion[sp]!]!.a!;
    expect(rg.root).toBe("maya");
    const open = revealIntents(rg, intents("maya"), V, parent)!;
    expect([...open.toggledAncestors!]).toEqual([]);
    const r = revealIntents(rg, intents("maya", [], [], [sp]), V, parent)!;
    expect([...r.toggledAncestors!]).toEqual([]);
    expect(shows(rg, r, parent)).toBe(true);
  });

  it("stays quick with many toggles closed", () => {
    const rg = build(demo as unknown as FamilyData);
    // Close every great-grandparent of the root's and Itamar's toggle stays shut.
    const up = (id: Id) => {
      const pu = rg.parentUnion[id];
      const u = pu ? rg.unions[pu] : undefined;
      return u ? [u.a, u.b].filter((x): x is Id => x !== null) : [];
    };
    const closed = up(rg.root).flatMap(up).flatMap(up);
    expect(closed.length).toBeGreaterThanOrEqual(6);
    const t0 = performance.now();
    revealNearest(rg, intents(rg.root, [], [], closed), V, "clara_f");
    revealIntents(rg, intents(rg.root, [], [], closed), V, "nobody");
    expect(performance.now() - t0).toBeLessThan(1500);
  });

  it("leaves toggles alone when they aren't needed", () => {
    const r = revealIntents(g, intents("f", [], [], ["w"]), V, "s1")!;
    expect([...r.toggledAncestors!]).toEqual(["w"]);
    expect([...r.open]).toEqual(["u_p"]);
  });

  it("reveals everyone linked to the family's root, or a relative", () => {
    const rg = build(demo as unknown as FamilyData);
    // Everyone joined to the root by parents, spouses and children.
    const linked = new Set<Id>([rg.root]);
    for (const queue = [rg.root]; queue.length;) {
      const x = queue.shift()!;
      const pu = rg.parentUnion[x];
      const near = [
        ...(pu ? [rg.unions[pu]!.a, rg.unions[pu]!.b] : []),
        ...(rg.unionsOf[x] ?? []).flatMap((u) => [
          rg.unions[u]!.a,
          rg.unions[u]!.b,
          ...rg.unions[u]!.kids,
        ]),
      ];
      for (const p of near)
        if (p && !linked.has(p)) {
          linked.add(p);
          queue.push(p);
        }
    }
    const start = intents(rg.root);
    const indirect: Id[] = [];
    for (const id of Object.keys(rg.people)) {
      const r = revealNearest(rg, start, V, id);
      if (!linked.has(id)) {
        expect(r, id).toBeNull();
        continue;
      }
      expect(r, id).not.toBeNull();
      expect(shows(rg, r!.intents, r!.id), id).toBe(true);
      expect(r!.intents.focus).toBe(rg.root);
      if (r!.id !== id) indirect.push(id);
    }
    // Only a spouse's own family (parents and siblings) and other spouses
    // can't be drawn: the tree goes to the spouse instead.
    expect(indirect.sort()).toEqual(["ruhama_t", "yoel_t"]);
  });
});
