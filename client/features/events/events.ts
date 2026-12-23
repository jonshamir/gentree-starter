import { localized } from "@/features/family/text";
import type {
  EventType,
  FamilyData,
  Id,
  LifeEvent,
  Locale,
  Meta,
  Place,
} from "@shared/family/types";
import { ageBetween, endYear, startYear } from "./dates";

/**
 * How a relative's event comes into someone's timeline: a child's birth,
 * marriage or death. `depth` is 1 for a child; the timeline adds no deeper
 * generations today, but the kin words go to great-grandchildren.
 */
export type Relation = {
  person: Id;
  depth: number;
  what: "birth" | "marriage" | "death";
};

/**
 * A row of the timeline: an event, and any competing claims for the same
 * fact. `relation` is set when the event is a relative's, not the person's.
 */
export type TimelineEntry = {
  event: LifeEvent;
  alternatives: LifeEvent[];
  relation?: Relation;
};
/** Years, both ends included. */
export type TimeWindow = readonly [number, number];

/** Order within one date: a life starts before anything else that day. */
const TYPE_ORDER: EventType[] = [
  "birth",
  "name_change",
  "education",
  "military",
  "career",
  "census",
  "residence",
  "migration",
  "immigration",
  "naturalization",
  "travel",
  "marriage",
  "award",
  "publication",
  "imprisonment",
  "other",
  "death",
];
const typeRank = (t: EventType) => TYPE_ORDER.indexOf(t);

const subjects = (e: LifeEvent) =>
  e.participants
    .filter((p) => p.role === "subject")
    .map((p) => p.person)
    .sort()
    .join(",");

/**
 * Where an event sits in time: its own date, else (for a death with no date)
 * the burial's, since they died by then. Null when neither is known.
 */
export function sortKey(e: LifeEvent): number | null {
  return e.date?.sort ?? e.burial?.date?.sort ?? null;
}

