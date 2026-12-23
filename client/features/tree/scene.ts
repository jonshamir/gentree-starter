import {
  fitCamera,
  panBy as panCamera,
  zoomAt as zoomCamera,
  type Bounds,
  type Camera,
} from "./camera";
import type { Pt } from "./orient";
import { CARD_WORLD } from "./zoomLevels";
import { isSettled, stepSpring, type Spring } from "./springs";

export type NodeState = {
  x: number;
  y: number;
  scale: number;
  opacity: number;
};
export type SceneFrame = {
  camera: Camera;
  nodes: ReadonlyMap<string, NodeState>;
};
export type SceneTarget = { at: Pt; origin: string | null };
export type SceneOptions = {
  onFrame(frame: SceneFrame): void;
  onPresence(keys: string[]): void;
  reducedMotion(): boolean;
  schedule?(cb: (now: number) => void): () => void;
};

const ENTER_SCALE = 0.5;
const SOFT_TOL = 0.01; // scale and opacity
const CAMERA_SCALE_TOL = 0.002;
const FIRST_DT = 1 / 60;
/** Siblings out of one badge leave it one after another, but not for long. */
const ENTER_STAGGER = 0.03; // seconds
const ENTER_STAGGER_MAX = 0.12;

/** A spring plus its target. */
type Axis = { s: Spring; to: number; tol: number };
const axis = (x: number, tol = 0.5): Axis => ({
  s: { x, v: 0 },
  to: x,
  tol,
});

type Node = {
  x: Axis;
  y: Axis;
  scale: Axis;
  opacity: Axis;
  origin: string | null;
  exiting: boolean;
  /** Seconds this node waits at its origin before it starts to move. */
  delay: number;
};

function stepAxis(a: Axis, dt: number): boolean {
  if (isSettled(a.s, a.to, a.tol)) {
    a.s = { x: a.to, v: 0 };
    return false;
  }
  a.s = stepSpring(a.s, a.to, dt);
  if (isSettled(a.s, a.to, a.tol)) a.s = { x: a.to, v: 0 };
  return true;
}

const snapAxis = (a: Axis) => {
  a.s = { x: a.to, v: 0 };
};
const settledAxis = (a: Axis) => isSettled(a.s, a.to, a.tol);

function defaultSchedule(cb: (now: number) => void): () => void {
  const id = requestAnimationFrame(cb);
  return () => cancelAnimationFrame(id);
}

export class SceneController {
  private readonly o: SceneOptions;
  private readonly schedule: (cb: (now: number) => void) => () => void;
  private nodes = new Map<string, Node>();
  private targetKeys: string[] = [];
  private cam = { x: axis(0), y: axis(0), scale: axis(1, CAMERA_SCALE_TOL) };
  private vw = 0;
  private vh = 0;
  private presence: string[] = [];
  private cancel: (() => void) | null = null;
  private lastNow: number | null = null;
  private disposed = false;

  constructor(o: SceneOptions) {
    this.o = o;
    this.schedule = o.schedule ?? defaultSchedule;
  }

  /**
   * The size of the view the camera centres in. With `glide`, a change of
   * height (a sheet rising over the bottom) first leaves the picture where
   * it is, then springs so the point that was in the middle is in the
   * middle again.
   */
  setViewport(width: number, height: number, glide = false): void {
    if (
      glide &&
      !this.disposed &&
      this.vh > 0 &&
      height !== this.vh &&
      !this.o.reducedMotion()
    ) {
      this.cam.y.s.x += (height - this.vh) / (2 * this.cam.scale.s.x);
      this.vw = width;
      this.vh = height;
      this.afterChange();
      return;
    }
    this.vw = width;
    this.vh = height;
    this.emit();
  }

