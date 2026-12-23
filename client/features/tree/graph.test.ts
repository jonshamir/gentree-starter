import { describe, expect, it } from "vitest";
import { buildIndexes } from "@shared/family/indexes";
import { familyDataSchema } from "@shared/family/schema";
import type { FamilyData } from "@shared/family/types";
import { validateFamily } from "@shared/family/validate";
import demo from "@shared/family/testdata/karmi.json";
import {
  ancestorCount,
  buildTreeGraph,
  lineageOf,
  mainSpouseOf,
  spouseIn,
} from "./graph";
import { makeFamily } from "./testFamily";

const build = (data: FamilyData) => buildTreeGraph(data, buildIndexes(data));

describe("buildTreeGraph", () => {
  it("puts the male partner in a and the female in b, whatever the order", () => {
    const g = build(
      makeFamily({
        root: "dad",
        people: { mum: { sex: "F" }, dad: { sex: "M" } },
        unions: { u: { partners: ["mum", "dad"] } },
      }),
    );
    expect(g.unions.u?.a).toBe("dad");
    expect(g.unions.u?.b).toBe("mum");
    expect(spouseIn(g.unions.u!, "dad")).toBe("mum");
    expect(spouseIn(g.unions.u!, "mum")).toBe("dad");
    expect(spouseIn(g.unions.u!, "zed")).toBeNull();
  });

  it("places a lone mother in b and a lone father or unknown in a", () => {
    const g = build(
      makeFamily({
        root: "m",
        people: { m: { sex: "F" }, f: { sex: "M" }, x: {} },
        unions: {
          um: { partners: ["m"] },
          uf: { partners: ["f"] },
          ux: { partners: ["x"] },
        },
      }),
    );
    expect([g.unions.um?.a, g.unions.um?.b]).toEqual([null, "m"]);
    expect([g.unions.uf?.a, g.unions.uf?.b]).toEqual(["f", null]);
    expect([g.unions.ux?.a, g.unions.ux?.b]).toEqual(["x", null]);
  });

  it("orders kids eldest first, estimates count, unknown births last in family order", () => {
    const g = build(
      makeFamily({
        root: "x",
        people: {
          p: { sex: "M" },
          x: { born: 1990 },
          y: { estimate: 1980 },
          z: {},
          w: {},
        },
        unions: { u: { partners: ["p"], kids: ["x", "y", "z", "w"] } },
      }),
    );
    expect(g.unions.u?.kids).toEqual(["y", "x", "z", "w"]);
  });

  it("hangs a child only from its parentFamilyOf union", () => {
    const data = makeFamily({
      root: "k",
      people: { p: { sex: "M" }, q: { sex: "M" }, k: {} },
      unions: {
        accepted: { partners: ["p"], kids: ["k"] },
        challenged: { partners: ["q"], kids: ["k"] },
      },
    });
    const g = build(data);
    expect(g.parentUnion.k).toBe("accepted");
    expect(g.unions.accepted?.kids).toEqual(["k"]);
    expect(g.unions.challenged?.kids).toEqual([]);
  });

  it("marks divorce and separation as ended, death and null as not", () => {
    const g = build(
      makeFamily({
        root: "a",
        people: { a: {} },
        unions: {
          d: { partners: ["a"], ended: "divorce" },
          s: { partners: ["a"], ended: "separation" },
          h: { partners: ["a"], ended: "death" },
          n: { partners: ["a"], ended: null },
          o: { partners: ["a"] },
        },
      }),
    );
    expect(Object.values(g.unions).map((u) => u.ended)).toEqual([
      true,
      true,
      false,
      false,
      false,
    ]);
  });

  it("reads the marriage year from the marriage event", () => {
    const g = build(
      makeFamily({
        root: "a",
        people: { a: {} },
        unions: {
          m: { partners: ["a"], married: 1960 },
          none: { partners: ["a"] },
        },
      }),
    );
    expect(g.unions.m?.year).toBe(1960);
    expect(g.unions.none?.year).toBeNull();
  });

  it("builds the whole family without dropping anyone", () => {
    const data = demo as unknown as FamilyData;
    const g = build(data);
    expect(Object.keys(g.people)).toHaveLength(Object.keys(data.people).length);
    expect(Object.keys(g.unions)).toHaveLength(
      Object.keys(data.families).length,
    );
    const seen = new Map<string, number>();
    for (const u of Object.values(g.unions))
      for (const k of u.kids) seen.set(k, (seen.get(k) ?? 0) + 1);
    for (const [id, union] of Object.entries(g.parentUnion)) {
      expect(seen.get(id) ?? 0, id).toBe(union ? 1 : 0);
    }
  });

  it("makeFamily output passes the schema and the content validator", () => {
    const data = makeFamily({
      root: "k",
      people: { p: { sex: "M" }, q: { sex: "F" }, k: { born: 2000 } },
      unions: {
        u: {
          partners: ["p", "q"],
          kids: ["k"],
          married: 1990,
          ended: "divorce",
        },
      },
    });
    expect(familyDataSchema.safeParse(data).success).toBe(true);
    expect(validateFamily(data).filter((i) => i.severity === "error")).toEqual(
      [],
    );
  });
});

