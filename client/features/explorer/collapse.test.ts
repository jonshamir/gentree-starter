import { describe, expect, it } from "vitest";
import { dragTo, stepTo, type Bounds } from "./collapse";

// The panel's width: a 40px rail when closed, 240px to 800px open.
const panel: Bounds = { collapsed: 40, min: 240, max: 800 };

describe("dragTo", () => {
  it("follows the pointer between the bounds", () => {
    expect(dragTo(300.4, panel)).toEqual({ open: true, size: 300 });
    expect(dragTo(900, panel)).toEqual({ open: true, size: 800 });
  });

  it("holds at the minimum until past halfway to the collapsed size", () => {
    // Halfway between 40 and 240 is 140.
    expect(dragTo(141, panel)).toEqual({ open: true, size: 240 });
    expect(dragTo(139, panel)).toEqual({ open: false });
  });

  it("opens again once pulled past halfway", () => {
    expect(dragTo(40, panel)).toEqual({ open: false });
    expect(dragTo(150, panel)).toEqual({ open: true, size: 240 });
  });
});

describe("stepTo", () => {
  it("steps within the bounds", () => {
    expect(stepTo(true, 300, 16, panel)).toEqual({ open: true, size: 316 });
    expect(stepTo(true, 790, 16, panel)).toEqual({ open: true, size: 800 });
    expect(stepTo(true, 250, -16, panel)).toEqual({ open: true, size: 240 });
  });

  it("closes on a step down from the minimum", () => {
    expect(stepTo(true, 240, -16, panel)).toEqual({ open: false });
  });

  it("opens at the size it had on a step up from closed", () => {
    expect(stepTo(false, 320, 16, panel)).toEqual({ open: true, size: 320 });
    expect(stepTo(false, 320, -16, panel)).toEqual({ open: false });
  });
});
