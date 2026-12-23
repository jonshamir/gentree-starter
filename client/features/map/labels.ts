/**
 * A pin's label to place: its screen point, the label's width in px, and
 * the gap from the point to the text (by default `GAP`).
 */
export type LabelCandidate = {
  id: string;
  x: number;
  y: number;
  width: number;
  gap?: number;
};
type Rect = { x0: number; y0: number; x1: number; y1: number };

const HEIGHT = 14;
const GAP = 6; // from the pin's centre to the text
const PIN = 4; // half a pin, as an obstacle

const overlaps = (a: Rect, b: Rect) =>
  a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

/**
 * Greedy placement, in the order given (most important first): each label
 * goes to the right of its pin, or else to the left, if it overlaps no label
 * already placed and no other pin, and stays inside the viewport. Returns
 * the side per id.
 */
export function placeLabels(
  candidates: LabelCandidate[],
  vw: number,
  vh: number,
): Map<string, "right" | "left"> {
  const placed: Rect[] = [];
  const pins = candidates.map((c) => ({
    id: c.id,
    r: { x0: c.x - PIN, y0: c.y - PIN, x1: c.x + PIN, y1: c.y + PIN },
  }));
  const out = new Map<string, "right" | "left">();
  for (const c of candidates) {
    const y0 = c.y - HEIGHT / 2;
    const y1 = c.y + HEIGHT / 2;
    if (y0 < 0 || y1 > vh) continue;
    const gap = c.gap ?? GAP;
    const sides = [
      ["right", { x0: c.x + gap, y0, x1: c.x + gap + c.width, y1 }],
      ["left", { x0: c.x - gap - c.width, y0, x1: c.x - gap, y1 }],
    ] as const;
    for (const [side, r] of sides) {
      if (r.x0 < 0 || r.x1 > vw) continue;
      if (placed.some((p) => overlaps(p, r))) continue;
      if (pins.some((p) => p.id !== c.id && overlaps(p.r, r))) continue;
      placed.push(r);
      out.set(c.id, side);
      break;
    }
  }
  return out;
}

/** A rough width for a label, without measuring: enough to avoid overlaps. */
export const labelWidth = (text: string, fontPx = 11) =>
  Math.ceil(text.length * fontPx * 0.58);

/** A point to cluster: its screen position and how much it matters. */
export type ClusterInput = { id: string; x: number; y: number; weight: number };
/** Points drawn as one marker, at the position of the heaviest (`ids[0]`). */
export type Cluster = { ids: string[]; x: number; y: number };

/**
 * Groups points closer than `radius` px, so pins that would sit on top of
 * each other become one marker. Greedy, heaviest first: each point joins
 * the first cluster whose anchor is within the radius, else starts one.
 */
export function clusterPoints(
  points: ClusterInput[],
  radius: number,
): Cluster[] {
  const sorted = [...points].sort(
    (a, b) => b.weight - a.weight || (a.id < b.id ? -1 : 1),
  );
  const clusters: Cluster[] = [];
  for (const p of sorted) {
    const near = clusters.find(
      (c) => Math.hypot(c.x - p.x, c.y - p.y) < radius,
    );
    if (near) near.ids.push(p.id);
    else clusters.push({ ids: [p.id], x: p.x, y: p.y });
  }
  return clusters;
}

/** A place's name for a map label: up to the first comma or bracket. */
export function shortPlaceName(name: string): string {
  const cut = name.split(/[,(]/)[0]!.trim();
  return cut || name;
}
