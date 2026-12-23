import type { Pt } from "@/features/tree/orient";
import { panBy, zoomAt, type MapCamera } from "./mapCamera";

const FLY_MS = 550;
const easeOut = (t: number) => 1 - (1 - t) ** 3;

/**
 * Holds the map's camera. Gestures move it at once; `flyTo` eases to a new
 * view, through the zoom's logarithm so zooming feels even. Every change
 * goes to `onChange`.
 */
export class MapCameraController {
  private cam: MapCamera;
  private vw = 1;
  private vh = 1;
  private frame: number | null = null;

  constructor(
    initial: MapCamera,
    private readonly onChange: (c: MapCamera) => void,
    private readonly reducedMotion: () => boolean,
  ) {
    this.cam = initial;
  }

  get camera(): MapCamera {
    return this.cam;
  }

  setViewport(w: number, h: number): void {
    this.vw = w;
    this.vh = h;
  }

  private set(c: MapCamera): void {
    this.cam = c;
    this.onChange(c);
  }

  private stop(): void {
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
  }

  panBy(dx: number, dy: number): void {
    this.stop();
    this.set(panBy(this.cam, dx, dy, this.vw, this.vh));
  }

  zoomAt(screen: Pt, factor: number): void {
    this.stop();
    this.set(zoomAt(this.cam, screen, factor, this.vw, this.vh));
  }

  /** Zooms about the viewport's centre. */
  zoomBy(factor: number): void {
    this.zoomAt({ x: this.vw / 2, y: this.vh / 2 }, factor);
  }

  flyTo(to: MapCamera, animate = true): void {
    this.stop();
    if (!animate || this.reducedMotion()) {
      this.set(to);
      return;
    }
    const from = this.cam;
    const l0 = Math.log(from.scale);
    const l1 = Math.log(to.scale);
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / FLY_MS);
      const k = easeOut(t);
      this.set({
        x: from.x + (to.x - from.x) * k,
        y: from.y + (to.y - from.y) * k,
        scale: Math.exp(l0 + (l1 - l0) * k),
      });
      this.frame = t < 1 ? requestAnimationFrame(tick) : null;
    };
    this.frame = requestAnimationFrame(tick);
  }

  dispose(): void {
    this.stop();
  }
}
