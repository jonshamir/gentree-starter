import { describe, expect, it } from "vitest";
import { keysInRect } from "./lasso";

const nodes = [
  { key: "in", at: { x: 50, y: 50 } },
  { key: "edge", at: { x: 100, y: 20 } },
  { key: "corner", at: { x: 0, y: 0 } },
  { key: "out", at: { x: 101, y: 50 } },
];

describe("keysInRect", () => {
  it("includes centres on the edge", () => {
    expect(keysInRect({ x0: 0, y0: 0, x1: 100, y1: 100 }, nodes)).toEqual([
      "in",
      "edge",
      "corner",
    ]);
  });

  it("works for reversed corners", () => {
    expect(keysInRect({ x0: 100, y0: 100, x1: 0, y1: 0 }, nodes)).toEqual([
      "in",
      "edge",
      "corner",
    ]);
  });
});
