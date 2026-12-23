import { describe, expect, it } from "vitest";
import { nearestInDirection, revealOffset } from "./spatialNav";

const O = { x: 0, y: 0 };

describe("nearestInDirection", () => {
  it("picks the card straight to the right over a nearer one diagonally up", () => {
    const candidates = [
      { key: "diag", at: { x: 40, y: -35 } },
      { key: "straight", at: { x: 100, y: 0 } },
    ];
    expect(nearestInDirection(O, "right", candidates)).toBe("straight");
  });

  it("returns null when nothing is in the cone", () => {
    const candidates = [
      { key: "behind", at: { x: -100, y: 0 } },
      { key: "steep", at: { x: 20, y: -80 } },
      { key: "self", at: { x: 0, y: 0 } },
    ];
    expect(nearestInDirection(O, "right", candidates)).toBeNull();
  });

  it("uses screen directions: up is negative y", () => {
    const candidates = [
      { key: "above", at: { x: 10, y: -120 } },
      { key: "below", at: { x: 0, y: 50 } },
    ];
    expect(nearestInDirection(O, "up", candidates)).toBe("above");
    expect(nearestInDirection(O, "down", candidates)).toBe("below");
    expect(nearestInDirection(O, "left", candidates)).toBeNull();
  });
});

describe("revealOffset", () => {
  const VW = 800;
  const VH = 600;

  it("is zero for a box well inside the viewport", () => {
    expect(
      revealOffset({ x0: 100, y0: 100, x1: 200, y1: 150 }, VW, VH, 48),
    ).toEqual({ x: 0, y: 0 });
  });

  it("pans a box within the margin of an edge back inside it", () => {
    expect(
      revealOffset({ x0: 20, y0: 100, x1: 120, y1: 150 }, VW, VH, 48),
    ).toEqual({ x: 28, y: 0 });
    expect(
      revealOffset({ x0: 700, y0: 570, x1: 790, y1: 620 }, VW, VH, 48),
    ).toEqual({ x: -38, y: -68 });
  });

  it("pans a box wholly off screen into view", () => {
    expect(
      revealOffset({ x0: -500, y0: -300, x1: -400, y1: -250 }, VW, VH, 48),
    ).toEqual({ x: 548, y: 348 });
  });
});
