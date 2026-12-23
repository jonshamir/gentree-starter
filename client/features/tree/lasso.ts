import type { Pt } from "./orient";

/** The keys whose centres fall inside the rectangle, edges included. */
export function keysInRect(
  rect: { x0: number; y0: number; x1: number; y1: number },
  nodes: { key: string; at: Pt }[],
): string[] {
  const minX = Math.min(rect.x0, rect.x1);
  const maxX = Math.max(rect.x0, rect.x1);
  const minY = Math.min(rect.y0, rect.y1);
  const maxY = Math.max(rect.y0, rect.y1);
  return nodes
    .filter(
      ({ at }) => at.x >= minX && at.x <= maxX && at.y >= minY && at.y <= maxY,
    )
    .map((n) => n.key);
}
