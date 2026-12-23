import type { Id } from "@shared/family/types";
import type { Orientation } from "@/features/explorer/store";
import type { LayoutItem } from "./layout";
import { genAxis, type Pt } from "./orient";

export type Connector = {
  key: string; // "<unionKey>><otherKey>"
  kind: "partner" | "child";
  from: string; // union item key
  to: string; // partner or child item key
  bus: number;
  dashed: boolean; // partner connectors of an ended union
};

export function connectorsOf(items: LayoutItem[]): Connector[] {
  const out: Connector[] = [];
  for (const it of items) {
    if (it.kind !== "union") continue;
    for (const to of it.partnerKeys)
      out.push({
        key: `${it.key}>${to}`,
        kind: "partner",
        from: it.key,
        to,
        bus: it.bus,
        dashed: it.ended,
      });
    for (const to of it.childKeys)
      out.push({
        key: `${it.key}>${to}`,
        kind: "child",
        from: it.key,
        to,
        bus: it.bus,
        dashed: false,
      });
  }
  return out;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/**
 * SVG path data, numbers rounded to 0.1 px. A child elbow turns at `bus` of the
 * way across the generation gap, with each corner a quadratic curve of radius
 * `radius`, clamped (on unrounded values) to the segment before it, half the
 * cross segment and the segment after it.
 */
export function connectorPath(
  c: Connector,
  from: Pt,
  to: Pt,
  o: Orientation,
  radius = 8,
): string {
  const n = (v: number) => r1(v);
  if (c.kind === "partner")
    return `M${n(from.x)} ${n(from.y)}L${n(to.x)} ${n(to.y)}`;
  // Work along the generation axis (a) and across it (k), then map back to x/y.
  const vertical = genAxis(o) === "y";
  const a0 = vertical ? from.y : from.x;
  const a1 = vertical ? to.y : to.x;
  const k0 = vertical ? from.x : from.y;
  const k1 = vertical ? to.x : to.y;
  const pt = (a: number, k: number) =>
    vertical ? `${n(k)} ${n(a)}` : `${n(a)} ${n(k)}`;
  const line = (a: number) => (vertical ? `V${n(a)}` : `H${n(a)}`);
  const cross = (k: number) => (vertical ? `H${n(k)}` : `V${n(k)}`);
  const start = `M${pt(a0, k0)}`;
  const dk = k1 - k0;
  if (Math.abs(dk) < 0.05) return `${start}${line(a1)}`;
  const am = a0 + c.bus * (a1 - a0);
  const sa = Math.sign(a1 - a0);
  const sk = Math.sign(dk);
  const r = Math.max(
    0,
    Math.min(radius, Math.abs(am - a0), Math.abs(dk) / 2, Math.abs(a1 - am)),
  );
  return (
    start +
    line(am - sa * r) +
    `Q${pt(am, k0)} ${pt(am, k0 + sk * r)}` +
    cross(k1 - sk * r) +
    `Q${pt(am, k1)} ${pt(am + sa * r, k1)}` +
    line(a1)
  );
}

/**
 * Connectors to light up along the selection path: a child connector when the
 * child and one of the union's partners are on the path, a partner connector
 * when that partner and one of the union's children are.
 */
export function pathConnectors(
  connectors: Connector[],
  items: Map<string, LayoutItem>,
  onPath: ReadonlySet<Id>,
): Set<string> {
  const out = new Set<string>();
  const on = (key: string) => {
    const it = items.get(key);
    return it?.kind === "person" && onPath.has(it.id);
  };
  for (const c of connectors) {
    const u = items.get(c.from);
    if (u?.kind !== "union" || !on(c.to)) continue;
    const others = c.kind === "child" ? u.partnerKeys : u.childKeys;
    if (others.some(on)) out.add(c.key);
  }
  return out;
}
