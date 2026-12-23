import type { Pt } from "@/features/tree/orient";
import { WORLD } from "./projection";

/** The world point (x, y) sits at the viewport centre; `scale` is px per unit. */
export type MapCamera = { x: number; y: number; scale: number };
export type MapBounds = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
};

/** About a third of a city across at the closest. */
export const MAX_SCALE = 600;
/** A single place, or a few close together, is shown at about this zoom. */
const FIT_MAX = 120;
const PADDING = 40;

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

/**
 * The farthest out: the world's width fills the viewport. (Filling the
 * height too would, in a tall narrow panel, keep a wide spread of places
 * from ever fitting.)
 */
export const minScale = (vw: number) => Math.max(vw / WORLD, 0.05);

/** One axis: inside the world, or centred on it when the view is larger. */
function clampAxis(v: number, half: number): number {
  return half * 2 >= WORLD ? WORLD / 2 : clamp(v, half, WORLD - half);
}

/** Keeps the camera over the world, so no empty band shows past its edge. */
export function clampCamera(c: MapCamera, vw: number, vh: number): MapCamera {
  const scale = clamp(c.scale, minScale(vw), MAX_SCALE);
  return {
    scale,
    x: clampAxis(c.x, vw / (2 * scale)),
    y: clampAxis(c.y, vh / (2 * scale)),
  };
}

export function toScreen(c: MapCamera, p: Pt, vw: number, vh: number): Pt {
  return {
    x: (p.x - c.x) * c.scale + vw / 2,
    y: (p.y - c.y) * c.scale + vh / 2,
  };
}

export function toWorld(c: MapCamera, p: Pt, vw: number, vh: number): Pt {
  return {
    x: (p.x - vw / 2) / c.scale + c.x,
    y: (p.y - vh / 2) / c.scale + c.y,
  };
}

export function zoomAt(
  c: MapCamera,
  screen: Pt,
  factor: number,
  vw: number,
  vh: number,
): MapCamera {
  const scale = clamp(c.scale * factor, minScale(vw), MAX_SCALE);
  const w = toWorld(c, screen, vw, vh);
  return clampCamera(
    {
      scale,
      x: w.x - (screen.x - vw / 2) / scale,
      y: w.y - (screen.y - vh / 2) / scale,
    },
    vw,
    vh,
  );
}

export function panBy(
  c: MapCamera,
  dx: number,
  dy: number,
  vw: number,
  vh: number,
): MapCamera {
  return clampCamera(
    { ...c, x: c.x - dx / c.scale, y: c.y - dy / c.scale },
    vw,
    vh,
  );
}

export function boundsOf(points: Pt[]): MapBounds | null {
  if (points.length === 0) return null;
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  return {
    minX: Math.min(...xs),
    minY: Math.min(...ys),
    maxX: Math.max(...xs),
    maxY: Math.max(...ys),
  };
}

/** The camera that shows the bounds with a margin; no bounds shows the world. */
export function fitBounds(
  b: MapBounds | null,
  vw: number,
  vh: number,
): MapCamera {
  if (!b)
    return clampCamera(
      { x: WORLD / 2, y: WORLD * 0.42, scale: minScale(vw) },
      vw,
      vh,
    );
  const w = Math.max(b.maxX - b.minX, 1e-6);
  const h = Math.max(b.maxY - b.minY, 1e-6);
  const scale = clamp(
    Math.min((vw - 2 * PADDING) / w, (vh - 2 * PADDING) / h),
    minScale(vw),
    FIT_MAX,
  );
  return clampCamera(
    { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2, scale },
    vw,
    vh,
  );
}
