import type { Pt } from "./orient";

export type Direction = "left" | "right" | "up" | "down";

/** Unit vectors in screen space: y grows downwards. */
const UNIT: Record<Direction, Pt> = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
};

/**
 * The candidate an arrow key moves to: the nearest one inside the 90° cone
 * around `dir`, scored by distance + 2 × its offset across that direction,
 * so a card straight ahead beats a nearer one off to the side. Null when
 * the cone is empty.
 */
export function nearestInDirection(
  from: Pt,
  dir: Direction,
  candidates: { key: string; at: Pt }[],
): string | null {
  const u = UNIT[dir];
  let best: string | null = null;
  let bestScore = Infinity;
  for (const c of candidates) {
    const dx = c.at.x - from.x;
    const dy = c.at.y - from.y;
    const along = dx * u.x + dy * u.y;
    const across = Math.abs(dx * u.y - dy * u.x);
    if (along <= 0 || across > along) continue;
    const score = Math.hypot(dx, dy) + 2 * across;
    if (score < bestScore) {
      bestScore = score;
      best = c.key;
    }
  }
  return best;
}

/** A box on screen, in px from the viewport's top-left corner. */
export type Box = { x0: number; y0: number; x1: number; y1: number };

/**
 * How far to pan, in screen px, so the box sits at least `margin` px inside
 * a vw × vh viewport. Zero on an axis where it already does.
 */
export function revealOffset(
  box: Box,
  vw: number,
  vh: number,
  margin: number,
): Pt {
  const axis = (lo: number, hi: number, size: number) =>
    lo < margin ? margin - lo : hi > size - margin ? size - margin - hi : 0;
  return { x: axis(box.x0, box.x1, vw), y: axis(box.y0, box.y1, vh) };
}
