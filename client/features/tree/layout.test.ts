import { describe, expect, it } from "vitest";
import { buildIndexes } from "@shared/family/indexes";
import type { FamilyData, Id } from "@shared/family/types";
import demo from "@shared/family/testdata/karmi.json";
import { connectorsOf } from "./connectors";
import {
  ancestorCount,
  buildTreeGraph,
  mainSpouseOf,
  type TreeGraph,
} from "./graph";
import {
  BADGE,
  countPeople,
  layoutTree,
  type LayoutItem,
  type Metrics,
  type PersonItem,
  type TreeIntents,
  type UnionItem,
} from "./layout";
import { makeFamily } from "./testFamily";

const V: Metrics = { cardCross: 180, gap: 16, coupleGap: 40, familyGap: 60 };
const S: Metrics = { cardCross: 44, gap: 16, coupleGap: 44, familyGap: 48 };

const build = (data: FamilyData) => buildTreeGraph(data, buildIndexes(data));

const intents = (
  focus: Id,
  open: Iterable<Id> = [],
  openMarriages: Iterable<Id> = [],
  toggled: Iterable<Id> = [],
): TreeIntents => ({
  focus,
  open: new Set(open),
  openMarriages: new Set(openMarriages),
  toggledAncestors: new Set(toggled),
});

/** Every pair of items on the same generation that overlap, as "keyA|keyB". */
function overlaps(items: LayoutItem[], m: Metrics): string[] {
  const out: string[] = [];
  const byG = new Map<number, LayoutItem[]>();
  for (const it of items) byG.set(it.g, [...(byG.get(it.g) ?? []), it]);
  for (const row of byG.values()) {
    for (let i = 0; i < row.length; i++) {
      for (let j = i + 1; j < row.length; j++) {
        const p = row[i]!;
        const q = row[j]!;
        const dx = Math.abs(p.x - q.x);
        const bothPeople = p.kind === "person" && q.kind === "person";
        const mixed = p.kind !== q.kind;
        if (
          (bothPeople && dx < m.cardCross) ||
          (mixed && dx < m.cardCross / 2 + BADGE / 2)
        )
          out.push(`${p.key}|${q.key}`);
      }
    }
  }
  return out;
}

/**
 * Open unions whose children, in their own row, have someone else's card
 * between them. Only the union's own family may be there: its children, and
 * the spouses and badges that hang from them.
 */
function splitFamilies(items: LayoutItem[]): string[] {
  const byK = new Map(items.map((i) => [i.key, i] as const));
  const out: string[] = [];
  for (const u of items) {
    if (u.kind !== "union" || !u.open) continue;
    const xs = u.childKeys
      .map((k) => byK.get(k)!)
      .filter((k) => k.g === u.g + 1)
      .map((k) => k.x);
    if (xs.length < 2) continue;
    const lo = Math.min(...xs);
    const hi = Math.max(...xs);
    const ours = new Set([u.key, ...u.childKeys]);
    for (const it of items)
      if (
        it.kind === "person" &&
        it.g === u.g + 1 &&
        it.x > lo &&
        it.x < hi &&
        !ours.has(it.origin ?? "")
      )
        out.push(`${u.key} split by ${it.key}`);
  }
  return out;
}

/** The focus's direct ancestors, breadth-first along parentUnion. */
function ancestorsOf(graph: TreeGraph, id: Id): Set<Id> {
  const seen = new Set<Id>();
  const queue: Id[] = [id];
  while (queue.length) {
    const cur = queue.shift()!;
    const uid = Object.hasOwn(graph.parentUnion, cur)
      ? graph.parentUnion[cur]
      : null;
    const u =
      uid && Object.hasOwn(graph.unions, uid) ? graph.unions[uid] : null;
    if (!u) continue;
    for (const p of [u.a, u.b]) {
      if (p && !seen.has(p)) {
        seen.add(p);
        queue.push(p);
      }
    }
  }
  return seen;
}

const people = (items: LayoutItem[]) =>
  items.filter((i): i is PersonItem => i.kind === "person");
const unions = (items: LayoutItem[]) =>
  items.filter((i): i is UnionItem => i.kind === "union");
const real_ = (items: LayoutItem[]) => people(items).filter((p) => !p.ghost);
const byKey = (items: LayoutItem[], key: string) => {
  const it = items.find((i) => i.key === key);
  if (!it) throw new Error(`no item ${key}`);
  return it;
};

function expectSane(items: LayoutItem[], m: Metrics, label = "") {
  const keys = items.map((i) => i.key);
  expect(new Set(keys).size, `${label} unique keys`).toBe(keys.length);
  for (const it of items) {
    expect(Number.isFinite(it.x), `${label} ${it.key}.x`).toBe(true);
    expect(Number.isFinite(it.g), `${label} ${it.key}.g`).toBe(true);
  }
  expect(overlaps(items, m), `${label} overlaps`).toEqual([]);
}

// f's family: a sibling group, two marriages of his own, a maternal grandfather
// with a second marriage, and grandchildren.
const hourglass = () =>
  build(
    makeFamily({
      root: "f",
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
        s2: { sex: "M", born: 1984 },
        dad: { sex: "M", born: 1950 },
        mom: { sex: "F", born: 1952 },
        aunt: { sex: "F", born: 1955 },
        gd: { sex: "M", born: 1920 },
        gm: { sex: "F", born: 1922 },
        md: { sex: "M", born: 1921 },
        mm: { sex: "F", born: 1925 },
        md2: { sex: "F", born: 1930 },
        hh: { sex: "M", born: 1962 },
      },
      unions: {
        u_fex: { partners: ["f", "ex"], kids: ["h1"], married: 2000 },
        u_fw: { partners: ["f", "w"], kids: ["k1", "k2"], married: 2005 },
        u_k1: { partners: ["k1", "k1s"], kids: ["gk1"], married: 2028 },
        u_p: { partners: ["dad", "mom"], kids: ["s1", "f", "s2"] },
        u_dp: { partners: ["gd", "gm"], kids: ["dad", "aunt"] },
        u_mp: { partners: ["md", "mm"], kids: ["mom"], married: 1945 },
        u_md2: { partners: ["md", "md2"], kids: ["hh"], married: 1960 },
      },
    }),
  );