export function compareEvents(a: LifeEvent, b: LifeEvent): number {
  const sa = sortKey(a) ?? Number.POSITIVE_INFINITY;
  const sb = sortKey(b) ?? Number.POSITIVE_INFINITY;
  if (sa !== sb) return sa < sb ? -1 : 1;
  const ta = typeRank(a.type);
  const tb = typeRank(b.type);
  if (ta !== tb) return ta - tb;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * The events of the given people, each once (a shared marriage or family
 * move appears a single time), in date order with undated ones last. An
 * alternative claim is filed under the main event of the same type and
 * subjects; one with no main event stands on its own.
 */
export function activeEvents(data: FamilyData, ids: Id[]): TimelineEntry[] {
  const seen = new Set<Id>();
  const all: LifeEvent[] = [];
  for (const pid of ids) {
    const person = data.people[pid];
    if (!person) continue;
    for (const eid of person.events) {
      if (seen.has(eid)) continue;
      seen.add(eid);
      const e = data.events[eid];
      if (e) all.push(e);
    }
  }
  all.sort(compareEvents);

  const entries: TimelineEntry[] = [];
  const mainByKey = new Map<string, TimelineEntry>();
  for (const event of all) {
    if (event.alternative) continue;
    const entry = { event, alternatives: [] };
    entries.push(entry);
    const key = `${event.type}|${subjects(event)}`;
    if (!mainByKey.has(key)) mainByKey.set(key, entry);
  }
  for (const event of all) {
    if (!event.alternative) continue;
    const main = mainByKey.get(`${event.type}|${subjects(event)}`);
    if (main) main.alternatives.push(event);
    else entries.push({ event, alternatives: [] });
  }
  return entries.sort((a, b) => compareEvents(a.event, b.event));
}

/** Whether an event's years meet the window. Undated events never do. */
export function inWindow(e: LifeEvent, w: TimeWindow | null): boolean {
  if (!w) return true;
  const from = startYear(e.date);
  const to = endYear(e.date);
  if (from === null || to === null) return false;
  return from <= w[1] && to >= w[0];
}

/** The event's own title, or the label of its type. */
export function eventTitle(e: LifeEvent, meta: Meta, locale: Locale) {
  return localized(e.title ?? meta.event_type_labels[e.type] ?? null, locale);
}

/** Polities in the data, in Hebrew. Anything missing shows in English. */
const POLITIES_HE: Record<string, string> = {
  "Ottoman Empire": "האימפריה העות'מאנית",
  "Mandatory Palestine": "ארץ ישראל המנדטורית",
  "Russian Empire": "האימפריה הרוסית",
  "Polish-Lithuanian Commonwealth": "האיחוד הפולני-ליטאי",
  "British Cyprus": "קפריסין הבריטית",
  Poland: "פולין",
  "German-occupied Poland": "פולין הכבושה בידי גרמניה",
  "Soviet Union": "ברית המועצות",
  "Austria-Hungary": "האימפריה האוסטרו-הונגרית",
  "Netherlands Antilles": "האנטילים ההולנדיים",
};

/** Who ruled the place in that year, from `historical`; null if it is today's country. */
export function polityAt(
  place: Place,
  year: number | null,
  locale: Locale,
): string | null {
  if (year === null || !place.historical) return null;
  const era = [...place.historical]
    .sort((a, b) => a.until - b.until)
    .find((h) => year < h.until);
  if (!era) return null;
  if (locale === "en") return era.polity;
  // "Russian Empire (Kielce Governorate)": the empire, without the detail.
  const base = era.polity.replace(/\s*\(.*\)$/, "");
  return POLITIES_HE[era.polity] ?? POLITIES_HE[base] ?? era.polity;
}

/** The places an event is at: its own, and for a death the grave's too. */
export function eventPlaces(e: LifeEvent): Id[] {
  return [...new Set([e.place, e.burial?.place].filter((p): p is Id => !!p))];
}

/** A place on the map; `relativesOnly` when none of its events is the person's own. */
export type Pin = { place: Place; events: Id[]; relativesOnly: boolean };

/** One pin per place the entries' main events happened at, busiest first. */
export function placePins(data: FamilyData, entries: TimelineEntry[]): Pin[] {
  const byPlace = new Map<Id, Pin>();
  for (const { event, relation } of entries) {
    for (const id of eventPlaces(event)) {
      const place = data.places[id];
      if (!place) continue;
      const pin = byPlace.get(place.id) ?? {
        place,
        events: [],
        relativesOnly: true,
      };
      if (!pin.events.includes(event.id)) pin.events.push(event.id);
      if (!relation) pin.relativesOnly = false;
      byPlace.set(place.id, pin);
    }
  }
  return [...byPlace.values()].sort(
    (a, b) =>
      b.events.length - a.events.length || (a.place.id < b.place.id ? -1 : 1),
  );
}

/** The events that make a movement line, from the spec. Burial is left out. */
const MOVE_TYPES = new Set<EventType>([
  "birth",
  "migration",
  "immigration",
  "residence",
  "death",
]);

export type MoveLine = { person: Id; stops: { place: Place; year: number }[] };

/**
 * Each person's moves: birth, migrations, immigrations, residences, death,
 * in date order. Only dated, non-alternative events at places known to the
 * town, and only stops inside the window. A stay at one place is one stop.
 * People with fewer than two stops have no line.
 */
export function moveLines(
  data: FamilyData,
  ids: Id[],
  window: TimeWindow | null,
): MoveLine[] {
  const lines: MoveLine[] = [];
  for (const pid of ids) {
    const person = data.people[pid];
    if (!person) continue;
    const events = person.events
      .map((id) => data.events[id])
      .filter(
        (e): e is LifeEvent =>
          !!e &&
          MOVE_TYPES.has(e.type) &&
          !e.alternative &&
          e.date?.sort != null &&
          e.place !== null &&
          data.places[e.place]?.precision === "town" &&
          e.participants.some(
            (p) => p.person === pid && p.role === "subject",
          ) &&
          inWindow(e, window),
      )
      .sort(compareEvents);
    const stops: MoveLine["stops"] = [];
    for (const e of events) {
      const place = data.places[e.place!]!;
      if (stops.at(-1)?.place.id === place.id) continue;
      stops.push({ place, year: startYear(e.date)! });
    }
    if (stops.length >= 2) lines.push({ person: pid, stops });
  }
  return lines;
}

/** A row's piece of the timeline's line, above or below its icon. */
export type Segment = "none" | "solid" | "dotted" | "fade";
export type LineRow = { entry: TimelineEntry; above: Segment; below: Segment };

/** The person's own birth or death row: the main claim, else an alternative. */
function vitalRow(entries: TimelineEntry[], id: Id, type: "birth" | "death") {
  const own = (e: TimelineEntry) =>
    !e.relation &&
    e.event.type === type &&
    e.event.participants.some((p) => p.person === id && p.role === "subject");
  const main = entries.findIndex((e) => own(e) && !e.event.alternative);
  return main >= 0 ? main : entries.findIndex(own);
}

/**
 * The timeline drawn as a line: dated rows in order, each with its piece of
 * the line, and the undated ones set aside. The line runs solid from the
 * person's birth (else the first row) to their death; rows before or after
 * hang on a dotted stub. With no death the line fades after the last row.
 */
export function lineLayout(
  entries: TimelineEntry[],
  personId: Id,
): { rows: LineRow[]; undated: TimelineEntry[] } {
  const dated = entries.filter((e) => sortKey(e.event) != null);
  const undated = entries.filter((e) => sortKey(e.event) == null);
  const last = dated.length - 1;
  const s = Math.max(vitalRow(dated, personId, "birth"), 0);
  const death = vitalRow(dated, personId, "death");
  const open = death < 0;
  const e = open ? last : death;
  const rows = dated.map((entry, i): LineRow => {
    const above: Segment =
      i === 0 ? "none" : i <= s ? "dotted" : i <= e ? "solid" : "dotted";
    const below: Segment =
      i === last
        ? open
          ? "fade"
          : "none"
        : i < s
          ? "dotted"
          : i < e
            ? "solid"
            : "dotted";
    return { entry, above, below };
  });
  return { rows, undated };
}

/** The person's own birth (or death) event: the main claim, else any. */
function vitalEvent(
  data: FamilyData,
  id: Id,
  type: "birth" | "death",
): LifeEvent | undefined {
  const person = data.people[id];
  if (!person) return undefined;
  const found = person.events
    .map((eid) => data.events[eid])
    .filter(
      (e): e is LifeEvent =>
        !!e &&
        e.type === type &&
        e.participants.some((x) => x.person === id && x.role === "subject"),
    );
  return found.find((e) => !e.alternative) ?? found[0];
}

/**
 * How old the death event's subject was, from their birth event (else the
 * recorded birth year). `approx` when either date is uncertain or too coarse
 * to settle the year. Null when either end is unknown.
 */
export function ageAtDeath(
  data: FamilyData,
  death: LifeEvent,
): { years: number; approx: boolean } | null {
  const subject = death.participants.find((p) => p.role === "subject")?.person;
  const person = subject ? data.people[subject] : undefined;
  if (!subject || !person || !death.date?.start) return null;
  const birth = vitalEvent(data, subject, "birth")?.date;
  const birthYear = person.lifespan.birth_year;
  const from = birth?.start ?? (birthYear !== null ? String(birthYear) : null);
  const age = ageBetween(from, death.date.start);
  if (!age) return null;
  return {
    years: age.years,
    approx:
      !age.exact ||
      !birth?.start ||
      !!birth.approximate ||
      death.date.approximate,
  };
}

/** Children whose link to the family is accepted, in the families' order. */
function childrenOf(data: FamilyData, id: Id): Id[] {
  const person = data.people[id];
  if (!person) return [];
  return person.spouse_families.flatMap(
    (fid) =>
      data.families[fid]?.children
        .filter((c) => c.status === "accepted")
        .map((c) => c.id) ?? [],
  );
}

/**
 * One person's timeline: their own events, plus their children's births,
 * marriages and deaths (not grandchildren's: the timeline stays about this
 * person and their sons and daughters). Relatives' events after the person's death are left
 * out; so is anything already among the person's own events.
 */
export function personTimeline(data: FamilyData, id: Id): TimelineEntry[] {
  const own = activeEvents(data, [id]);
  const person = data.people[id];
  if (!person) return own;
  const seen = new Set<Id>(
    own.flatMap((e) => [e.event.id, ...e.alternatives.map((a) => a.id)]),
  );

  // The cut-off: the end of the year of death, if that is all we know.
  const death = vitalEvent(data, id, "death");
  const cutoff =
    (death && sortKey(death)) ??
    (person.lifespan.death_year !== null
      ? person.lifespan.death_year * 10000 + 9999
      : Number.POSITIVE_INFINITY);
  const inLife = (e: LifeEvent) =>
    e.date?.sort == null || e.date.sort <= cutoff;

  const extra: TimelineEntry[] = [];
  const add = (e: LifeEvent | undefined, relation: Relation) => {
    if (!e || seen.has(e.id) || !inLife(e)) return;
    seen.add(e.id);
    extra.push({ event: e, alternatives: [], relation });
  };

  for (const child of new Set(childrenOf(data, id))) {
    const rel = (what: Relation["what"]): Relation => ({
      person: child,
      depth: 1,
      what,
    });
    add(vitalEvent(data, child, "birth"), rel("birth"));
    for (const eid of data.people[child]?.events ?? []) {
      const e = data.events[eid];
      if (e?.type === "marriage" && !e.alternative) add(e, rel("marriage"));
    }
    add(vitalEvent(data, child, "death"), rel("death"));
  }

  return [...own, ...extra].sort((a, b) => compareEvents(a.event, b.event));
}
