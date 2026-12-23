import { describe, expect, it } from "vitest";
import { fixture } from "@shared/family/fixture";
import type {
  EventDate,
  EventType,
  FamilyData,
  LifeEvent,
  Place,
} from "@shared/family/types";
import {
  ageBetween,
  dateBelowTitle,
  endYear,
  formatEventDate,
  startYear,
  titleYear,
  yearLabel,
} from "./dates";
import {
  activeEvents,
  ageAtDeath,
  compareEvents,
  eventPlaces,
  eventTitle,
  inWindow,
  lineLayout,
  moveLines,
  personTimeline,
  placePins,
  polityAt,
  type TimelineEntry,
} from "./events";

const date = (start: string, over: Partial<EventDate> = {}): EventDate => ({
  text: start,
  start,
  end: start,
  precision: start.length === 4 ? "year" : start.length === 7 ? "month" : "day",
  approximate: false,
  sort: Number(start.replace(/-/g, "").padEnd(8, "0")),
  ...over,
});

let n = 0;
function ev(
  type: EventType,
  people: string[],
  over: Partial<LifeEvent> = {},
): LifeEvent {
  n += 1;
  return {
    id: `x${n}`,
    type,
    title: null,
    date: null,
    hebrew_date: null,
    place: null,
    place_note: null,
    participants: people.map((person) => ({ person, role: "subject" })),
    family: null,
    description: null,
    research_note: null,
    sources: [],
    confidence: "high",
    alternative: false,
    ...over,
  };
}

const town = (id: string, over: Partial<Place> = {}): Place => ({
  id,
  name: { en: id, he: null },
  country_today: "Nowhere",
  lat: 0,
  lon: 0,
  kind: "city",
  precision: "town",
  coords_source: "test",
  ...over,
});

/** The fixture plus these events, linked to their participants. */
function withEvents(events: LifeEvent[], places: Place[] = []): FamilyData {
  const d = structuredClone(fixture);
  for (const p of places) d.places[p.id] = p;
  for (const e of events) {
    d.events[e.id] = e;
    for (const x of e.participants) d.people[x.person]!.events.push(e.id);
  }
  return d;
}

describe("formatEventDate", () => {
  it("formats each precision in both languages", () => {
    expect(formatEventDate(date("1934-07-15"), "en")).toBe("15 Jul 1934");
    expect(formatEventDate(date("1934-07-15"), "he")).toBe("15 ביולי 1934");
    expect(formatEventDate(date("1942-05"), "en")).toBe("May 1942");
    expect(formatEventDate(date("1942-05"), "he")).toBe("מאי 1942");
    expect(formatEventDate(date("1898", { approximate: true }), "en")).toBe(
      "c. 1898",
    );
    expect(formatEventDate(date("1898", { approximate: true }), "he")).toBe(
      "בערך 1898",
    );
    expect(
      formatEventDate(date("1936", { end: "1949", precision: "range" }), "en"),
    ).toBe("1936–1949");
  });

  it("leaves the year out under the title, which already has it", () => {
    expect(dateBelowTitle(date("1934-07-15"), "en")).toBe("15 Jul");
    expect(dateBelowTitle(date("1934-07-15"), "he")).toBe("15 ביולי");
    expect(dateBelowTitle(date("1942-05"), "en")).toBe("May");
    expect(dateBelowTitle(date("1942-05"), "he")).toBe("מאי");
    expect(dateBelowTitle(date("1898", { approximate: true }), "en")).toBe(
      null,
    );
    expect(dateBelowTitle(date("1936-07", { end: "1949-03" }), "en")).toBe(
      "Jul–Mar",
    );
    expect(dateBelowTitle(date("1936", { end: "1949" }), "en")).toBe(null);
    expect(dateBelowTitle(null, "en")).toBe(null);
  });

  it("marks an approximate year in the title", () => {
    expect(titleYear(date("1898", { approximate: true }), "en")).toBe(
      "c. 1898",
    );
    expect(titleYear(date("1898", { approximate: true }), "he")).toBe(
      "בערך 1898",
    );
    expect(titleYear(date("1936", { end: "1949" }), "en")).toBe("1936–1949");
    expect(titleYear(null, "en")).toBe("");
  });

  it("shows nothing for a missing date", () => {
    expect(formatEventDate(null, "en")).toBeNull();
    expect(formatEventDate(date("1900", { start: null }), "en")).toBeNull();
  });

  it("reads the years of a range", () => {
    const d = date("1936", { end: "1949" });
    expect([startYear(d), endYear(d)]).toEqual([1936, 1949]);
    expect(endYear(date("1950-03-01"))).toBe(1950);
    expect(startYear(null)).toBeNull();
  });
});