describe("layoutTree", () => {
  it("shows the focus, spouse and every direct ancestor by default, nothing else", () => {
    const g = hourglass();
    const items = layoutTree(g, intents("f"), V);
    expect(
      real_(items)
        .map((p) => p.id)
        .sort(),
    ).toEqual(["dad", "f", "gd", "gm", "md", "mm", "mom", "w"]);
    expect(people(items).every((p) => !p.ghost)).toBe(true);
    expect(
      unions(items)
        .map((u) => u.id)
        .sort(),
    ).toEqual(["u_dp", "u_fw", "u_mp", "u_p"]);
    expectSane(items, V);
  });

  it("centres each parent union over the lineage child", () => {
    const g = hourglass();
    for (const m of [V, S]) {
      const items = layoutTree(g, intents("f", ["u_p", "u_dp"], ["md"]), m);
      for (const id of ["f", "dad", "mom"]) {
        const child = byKey(items, `p:${id}`);
        const pu = byKey(items, `u:${g.parentUnion[id]}`);
        expect(pu.x, id).toBe(child.x);
        expect(pu.g, id).toBe(child.g - 1);
      }
    }
  });

  it("counts hidden siblings on a closed parent union and shows them when open", () => {
    const g = hourglass();
    const closed = byKey(layoutTree(g, intents("f"), V), "u:u_p") as UnionItem;
    expect(closed.count).toBe(2);
    expect(closed.open).toBe(false);
    expect(closed.childKeys).toEqual(["p:f"]);

    const items = layoutTree(g, intents("f", ["u_p"]), V);
    const open = byKey(items, "u:u_p") as UnionItem;
    expect(open.count).toBe(2);
    expect(open.open).toBe(true);
    expect([...open.childKeys].sort()).toEqual(["p:f", "p:s1", "p:s2"]);
    for (const s of ["s1", "s2"]) {
      const it = byKey(items, `p:${s}`);
      expect(it.g).toBe(0);
      expect(it.origin).toBe("u:u_p");
    }
    expectSane(items, V);
  });

  it("shows one union for an ancestor with two marriages and a marker for the other", () => {
    const g = hourglass();
    const closed = layoutTree(g, intents("f"), V);
    const md = byKey(closed, "p:md") as PersonItem;
    expect(md.more).toBe(1);
    expect(md.moreOpen).toBe(false);
    expect(closed.some((i) => i.id === "md2" || i.id === "u_md2")).toBe(false);

    const opened = layoutTree(g, intents("f", [], ["md"]), V);
    const md1 = byKey(opened, "p:md") as PersonItem;
    const md2 = byKey(opened, "p:md2");
    const u2 = byKey(opened, "u:u_md2") as UnionItem;
    expect(md1.moreOpen).toBe(true);
    expect((md2.x - md1.x) * md1.dir).toBeGreaterThan(0);
    expect(md2.g).toBe(md1.g);
    expect(u2.bus).toBe(0.38);
    expect(u2.count).toBe(1);
    expect(u2.open).toBe(false);
    expect([...u2.partnerKeys].sort()).toEqual(["p:md", "p:md2"]);
    expectSane(opened, V);

    const both = layoutTree(g, intents("f", ["u_md2"], ["md"]), V);
    const u3 = byKey(both, "u:u_md2") as UnionItem;
    expect(u3.open).toBe(true);
    expect(u3.childKeys).toEqual(["p:hh"]);
    expect(byKey(both, "p:hh").g).toBe(md1.g + 1);
    expectSane(both, V);
  });

  it("draws the focus's latest union by default, with children hanging from their own union", () => {
    const g = hourglass();
    const items = layoutTree(g, intents("f"), V);
    const f = byKey(items, "p:f") as PersonItem;
    expect(f.more).toBe(1);
    expect(byKey(items, "p:w").x).not.toBe(f.x);
    expect(items.some((i) => i.id === "ex" || i.id === "u_fex")).toBe(false);
    expect((byKey(items, "u:u_fw") as UnionItem).count).toBe(2);

    const all = layoutTree(
      g,
      intents("f", ["u_fw", "u_fex", "u_k1"], ["f", "k1"]),
      V,
    );
    const fw = byKey(all, "u:u_fw") as UnionItem;
    const fex = byKey(all, "u:u_fex") as UnionItem;
    const k1 = byKey(all, "u:u_k1") as UnionItem;
    expect([...fw.childKeys].sort()).toEqual(["p:k1", "p:k2"]);
    expect(fex.childKeys).toEqual(["p:h1"]);
    expect(k1.childKeys).toEqual(["p:gk1"]);
    expect(byKey(all, "p:k1").origin).toBe("u:u_fw");
    expect(byKey(all, "p:h1").origin).toBe("u:u_fex");
    expect(byKey(all, "p:gk1").g).toBe(2);
    // The eldest child sits on the paternal (+) side.
    expect(byKey(all, "p:k1").x).toBeGreaterThan(byKey(all, "p:k2").x);
    expectSane(all, V);
  });

  it("handles a union with one known partner", () => {
    for (const sex of ["F", "M"] as const) {
      const g = build(
        makeFamily({
          root: "c",
          people: {
            c: { sex: "M", born: 1990 },
            sib: { born: 1988 },
            lone: { sex, born: 1960 },
            gp: { sex: "M", born: 1930 },
            gq: { sex: "F", born: 1932 },
          },
          unions: {
            up: { partners: ["lone"], kids: ["sib", "c"] },
            ug: { partners: ["gp", "gq"], kids: ["lone"] },
          },
        }),
      );
      for (const m of [V, S]) {
        for (const st of [intents("c"), intents("c", ["up", "ug"])]) {
          const items = layoutTree(g, st, m);
          expectSane(items, m, sex);
          const lone = byKey(items, "p:lone");
          const up = byKey(items, "u:up") as UnionItem;
          expect(Math.sign(lone.x), sex).toBe(sex === "F" ? -1 : 1);
          expect(up.x).toBe(0);
          expect(up.partnerKeys).toEqual(["p:lone"]);
        }
      }
    }
  });

  it("draws a repeated ancestor once and a ghost elsewhere", () => {
    // z's parents are first cousins: a1 and b1 are brothers, sons of g1 and g2.
    const g = build(
      makeFamily({
        root: "z",
        people: {
          z: { sex: "M", born: 2000 },
          zf: { sex: "M", born: 1970 },
          zm: { sex: "F", born: 1972 },
          a1: { sex: "M", born: 1940 },
          a2: { sex: "F", born: 1942 },
          b1: { sex: "M", born: 1944 },
          b2: { sex: "F", born: 1945 },
          g1: { sex: "M", born: 1910 },
          g2: { sex: "F", born: 1912 },
          gg: { sex: "M", born: 1880 },
        },
        unions: {
          u_z: { partners: ["zf", "zm"], kids: ["z"] },
          u_a: { partners: ["a1", "a2"], kids: ["zf"] },
          u_b: { partners: ["b1", "b2"], kids: ["zm"] },
          u_g: { partners: ["g1", "g2"], kids: ["a1", "b1"] },
          u_gg: { partners: ["gg"], kids: ["g1"] },
        },
      }),
    );
    for (const st of [
      intents("z"),
      intents("z", Object.keys(g.unions), Object.keys(g.people)),
    ]) {
      const items = layoutTree(g, st, V);
      expectSane(items, V);
      for (const id of ["g1", "g2"]) {
        const mine = people(items).filter((p) => p.id === id);
        expect(
          mine.filter((p) => !p.ghost),
          id,
        ).toHaveLength(1);
        expect(mine.filter((p) => p.ghost).length, id).toBeGreaterThanOrEqual(
          1,
        );
        if (st.open.size === 0) expect(mine, id).toHaveLength(2);
      }
      expect(
        people(items).filter((p) => p.id === "gg" && !p.ghost),
      ).toHaveLength(1);
      const ghostUnions = unions(items).filter((u) => u.ghost);
      expect(ghostUnions.map((u) => u.id)).toEqual(["u_g"]);
      expect(ghostUnions[0]!.key).toBe("ug:u_g@1");
      expect(ghostUnions[0]!.count).toBe(0);
      for (const k of ghostUnions[0]!.partnerKeys)
        expect(k.startsWith("g:"), k).toBe(true);
      // Nothing hangs above a ghost.
      const ghostKeys = new Set(
        people(items)
          .filter((p) => p.ghost)
          .map((p) => p.key),
      );
      // A ghost never brings its own parent union: a union over a ghost child
      // is there for a real child (the ghost is that child's sibling).
      for (const u of unions(items)) {
        if (!u.childKeys.some((k) => ghostKeys.has(k))) continue;
        expect(st.open.size, u.key).toBeGreaterThan(0);
        expect(
          u.childKeys.some((k) => !ghostKeys.has(k)),
          u.key,
        ).toBe(true);
      }
      for (const it of items)
        expect(it.origin !== null && ghostKeys.has(it.origin), it.key).toBe(
          false,
        );
      const keys = [...ghostKeys].sort();
      expect(keys).toContain("g:g1@1");
      expect(keys).toContain("g:g2@1");
    }
  });

  it("hangs a cousin couple's facing siblings from one couple, with no ghosts", () => {
    // zf and zm are first cousins on their facing sides: zf's mother a2 and
    // zm's father b1 are sister and brother, with a third sibling c.
    const g = build(
      makeFamily({
        root: "z",
        people: {
          z: { sex: "M", born: 2000 },
          zf: { sex: "M", born: 1970 },
          zm: { sex: "F", born: 1972 },
          a1: { sex: "M", born: 1940 },
          a2: { sex: "F", born: 1942 },
          b1: { sex: "M", born: 1944 },
          b2: { sex: "F", born: 1945 },
          c: { sex: "F", born: 1946 },
          g1: { sex: "M", born: 1910 },
          g2: { sex: "F", born: 1912 },
          gg: { sex: "M", born: 1880 },
        },
        unions: {
          u_z: { partners: ["zf", "zm"], kids: ["z"] },
          u_a: { partners: ["a1", "a2"], kids: ["zf"] },
          u_b: { partners: ["b1", "b2"], kids: ["zm"] },
          u_g: { partners: ["g1", "g2"], kids: ["a2", "b1", "c"] },
          u_gg: { partners: ["gg"], kids: ["g1"] },
        },
      }),
    );
    for (const m of [V, S]) {
      for (const open of [false, true]) {
        const st = open
          ? intents("z", Object.keys(g.unions), Object.keys(g.people))
          : intents("z");
        const items = layoutTree(g, st, m);
        expectSane(items, m);
        expect(items.filter((i) => i.ghost).map((i) => i.key)).toEqual([]);
        for (const id of ["g1", "g2", "gg", "a2", "b1"])
          expect(
            people(items).filter((p) => p.id === id),
            id,
          ).toHaveLength(1);
        const ug = byKey(items, "u:u_g") as UnionItem;
        expect(ug.childKeys).toContain("p:a2");
        expect(ug.childKeys).toContain("p:b1");
        expect(byKey(items, "p:b1").origin).toBe("u:u_g");
        // b1 is always drawn: only c is behind the badge.
        expect(ug.count).toBe(1);
        expect(ug.childKeys.includes("p:c")).toBe(open);
        expect(connectorsOf(items).map((c) => c.key)).toContain("u:u_g>p:b1");
        // Side by side in their generation: only their own siblings between.
        const a2 = byKey(items, "p:a2");
        const b1 = byKey(items, "p:b1");
        const [lo, hi] = [Math.min(a2.x, b1.x), Math.max(a2.x, b1.x)];
        const between = people(items).filter(
          (p) => p.g === a2.g && p.x > lo && p.x < hi,
        );
        for (const p of between) expect(ug.childKeys, p.key).toContain(p.key);
      }
    }
  });

  it("keeps unrelated people of one generation a family gap apart", () => {
    // f and w have three children: a and b are married with a child each, c
    // and d are single.
    const g = build(
      makeFamily({
        root: "f",
        people: {
          f: { sex: "M", born: 1950 },
          w: { sex: "F", born: 1952 },
          a: { sex: "M", born: 1975 },
          as: { sex: "F", born: 1976 },
          b: { sex: "M", born: 1978 },
          bs: { sex: "F", born: 1979 },
          c: { sex: "F", born: 1980 },
          d: { sex: "F", born: 1982 },
          ca: { sex: "M", born: 2000 },
          cb: { sex: "F", born: 2002 },
        },
        unions: {
          u_fw: { partners: ["f", "w"], kids: ["a", "b", "c", "d"] },
          u_a: { partners: ["a", "as"], kids: ["ca"] },
          u_b: { partners: ["b", "bs"], kids: ["cb"] },
        },
      }),
    );
    for (const m of [V, S]) {
      const items = layoutTree(
        g,
        intents("f", ["u_fw", "u_a", "u_b"], ["a", "b"]),
        m,
      );
      const x = (id: string) => byKey(items, `p:${id}`).x;
      const apart = (p: string, q: string) => Math.abs(x(p) - x(q));
      // Cousins, from different marriages.
      expect(apart("ca", "cb")).toBeGreaterThanOrEqual(
        m.cardCross + m.familyGap,
      );
      // Single siblings stay close.
      expect(apart("c", "d")).toBe(m.cardCross + m.gap);
      // A married sibling and the next one: the spouse between them is not
      // their blood, so the couple keeps the family gap from its neighbour.
      const row1 = people(items)
        .filter((p) => p.g === 1)
        .sort((p, q) => p.x - q.x);
      for (let i = 1; i < row1.length; i++) {
        const [p, q] = [row1[i - 1]!, row1[i]!];
        const sibs = ["a", "b", "c", "d"];
        if (!sibs.includes(p.id) || !sibs.includes(q.id)) {
          const couple =
            (p.id === "as" && q.id === "a") ||
            (p.id === "a" && q.id === "as") ||
            (p.id === "bs" && q.id === "b") ||
            (p.id === "b" && q.id === "bs");
          if (!couple)
            expect(q.x - p.x, `${p.id}|${q.id}`).toBeGreaterThanOrEqual(
              m.cardCross + m.familyGap,
            );
        }
      }
      expectSane(items, m);

      // The father's parents and the mother's parents.
      const up = layoutTree(hourglass(), intents("f"), m);
      const gm = byKey(up, "p:gm").x;
      const md = byKey(up, "p:md").x;
      expect(Math.abs(gm - md)).toBeGreaterThanOrEqual(
        m.cardCross + m.familyGap,
      );
    }
  });

  it("draws an aunt's and a sibling's families when their branches open", () => {
    const g = build(
      makeFamily({
        root: "f",
        people: {
          f: { sex: "M", born: 1980 },
          w: { sex: "F", born: 1981 },
          k: { sex: "F", born: 2010 },
          s: { sex: "F", born: 1978 },
          sh: { sex: "M", born: 1976 },
          sk1: { sex: "M", born: 2004 },
          sk2: { sex: "F", born: 2006 },
          dad: { sex: "M", born: 1950 },
          mom: { sex: "F", born: 1952 },
          aunt: { sex: "F", born: 1955 },
          ua: { sex: "M", born: 1953 },
          c1: { sex: "M", born: 1980 },
          c2: { sex: "F", born: 1983 },
          c2h: { sex: "M", born: 1982 },
          c2k: { sex: "F", born: 2012 },
          gd: { sex: "M", born: 1920 },
          gm: { sex: "F", born: 1922 },
        },
        unions: {
          u_f: { partners: ["f", "w"], kids: ["k"], married: 2005 },
          u_s: { partners: ["sh", "s"], kids: ["sk1", "sk2"], married: 2002 },
          u_p: { partners: ["dad", "mom"], kids: ["s", "f"] },
          u_a: { partners: ["ua", "aunt"], kids: ["c1", "c2"], married: 1975 },
          u_c2: { partners: ["c2h", "c2"], kids: ["c2k"], married: 2008 },
          u_dp: { partners: ["gd", "gm"], kids: ["dad", "aunt"] },
        },
      }),
    );
    const closed = layoutTree(g, intents("f", ["u_dp"]), V);
    // The aunt comes alone, her marriage behind the marker.
    expect(real_(closed).map((p) => p.id)).not.toContain("ua");
    expect((byKey(closed, "p:aunt") as PersonItem).more).toBe(1);
    expectSane(closed, V);
    const wed = layoutTree(g, intents("f", ["u_dp"], ["aunt"]), V);
    expect(real_(wed).map((p) => p.id)).toContain("ua");
    expect(real_(wed).map((p) => p.id)).not.toContain("c1");

    const all = ["u_f", "u_s", "u_p", "u_a", "u_c2", "u_dp"];
    const items = layoutTree(g, intents("f", all, ["aunt", "s", "c2"]), V);
    for (const id of ["ua", "c1", "c2", "c2h", "c2k", "sh", "sk1", "sk2"])
      expect(byKey(items, `p:${id}`).ghost, id).toBe(false);
    expect(byKey(items, "p:c2k").g).toBe(1);
    expectSane(items, V);
    // The lineage and its ancestors stay where they were.
    expect((byKey(items, "p:aunt") as PersonItem).moreOpen).toBe(true);
    for (const key of ["p:f", "p:dad", "p:mom", "p:gd", "p:gm", "u:u_p"])
      expect(byKey(items, key).x - byKey(items, "p:f").x, key).toBe(
        byKey(closed, key).x - byKey(closed, "p:f").x,
      );
  });

  it("is deterministic", () => {
    const g = hourglass();
    const st = intents("f", Object.keys(g.unions), Object.keys(g.people));
    expect(layoutTree(g, st, V)).toEqual(layoutTree(g, st, V));
    const r = build(demo as unknown as FamilyData);
    const rs = intents("maya", Object.keys(r.unions), Object.keys(r.people));
    expect(layoutTree(r, rs, S)).toEqual(layoutTree(r, rs, S));
  });

  // This family has no sibling group on an inner side (between the paternal
  // and maternal halves). Where there is one, opening it can widen a tower
  // below and shift the other half; the whole-family test checks what the
  // layout guarantees there, the union's own ancestry.
  it("never moves anything above a union when that union opens", () => {
    const g = hourglass();
    for (const focus of ["f", "k1", "mom"]) {
      const base = layoutTree(g, intents(focus), V);
      const closed = unions(base).filter((u) => !u.open && !u.ghost);
      expect(closed.length).toBeGreaterThan(0);
      for (const u of closed) {
        const after = layoutTree(g, intents(focus, [u.id]), V);
        const u2 = byKey(after, u.key);
        for (const it of base.filter((i) => i.g < u.g)) {
          const moved = byKey(after, it.key);
          expect(moved.x - u2.x, `${focus}: ${u.id} moves ${it.key}`).toBe(
            it.x - u.x,
          );
        }
      }
    }
  });

  it("has unique keys and finite coordinates", () => {
    const g = hourglass();
    for (const focus of Object.keys(g.people)) {
      for (const st of [
        intents(focus),
        intents(focus, Object.keys(g.unions)),
        intents(focus, [], Object.keys(g.people)),
        intents(focus, Object.keys(g.unions), Object.keys(g.people)),
      ]) {
        for (const m of [V, S]) expectSane(layoutTree(g, st, m), m, focus);
      }
    }
  });
});

