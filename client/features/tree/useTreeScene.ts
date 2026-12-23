import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { Orientation } from "@/features/explorer/store";
import { UNIT_SCALE, worldToScreen, type Camera } from "./camera";
import { connectorPath, type Connector } from "./connectors";
import type { LayoutItem } from "./layout";
import type { Pt } from "./orient";
import type { RegisterNode } from "./PersonNode";
import type { RegisterEdge } from "./Edges";
import { SceneController, type NodeState, type SceneFrame } from "./scene";
import {
  cardSize,
  levelFor,
  levelStyle,
  shrinkFor,
  type Level,
} from "./zoomLevels";

/** The current layout, as the scene's callbacks need to see it. */
export type Live = {
  byKey: ReadonlyMap<string, LayoutItem>;
  connectors: readonly Connector[];
  orientation: Orientation;
};

/**
 * What is on screen: every key the scene still draws, entering, settled or
 * exiting, with the last item and connectors known for it. An exiting node is
 * gone from the layout, so this is where it is still found.
 */
export type Shown = {
  items: ReadonlyMap<string, LayoutItem>;
  connectors: ReadonlyMap<string, Connector>;
};

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

const EMPTY: Shown = { items: new Map(), connectors: new Map() };

function nextShown(prev: Shown, keys: string[], live: Live): Shown {
  const items = new Map<string, LayoutItem>();
  for (const k of keys) {
    const it = live.byKey.get(k) ?? prev.items.get(k);
    if (it) items.set(k, it);
  }
  const connectors = new Map<string, Connector>();
  const on = (c: Connector) => items.has(c.from) && items.has(c.to);
  for (const c of live.connectors) if (on(c)) connectors.set(c.key, c);
  // A line from the old layout stays while one of its ends is leaving.
  for (const [k, c] of prev.connectors) {
    const leaving = !live.byKey.has(c.from) || !live.byKey.has(c.to);
    if (!connectors.has(k) && leaving && on(c)) connectors.set(k, c);
  }
  return { items, connectors };
}

/** Rounds to the device pixel grid, so the layer's text lands on whole pixels. */
function roundDp(v: number): number {
  const dpr = window.devicePixelRatio || 1;
  return Math.round(v * dpr) / dpr;
}

/**
 * A node at its world position times the camera's scale: moved, never
 * stretched, and on whole device pixels like the layer, so its text is crisp.
 */
function paintNode(el: HTMLElement, n: NodeState, s: number): void {
  el.style.transform = `translate(${roundDp(n.x * s)}px, ${roundDp(n.y * s)}px) translate(-50%, -50%) scale(${n.scale})`;
  el.style.opacity = String(n.opacity);
}

function paintEdge(
  el: SVGPathElement,
  c: Connector,
  f: SceneFrame,
  o: Orientation,
): void {
  const a = f.nodes.get(c.from);
  const b = f.nodes.get(c.to);
  if (!a || !b) return;
  const s = f.camera.scale;
  el.setAttribute(
    "d",
    connectorPath(c, { x: a.x * s, y: a.y * s }, { x: b.x * s, y: b.y * s }, o),
  );
  el.style.opacity = String(Math.min(a.opacity, b.opacity));
}

/** Whether two frames put every node in the same place, at the same scale and opacity. */
function sameNodes(
  a: ReadonlyMap<string, NodeState>,
  b: ReadonlyMap<string, NodeState>,
): boolean {
  if (a.size !== b.size) return false;
  for (const [k, n] of a) {
    const m = b.get(k);
    if (
      !m ||
      m.x !== n.x ||
      m.y !== n.y ||
      m.scale !== n.scale ||
      m.opacity !== n.opacity
    )
      return false;
  }
  return true;
}

/** Writes a level's badge style onto the canvas. */
function writeLevel(canvas: HTMLElement, level: Level, o: Orientation): void {
  for (const [k, v] of Object.entries(levelStyle(level, o))) {
    if (k.startsWith("--")) canvas.style.setProperty(k, v);
    else canvas.setAttribute(k, v);
  }
  canvas.dataset.level = String(level);
}

/** How far past the viewport a card still counts as on screen: half the widest box, and some. */
const SNAP_MARGIN = 160;

/**
 * Marks the nodes outside the viewport with `data-snap`, so a level change
 * resizes them at once: only the cards you can see animate their size.
 */