describe("activeEvents", () => {
  it("lists a shared event once, in date order, undated last", () => {
    const move = ev("migration", ["dad", "mum"], { date: date("1960") });
    const early = ev("career", ["mum"], { date: date("1940") });
    const d = withEvents([move, early]);
    const ids = activeEvents(d, ["dad", "mum"]).map((e) => e.event.id);
    expect(ids).toEqual([early.id, "e_birth", move.id, "e_marriage"]);
  });

  it("files an alternative under its main event", () => {
    const alt = ev("birth", ["dad"], {
      date: date("1951"),
      alternative: true,
    });
    const lone = ev("death", ["dad"], {
      date: date("2000"),
      alternative: true,
    });
    const d = withEvents([alt, lone]);
    const entries = activeEvents(d, ["dad"]);
    const birth = entries.find((e) => e.event.id === "e_birth");
    expect(birth?.alternatives.map((a) => a.id)).toEqual([alt.id]);
    expect(entries.map((e) => e.event.id)).toContain(lone.id);
    expect(entries.map((e) => e.event.id)).not.toContain(alt.id);
  });

  it("puts a birth before other events of the same date", () => {
    const career = ev("career", ["dad"], { date: date("1950") });
    const d = withEvents([career]);
    const ids = activeEvents(d, ["dad"]).map((e) => e.event.id);
    expect(ids.slice(0, 2)).toEqual(["e_birth", career.id]);
  });

  it("ignores unknown people", () => {
    expect(activeEvents(fixture, ["nobody"])).toEqual([]);
  });
});

describe("inWindow", () => {
  it("keeps events whose years meet the window", () => {
    const range = ev("residence", [], {
      date: date("1936", { end: "1949", precision: "range" }),
    });
    expect(inWindow(range, [1945, 1960])).toBe(true);
    expect(inWindow(range, [1950, 1960])).toBe(false);
    expect(inWindow(ev("other", []), [1900, 2000])).toBe(false);
    expect(inWindow(ev("other", []), null)).toBe(true);
  });
});

describe("titles and places", () => {
  it("uses the type's label when the event has no title", () => {
    expect(eventTitle(fixture.events.e_birth!, fixture.meta, "en").text).toBe(
      "birth",
    );
    const titled = ev("other", [], { title: { en: "Prize", he: "פרס" } });
    expect(eventTitle(titled, fixture.meta, "he")).toEqual({
      text: "פרס",
      fallback: false,
    });
  });

  it("names who ruled a place in a given year", () => {
    const hebron = town("hebron", {
      historical: [
        { until: 1948, polity: "Mandatory Palestine" },
        { until: 1917, polity: "Ottoman Empire" },
      ],
    });
    expect(polityAt(hebron, 1900, "en")).toBe("Ottoman Empire");
    expect(polityAt(hebron, 1930, "en")).toBe("Mandatory Palestine");
    expect(polityAt(hebron, 1950, "en")).toBeNull();
    expect(polityAt(hebron, null, "en")).toBeNull();
    const kielce = town("k", {
      historical: [
        { until: 1915, polity: "Russian Empire (Kielce Governorate)" },
      ],
    });
    expect(polityAt(kielce, 1900, "he")).toBe("האימפריה הרוסית");
  });

  it("gives one pin per place, busiest first", () => {
    const a = town("a");
    const e1 = ev("residence", ["dad"], { place: "a", date: date("1960") });
    const e2 = ev("career", ["dad"], { place: "a", date: date("1970") });
    const d = withEvents([e1, e2], [a]);
    const pins = placePins(d, activeEvents(d, ["dad"]));
    expect(pins.map((p) => [p.place.id, p.events.length])).toEqual([
      ["a", 2],
      ["haifa", 1],
    ]);
  });

  it("pins a death's grave as well as the place of death", () => {
    const burial = {
      date: null,
      hebrew_date: null,
      place: "cem",
      place_note: null,
      research_note: null,
      sources: [],
      confidence: "high" as const,
    };
    const death = ev("death", ["dad"], { place: "a", burial });
    const d = withEvents(
      [death],
      [town("a"), town("cem", { kind: "cemetery" })],
    );
    const pins = placePins(d, activeEvents(d, ["dad"]));
    expect(pins.find((p) => p.place.id === "cem")?.events).toEqual([death.id]);
    expect(pins.find((p) => p.place.id === "a")?.events).toEqual([death.id]);
    expect(eventPlaces(death)).toEqual(["a", "cem"]);
  });
});

