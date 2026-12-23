import { describe, expect, it } from "vitest";
import { worldToScreen } from "./camera";
import { SceneController, type SceneFrame, type SceneTarget } from "./scene";

const VW = 800;
const VH = 600;

function rig(reduced = false) {
  const queue: ((now: number) => void)[] = [];
  const frames: SceneFrame[] = [];
  const presences: string[][] = [];
  let now = 0;
  let cancelled = 0;
  const scene = new SceneController({
    onFrame: (f) => frames.push(f),
    onPresence: (k) => presences.push(k),
    reducedMotion: () => reduced,
    schedule: (cb) => {
      queue.push(cb);
      return () => {
        cancelled++;
        const i = queue.indexOf(cb);
        if (i >= 0) queue.splice(i, 1);
      };
    },
  });
  scene.setViewport(VW, VH);
  const step = () => {
    const cb = queue.shift();
    if (!cb) return false;
    now += 16;
    cb(now);
    return true;
  };
  const run = (max = 600) => {
    let n = 0;
    while (n < max && step()) n++;
    return n;
  };
  const last = () => frames[frames.length - 1]!;
  return {
    scene,
    queue,
    frames,
    presences,
    step,
    run,
    last,
    cancelled: () => cancelled,
  };
}

const T = (
  x: number,
  y: number,
  origin: string | null = null,
): SceneTarget => ({
  at: { x, y },
  origin,
});

