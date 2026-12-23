import { describe, expect, it } from "vitest";
import { STRINGS, yearRange } from "./strings";

describe("yearRange", () => {
  it("formats the four cases", () => {
    expect(yearRange(1934, 2026)).toBe("1934–2026");
    expect(yearRange(1897, null)).toBe("1897–");
    expect(yearRange(null, 1887)).toBe("?–1887");
    expect(yearRange(null, null)).toBe("");
  });
});

describe("STRINGS", () => {
  it("has the same keys in both languages", () => {
    expect(Object.keys(STRINGS.he).sort()).toEqual(
      Object.keys(STRINGS.en).sort(),
    );
  });

  it("says one child in the singular", () => {
    expect(STRINGS.en.showChildren(1)).toBe("Show 1 more child");
    expect(STRINGS.en.showChildren(3)).toBe("Show 3 more children");
    expect(STRINGS.he.showChildren(1)).toBe("הצגת עוד ילד אחד");
    expect(STRINGS.he.showChildren(3)).toBe("הצגת עוד 3 ילדים");
  });
});
