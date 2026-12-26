import { useCallback, useEffect, useRef, type RefObject } from "react";
import { createDragTracker, pinchStepFactor } from "./gestures";
import type { Pt } from "./orient";
import type { Box } from "./spatialNav";

/** How far a finger or pen may move in a tap before it is a pan, in px. */
const TOUCH_SLOP = 10;

const WHEEL_ZOOM = 0.01;
const LINE = 16; // px per wheel "line", for mice that scroll in lines

/**
 * Safari's trackpad pinch (gesturestart, gesturechange, gestureend), which
 * TypeScript's DOM types leave out. `scale` is relative to the pinch's start.
 */
type SafariGestureEvent = UIEvent & {
  readonly scale: number;
  readonly clientX: number;
  readonly clientY: number;
};

/** What the gestures move: the tree's scene, or the map's camera. */
export type Viewport = {
  panBy(dx: number, dy: number): void;
  zoomAt(screen: Pt, factor: number): void;
};

/** Shift+drag on empty canvas: a rectangle drawn on `overlay`, then `onEnd`. */
export type LassoOptions = {
  overlayRef: RefObject<HTMLElement | null>;
  /** The rectangle in canvas px, corners in drag order. Must be stable. */
  onEnd(rect: Box): void;
};

function drawLasso(el: HTMLElement | null, r: Box | null): void {
  if (!el) return;
  if (!r) {
    el.style.display = "none";
    return;
  }
  el.style.display = "block";
  el.style.left = `${Math.min(r.x0, r.x1)}px`;
  el.style.top = `${Math.min(r.y0, r.y1)}px`;
  el.style.width = `${Math.abs(r.x1 - r.x0)}px`;
  el.style.height = `${Math.abs(r.y1 - r.y0)}px`;
}

/**
 * Pans and zooms the canvas: drag to pan, wheel to pan, ctrl+wheel (and a
 * trackpad pinch: ctrl+wheel in most browsers, gesture events in Safari) to
 * zoom at the cursor, two fingers to pinch and pan, and shift+drag on empty
 * canvas to lasso. Returns `consumeClick`, true once for the click that ends
 * a drag, pinch or lasso, or a shift+drag from a card that ends off it: that
 * click should do nothing.
 */
