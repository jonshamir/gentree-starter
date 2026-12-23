import { describe, expect, it } from "vitest";
import { createDragTracker, pinchStepFactor } from "./gestures";

describe("createDragTracker", () => {
  it("does not pan below the threshold and does not suppress the click", () => {
    const t = createDragTracker(4);
    t.down({ x: 10, y: 10 });
    expect(t.move({ x: 12, y: 11 })).toBeNull();
    expect(t.move({ x: 13, y: 12 })).toBeNull();
    expect(t.up()).toEqual({ dragged: false });
    expect(t.suppressClick()).toBe(false);
  });

  it("pans past the threshold and suppresses the next click", () => {
    const t = createDragTracker(4);
    t.down({ x: 0, y: 0 });
    expect(t.move({ x: 2, y: 0 })).toBeNull();
    // Past the threshold, the first delta covers the whole way from down().
    expect(t.move({ x: 6, y: 1 })).toEqual({ x: 6, y: 1 });
    expect(t.move({ x: 9, y: 3 })).toEqual({ x: 3, y: 2 });
    expect(t.up()).toEqual({ dragged: true });
    expect(t.suppressClick()).toBe(true);
    // Only the one click is swallowed.
    expect(t.suppressClick()).toBe(false);
  });

  it("takes a wider threshold for one press, then goes back", () => {
    const t = createDragTracker(4);
    t.down({ x: 0, y: 0 }, 10);
    expect(t.move({ x: 8, y: 0 })).toBeNull();
    expect(t.up()).toEqual({ dragged: false });
    t.down({ x: 0, y: 0 });
    expect(t.move({ x: 8, y: 0 })).toEqual({ x: 8, y: 0 });
  });

  it("a new pointerdown clears a stale suppression", () => {
    const t = createDragTracker(4);
    t.down({ x: 0, y: 0 });
    t.move({ x: 20, y: 0 });
    t.up(); // a drag that ended off the canvas: no click followed
    t.down({ x: 5, y: 5 });
    expect(t.suppressClick()).toBe(false);
  });

  it("ignores moves without a pointer down", () => {
    const t = createDragTracker();
    expect(t.move({ x: 50, y: 50 })).toBeNull();
    expect(t.up()).toEqual({ dragged: false });
  });
});

describe("pinchStepFactor", () => {
  it("zooms by the ratio between steps, so the steps multiply to the total", () => {
    const steps = [1, 1.2, 1.5, 0.9, 2];
    let total = 1;
    for (let i = 1; i < steps.length; i++)
      total *= pinchStepFactor(steps[i - 1]!, steps[i]!);
    expect(total).toBeCloseTo(2);
    expect(pinchStepFactor(1, 1)).toBe(1);
    expect(pinchStepFactor(2, 1)).toBe(0.5);
  });

  it("zooms by nothing for a zero, negative or non-finite scale", () => {
    expect(pinchStepFactor(0, 1.5)).toBe(1);
    expect(pinchStepFactor(1, 0)).toBe(1);
    expect(pinchStepFactor(1, -2)).toBe(1);
    expect(pinchStepFactor(1, Number.NaN)).toBe(1);
    expect(pinchStepFactor(Number.POSITIVE_INFINITY, 2)).toBe(1);
  });
});
