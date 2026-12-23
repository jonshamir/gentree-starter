import type {
  EventType,
  Family,
  FamilyData,
  Id,
  LifeEvent,
  Person,
} from "@shared/family/types";

const EVENT_TYPES: EventType[] = [
  "birth",
  "death",
  "marriage",
  "immigration",
  "migration",
  "residence",
  "name_change",
  "military",
  "education",
  "career",
  "award",
  "imprisonment",
  "publication",
  "travel",
  "census",
  "naturalization",
  "other",
];

type PersonSpec = {
  sex?: "M" | "F" | "U";
  born?: number | null;
  estimate?: number | null;
};
type UnionSpec = {
  partners: Id[];
  kids?: Id[];
  married?: number;
  ended?: Family["ended"];
};

/** A tiny builder for synthetic FamilyData. The first union listing a kid is its accepted parent family. */
export function makeFamily(spec: {
  root: Id;
  people: Record<Id, PersonSpec>;
  unions: Record<Id, UnionSpec>;
}): FamilyData {
  const people: Record<Id, Person> = {};
  for (const [id, s] of Object.entries(spec.people)) {
    people[id] = {
      id,
      sex: s.sex ?? "U",
      living: false,
      name: { he: null, en: id },
      names_en: { given: id, birth_surname: null, also_known_as: [] },
      lifespan: {
        birth_year: s.born ?? null,
        death_year: null,
        birth_year_estimate: s.estimate ?? null,
      },
      generation: 0,
      occupation: null,
      confidence: "high",
      disputed: false,
      events: [],
      parent_families: [],
      spouse_families: [],
      portrait: null,
      links: [],
      geni_profile_ids: [],
      research_notes: [],
      sources: [],
    };
  }

  const families: Record<Id, Family> = {};
  const events: Record<Id, LifeEvent> = {};
  for (const [fid, u] of Object.entries(spec.unions)) {
    const evIds: Id[] = [];
    if (u.married !== undefined) {
      const eid = `marriage-${fid}`;
      evIds.push(eid);
      events[eid] = {
        id: eid,
        type: "marriage",
        title: null,
        date: {
          text: String(u.married),
          start: String(u.married),
          end: null,
          precision: "year",
          approximate: false,
          sort: u.married * 10000,
        },
        hebrew_date: null,
        place: null,
        place_note: null,
        participants: u.partners.map((person) => ({
          person,
          role: "spouse" as const,
        })),
        family: fid,
        description: null,
        research_note: null,
        sources: [],
        confidence: "high",
        alternative: false,
      };
      for (const pid of u.partners) people[pid]?.events.push(eid);
    }
    families[fid] = {
      id: fid,
      partners: [...u.partners],
      children: (u.kids ?? []).map((id) => ({
        id,
        status: people[id]?.parent_families.length ? "challenged" : "accepted",
      })),
      status: "accepted",
      ...(u.ended !== undefined ? { ended: u.ended } : {}),
      events: evIds,
      research_notes: [],
      sources: [],
    };
    for (const pid of u.partners) people[pid]?.spouse_families.push(fid);
    for (const c of families[fid].children) {
      people[c.id]?.parent_families.push({ family: fid, status: c.status });
    }
  }

  return {
    meta: {
      title: { he: null, en: "Test" },
      schema_version: 4,
      root_person: spec.root,
      compiled: "2026-01-01",
      locales: ["he", "en"],
      default_locale: "he",
      event_types: [...EVENT_TYPES],
      event_type_labels: Object.fromEntries(
        EVENT_TYPES.map((t) => [t, { he: null, en: t }]),
      ) as FamilyData["meta"]["event_type_labels"],
      notes: [],
      open_questions: [],
    },
    people,
    families,
    events,
    places: {},
    sources: {},
    media: {},
  };
}
