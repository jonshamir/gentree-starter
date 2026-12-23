import { describe, expect, it } from "vitest";
import { fixture } from "@shared/family/fixture";
import { buildIndexes } from "@shared/family/indexes";
import type { FamilyData, Media } from "@shared/family/types";
import { splitMedia } from "./media";

function scan(id: string, over: Partial<Media> = {}): Media {
  return {
    ...fixture.media.m1,
    id,
    kind: "document",
    people: ["dad"],
    events: ["e_birth"],
    ...over,
  };
}

function withMedia(...media: Media[]): FamilyData {
  return {
    ...fixture,
    media: {
      ...fixture.media,
      ...Object.fromEntries(media.map((m) => [m.id, m])),
    },
  };
}

function split(data: FamilyData, eventIds: string[], person = "dad") {
  return splitMedia(data, buildIndexes(data), person, new Set(eventIds));
}

describe("splitMedia", () => {
  it("puts a scan on the row of an event on this timeline", () => {
    const { strip, byEvent } = split(withMedia(scan("a")), ["e_birth"]);
    expect(byEvent.e_birth).toEqual(["a"]);
    expect(strip).toEqual([]);
  });

  it("keeps a scan in the strip when its event is not on this timeline", () => {
    const { strip, byEvent } = split(withMedia(scan("a")), []);
    expect(strip).toEqual(["a"]);
    expect(byEvent.e_birth).toBeUndefined();
  });

  it("shows at most two scans on a row", () => {
    const data = withMedia(scan("a"), scan("b"), scan("c"));
    const { strip, byEvent } = split(data, ["e_birth"]);
    expect(byEvent.e_birth).toEqual(["a", "b"]);
    // The one that doesn't fit stays in the strip rather than vanishing.
    expect(strip).toEqual(["c"]);
  });

  it("puts a relative's scan that doesn't fit on the row in the strip", () => {
    const theirs = { people: ["child"] };
    const data = withMedia(
      scan("a", theirs),
      scan("b", theirs),
      scan("c", theirs),
    );
    expect(split(data, ["e_birth"]).strip).toEqual(["c"]);
  });

  it("shows a scan on a relative's row", () => {
    const data = withMedia(scan("a", { people: ["mom"] }));
    expect(split(data, ["e_birth"]).byEvent.e_birth).toEqual(["a"]);
  });

  it("leaves the person's portrait out of the strip", () => {
    expect(split(fixture, []).strip).toEqual([]);
  });
});