  setTargets(
    targets: ReadonlyMap<string, SceneTarget>,
    anchor: string | null,
  ): void {
    if (this.disposed) return;

    // 1. Anchor shift: the world rearranges around the thing the user touched.
    const a = anchor === null ? undefined : this.nodes.get(anchor);
    const at = anchor === null ? undefined : targets.get(anchor)?.at;
    if (a && at) {
      const dx = at.x - a.x.s.x;
      const dy = at.y - a.y.s.x;
      for (const n of this.nodes.values()) {
        n.x.s.x += dx;
        n.y.s.x += dy;
      }
      this.cam.x.s.x += dx;
      this.cam.x.to += dx;
      this.cam.y.s.x += dy;
      this.cam.y.to += dy;
    }

    // 2. Update, enter and exit. Entering keys look at the pre-existing nodes only.
    const existing = new Map(this.nodes);
    const entering = new Map<string, number>(); // per origin, for the stagger
    for (const [key, t] of targets) {
      const n = existing.get(key);
      if (n) {
        n.exiting = false;
        n.origin = t.origin;
        n.x.to = t.at.x;
        n.y.to = t.at.y;
        n.scale.to = 1;
        n.opacity.to = 1;
      } else {
        const from = (t.origin !== null && existing.get(t.origin)) || null;
        const start = from
          ? { x: from.x.s.x, y: from.y.s.x }
          : { x: t.at.x, y: t.at.y };
        const nth = from ? (entering.get(t.origin!) ?? 0) : 0;
        if (from) entering.set(t.origin!, nth + 1);
        const node: Node = {
          x: axis(start.x),
          y: axis(start.y),
          scale: axis(ENTER_SCALE, SOFT_TOL),
          opacity: axis(0, SOFT_TOL),
          origin: t.origin,
          exiting: false,
          delay: Math.min(nth * ENTER_STAGGER, ENTER_STAGGER_MAX),
        };
        node.x.to = t.at.x;
        node.y.to = t.at.y;
        node.scale.to = 1;
        node.opacity.to = 1;
        this.nodes.set(key, node);
      }
    }
    for (const [key, n] of existing) {
      if (targets.has(key)) continue;
      n.exiting = true;
      n.delay = 0;
      const dest = n.origin === null ? undefined : targets.get(n.origin);
      n.x.to = dest ? dest.at.x : n.x.s.x;
      n.y.to = dest ? dest.at.y : n.y.s.x;
      n.scale.to = ENTER_SCALE;
      n.opacity.to = 0;
    }

    // Stable order: targets in insertion order, then exiting keys.
    const ordered = new Map<string, Node>();
    this.targetKeys = [...targets.keys()];
    for (const k of this.targetKeys) ordered.set(k, this.nodes.get(k)!);
    for (const [k, n] of this.nodes) if (!targets.has(k)) ordered.set(k, n);
    this.nodes = ordered;

    if (this.o.reducedMotion()) this.snapAll();
    this.afterChange();
  }

  /**
   * Moves the view by (dx, dy) screen px. Animated, it springs there from
   * where the camera is heading, so quick repeats add up; reduced motion
   * snaps.
   */
  panBy(dx: number, dy: number, animate = false): void {
    if (!animate || this.o.reducedMotion()) {
      this.setCamera(panCamera(this.camera(), dx, dy));
      return;
    }
    if (this.disposed) return;
    const to = panCamera(this.cameraTarget(), dx, dy);
    this.cam.x.to = to.x;
    this.cam.y.to = to.y;
    this.afterChange();
  }

  /** Where the camera is heading: the camera itself once it settles. */
  cameraTarget(): Camera {
    return { x: this.cam.x.to, y: this.cam.y.to, scale: this.cam.scale.to };
  }

  zoomAt(screen: Pt, factor: number): void {
    this.setCamera(zoomCamera(this.camera(), screen, factor, this.vw, this.vh));
  }

  fit(focusKey: string | null, animate: boolean): void {
    if (this.disposed || this.targetKeys.length === 0) return;
    const b: Bounds = {
      minX: Infinity,
      minY: Infinity,
      maxX: -Infinity,
      maxY: -Infinity,
    };
    for (const k of this.targetKeys) {
      const n = this.nodes.get(k)!;
      b.minX = Math.min(b.minX, n.x.to - CARD_WORLD.w / 2);
      b.maxX = Math.max(b.maxX, n.x.to + CARD_WORLD.w / 2);
      b.minY = Math.min(b.minY, n.y.to - CARD_WORLD.h / 2);
      b.maxY = Math.max(b.maxY, n.y.to + CARD_WORLD.h / 2);
    }
    const f = focusKey === null ? undefined : this.nodes.get(focusKey);
    const focus =
      f && !f.exiting
        ? { x: f.x.to, y: f.y.to }
        : { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 };
    const c = fitCamera(b, focus, this.vw, this.vh);
    this.cam.x.to = c.x;
    this.cam.y.to = c.y;
    this.cam.scale.to = c.scale;
    if (!animate || this.o.reducedMotion()) {
      snapAxis(this.cam.x);
      snapAxis(this.cam.y);
      snapAxis(this.cam.scale);
    }
    this.afterChange();
  }