describe("the ancestors toggle", () => {
  const person = (items: LayoutItem[], id: Id) =>
    byKey(items, `p:${id}`) as PersonItem;

  it("closing a person in the line hides their parents, siblings and everyone above", () => {
    const g = hourglass();
    const items = layoutTree(g, intents("f", ["u_dp"], [], ["dad"]), V);
    const ids = new Set(people(items).map((p) => p.id));
    for (const id of ["gd", "gm", "aunt"]) expect(ids.has(id), id).toBe(false);
    for (const id of ["md", "mm"]) expect(ids.has(id), id).toBe(true);
    expect(person(items, "dad").ancestors).toBe(2);
    expect(person(items, "dad").ancestorsOpen).toBe(false);
    expectSane(items, V);
  });

  it("the line carries open toggles by default", () => {
    const g = hourglass();
    const items = layoutTree(g, intents("f"), V);
    expect(person(items, "f").ancestors).toBe(ancestorCount(g, "f"));
    expect(person(items, "f").ancestorsOpen).toBe(true);
    expect(person(items, "mom").ancestors).toBe(2);
    expect(person(items, "gd").ancestors).toBe(0);
    const all = layoutTree(
      g,
      intents("f", Object.keys(g.unions), Object.keys(g.people)),
      V,
    );
    for (const p of people(all).filter((q) => q.ghost))
      expect(p.ancestors, p.key).toBe(0);
  });

  it("the focus's spouse carries a closed toggle", () => {
    const g = build(
      makeFamily({
        root: "x", // not the focus: a spouse's family starts closed
        people: {
          f: { sex: "M" },
          w: { sex: "F" },
          wd: { sex: "M" },
          wm: { sex: "F" },
          x: { sex: "M" },
          y: { sex: "F" },
        },
        unions: {
          u_fw: { partners: ["f", "w"] },
          u_w: { partners: ["wd", "wm"], kids: ["w"] },
          u_xy: { partners: ["x", "y"] },
        },
      }),
    );
    const items = layoutTree(g, intents("f"), V);
    expect(person(items, "w").ancestors).toBe(2);
    expect(person(items, "w").ancestorsOpen).toBe(false);
    const ids = new Set(people(items).map((p) => p.id));
    expect(ids.has("wd") || ids.has("wm")).toBe(false);
    expect(person(layoutTree(g, intents("x"), V), "y").ancestors).toBe(0);
  });

  it("a closed person's ancestors are not reserved", () => {
    // zm is closed; her father b1 is also the husband of zf's sister sis,
    // which shows when sis's family and marriages are opened.
    const g = build(
      makeFamily({
        root: "z",
        people: {
          z: { sex: "M", born: 2000 },
          zf: { sex: "M", born: 1970 },
          zm: { sex: "F", born: 1972 },
          sis: { sex: "F", born: 1968 },
          a1: { sex: "M", born: 1940 },
          a2: { sex: "F", born: 1942 },
          b1: { sex: "M", born: 1944 },
          b2: { sex: "F", born: 1945 },
        },
        unions: {
          u_z: { partners: ["zf", "zm"], kids: ["z"] },
          u_a: { partners: ["a1", "a2"], kids: ["sis", "zf"] },
          u_b: { partners: ["b1", "b2"], kids: ["zm"], married: 1966 },
          u_sb: { partners: ["b1", "sis"], married: 1990 },
        },
      }),
    );
    const items = layoutTree(g, intents("z", ["u_a"], ["sis"], ["zm"]), V);
    const b1 = people(items).filter((p) => p.id === "b1");
    expect(b1.filter((p) => !p.ghost)).toHaveLength(1);
    expect(b1.filter((p) => p.ghost)).toHaveLength(0);
    expectSane(items, V);
  });

  it("closing and opening returns the same layout", () => {
    const g = hourglass();
    const closed = layoutTree(g, intents("f", ["u_p"], [], ["dad"]), V);
    expect(closed).not.toEqual(layoutTree(g, intents("f", ["u_p"]), V));
    expect(layoutTree(g, intents("f", ["u_p"], [], []), V)).toEqual(
      layoutTree(g, intents("f", ["u_p"]), V),
    );
  });
});

