import { describe, expect, it } from "vitest";
import { isSettled, stepSpring, type Spring } from "./springs";

describe("springs", () => {
  it("settles on the target within 1.5 s at 60 fps", () => {
    let s: Spring = { x: 0, v: 0 };
    for (let i = 0; i < 90; i++) s = stepSpring(s, 300, 1 / 60);
    expect(isSettled(s, 300)).toBe(true);
  });

  it("does not explode on a long frame", () => {
    const a = stepSpring({ x: 0, v: 0 }, 100, 1);
    const b = stepSpring({ x: 0, v: 0 }, 100, 1 / 30);
    expect(a).toEqual(b);
    expect(Number.isFinite(a.x)).toBe(true);
  });
});
