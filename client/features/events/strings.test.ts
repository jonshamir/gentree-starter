import { describe, expect, it } from "vitest";
import { STRINGS } from "./strings";

describe("relationTitle", () => {
  it("puts the name after the kin word in English", () => {
    const en = STRINGS.en;
    expect(
      en.relationTitle({ person: "c", depth: 1, what: "birth" }, "F"),
    ).toEqual({
      before: "Daughter ",
      after: " born",
    });
    expect(
      en.relationTitle({ person: "c", depth: 1, what: "marriage" }, "M"),
    ).toEqual({
      before: "Son ",
      after: " married",
    });
    expect(
      en.relationTitle({ person: "c", depth: 2, what: "death" }, "U"),
    ).toEqual({
      before: "Grandchild ",
      after: " died",
    });
  });

  it("ends with the name in Hebrew", () => {
    const he = STRINGS.he;
    expect(
      he.relationTitle({ person: "c", depth: 1, what: "birth" }, "F"),
    ).toEqual({
      before: "נולדה הבת ",
      after: "",
    });
    expect(
      he.relationTitle({ person: "c", depth: 2, what: "birth" }, "M"),
    ).toEqual({
      before: "נולד הנכד ",
      after: "",
    });
    expect(
      he.relationTitle({ person: "c", depth: 1, what: "marriage" }, "M"),
    ).toEqual({
      before: "נישואי הבן ",
      after: "",
    });
    expect(
      he.relationTitle({ person: "c", depth: 1, what: "death" }, "F"),
    ).toEqual({
      before: "פטירת הבת ",
      after: "",
    });
  });
});

describe("kin and with", () => {
  it("names the kin and joins people", () => {
    expect(STRINGS.en.kin(3, "F")).toBe("Great-granddaughter");
    expect(STRINGS.he.kin(1, "M")).toBe("בן");
    expect(STRINGS.en.with).toBe("with");
    expect(STRINGS.he.with).toBe("עם");
  });
});

describe("aged", () => {
  it("says the age, with about when it is not exact", () => {
    expect(STRINGS.en.aged({ years: 66, approx: false })).toBe("aged 66");
    expect(STRINGS.en.aged({ years: 66, approx: true })).toBe("aged about 66");
    expect(STRINGS.he.aged({ years: 66, approx: false })).toBe("בגיל 66");
    expect(STRINGS.he.aged({ years: 66, approx: true })).toBe("בגיל 66 בערך");
  });
});

describe("family labels", () => {
  it("names one spouse by their sex in Hebrew, and plainly in English", () => {
    expect(STRINGS.he.spouse("M")).toBe("בן זוג");
    expect(STRINGS.he.spouse("F")).toBe("בת זוג");
    expect(STRINGS.en.spouse()).toBe("Spouse");
  });

  it("names one sibling as a brother or sister", () => {
    expect(STRINGS.en.sibling("M")).toBe("Brother");
    expect(STRINGS.en.sibling("U")).toBe("Sibling");
    expect(STRINGS.he.sibling("F")).toBe("אחות");
    expect(STRINGS.he.siblings).toBe("אחים");
  });
});