// f and w, each with two generations above, a sibling each, two kids and an
// earlier marriage of f's. Rooted at a child, so f is not the tree's root.
const couple = (root = "k1") =>
  build(
    makeFamily({
      root,
      people: {
        f: { sex: "M", born: 1980 },
        ex: { sex: "F", born: 1979 },
        h1: { sex: "F", born: 2001 },
        w: { sex: "F", born: 1982 },
        k1: { sex: "M", born: 2006 },
        k2: { sex: "F", born: 2008 },
        s1: { sex: "F", born: 1978 },
        dad: { sex: "M", born: 1950 },
        mom: { sex: "F", born: 1952 },
        gd: { sex: "M", born: 1920 },
        gm: { sex: "F", born: 1922 },
        md: { sex: "M", born: 1921 },
        mm: { sex: "F", born: 1925 },
        ws: { sex: "M", born: 1985 },
        wd: { sex: "M", born: 1951 },
        wm: { sex: "F", born: 1954 },
        wgd: { sex: "M", born: 1921 },
        wgm: { sex: "F", born: 1923 },
        wmd: { sex: "M", born: 1924 },
        wmm: { sex: "F", born: 1926 },
      },
      unions: {
        u_fex: { partners: ["f", "ex"], kids: ["h1"], married: 2000 },
        u_fw: { partners: ["f", "w"], kids: ["k1", "k2"], married: 2005 },
        u_p: { partners: ["dad", "mom"], kids: ["s1", "f"] },
        u_dp: { partners: ["gd", "gm"], kids: ["dad"] },
        u_mp: { partners: ["md", "mm"], kids: ["mom"] },
        u_w: { partners: ["wd", "wm"], kids: ["w", "ws"] },
        u_wd: { partners: ["wgd", "wgm"], kids: ["wd"] },
        u_wm: { partners: ["wmd", "wmm"], kids: ["wm"] },
      },
    }),
  );
