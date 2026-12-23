import { describe, expect, it } from "vitest";
import { fixture } from "./fixture";
import { familyDataSchema } from "./schema";
import type { FamilyData } from "./types";
import { validateFamily } from "./validate";

const clone = () => structuredClone(fixture);

describe("validateFamily", () => {
  it("returns no issues for the valid fixture", () => {
    expect(validateFamily(fixture)).toEqual([]);
  });

  it("checks a death's burial", () => {
    const d = clone();
    const date = (sort: number) => ({
      text: String(sort),
      start: null,
      end: null,
      precision: "day" as const,
      approximate: false,
      sort,
    });
    const burial = {
      date: date(19900101),
      hebrew_date: null,
      place: "nowhere",
      place_note: null,
      research_note: null,
      sources: [],
      confidence: "high" as const,
    };
    d.events.e_birth!.burial = burial;
    expect(validateFamily(d)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          severity: "error",
          path: "events.e_birth.burial",
        }),
        expect.objectContaining({
          severity: "error",
          path: "events.e_birth.burial.place",
        }),
      ]),
    );
    const late = clone();
    late.events.e_birth!.type = "death";
    late.events.e_birth!.date = date(19500101);
    late.events.e_birth!.burial = { ...burial, place: "haifa" };
    expect(validateFamily(late)).toEqual([
      expect.objectContaining({
        severity: "warning",
        path: "events.e_birth.burial.date",
      }),
    ]);
  });

  it("reports a dangling parent family as an error", () => {
    const d = clone();
    d.people.child.parent_families[0].family = "nope";
    expect(validateFamily(d)).toContainEqual(
      expect.objectContaining({
        severity: "error",
        path: "people.child.parent_families[0].family",
      }),
    );
  });

  it("reports a reference to a prototype key as dangling", () => {
    const d = clone();
    d.people.child.parent_families[0].family = "constructor";
    expect(validateFamily(d)).toContainEqual(
      expect.objectContaining({
        severity: "error",
        path: "people.child.parent_families[0].family",
      }),
    );
  });

  it("reports a portrait that does not depict the person", () => {
    const d = clone();
    d.media.m1.people = ["mum"];
    expect(validateFamily(d)).toContainEqual(
      expect.objectContaining({
        severity: "error",
        path: "people.dad.portrait",
      }),
    );
  });

  it("reports duplicate media files", () => {
    const d = clone();
    d.media.m2 = { ...d.media.m1, id: "m2", people: [] };
    expect(validateFamily(d)).toContainEqual(
      expect.objectContaining({ severity: "error", path: "media.m2.file" }),
    );
  });

  it("reports one-sided partner links as a warning", () => {
    const d = clone();
    d.people.mum.spouse_families = [];
    expect(validateFamily(d)).toContainEqual(
      expect.objectContaining({ severity: "warning" }),
    );
  });

  it("reports a missing root person and too many partners", () => {
    const d = clone();
    d.meta.root_person = "ghost";
    d.families.f1.partners = ["dad", "mum", "cousin"];
    const issues = validateFamily(d);
    expect(issues).toContainEqual(
      expect.objectContaining({ severity: "error", path: "meta.root_person" }),
    );
    expect(issues).toContainEqual(
      expect.objectContaining({
        severity: "error",
        path: "families.f1.partners",
      }),
    );
  });
});

describe("familyDataSchema", () => {
  it("accepts the fixture and rejects an unknown media kind", () => {
    expect(familyDataSchema.safeParse(fixture).success).toBe(true);
    const d = clone() as unknown as { media: Record<string, { kind: string }> };
    d.media.m1.kind = "hologram";
    expect(familyDataSchema.safeParse(d as unknown as FamilyData).success).toBe(
      false,
    );
  });

  it("rejects an empty short_name string", () => {
    const withShort = (short: { he: string | null; en: string }) => {
      const d = clone();
      d.people.child.short_name = short;
      return familyDataSchema.safeParse(d).success;
    };
    expect(withShort({ he: "אלי", en: "Eli" })).toBe(true);
    expect(withShort({ he: null, en: "Eli" })).toBe(true);
    expect(withShort({ he: "", en: "Eli" })).toBe(false);
    expect(withShort({ he: "אלי", en: "" })).toBe(false);
  });
});
