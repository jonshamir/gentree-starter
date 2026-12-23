import type { Pt } from "./orient";

/** The world point (x, y) sits at the viewport centre. */
export type Camera = { x: number; y: number; scale: number };
export type Bounds = { minX: number; minY: number; maxX: number; maxY: number };

export const SCALE = { min: 0.15, max: 1.5 };
/** The scale the zoom readout calls 100%, and that "Zoom to 100%" returns to. */
export const UNIT_SCALE = 0.75;
const PADDING = 48;
const FIT_SCALE = { min: 0.75, max: 1 };

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

export function worldToScreen(c: Camera, p: Pt, vw: number, vh: number): Pt {
  return {
    x: (p.x - c.x) * c.scale + vw / 2,
    y: (p.y - c.y) * c.scale + vh / 2,
  };
}

export function screenToWorld(c: Camera, p: Pt, vw: number, vh: number): Pt {
  return {
    x: (p.x - vw / 2) / c.scale + c.x,
    y: (p.y - vh / 2) / c.scale + c.y,
  };
}

export function zoomAt(
  c: Camera,
  screen: Pt,
  factor: number,
  vw: number,
  vh: number,
): Camera {
  const scale = clamp(c.scale * factor, SCALE.min, SCALE.max);
  const w = screenToWorld(c, screen, vw, vh);
  return {
    scale,
    x: w.x - (screen.x - vw / 2) / scale,
    y: w.y - (screen.y - vh / 2) / scale,
  };
}

export function panBy(c: Camera, dx: number, dy: number): Camera {
  return { ...c, x: c.x - dx / c.scale, y: c.y - dy / c.scale };
}

/**
 * One axis of `fitCamera`. When the bounds fit (`fits`, from the unclamped
 * fit), they are centred. Otherwise the camera follows the focus but stops
 * where the padded bounds would leave the screen, so no empty margin shows.
 */
function fitAxis(
  min: number,
  max: number,
  focus: number,
  view: number,
  scale: number,
  fits: boolean,
): number {
  const mid = (min + max) / 2;
  if (fits) return mid;
  const inner = view / (2 * scale) - PADDING / scale;
  const lo = min + inner;
  const hi = max - inner;
  return lo > hi ? mid : clamp(focus, lo, hi);
}

/**
 * The first view: everything, if it fits at a readable scale. If not, the
 * scale stays readable (`FIT_SCALE.min`) and each axis that does not fit
 * follows the focus while the tree still fills the screen.
 */
export function fitCamera(
  b: Bounds,
  focus: Pt,
  vw: number,
  vh: number,
): Camera {
  const w = Math.max(b.maxX - b.minX, 1);
  const h = Math.max(b.maxY - b.minY, 1);
  // Unclamped fits per axis: comparing them with `scale` (rather than
  // multiplying the extent back) leaves no float rounding at the edge.
  const fitX = (vw - 2 * PADDING) / w;
  const fitY = (vh - 2 * PADDING) / h;
  const scale = clamp(Math.min(fitX, fitY), FIT_SCALE.min, FIT_SCALE.max);
  return {
    x: fitAxis(b.minX, b.maxX, focus.x, vw, scale, fitX >= scale),
    y: fitAxis(b.minY, b.maxY, focus.y, vh, scale, fitY >= scale),
    scale,
  };
}