describe("lineageOf", () => {
  it("is the person, every ancestor and every descendant, and nobody else", () => {
    // gp+gm -> dad, aunt; dad+mum -> me, sis; me+wife -> kid; aunt+uncle -> cousin.
    const g = build(
      makeFamily({
        root: "me",
        people: {
          gp: { sex: "M" },
          gm: { sex: "F" },
          dad: { sex: "M" },
          mum: { sex: "F" },
          mgp: { sex: "M" },
          aunt: { sex: "F" },
          uncle: { sex: "M" },
          cousin: { sex: "F" },
          me: { sex: "M" },
          sis: { sex: "F" },
          wife: { sex: "F" },
          kid: { sex: "M" },
          gkid: { sex: "F" },
        },
        unions: {
          u_g: { partners: ["gp", "gm"], kids: ["dad", "aunt"] },
          u_m: { partners: ["mgp"], kids: ["mum"] },
          u_p: { partners: ["dad", "mum"], kids: ["me", "sis"] },
          u_a: { partners: ["aunt", "uncle"], kids: ["cousin"] },
          u_me: { partners: ["me", "wife"], kids: ["kid"] },
          u_k: { partners: ["kid"], kids: ["gkid"] },
        },
      }),
    );
    expect([...lineageOf(g, "me")].sort()).toEqual(
      ["dad", "gkid", "gm", "gp", "kid", "me", "mgp", "mum"].sort(),
    );
    // Siblings, cousins, aunts and spouses are not in it.
    expect([...lineageOf(g, "aunt")].sort()).toEqual(
      ["aunt", "cousin", "gm", "gp"].sort(),
    );
  });

  it("handles a cousin marriage without visiting anyone twice", () => {
    const g = build(
      makeFamily({
        root: "z",
        people: {
          z: { sex: "M" },
          f: { sex: "M" },
          m: { sex: "F" },
          a: { sex: "F" },
          b: { sex: "M" },
          g1: { sex: "M" },
          g2: { sex: "F" },
          x: { sex: "M" },
          y: { sex: "F" },
        },
        unions: {
          u_z: { partners: ["f", "m"], kids: ["z"] },
          u_f: { partners: ["x", "a"], kids: ["f"] },
          u_m: { partners: ["b", "y"], kids: ["m"] },
          u_g: { partners: ["g1", "g2"], kids: ["a", "b"] },
        },
      }),
    );
    expect(lineageOf(g, "z").has("g1")).toBe(true);
    expect([...lineageOf(g, "g1")].sort()).toEqual(
      ["a", "b", "f", "g1", "m", "z"].sort(),
    );
  });
});

describe("mainSpouseOf", () => {
  it("mainSpouseOf is the partner of the latest union", () => {
    const g = build(
      makeFamily({
        root: "f",
        people: { f: { sex: "M" }, ex: { sex: "F" }, w: { sex: "F" } },
        unions: {
          u_ex: { partners: ["f", "ex"], married: 2000 },
          u_w: { partners: ["f", "w"], married: 2005 },
        },
      }),
    );
    expect(g.unionsOf.f).toEqual(["u_ex", "u_w"]);
    expect(mainSpouseOf(g, "f")).toBe("w");
    expect(mainSpouseOf(g, "w")).toBe("f");
  });

  it("mainSpouseOf is null without a union or partner", () => {
    const g = build(
      makeFamily({
        root: "f",
        people: { f: { sex: "M" }, lone: { sex: "F" }, k: {} },
        unions: { u: { partners: ["lone"], kids: ["k"] } },
      }),
    );
    expect(mainSpouseOf(g, "f")).toBeNull();
    expect(mainSpouseOf(g, "lone")).toBeNull();
    expect(mainSpouseOf(g, "nobody")).toBeNull();
  });
});

describe("ancestorCount", () => {
  it("ancestorCount counts distinct ancestors once", () => {
    // gd is both dad's father and mom's father (half-siblings married).
    const g = build(
      makeFamily({
        root: "f",
        people: {
          f: { sex: "M" },
          dad: { sex: "M" },
          mom: { sex: "F" },
          gd: { sex: "M" },
          gm1: { sex: "F" },
          gm2: { sex: "F" },
        },
        unions: {
          u_p: { partners: ["dad", "mom"], kids: ["f"] },
          u_1: { partners: ["gd", "gm1"], kids: ["dad"] },
          u_2: { partners: ["gd", "gm2"], kids: ["mom"] },
        },
      }),
    );
    expect(ancestorCount(g, "f")).toBe(5);
    expect(ancestorCount(g, "dad")).toBe(2);
    expect(ancestorCount(g, "gd")).toBe(0);
  });
});