describe("moveLines", () => {
  const places = [town("a"), town("b"), town("c", { precision: "country" })];

  it("joins dated town-level moves in date order", () => {
    const move = ev("migration", ["dad"], { place: "a", date: date("1960") });
    const stay = ev("residence", ["dad"], { place: "a", date: date("1965") });
    const death = ev("death", ["dad"], { place: "b", date: date("1990") });
    const vague = ev("migration", ["dad"], { place: "c", date: date("1970") });
    const alt = ev("death", ["dad"], {
      place: "c",
      date: date("1991"),
      alternative: true,
    });
    const job = ev("career", ["dad"], { place: "c", date: date("1975") });
    const d = withEvents([death, move, stay, vague, alt, job], places);
    const [line] = moveLines(d, ["dad"], null);
    expect(line?.stops.map((s) => [s.place.id, s.year])).toEqual([
      ["haifa", 1950],
      ["a", 1960],
      ["b", 1990],
    ]);
  });

  it("keeps only the stops inside the window, and needs two", () => {
    const move = ev("migration", ["dad"], { place: "a", date: date("1960") });
    const d = withEvents([move], places);
    expect(moveLines(d, ["dad"], [1955, 2000])).toEqual([]);
    expect(moveLines(d, ["dad"], [1940, 2000])).toHaveLength(1);
  });
});