const W_LINE = new Set([
  "wd",
  "wm",
  "wgd",
  "wgm",
  "wmd",
  "wmm",
  "u_w",
  "u_wd",
  "u_wm",
]);
const F_LINE = new Set([
  "dad",
  "mom",
  "gd",
  "gm",
  "md",
  "mm",
  "u_p",
  "u_dp",
  "u_mp",
]);

describe("the spouse's ancestors", () => {
  it("draws the spouse's parents above the spouse when opened", () => {
    const g = couple();
    for (const m of [V, S]) {
      const items = layoutTree(g, intents("f", [], [], ["w"]), m);
      for (const id of ["wd", "wm", "wgd", "wgm", "wmd", "wmm"])
        expect(
          real_(items).some((p) => p.id === id),
          id,
        ).toBe(true);
      const uw = byKey(items, "u:u_w") as UnionItem;
      expect(uw.g).toBe(-1);
      expect(uw.childKeys).toContain("p:w");
      const w = byKey(items, "p:w") as PersonItem;
      expect(w.ghost).toBe(false);
      expect(w.ancestorsOpen).toBe(true);
      expect(uw.x).toBe(w.x);
      expect(byKey(items, "p:f").x).toBe(0);
      expect(Math.abs(w.x)).toBeGreaterThanOrEqual(m.cardCross + m.coupleGap);
      const fw = byKey(items, "u:u_fw") as UnionItem;
      expect(fw.x).toBeCloseTo(w.x / 2, 6);
      expect(fw.partnerKeys.sort()).toEqual(["p:f", "p:w"]);
      expectSane(items, m);
      expect(splitFamilies(items)).toEqual([]);
    }
  });

  it("keeps each family on its own side of the couple", () => {
    // Row by row, all of w's line lies beyond all of f's, on w's side.
    const g = couple();
    for (const m of [V, S]) {
      const items = layoutTree(g, intents("f", [], [], ["w"]), m);
      const side = Math.sign(byKey(items, "p:w").x - byKey(items, "p:f").x);
      for (let r = -1; r >= -2; r--) {
        const row = items.filter((it) => it.g === r);
        const fx = row
          .filter((it) => F_LINE.has(it.id))
          .map((it) => it.x * side);
        const wx = row
          .filter((it) => W_LINE.has(it.id))
          .map((it) => it.x * side);
        expect(fx.length && wx.length, `row ${r}`).toBeTruthy();
        expect(Math.min(...wx), `row ${r}`).toBeGreaterThan(Math.max(...fx));
      }
    }
  });

  it("keeps opened siblings on their own side", () => {
    const g = couple();
    for (const m of [V, S]) {
      const items = layoutTree(g, intents("f", ["u_p", "u_w"], [], ["w"]), m);
      const fw = byKey(items, "u:u_fw");
      const fSide = Math.sign(byKey(items, "p:f").x - fw.x);
      expect(Math.sign(byKey(items, "p:s1").x - fw.x)).toBe(fSide);
      expect(Math.sign(byKey(items, "p:ws").x - fw.x)).toBe(-fSide);
      expectSane(items, m);
      expect(splitFamilies(items)).toEqual([]);
    }
  });

  it("hangs the couple's children centred under the couple union", () => {
    const g = couple();
    const items = layoutTree(g, intents("f", ["u_fw"], [], ["w"]), V);
    const fw = byKey(items, "u:u_fw");
    const k1 = byKey(items, "p:k1");
    const k2 = byKey(items, "p:k2");
    expect(k1.g).toBe(1);
    expect(Math.abs((k1.x + k2.x) / 2 - fw.x)).toBeLessThan(0.5);
    expectSane(items, V);
  });

  it("opens the root's spouse's family by default, and the toggle closes it", () => {
    const g = couple("f");
    const open = layoutTree(g, intents("f", [], []), V);
    expect((byKey(open, "p:w") as PersonItem).ancestorsOpen).toBe(true);
    expect(byKey(open, "p:wd")).toBeDefined();
    expectSane(open, V);
    const closed = layoutTree(g, intents("f", [], [], ["w"]), V);
    expect((byKey(closed, "p:w") as PersonItem).ancestorsOpen).toBe(false);
    expect(closed.some((i) => i.key === "p:wd")).toBe(false);
    // Anyone else in the centre: their spouse's family stays closed.
    const k = couple("k1");
    const other = byKey(layoutTree(k, intents("f", [], []), V), "p:w");
    expect((other as PersonItem).ancestorsOpen).toBe(false);
  });

  it("closed again, the layout is exactly today's", () => {
    const g = couple();
    const st = (t: Id[]) => intents("f", ["u_p", "u_fw"], ["f"], t);
    expect(layoutTree(g, st([]), V)).toEqual(
      layoutTree(g, intents("f", ["u_p", "u_fw"], ["f"]), V),
    );
    const w = byKey(layoutTree(g, st([]), V), "p:w") as PersonItem;
    expect(w.ancestorsOpen).toBe(false);
  });

  it("a spouse with one known parent", () => {
    const g = build(
      makeFamily({
        root: "wm", // not the focus: a spouse's family starts closed
        people: {
          f: { sex: "M" },
          w: { sex: "F" },
          wm: { sex: "F" },
          dad: { sex: "M" },
          mom: { sex: "F" },
        },
        unions: {
          u_fw: { partners: ["f", "w"] },
          u_p: { partners: ["dad", "mom"], kids: ["f"] },
          u_w: { partners: ["wm"], kids: ["w"] },
        },
      }),
    );
    for (const m of [V, S]) {
      const items = layoutTree(g, intents("f", [], [], ["w"]), m);
      const w = byKey(items, "p:w");
      const uw = byKey(items, "u:u_w") as UnionItem;
      expect(uw.x).toBe(w.x);
      expect(uw.partnerKeys).toEqual(["p:wm"]);
      expect(byKey(items, "p:wm").g).toBe(-1);
      expectSane(items, m);
    }
  });

  it("draws a shared ancestor once when the spouse's line meets the focus's", () => {
    // f and w are first cousins: their fathers are brothers, sons of gd and gm.
    const g = build(
      makeFamily({
        root: "gd", // not the focus: a spouse's family starts closed
        people: {
          f: { sex: "M", born: 1980 },
          w: { sex: "F", born: 1982 },
          dad: { sex: "M", born: 1950 },
          mom: { sex: "F", born: 1952 },
          wd: { sex: "M", born: 1953 },
          wm: { sex: "F", born: 1955 },
          gd: { sex: "M", born: 1920 },
          gm: { sex: "F", born: 1922 },
        },
        unions: {
          u_fw: { partners: ["f", "w"], married: 2005 },
          u_p: { partners: ["dad", "mom"], kids: ["f"] },
          u_w: { partners: ["wd", "wm"], kids: ["w"] },
          u_g: { partners: ["gd", "gm"], kids: ["dad", "wd"] },
        },
      }),
    );
    for (const m of [V, S]) {
      const items = layoutTree(g, intents("f", ["u_g"], [], ["w"]), m);
      for (const id of g.people ? Object.keys(g.people) : [])
        expect(
          real_(items).filter((p) => p.id === id).length,
          id,
        ).toBeLessThanOrEqual(1);
      for (const id of ["gd", "gm", "wd", "wm", "w"])
        expect(
          real_(items).filter((p) => p.id === id),
          id,
        ).toHaveLength(1);
      expectSane(items, m);
    }
  });

  it("treats the spouse's other marriages the same, open or closed", () => {
    const g = build(
      makeFamily({
        root: "sk", // not the focus: a spouse's family starts closed
        people: {
          f: { sex: "M", born: 1980 },
          w: { sex: "F", born: 1982 },
          wex: { sex: "M", born: 1978 },
          sk: { sex: "F", born: 2001 },
          wd: { sex: "M", born: 1950 },
          wm: { sex: "F", born: 1952 },
        },
        unions: {
          u_wex: { partners: ["wex", "w"], kids: ["sk"], married: 2000 },
          u_fw: { partners: ["f", "w"], married: 2005 },
          u_w: { partners: ["wd", "wm"], kids: ["w"] },
        },
      }),
    );
    const all = Object.keys(g.unions);
    const people_ = Object.keys(g.people);
    const closed = byKey(layoutTree(g, intents("f", all, people_), V), "p:w");
    const items = layoutTree(g, intents("f", all, people_, ["w"]), V);
    expect((byKey(items, "p:w") as PersonItem).more).toBe(
      (closed as PersonItem).more,
    );
    for (const u of unions(items))
      if (u.open) expect(u.childKeys.length, u.key).toBeGreaterThan(0);
    expectSane(items, V);
  });

  it("no overlaps with every branch around the couple open", () => {
    const g = couple();
    for (const m of [V, S]) {
      const items = layoutTree(
        g,
        intents("f", Object.keys(g.unions), Object.keys(g.people), ["w"]),
        m,
      );
      expectSane(items, m);
      expect(splitFamilies(items)).toEqual([]);
    }
  });
});