describe("SceneController", () => {
  it("keeps the anchor still on screen in the first frame after new targets", () => {
    const r = rig();
    r.scene.setTargets(
      new Map([
        ["a", T(0, 0)],
        ["b", T(200, 0)],
      ]),
      null,
    );
    r.scene.fit("a", false);
    r.run();
    const before = r.last();
    const sb = worldToScreen(before.camera, before.nodes.get("b")!, VW, VH);

    r.scene.setTargets(
      new Map([
        ["b", T(-340, 90)],
        ["c", T(10, 10, "b")],
      ]),
      "b",
    );
    r.frames.length = 0;
    r.step();
    const f = r.frames[0]!;
    const sa = worldToScreen(f.camera, f.nodes.get("b")!, VW, VH);
    expect(Math.abs(sa.x - sb.x)).toBeLessThan(0.5);
    expect(Math.abs(sa.y - sb.y)).toBeLessThan(0.5);
  });

  it("moves every node to its target and stops scheduling once settled", () => {
    const r = rig();
    r.scene.setTargets(
      new Map([
        ["a", T(0, 0)],
        ["b", T(120, 80, "a")],
      ]),
      null,
    );
    r.scene.setTargets(
      new Map([
        ["a", T(50, 50)],
        ["b", T(300, -100, "a")],
      ]),
      null,
    );
    const n = r.run();
    expect(n).toBeLessThan(200);
    expect(r.queue.length).toBe(0);
    const f = r.last();
    expect(f.nodes.get("a")).toEqual({ x: 50, y: 50, scale: 1, opacity: 1 });
    expect(f.nodes.get("b")).toEqual({ x: 300, y: -100, scale: 1, opacity: 1 });
  });

  it("enters new keys at their origin's current position, at scale 0.5 and opacity 0", () => {
    const r = rig();
    r.scene.setTargets(new Map([["a", T(10, 20)]]), null);
    r.run();
    r.scene.setTargets(
      new Map([
        ["a", T(10, 20)],
        ["b", T(300, 300, "a")],
      ]),
      null,
    );
    const b = r.last().nodes.get("b")!;
    expect(b).toEqual({ x: 10, y: 20, scale: 0.5, opacity: 0 });
    r.run();
    expect(r.last().nodes.get("b")).toEqual({
      x: 300,
      y: 300,
      scale: 1,
      opacity: 1,
    });
  });

  it("staggers the keys entering from one badge, briefly, and still settles", () => {
    const r = rig();
    r.scene.setTargets(new Map([["u", T(0, 0)]]), null);
    r.run();
    const kids = Array.from({ length: 8 }, (_, i) => `c${i}`);
    r.scene.setTargets(
      new Map([
        ["u", T(0, 0)],
        ...kids.map((k, i) => [k, T(100 * i, 200, "u")] as const),
      ]),
      "u",
    );
    const waiting = { x: 0, y: 0, scale: 0.5, opacity: 0 };
    r.step();
    expect(r.last().nodes.get("c0")).not.toEqual(waiting);
    expect(r.last().nodes.get("c1")).toEqual(waiting);
    expect(r.last().nodes.get("c7")).toEqual(waiting);
    // The stagger is capped, so a wide family is not left waiting.
    for (let i = 0; i < 9; i++) r.step();
    for (const k of kids) expect(r.last().nodes.get(k)).not.toEqual(waiting);
    r.run();
    expect(r.queue.length).toBe(0);
    expect(r.last().nodes.get("c7")).toEqual({
      x: 700,
      y: 200,
      scale: 1,
      opacity: 1,
    });
  });

  it("drops the stagger when reducedMotion is true", () => {
    const r = rig(true);
    r.scene.setTargets(new Map([["u", T(0, 0)]]), null);
    r.scene.setTargets(
      new Map([
        ["u", T(0, 0)],
        ["a", T(-100, 200, "u")],
        ["b", T(100, 200, "u")],
      ]),
      "u",
    );
    expect(r.queue.length).toBe(0);
    expect(r.last().nodes.get("b")).toEqual({
      x: 100,
      y: 200,
      scale: 1,
      opacity: 1,
    });
  });

  it("does not stagger keys that enter from different badges", () => {
    const r = rig();
    r.scene.setTargets(
      new Map([
        ["u", T(0, 0)],
        ["v", T(500, 0)],
      ]),
      null,
    );
    r.run();
    r.scene.setTargets(
      new Map([
        ["u", T(0, 0)],
        ["v", T(500, 0)],
        ["a", T(0, 200, "u")],
        ["b", T(500, 200, "v")],
      ]),
      null,
    );
    r.step();
    expect(r.last().nodes.get("a")!.opacity).toBeGreaterThan(0);
    expect(r.last().nodes.get("b")!.opacity).toBeGreaterThan(0);
  });

  it("keeps exiting keys in presence until they reach their origin, then drops them", () => {
    const r = rig();
    r.scene.setTargets(
      new Map([
        ["a", T(0, 0)],
        ["b", T(200, 0, "a")],
      ]),
      null,
    );
    r.run();
    r.presences.length = 0;
    r.scene.setTargets(new Map([["a", T(0, 0)]]), null);
    expect(r.presences).toEqual([]); // b still exiting: set unchanged
    r.step();
    expect(r.last().nodes.has("b")).toBe(true);
    r.run();
    expect(r.presences).toEqual([["a"]]);
    expect(r.last().nodes.has("b")).toBe(false);
  });

  it("brings an exiting key back when it reappears", () => {
    const r = rig();
    r.scene.setTargets(
      new Map([
        ["a", T(0, 0)],
        ["b", T(200, 0, "a")],
      ]),
      null,
    );
    r.run();
    r.scene.setTargets(new Map([["a", T(0, 0)]]), null);
    r.step();
    r.step();
    r.scene.setTargets(
      new Map([
        ["a", T(0, 0)],
        ["b", T(200, 0, "a")],
      ]),
      null,
    );
    r.run();
    expect(r.last().nodes.get("b")).toEqual({
      x: 200,
      y: 0,
      scale: 1,
      opacity: 1,
    });
  });

  it("snaps everything, camera included, when reducedMotion is true", () => {
    const r = rig(true);
    r.scene.setTargets(
      new Map([
        ["a", T(0, 0)],
        ["b", T(100, 0, "a")],
      ]),
      null,
    );
    r.scene.fit("a", true);
    expect(r.queue.length).toBe(0);
    expect(r.last().nodes.get("b")).toEqual({
      x: 100,
      y: 0,
      scale: 1,
      opacity: 1,
    });
    expect(r.last().camera).toEqual({ x: 50, y: 0, scale: 1 });
    r.scene.setTargets(new Map([["a", T(0, 0)]]), null);
    expect(r.queue.length).toBe(0);
    expect(r.last().nodes.has("b")).toBe(false);
    expect(r.presences[r.presences.length - 1]).toEqual(["a"]);
  });

  it("panBy and zoomAt apply immediately and emit a frame", () => {
    const r = rig();
    r.scene.setTargets(new Map([["a", T(0, 0)]]), null);
    r.run();
    const n = r.frames.length;
    r.scene.panBy(40, -20);
    expect(r.frames.length).toBe(n + 1);
    expect(r.last().camera).toEqual({ x: -40, y: 20, scale: 1 });
    r.scene.zoomAt({ x: VW / 2, y: VH / 2 }, 1.4);
    expect(r.frames.length).toBe(n + 2);
    expect(r.last().camera.scale).toBeCloseTo(1.4);
    expect(r.queue.length).toBe(0);
  });

  it("fit(animate) springs the camera, and dispose cancels the pending frame", () => {
    const r = rig();
    r.scene.setTargets(
      new Map([
        ["a", T(0, 0)],
        ["b", T(400, 0)],
      ]),
      null,
    );
    r.scene.fit(null, true);
    expect(r.queue.length).toBe(1);
    r.run();
    expect(r.last().camera).toEqual({ x: 200, y: 0, scale: 1 });
    r.scene.fit(null, true);
    r.scene.setTargets(new Map([["a", T(9, 9)]]), null);
    expect(r.queue.length).toBe(1);
    r.scene.dispose();
    expect(r.queue.length).toBe(0);
  });

  it("drops a key that enters and exits before any frame, leaving no loop", () => {
    const r = rig();
    r.scene.setTargets(new Map([["a", T(5, 5)]]), null);
    r.queue.length = 0; // no frame has run; discard the first loop's pending frame
    r.scene.setTargets(new Map(), null);
    expect(r.presences[r.presences.length - 1]).toEqual([]);
    expect(r.last().nodes.has("a")).toBe(false);
    expect(r.queue.length).toBe(0);
  });

  it("panBy(animate) springs the camera to the panned target, adding up", () => {
    const r = rig();
    r.scene.setTargets(new Map([["a", T(0, 0)]]), null);
    r.run();
    r.scene.panBy(100, 0, true);
    expect(r.last().camera).toEqual({ x: 0, y: 0, scale: 1 });
    expect(r.queue.length).toBe(1);
    r.step();
    expect(r.last().camera.x).toBeLessThan(0);
    expect(r.last().camera.x).toBeGreaterThan(-100);
    r.scene.panBy(0, -50, true); // from the target, not the moving camera
    r.run();
    expect(r.last().camera).toEqual({ x: -100, y: 50, scale: 1 });
  });

  it("panBy(animate) snaps when reducedMotion is true", () => {
    const r = rig(true);
    r.scene.setTargets(new Map([["a", T(0, 0)]]), null);
    r.scene.panBy(100, 0, true);
    expect(r.last().camera).toEqual({ x: -100, y: 0, scale: 1 });
    expect(r.queue.length).toBe(0);
  });

  it("cameraTarget is where the camera is heading, not where it is", () => {
    const r = rig();
    r.scene.setTargets(new Map([["a", T(0, 0)]]), null);
    r.run();
    r.scene.panBy(100, 0, true);
    r.step();
    expect(r.last().camera.x).not.toBe(-100);
    expect(r.scene.cameraTarget()).toEqual({ x: -100, y: 0, scale: 1 });
  });

  it("centerOn moves the camera onto a card, keeping the zoom", () => {
    const r = rig(true);
    r.scene.setTargets(
      new Map([
        ["a", T(0, 0)],
        ["b", T(400, 120)],
      ]),
      null,
    );
    r.run();
    r.scene.zoomAt({ x: 0, y: 0 }, 1.25);
    const scale = r.scene.cameraTarget().scale;
    expect(r.scene.centerOn("b", true)).toBe(true);
    expect(r.scene.cameraTarget()).toEqual({ x: 400, y: 120, scale });
    expect(r.scene.centerOn("nobody", true)).toBe(false);
  });

  it("setViewport(glide) holds the picture, then springs the middle to the new middle", () => {
    const r = rig();
    r.scene.setTargets(new Map([["a", T(100, 50)]]), null);
    r.run();
    r.scene.centerOn("a", false);
    r.run();
    const screenY = () =>
      worldToScreen(r.last().camera, { x: 100, y: 50 }, VW, h).y;
    let h = VH;
    expect(screenY()).toBeCloseTo(VH / 2);
    // A sheet covers the bottom 200px.
    h = VH - 200;
    r.scene.setViewport(VW, h, true);
    expect(screenY()).toBeCloseTo(VH / 2); // first frame: nothing jumps
    r.run();
    expect(screenY()).toBeCloseTo(h / 2, 0); // then the card is in the middle of what shows
    expect(r.scene.cameraTarget().y).toBe(50);
  });

  it("setViewport(glide) jumps when reducedMotion is true", () => {
    const r = rig(true);
    r.scene.setTargets(new Map([["a", T(0, 0)]]), null);
    r.scene.centerOn("a", false);
    r.scene.setViewport(VW, VH - 200, true);
    expect(r.last().camera.y).toBe(0);
  });
});