describe("lineLayout", () => {
  const row = (event: LifeEvent, relation?: TimelineEntry["relation"]) =>
    relation
      ? { event, alternatives: [], relation }
      : { event, alternatives: [] };
  const shape = (entries: TimelineEntry[]) =>
    lineLayout(entries, "p").rows.map((r) => [r.above, r.below]);

  it("runs solid from birth to death, dotted after", () => {
    expect(
      shape([
        row(ev("birth", ["p"], { date: date("1900") })),
        row(ev("career", ["p"], { date: date("1920") })),
        row(ev("death", ["p"], { date: date("1950") })),
        row(ev("other", ["p"], { date: date("1950-02") })),
      ]),
    ).toEqual([
      ["none", "solid"],
      ["solid", "solid"],
      ["solid", "dotted"],
      ["dotted", "none"],
    ]);
  });

  it("fades after the last row with no death", () => {
    expect(
      shape([
        row(ev("birth", ["p"], { date: date("1900") })),
        row(ev("career", ["p"], { date: date("1920") })),
      ]),
    ).toEqual([
      ["none", "solid"],
      ["solid", "fade"],
    ]);
  });

  it("starts at the first row with no birth", () => {
    expect(
      shape([
        row(ev("career", ["p"], { date: date("1920") })),
        row(ev("death", ["p"], { date: date("1950") })),
      ]),
    ).toEqual([
      ["none", "solid"],
      ["solid", "none"],
    ]);
  });

  it("puts rows before birth on a dotted stub", () => {
    expect(
      shape([
        row(ev("residence", ["p"], { date: date("1899") })),
        row(ev("birth", ["p"], { date: date("1900") })),
        row(ev("death", ["p"], { date: date("1950") })),
      ]),
    ).toEqual([
      ["none", "dotted"],
      ["dotted", "solid"],
      ["solid", "none"],
    ]);
  });

  it("a single row has no line", () => {
    expect(shape([row(ev("birth", ["p"], { date: date("1900") }))])).toEqual([
      ["none", "fade"],
    ]);
    expect(shape([row(ev("death", ["p"], { date: date("1950") }))])).toEqual([
      ["none", "none"],
    ]);
  });

  it("an alternative death still ends the line", () => {
    const rows = shape([
      row(ev("birth", ["p"], { date: date("1900") })),
      row(ev("death", ["p"], { date: date("1950"), alternative: true })),
      row(ev("other", ["p"], { date: date("1951") })),
    ]);
    expect(rows[1]).toEqual(["solid", "dotted"]);
    expect(rows[2]).toEqual(["dotted", "none"]);
  });

  it("prefers the main death to an alternative one", () => {
    const rows = shape([
      row(ev("birth", ["p"], { date: date("1900") })),
      row(ev("death", ["p"], { date: date("1949"), alternative: true })),
      row(ev("death", ["p"], { date: date("1950") })),
    ]);
    expect(rows).toEqual([
      ["none", "solid"],
      ["solid", "solid"],
      ["solid", "none"],
    ]);
  });

  it("a relative's death doesn't end the line", () => {
    const rows = shape([
      row(ev("birth", ["p"], { date: date("1900") })),
      row(ev("death", ["c"], { date: date("1940") }), {
        person: "c",
        depth: 1,
        what: "death",
      }),
      row(ev("death", ["p"], { date: date("1950") })),
    ]);
    expect(rows[1]).toEqual(["solid", "solid"]);
  });

  it("undated entries go aside", () => {
    const undatedEvent = ev("other", ["p"]);
    const out = lineLayout(
      [row(ev("birth", ["p"], { date: date("1900") })), row(undatedEvent)],
      "p",
    );
    expect(out.rows.map((r) => r.entry.event.id)).not.toContain(
      undatedEvent.id,
    );
    expect(out.undated.map((e) => e.event.id)).toEqual([undatedEvent.id]);
  });

  it("dates an undated death by its burial", () => {
    const death = ev("death", ["p"], {
      burial: {
        date: date("1950-03-01"),
        hebrew_date: null,
        place: null,
        place_note: null,
        research_note: null,
        sources: [],
        confidence: "high",
      },
    });
    const later = ev("other", ["p"], { date: date("1960") });
    const out = lineLayout(
      [
        row(ev("birth", ["p"], { date: date("1900") })),
        row(later),
        row(death),
      ].sort((a, b) => compareEvents(a.event, b.event)),
      "p",
    );
    expect(out.undated).toEqual([]);
    expect(out.rows.map((r) => r.entry.event.id)).toEqual([
      expect.any(String),
      death.id,
      later.id,
    ]);
    expect(out.rows[1]).toMatchObject({ above: "solid", below: "dotted" });
  });
});

describe("yearLabel", () => {
  it("is the year, or the span of years", () => {
    expect(yearLabel(date("1921-03-03"))).toBe("1921");
    expect(yearLabel(date("1939", { end: "1945" }))).toBe("1939–1945");
    expect(yearLabel(date("1939-01", { end: "1939-06" }))).toBe("1939");
    expect(yearLabel(null)).toBe("");
  });
});

