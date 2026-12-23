import { describe, expect, it } from "vitest";
import {
  DEFAULT_WIDTH,
  MIN_MAP_HEIGHT,
  MIN_WIDTH,
  fitWidth,
  maxMapHeight,
  maxWidth,
} from "./panelWidths";

describe("fitWidth", () => {
  it("keeps the width set when it fits", () => {
    expect(fitWidth(DEFAULT_WIDTH, 1400)).toBe(DEFAULT_WIDTH);
  });

  it("shrinks the panel so the tree keeps its room", () => {
    // 900 - 24 frame - 280 tree = 596.
    expect(fitWidth(700, 900)).toBe(596);
  });

  it("never squeezes the panel under 200px", () => {
    expect(fitWidth(DEFAULT_WIDTH, 400)).toBe(200);
  });
});

describe("maxWidth", () => {
  it("leaves the tree its room", () => {
    expect(maxWidth(1400)).toBe(1400 - 24 - 280);
  });

  it("never goes under the minimum", () => {
    expect(maxWidth(400)).toBe(MIN_WIDTH);
  });
});

describe("the map's height", () => {
  it("leaves the timeline its room above the two headers", () => {
    // 800 - 2 × 40 headers - 160 timeline.
    expect(maxMapHeight(800)).toBe(560);
  });

  it("never goes under the minimum", () => {
    expect(maxMapHeight(200)).toBe(MIN_MAP_HEIGHT);
  });
});