function markOffscreen(
  els: ReadonlyMap<string, HTMLElement>,
  f: SceneFrame,
  w: number,
  h: number,
): void {
  const { x, y, scale: s } = f.camera;
  for (const [k, el] of els) {
    const n = f.nodes.get(k);
    if (!n) continue;
    const sx = w / 2 + (n.x - x) * s;
    const sy = h / 2 + (n.y - y) * s;
    const off =
      sx < -SNAP_MARGIN ||
      sx > w + SNAP_MARGIN ||
      sy < -SNAP_MARGIN ||
      sy > h + SNAP_MARGIN;
    el.toggleAttribute("data-snap", off);
  }
}

/**
 * One SceneController per mount, painting straight onto the DOM in screen
 * space: the world layer only moves (the camera centre, on whole device
 * pixels), and each node and edge is placed at its world position times the
 * camera's scale. Nothing is stretched, so text stays sharp at every zoom.
 *
 * The camera's scale also picks the detail level (`zoomLevels.ts`), written
 * onto the canvas as `data-level`, `data-zoom`, `data-badge` and `--badge`,
 * only when it or the orientation changes. The cards' size follows the scale
 * itself, as `--card-w` and `--card-h`, whenever it changes.
 *
 * The only React state is which keys are on screen.
 */
export function useTreeScene() {
  const canvasRef = useRef<HTMLElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<SceneController | null>(null);
  const liveRef = useRef<Live | null>(null);
  const frameRef = useRef<SceneFrame | null>(null);
  const viewportRef = useRef({ w: 0, h: 0 });
  /** How far up from the window's bottom something covers the canvas. */
  const coverRef = useRef(0);
  const resizeRef = useRef<((glide?: boolean) => void) | null>(null);
  const nodeEls = useRef(new Map<string, HTMLElement>());
  const edgeEls = useRef(
    new Map<string, { el: SVGPathElement; c: Connector }>(),
  );
  const [shown, setShown] = useState<Shown>(EMPTY);
  const levelRef = useRef<Level | null>(null);
  const levelListeners = useRef(new Set<(l: Level) => void>());
  /** The zoom readout, written straight from the frame: no React render. */
  const zoomLabelRef = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // What the last frame painted: a frame that only pans rewrites the
    // layer's translation and nothing else.
    let last: {
      scale: number;
      o: Orientation;
      nodes: ReadonlyMap<string, NodeState>;
    } | null = null;
    let levelO: Orientation | null = null;
    let pct = "";
    let card = "";
    let shrink = "";
    const paint = (f: SceneFrame) => {
      frameRef.current = f;
      const { w, h } = viewportRef.current;
      const { x, y, scale: s } = f.camera;
      const o = liveRef.current?.orientation ?? "up";
      const world = worldRef.current;
      if (world)
        world.style.transform = `translate(${roundDp(w / 2 - x * s)}px, ${roundDp(h / 2 - y * s)}px)`;

      const prev = levelRef.current;
      const level = levelFor(s, prev ?? undefined);
      if (level !== prev || o !== levelO) {
        if (level !== prev) markOffscreen(nodeEls.current, f, w, h);
        writeLevel(canvas, level, o);
        if (level !== prev)
          canvas.dataset.zoom = prev !== null && level < prev ? "out" : "in";
        levelRef.current = level;
        levelO = o;
        if (level !== prev) for (const fn of levelListeners.current) fn(level);
      }

      // The cards' size follows the zoom: one write on the canvas, and only
      // when it changes, so a pan costs nothing here.
      const size = cardSize(s);
      const nextCard = `${size.w}x${size.h}`;
      if (nextCard !== card) {
        canvas.style.setProperty("--card-w", `${size.w}px`);
        canvas.style.setProperty("--card-h", `${size.h}px`);
        card = nextCard;
      }
      const nextShrink = shrinkFor(s).toFixed(3);
      if (nextShrink !== shrink) {
        canvas.style.setProperty("--shrink", nextShrink);
        shrink = nextShrink;
      }

      const nextPct = `${Math.round((s / UNIT_SCALE) * 100)}%`;
      if (nextPct !== pct && zoomLabelRef.current) {
        zoomLabelRef.current.textContent = nextPct;
        pct = nextPct;
      }

      if (
        last &&
        last.scale === s &&
        last.o === o &&
        sameNodes(last.nodes, f.nodes)
      )
        return;
      last = { scale: s, o, nodes: f.nodes };
      for (const [k, el] of nodeEls.current) {
        const n = f.nodes.get(k);
        if (n) paintNode(el, n, s);
      }
      for (const { el, c } of edgeEls.current.values()) paintEdge(el, c, f, o);
    };
    const scene = new SceneController({
      onFrame: paint,
      onPresence: (keys) => {
        const live = liveRef.current;
        if (live) setShown((prev) => nextShown(prev, keys, live));
      },
      // Read live, so a change in the system setting applies to the next change.
      reducedMotion: () => matchMedia(REDUCED_MOTION).matches,
    });
    sceneRef.current = scene;
    const resize = (glide = false) => {
      // The camera centres in the part of the canvas nothing covers: above
      // the top of the phone's sheet, when it rises over the canvas.
      const cover = coverRef.current;
      const covered =
        cover > 0
          ? Math.max(
              0,
              canvas.getBoundingClientRect().bottom -
                (window.innerHeight - cover),
            )
          : 0;
      const w = canvas.clientWidth;
      const h = Math.max(canvas.clientHeight - covered, 1);
      viewportRef.current = { w, h };
      scene.setViewport(w, h, glide);
    };
    resizeRef.current = resize;
    resize();
    const ro = new ResizeObserver(() => resize());
    ro.observe(canvas);
    return () => {
      resizeRef.current = null;
      ro.disconnect();
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  /** A node mounting is placed at once from the last frame, before paint. */
  const registerNode: RegisterNode = useCallback((key, el) => {
    if (!el) {
      nodeEls.current.delete(key);
      return;
    }
    nodeEls.current.set(key, el);
    const f = frameRef.current;
    const n = f?.nodes.get(key);
    if (f && n) paintNode(el, n, f.camera.scale);
  }, []);

  const registerEdge: RegisterEdge = useCallback((c, el) => {
    if (!el) {
      edgeEls.current.delete(c.key);
      return;
    }
    edgeEls.current.set(c.key, { el, c });
    const f = frameRef.current;
    if (f) paintEdge(el, c, f, liveRef.current?.orientation ?? "up");
  }, []);

  /**
   * Where the keys that pass `keep` are on screen, from the last frame:
   * centres in px from the canvas's top-left corner, with their own enter or
   * exit scale (cards are drawn at screen size, so the camera's scale is not
   * in it). Seen through `camera` if given (say, where the camera is
   * heading), else the frame's own.
   */
  const onScreen = useCallback(
    (keep: (key: string) => boolean, camera?: Camera) => {
      const f = frameRef.current;
      const out: { key: string; at: Pt; scale: number }[] = [];
      if (!f) return out;
      const c = camera ?? f.camera;
      const { w, h } = viewportRef.current;
      for (const [key, n] of f.nodes)
        if (keep(key))
          out.push({
            key,
            at: worldToScreen(c, n, w, h),
            scale: n.scale,
          });
      return out;
    },
    [],
  );

  /**
   * Something (the phone's sheet) now covers the bottom `px` of the window:
   * the view shrinks to what is left above it, and the tree glides to keep
   * its middle in the middle.
   */
  const setCover = useCallback((px: number) => {
    if (coverRef.current === px) return;
    coverRef.current = px;
    resizeRef.current?.(true);
  }, []);

  /** A node's wrapper on the page, if it is mounted. */
  const nodeEl = useCallback(
    (key: string) => nodeEls.current.get(key) ?? null,
    [],
  );

  /** The detail level the last frame was drawn at. */
  const level = useCallback(
    (): Level =>
      levelRef.current ?? levelFor(frameRef.current?.camera.scale ?? 1),
    [],
  );

  /** Calls `fn` on every level change; returns the unsubscribe. */
  const onLevel = useCallback((fn: (l: Level) => void) => {
    const set = levelListeners.current;
    set.add(fn);
    return () => {
      set.delete(fn);
    };
  }, []);

  return {
    canvasRef,
    worldRef,
    sceneRef,
    liveRef,
    viewportRef,
    setCover,
    shown,
    registerNode,
    registerEdge,
    onScreen,
    nodeEl,
    level,
    onLevel,
    zoomLabelRef,
  };
}