describe("layoutTree on the whole family", () => {
  const data = demo as unknown as FamilyData;
  const graph = build(data);

  it("maya's default view is maya, itamar and every direct ancestor of either exactly once, ghosts only for ancestors", () => {
    const anc = new Set([
      ...ancestorsOf(graph, "maya"),
      ...ancestorsOf(graph, "itamar"),
    ]);
    const mayas = ancestorsOf(graph, "maya");
    // The tree follows accepted parent families only, which drops the one
    // reachable solely through zelig's challenged link.
    expect(mayas.size).toBe(51);
    const items = layoutTree(graph, intents("maya"), V);
    const ids = real_(items).map((p) => p.id);
    expect(ids.length).toBe(new Set(ids).size);
    // And Itamar beside Maya, his family open above him.
    expect(new Set(ids)).toEqual(new Set(["maya", "itamar", ...anc]));
    const itamar = byKey(items, "p:itamar") as PersonItem;
    expect(itamar.ancestors).toBeGreaterThan(0);
    expect(itamar.ancestorsOpen).toBe(true);
    for (const p of people(items).filter((q) => q.ghost))
      expect(anc.has(p.id), p.id).toBe(true);
    expectSane(items, V);
  });

  it("opened siblings keep a family gap from everyone but their siblings", () => {
    const partners = (p: Id, q: Id) =>
      Object.values(graph.unions).some(
        (u) => (u.a === p && u.b === q) || (u.a === q && u.b === p),
      );
    for (const focus of Object.keys(graph.people)) {
      // Every ancestor's siblings, opened.
      const open: Id[] = [];
      for (const queue = [focus]; queue.length;) {
        const pu = graph.parentUnion[queue.shift()!];
        const u = pu ? graph.unions[pu] : undefined;
        if (!pu || !u) continue;
        open.push(pu);
        for (const p of [u.a, u.b]) if (p !== null) queue.push(p);
      }
      const items = layoutTree(graph, intents(focus, open), S);
      const rows = new Map<number, PersonItem[]>();
      for (const p of people(items))
        rows.set(p.g, [...(rows.get(p.g) ?? []), p]);
      for (const row of rows.values()) {
        row.sort((p, q) => p.x - q.x);
        for (let i = 1; i < row.length; i++) {
          const [p, q] = [row[i - 1]!, row[i]!];
          const pu = graph.parentUnion[p.id];
          if ((pu && pu === graph.parentUnion[q.id]) || partners(p.id, q.id))
            continue;
          expect(q.x - p.x, `${focus}: ${p.id}|${q.id}`).toBeGreaterThanOrEqual(
            S.cardCross + S.familyGap,
          );
        }
      }
    }
  });

  it("never moves a union's own ancestry when it opens, for every person as focus", () => {
    for (const focus of Object.keys(graph.people)) {
      const base = layoutTree(graph, intents(focus), V);
      const parentOfKey = new Map<string, UnionItem>();
      for (const u of unions(base))
        for (const k of u.childKeys) parentOfKey.set(k, u);
      for (const u of unions(base).filter((x) => !x.open && !x.ghost)) {
        const above = new Set<string>();
        const queue = [...u.partnerKeys];
        while (queue.length) {
          const k = queue.shift()!;
          if (above.has(k)) continue;
          above.add(k);
          const pu = parentOfKey.get(k);
          if (pu) queue.push(pu.key, ...pu.partnerKeys);
        }
        const after = new Map(
          layoutTree(graph, intents(focus, [u.id]), V).map(
            (i) => [i.key, i] as const,
          ),
        );
        const u2 = after.get(u.key)!;
        for (const it of base) {
          if (!above.has(it.key)) continue;
          const moved = after.get(it.key);
          if (!moved || moved.x - u2.x !== it.x - u.x)
            expect.fail(`${focus}: opening ${u.id} moves ${it.key}`);
        }
      }
    }
  });

  it("keeps a family's children together: the other half of the tree makes way", () => {
    // Opening Shabtai and Reina's family from maya: Allegra's siblings push
    // against the other half of the tree and must stay side by side.
    const items = layoutTree(graph, intents("maya", ["f_shabtai_reina"]), S);
    expect(splitFamilies(items)).toEqual([]);
    const row = people(items)
      .filter((p) => p.g === byKey(items, "p:allegra").g)
      .sort((a, b) => a.x - b.x)
      .map((p) => p.id);
    const siblings = ["allegra", "isaco", "luna", "nissim"];
    const from = Math.min(...siblings.map((id) => row.indexOf(id)));
    expect(row.slice(from, from + 4).sort()).toEqual(siblings);

    const allU = Object.keys(graph.unions);
    const allP = Object.keys(graph.people);
    for (const focus of allP)
      for (const st of [intents(focus, allU), intents(focus, allU, allP)])
        for (const m of [V, S]) {
          const bad = splitFamilies(layoutTree(graph, st, m));
          if (bad.length) expect.fail(`${focus} ${m.cardCross}: ${bad[0]}`);
        }
  });

  it("never overlaps, for every person as focus", () => {
    const allU = Object.keys(graph.unions);
    const allP = Object.keys(graph.people);
    expect(allP).toHaveLength(Object.keys(data.people).length);
    for (const focus of allP) {
      const states = [
        intents(focus),
        intents(focus, allU),
        intents(focus, [], allP),
        intents(focus, allU, allP),
      ];
      for (const [si, st] of states.entries()) {
        for (const m of [V, S]) {
          const items = layoutTree(graph, st, m);
          const label = `${focus} state ${si} cross ${m.cardCross}`;
          const keys = items.map((i) => i.key);
          if (new Set(keys).size !== keys.length)
            expect.fail(`${label}: duplicate keys`);
          for (const it of items)
            if (!Number.isFinite(it.x) || !Number.isFinite(it.g))
              expect.fail(`${label}: ${it.key} is not finite`);
          const bad = overlaps(items, m);
          if (bad.length) expect.fail(`${label}: ${bad.join(", ")}`);
        }
      }
    }
  });

  it("never overlaps with the spouse's ancestors open, for every person as focus", () => {
    const allU = Object.keys(graph.unions);
    for (const focus of Object.keys(graph.people)) {
      const sp = mainSpouseOf(graph, focus);
      if (sp === null || !graph.parentUnion[sp]) continue;
      for (const st of [
        intents(focus, [], [], [sp]),
        intents(focus, allU, [], [sp]),
        intents(focus, allU, Object.keys(graph.people), [sp]),
      ])
        for (const m of [V, S]) {
          const items = layoutTree(graph, st, m);
          const label = `${focus} open ${st.open.size} cross ${m.cardCross}`;
          const keys = items.map((i) => i.key);
          if (new Set(keys).size !== keys.length)
            expect.fail(`${label}: duplicate keys`);
          const bad = overlaps(items, m);
          if (bad.length) expect.fail(`${label}: ${bad.join(", ")}`);
          const split = splitFamilies(items);
          if (split.length) expect.fail(`${label}: ${split.join(", ")}`);
          for (const u of unions(items))
            if (u.open && u.childKeys.length === 0)
              expect.fail(`${label}: ${u.key} is open with no children`);
        }
    }
  });
});

describe("countPeople", () => {
  it("counts each person once, ghosts and unions aside", () => {
    const p = (id: Id, ghost = false) =>
      ({ kind: "person", id, ghost }) as unknown as LayoutItem;
    const u = { kind: "union", id: "u1" } as unknown as LayoutItem;
    expect(countPeople([p("a"), p("b"), p("a", true), u])).toBe(2);
    expect(countPeople([])).toBe(0);
  });
});