describe("personTimeline", () => {
  /** The fixture with a grandchild: child (dad's son) has a daughter. */
  function family(events: LifeEvent[]): FamilyData {
    const d = withEvents([]);
    d.people.grand = { ...d.people.cousin!, id: "grand", events: [] };
    d.families.f2 = {
      id: "f2",
      partners: ["child"],
      children: [{ id: "grand", status: "accepted" }],
      status: "accepted",
      events: [],
      research_notes: [],
      sources: [],
    };
    d.people.child!.spouse_families = ["f2"];
    for (const e of events) {
      d.events[e.id] = e;
      for (const x of e.participants) d.people[x.person]!.events.push(e.id);
    }
    return d;
  }

  it("adds a child's birth, marriage and death, but no grandchild's", () => {
    const born = ev("birth", ["child"], { date: date("1975") });
    const wed = ev("marriage", ["child"], { date: date("2000") });
    const grand = ev("birth", ["grand"], { date: date("2003") });
    const died = ev("death", ["child"], { date: date("2010") });
    const d = family([born, wed, grand, died]);
    const rows = personTimeline(d, "dad").map((e) => [
      e.event.id,
      e.relation ? `${e.relation.what}:${e.relation.depth}` : "own",
    ]);
    expect(rows).toEqual([
      ["e_birth", "own"],
      [born.id, "birth:1"],
      [wed.id, "marriage:1"],
      [died.id, "death:1"],
      ["e_marriage", "own"],
    ]);
  });

  it("leaves out relatives' events after the person's death", () => {
    const death = ev("death", ["dad"], { date: date("1990") });
    const born = ev("birth", ["child"], { date: date("1975") });
    const grand = ev("birth", ["grand"], { date: date("2003") });
    const d = family([death, born, grand]);
    const ids = personTimeline(d, "dad").map((e) => e.event.id);
    expect(ids).toContain(born.id);
    expect(ids).not.toContain(grand.id);
  });

  it("does not repeat an event the person takes part in", () => {
    const shared = ev("marriage", ["child", "dad"], { date: date("2000") });
    const d = family([shared]);
    const rows = personTimeline(d, "dad").filter(
      (e) => e.event.id === shared.id,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]!.relation).toBeUndefined();
  });

  it("marks places only in relatives' events", () => {
    const born = ev("birth", ["child"], { date: date("1975"), place: "a" });
    const d = family([born]);
    d.places.a = town("a");
    const pins = placePins(d, personTimeline(d, "dad"));
    expect(pins.map((p) => [p.place.id, p.relativesOnly]).sort()).toEqual([
      ["a", true],
      ["haifa", false],
    ]);
  });
});

describe("ageBetween", () => {
  it("counts whole years, exact when the months settle it", () => {
    expect(ageBetween("1921-03-03", "1987-03-02")).toEqual({
      years: 65,
      exact: true,
    });
    expect(ageBetween("1921-03-03", "1987-03-03")).toEqual({
      years: 66,
      exact: true,
    });
    expect(ageBetween("1921-03", "1987-04")).toEqual({
      years: 66,
      exact: true,
    });
    expect(ageBetween("1921-05", "1987-04-30")).toEqual({
      years: 65,
      exact: true,
    });
  });

  it("is not exact when a month or day is missing where it matters", () => {
    expect(ageBetween("1921-03", "1987-03-10")).toEqual({
      years: 66,
      exact: false,
    });
    expect(ageBetween("1921", "1987-05-01")).toEqual({
      years: 66,
      exact: false,
    });
  });

  it("is null without both dates, or backwards", () => {
    expect(ageBetween(null, "1987")).toBeNull();
    expect(ageBetween("1987", "1921")).toBeNull();
  });
});

describe("ageAtDeath", () => {
  const birth = (start: string, over: Partial<EventDate> = {}) =>
    ev("birth", ["cousin"], { date: date(start, over) });
  const death = (start: string) =>
    ev("death", ["cousin"], { date: date(start) });

  it("is the subject's age from their birth event", () => {
    const d = death("1950-05-09");
    const data = withEvents([birth("1900-05-10"), d]);
    expect(ageAtDeath(data, d)).toEqual({ years: 49, approx: false });
  });

  it("is approximate when the birth date is", () => {
    const d = death("1950-05-09");
    const data = withEvents([birth("1900-05-10", { approximate: true }), d]);
    expect(ageAtDeath(data, d)).toEqual({ years: 49, approx: true });
  });

  it("falls back to the recorded birth year", () => {
    const d = death("1950-05-09");
    const data = withEvents([d]);
    data.people.cousin!.lifespan.birth_year = 1900;
    expect(ageAtDeath(data, d)).toEqual({ years: 50, approx: true });
  });

  it("is null with no birth, or an undated death", () => {
    const d = death("1950");
    expect(ageAtDeath(withEvents([d]), d)).toBeNull();
    const undated = ev("death", ["cousin"]);
    expect(
      ageAtDeath(withEvents([birth("1900"), undated]), undated),
    ).toBeNull();
  });
});