export function useViewportGestures(
  canvasRef: RefObject<HTMLElement | null>,
  sceneRef: RefObject<Viewport | null>,
  lasso?: LassoOptions,
): { consumeClick(): boolean } {
  const overlayRef = lasso?.overlayRef;
  const onEnd = lasso?.onEnd;
  const consume = useRef<() => boolean>(() => false);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const tracker = createDragTracker();
    const pointers = new Map<number, Pt>();
    let pinch: { mid: Pt; dist: number } | null = null;
    let pinched = false;
    /** A shift+drag from empty canvas, once started: no pan, no pinch. */
    let rect: Box | null = null;
    /** A shift+press on a card, left alone for the card's click. */
    let shiftCard: { id: number; button: Element } | null = null;
    /** That press ended off its card: the click goes to the canvas. */
    let strayClick = false;
    /** Safari's pinch scale at the last gesture event, while one runs. */
    let gestureScale: number | null = null;
    consume.current = () => {
      const s = tracker.suppressClick() || pinched || strayClick;
      pinched = false;
      strayClick = false;
      return s;
    };

    const local = (e: { clientX: number; clientY: number }): Pt => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const twoFingers = () => {
      const [a, b] = [...pointers.values()] as [Pt, Pt];
      return {
        mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        dist: Math.hypot(a.x - b.x, a.y - b.y),
      };
    };

    // Throws for a pointer the browser no longer counts as active.
    const capture = (id: number) => {
      try {
        if (!el.hasPointerCapture(id)) el.setPointerCapture(id);
      } catch {
        // Nothing to capture; the gesture still works without it.
      }
    };

    const down = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      // The first finger down means no other is: any still listed was lifted
      // without a word (its card left the page), and would make this a pinch.
      if (e.isPrimary) for (const id of [...pointers.keys()]) drop(id);
      if (rect) return; // a second finger during a lasso
      const p = local(e);
      strayClick = false;
      if (onEnd && e.shiftKey && pointers.size === 0) {
        // Shift on a card is for the click (add to the selection): no drag.
        const button = (e.target as Element).closest("button");
        if (button) {
          shiftCard = { id: e.pointerId, button };
          return;
        }
        pointers.set(e.pointerId, p);
        tracker.down(p);
        pinched = false;
        rect = { x0: p.x, y0: p.y, x1: p.x, y1: p.y };
        return;
      }
      pointers.set(e.pointerId, p);
      if (pointers.size === 1) {
        // A fingertip rolls a few px in a tap: only a mouse is held to 4.
        tracker.down(p, e.pointerType === "mouse" ? undefined : TOUCH_SLOP);
        pinched = false;
      } else if (pointers.size === 2) {
        pinch = twoFingers();
        pinched = true;
        for (const id of pointers.keys()) capture(id);
      }
    };
    /** Forgets a pointer; `finish` completes a lasso, else it is dropped. */
    const release = (id: number, finish: boolean) => {
      if (!pointers.delete(id)) return;
      if (pointers.size < 2) pinch = null;
      if (pointers.size === 1) {
        // The finger left after a pinch pans on, from where it is now.
        const [p] = pointers.values();
        tracker.down(p!, TOUCH_SLOP);
      }
      if (pointers.size > 0) return;
      const { dragged } = tracker.up();
      // A dropped drag sends no click, so none is left to swallow: without
      // this, the next one (even a keyboard Enter) would be.
      if (!finish) tracker.suppressClick();
      const r = rect;
      rect = null;
      drawLasso(overlayRef?.current ?? null, null);
      if (r && dragged && finish) onEnd?.(r);
    };
    const drop = (id: number) => release(id, false);
    const up = (e: PointerEvent) => {
      if (shiftCard?.id === e.pointerId) {
        // Let go off the card, the click lands on the canvas, which would
        // clear the selection the shift was adding to.
        const on = (e.target as Element).closest("button");
        strayClick = on !== shiftCard.button;
        shiftCard = null;
      }
      release(e.pointerId, true);
    };
    const cancel = (e: PointerEvent) => {
      if (shiftCard?.id === e.pointerId) shiftCard = null;
      drop(e.pointerId);
    };
    // A finger starts out captured by the card under it. The canvas taking it
    // over makes the card lose it, and that event bubbles here mid-pan: only
    // the canvas's own loss ends the gesture.
    const lostCapture = (e: PointerEvent) => {
      if (e.target === el) cancel(e);
    };
    const move = (e: PointerEvent) => {
      if (!pointers.has(e.pointerId)) return;
      // A mouse let go outside the window never sent its pointerup here.
      if (e.pointerType === "mouse" && e.buttons === 0) {
        drop(e.pointerId);
        return;
      }
      const scene = sceneRef.current;
      const p = local(e);
      pointers.set(e.pointerId, p);
      if (rect) {
        rect.x1 = p.x;
        rect.y1 = p.y;
        if (!tracker.move(p)) return; // still a click
        capture(e.pointerId);
        drawLasso(overlayRef?.current ?? null, rect);
        return;
      }
      if (pinch && pointers.size >= 2) {
        const next = twoFingers();
        scene?.panBy(next.mid.x - pinch.mid.x, next.mid.y - pinch.mid.y);
        if (pinch.dist > 0) scene?.zoomAt(next.mid, next.dist / pinch.dist);
        pinch = next;
        return;
      }
      const d = tracker.move(p);
      if (!d) return;
      // Captured only once it is a drag: a capture from the start would send
      // a plain click to the canvas instead of the card under it.
      capture(e.pointerId);
      scene?.panBy(d.x, d.y);
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const scene = sceneRef.current;
      // Safari zooms by its gesture events: a ctrl+wheel during one would
      // zoom twice.
      if (e.ctrlKey && gestureScale !== null) return;
      const k =
        e.deltaMode === 1 ? LINE : e.deltaMode === 2 ? el.clientHeight : 1;
      if (e.ctrlKey)
        scene?.zoomAt(local(e), Math.exp(-e.deltaY * k * WHEEL_ZOOM));
      else scene?.panBy(-e.deltaX * k, -e.deltaY * k);
    };

    // Safari's trackpad pinch; without preventDefault it zooms the page.
    const gestureStart = (e: Event) => {
      e.preventDefault();
      gestureScale = 1;
    };
    const gestureChange = (e: Event) => {
      e.preventDefault();
      const g = e as SafariGestureEvent;
      const factor = pinchStepFactor(gestureScale ?? 1, g.scale);
      if (g.scale > 0) gestureScale = g.scale;
      sceneRef.current?.zoomAt(local(g), factor);
    };
    const gestureEnd = (e: Event) => {
      e.preventDefault();
      gestureScale = null;
    };

    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", cancel);
    el.addEventListener("lostpointercapture", lostCapture);
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("gesturestart", gestureStart, { passive: false });
    el.addEventListener("gesturechange", gestureChange, { passive: false });
    el.addEventListener("gestureend", gestureEnd, { passive: false });
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", cancel);
      el.removeEventListener("lostpointercapture", lostCapture);
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("gesturestart", gestureStart);
      el.removeEventListener("gesturechange", gestureChange);
      el.removeEventListener("gestureend", gestureEnd);
      consume.current = () => false;
    };
  }, [canvasRef, sceneRef, overlayRef, onEnd]);

  const consumeClick = useCallback(() => consume.current(), []);
  return { consumeClick };
}
