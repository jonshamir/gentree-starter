import { describe, expect, it } from "vitest";
import { fixture } from "./fixture";
import { buildIndexes, pathToRoot } from "./indexes";

describe("buildIndexes", () => {
  const idx = buildIndexes(fixture);

  it("lists children per family and spouse families per person", () => {
    expect(idx.childrenOf.f1).toEqual(["child"]);
    expect(idx.spouseFamiliesOf.dad).toEqual(["f1"]);
    expect(idx.parentFamilyOf.child).toBe("f1");
    expect(idx.parentFamilyOf.dad).toBeNull();
    expect(idx.mediaOf.dad).toEqual(["m1"]);
    expect(idx.eventsOf.dad).toEqual(["e_birth", "e_marriage"]);
  });
});

describe("mediaOfEvent", () => {
  it("maps events to their media", () => {
    const scan = (id: string) => ({
      ...fixture.media.m1,
      id,
      kind: "document" as const,
      events: ["e_birth"],
    });
    const idx = buildIndexes({
      ...fixture,
      media: { ...fixture.media, a: scan("a"), b: scan("b") },
    });
    expect(idx.mediaOfEvent.e_birth).toEqual(["a", "b"]);
    expect(idx.mediaOfEvent.e_marriage).toBeUndefined();
  });
});

describe("pathToRoot", () => {
  const idx = buildIndexes(fixture);

  it("is just the root when the person is the root", () => {
    expect(pathToRoot(fixture, idx, "child")).toEqual(["child"]);
  });

  it("walks from a parent to the root", () => {
    expect(pathToRoot(fixture, idx, "dad")).toEqual(["dad", "child"]);
  });

  it("returns [id] for an id that is not a person", () => {
    expect(pathToRoot(fixture, idx, "constructor")).toEqual(["constructor"]);
  });

  it("returns the person alone when unreachable", () => {
    expect(pathToRoot(fixture, idx, "cousin")).toEqual(["cousin"]);
  });
});
