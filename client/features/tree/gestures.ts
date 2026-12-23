import type { Pt } from "./orient";

/**
 * Tells a pan from a click. A pointer that moves less than `threshold` px
 * from where it went down is a click; past it, every move is a pan delta and
 * the click the browser fires on release is swallowed. `down()` always clears
 * a stale suppression, from a drag that ended without a click, and can set a
 * wider threshold for that press: a finger wanders more than a mouse.
 */
export function createDragTracker(threshold = 4) {
  let slop = threshold;
  let start: Pt | null = null;
  let last: Pt | null = null;
  let dragging = false;
  let suppress = false;

  return {
    down(p: Pt, pressThreshold = threshold): void {
      slop = pressThreshold;
      start = p;
      last = p;
      dragging = false;
      suppress = false;
    },
    /** The pan delta since the last move, or null while still a click. */
    move(p: Pt): Pt | null {
      if (!start || !last) return null;
      if (!dragging) {
        if (Math.hypot(p.x - start.x, p.y - start.y) < slop) return null;
        dragging = true;
      }
      const d = { x: p.x - last.x, y: p.y - last.y };
      last = p;
      return d;
    },
    up(): { dragged: boolean } {
      const dragged = dragging;
      if (dragged) suppress = true;
      start = null;
      last = null;
      dragging = false;
      return { dragged };
    },
    /** True once after a drag: the click that ends it should do nothing. */
    suppressClick(): boolean {
      const s = suppress;
      suppress = false;
      return s;
    },
  };
}

export type DragTracker = ReturnType<typeof createDragTracker>;

/**
 * The zoom factor for one step of a Safari trackpad pinch. Its gesture events
 * carry `scale` relative to where the pinch began, so a step zooms by the
 * ratio to the previous one. A bad or zero scale zooms by nothing.
 */
export function pinchStepFactor(lastScale: number, scale: number): number {
  if (!(lastScale > 0) || !(scale > 0)) return 1;
  if (!Number.isFinite(lastScale) || !Number.isFinite(scale)) return 1;
  return scale / lastScale;
}