  /**
   * Brings a card to the middle of the view, keeping the zoom. False when
   * the card is not in the tree (or on its way out).
   */
  centerOn(key: string, animate: boolean): boolean {
    const n = this.nodes.get(key);
    if (this.disposed || !n || n.exiting) return false;
    this.cam.x.to = n.x.to;
    this.cam.y.to = n.y.to;
    if (!animate || this.o.reducedMotion()) {
      snapAxis(this.cam.x);
      snapAxis(this.cam.y);
    }
    this.afterChange();
    return true;
  }

  dispose(): void {
    this.disposed = true;
    this.cancel?.();
    this.cancel = null;
  }

  // --- internals ---

  private camera(): Camera {
    return {
      x: this.cam.x.s.x,
      y: this.cam.y.s.x,
      scale: this.cam.scale.s.x,
    };
  }

  private setCamera(c: Camera): void {
    if (this.disposed) return;
    for (const [a, v] of [
      [this.cam.x, c.x],
      [this.cam.y, c.y],
      [this.cam.scale, c.scale],
    ] as const) {
      a.to = v;
      snapAxis(a);
    }
    this.afterChange();
  }

  private snapAll(): void {
    for (const [k, n] of [...this.nodes]) {
      if (n.exiting) {
        this.nodes.delete(k);
        continue;
      }
      n.delay = 0;
      for (const a of [n.x, n.y, n.scale, n.opacity]) snapAxis(a);
    }
    for (const a of [this.cam.x, this.cam.y, this.cam.scale]) snapAxis(a);
  }

  private afterChange(): void {
    this.pruneSettledExits();
    this.emitPresence();
    this.emit();
    this.ensureLoop();
  }

  private pruneSettledExits(): void {
    for (const [k, n] of [...this.nodes]) {
      if (
        n.exiting &&
        settledAxis(n.x) &&
        settledAxis(n.y) &&
        settledAxis(n.scale) &&
        settledAxis(n.opacity)
      )
        this.nodes.delete(k);
    }
  }

  private allSettled(): boolean {
    for (const a of [this.cam.x, this.cam.y, this.cam.scale]) {
      if (!settledAxis(a)) return false;
    }
    for (const n of this.nodes.values()) {
      if (
        n.delay > 0 ||
        !settledAxis(n.x) ||
        !settledAxis(n.y) ||
        !settledAxis(n.scale) ||
        !settledAxis(n.opacity)
      )
        return false;
    }
    return true;
  }

  private ensureLoop(): void {
    if (this.disposed || this.cancel) return;
    if (this.allSettled()) {
      this.lastNow = null;
      return;
    }
    this.cancel = this.schedule(this.tick);
  }

  private tick = (now: number): void => {
    this.cancel = null;
    if (this.disposed) return;
    const dt = this.lastNow === null ? FIRST_DT : (now - this.lastNow) / 1000;
    this.lastNow = now;
    for (const a of [this.cam.x, this.cam.y, this.cam.scale]) stepAxis(a, dt);
    for (const [k, n] of [...this.nodes]) {
      if (n.delay > 0) {
        n.delay -= dt;
        continue;
      }
      stepAxis(n.x, dt);
      stepAxis(n.y, dt);
      stepAxis(n.scale, dt);
      stepAxis(n.opacity, dt);
      if (
        n.exiting &&
        settledAxis(n.x) &&
        settledAxis(n.y) &&
        settledAxis(n.scale) &&
        settledAxis(n.opacity)
      )
        this.nodes.delete(k);
    }
    this.emitPresence();
    this.emit();
    this.ensureLoop();
  };

  private emit(): void {
    if (this.disposed) return;
    const nodes = new Map<string, NodeState>();
    for (const [k, n] of this.nodes) {
      nodes.set(k, {
        x: n.x.s.x,
        y: n.y.s.x,
        scale: n.scale.s.x,
        opacity: n.opacity.s.x,
      });
    }
    this.o.onFrame({ camera: this.camera(), nodes });
  }

  private emitPresence(): void {
    const keys = [...this.nodes.keys()];
    if (
      keys.length === this.presence.length &&
      keys.every((k, i) => k === this.presence[i])
    )
      return;
    this.presence = keys;
    this.o.onPresence(keys);
  }
}
