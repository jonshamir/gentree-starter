import { describe, expect, it } from "vitest";
import { fixture } from "@shared/family/fixture";
import { localized, personName } from "./text";

describe("localized text", () => {
  it("falls back to English and marks it when Hebrew is missing", () => {
    expect(personName(fixture.people.mum, "he")).toEqual({
      text: "Mum",
      fallback: true,
    });
  });

  it("uses Hebrew when present", () => {
    expect(personName(fixture.people.dad, "he")).toEqual({
      text: "אבא",
      fallback: false,
    });
  });

  it("returns English in en", () => {
    expect(personName(fixture.people.dad, "en")).toEqual({
      text: "Dad",
      fallback: false,
    });
  });

  it("returns empty text for null", () => {
    expect(localized(null, "he")).toEqual({ text: "", fallback: false });
  });
});
