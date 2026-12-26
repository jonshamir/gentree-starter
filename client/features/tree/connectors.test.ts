import { describe, expect, it } from "vitest";
import { buildIndexes } from "@shared/family/indexes";
import type { FamilyData } from "@shared/family/types";
import demo from "@shared/family/testdata/karmi.json";
import {
  connectorPath,
  connectorsOf,
  pathConnectors,
  type Connector,
} from "./connectors";
import { buildTreeGraph } from "./graph";
import { layoutTree, type LayoutItem, type UnionItem } from "./layout";
import { metricsFor } from "./orient";

const union = (over: Partial<UnionItem>): UnionItem => ({
  kind: "union",
  key: "u:1",
  id: "1",
  x: 0,
  g: 0,
  origin: null,
  ghost: false,
  count: 2,
  open: true,
  bus: 0.5,
  ended: false,
  partnerKeys: ["p:a", "p:b"],
  childKeys: ["p:c", "p:d"],
  ...over,
});
const person = (id: string): LayoutItem => ({
  kind: "person",
  key: `p:${id}`,
  id,
  x: 0,
  g: 0,
  origin: null,
  ghost: false,
  more: 0,
  moreOpen: false,
  dir: 1,
  ancestors: 0,
  ancestorsOpen: false,
  hiddenKids: 0,
});

describe("connectorsOf", () => {
  it("one partner connector per partner and one child connector per child", () => {
    const cs = connectorsOf([union({})]);
    expect(cs.filter((c) => c.kind === "partner").map((c) => c.to)).toEqual([
      "p:a",
      "p:b",
    ]);
    expect(cs.filter((c) => c.kind === "child").map((c) => c.to)).toEqual([
      "p:c",
      "p:d",
    ]);
    expect(cs[0]!.key).toBe("u:1>p:a");
    expect(cs.every((c) => !c.dashed)).toBe(true);
  });
  it("dashes only the partner connectors of an ended union", () => {
    const cs = connectorsOf([union({ ended: true })]);
    expect(cs.filter((c) => c.dashed).every((c) => c.kind === "partner")).toBe(
      true,
    );
    expect(cs.filter((c) => c.dashed)).toHaveLength(2);
  });
});

describe("connectorPath", () => {
  const child: Connector = {
    key: "k",
    kind: "child",
    from: "u",
    to: "c",
    bus: 0.5,
    dashed: false,
  };
  it("vertical child: down, across, down", () => {
    expect(connectorPath(child, { x: 10, y: 0 }, { x: 50, y: 126 }, "up")).toBe(
      "M10 0V55Q10 63 18 63H42Q50 63 50 71V126",
    );
  });
  it("sideways child: the same with the axes swapped", () => {
    expect(
      connectorPath(child, { x: 0, y: 10 }, { x: 186, y: 50 }, "left"),
    ).toBe("M0 10H85Q93 10 93 18V42Q93 50 101 50H186");
  });
  it("sideways child to the right (Hebrew): mirrored along the axis", () => {
    expect(
      connectorPath(child, { x: 186, y: 10 }, { x: 0, y: 50 }, "right"),
    ).toBe("M186 10H101Q93 10 93 18V42Q93 50 85 50H0");
  });
  it("uses the connector's bus and rounds to 0.1", () => {
    expect(
      connectorPath(
        { ...child, bus: 0.38 },
        { x: 0, y: 0 },
        { x: 5.55, y: 126 },
        "down",
      ),
    ).toBe("M0 0V45.1Q0 47.9 2.8 47.9H2.8Q5.6 47.9 5.6 50.7V126");
  });
  it("leftward elbow bends toward -x", () => {
    expect(connectorPath(child, { x: 50, y: 0 }, { x: 10, y: 126 }, "up")).toBe(
      "M50 0V55Q50 63 42 63H18Q10 63 10 71V126",
    );
  });
  it("a child with no cross offset is a straight line", () => {
    expect(connectorPath(child, { x: 10, y: 0 }, { x: 10, y: 126 }, "up")).toBe(
      "M10 0V126",
    );
    expect(
      connectorPath(child, { x: 0, y: 10 }, { x: 186, y: 10 }, "left"),
    ).toBe("M0 10H186");
  });
  it("partner: a straight line", () => {
    expect(
      connectorPath(
        { ...child, kind: "partner" },
        { x: 1, y: 2 },
        { x: 3, y: 4 },
        "up",
      ),
    ).toBe("M1 2L3 4");
  });
});

describe("pathConnectors", () => {
  const items = new Map<string, LayoutItem>(
    [union({}), ...["a", "b", "c", "d"].map(person)].map((i) => [i.key, i]),
  );
  const cs = connectorsOf([...items.values()]);
  it("lights a child connector when the child and a partner are on the path", () => {
    expect([...pathConnectors(cs, items, new Set(["a", "c"]))].sort()).toEqual([
      "u:1>p:a",
      "u:1>p:c",
    ]);
  });
  it("lights a partner connector when the partner and a child are on the path", () => {
    expect([...pathConnectors(cs, items, new Set(["b", "d"]))].sort()).toEqual([
      "u:1>p:b",
      "u:1>p:d",
    ]);
  });
  it("lights nothing for a lone person", () => {
    expect(pathConnectors(cs, items, new Set(["a"])).size).toBe(0);
  });
});

describe("on the whole family", () => {
  const data = demo as unknown as FamilyData;
  const graph = buildTreeGraph(data, buildIndexes(data));
  it("every partner, child and origin key resolves to an item in the same layout", () => {
    const allU = Object.keys(graph.unions);
    const allP = Object.keys(graph.people);
    expect(allP).toHaveLength(Object.keys(data.people).length);
    const states: [string[], string[]][] = [
      [[], []],
      [allU, []],
      [[], allP],
      [allU, allP],
    ];
    const m = metricsFor("up");
    for (const focus of allP)
      for (const [open, om] of states) {
        const items = layoutTree(
          graph,
          { focus, open: new Set(open), openMarriages: new Set(om) },
          m,
        );
        const keys = new Set(items.map((i) => i.key));
        const bad: string[] = [];
        for (const it of items) {
          if (it.origin !== null && !keys.has(it.origin))
            bad.push(`${it.key} origin ${it.origin}`);
          if (it.kind === "union")
            for (const k of [...it.partnerKeys, ...it.childKeys])
              if (!keys.has(k)) bad.push(`${it.key} -> ${k}`);
        }
        expect(bad, `${focus} open=${open.length} om=${om.length}`).toEqual([]);
      }
  });
});
