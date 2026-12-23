// Types for content/family.json (schema_version 4).

export type Id = string;
export type Locale = "he" | "en";
/** Display text in both languages. `he` is null where no Hebrew exists: show `en` and mark it. */
export interface LocalizedText {
  he: string | null;
  en: string;
}
export type Confidence = "high" | "medium" | "low";

export interface FamilyData {
  meta: Meta;
  people: Record<Id, Person>;
  families: Record<Id, Family>;
  events: Record<Id, LifeEvent>;
  places: Record<Id, Place>;
  sources: Record<Id, Source>;
  media: Record<Id, Media>;
}

export interface Meta {
  title: LocalizedText;
  schema_version: 4;
  root_person: Id;
  compiled: string; // ISO date
  locales: Locale[]; // ["he", "en"]
  default_locale: Locale; // "he"
  event_types: EventType[];
  event_type_labels: Record<EventType, LocalizedText>;
  /** True while content/ holds the made-up Karmi family; shows a "Demo" badge. */
  demo?: boolean;
  derived_from?: string;
  privacy?: string;
  notes: string[];
  open_questions: string[];
}

export interface Person {
  id: Id;
  sex: "M" | "F" | "U";
  living: boolean; // a note for editors: the site does NOT hide anything because of it
  name: LocalizedText; // he from a source, or a Hebrew rendering of the Latin name (docs/04-family-data.md)
  /** What the most zoomed-out tree card shows, where the guess from `name` is wrong. */
  short_name?: LocalizedText;
  names_en: {
    // structured Latin-script name parts
    given: string;
    birth_surname: string | null;
    married_surname?: string | null;
    later_surname?: string | null;
    also_known_as: string[];
  };
  lifespan: {
    birth_year: number | null;
    death_year: number | null;
    birth_year_estimate: number | null; // from relatives; for layout only, never show as fact
  };
  generation: number; // 0 = root, 1 = parents, 2 = grandparents, negative = descendants
  occupation: LocalizedText | null;
  confidence: Confidence;
  disputed: boolean; // belongs to a family that is probably wrongly linked
  events: Id[]; // events this person takes part in, unordered
  parent_families: { family: Id; status: "accepted" | "challenged" }[];
  spouse_families: Id[];
  portrait: Id | null; // a Media id whose people[] includes this person
  links: { url: string; title: string; source: Id | null }[];
  geni_profile_ids: string[];
  research_notes: string[]; // English-only notes on sources and conflicts
  sources: Id[];
}

export interface Family {
  id: Id;
  partners: Id[]; // 0-2 people
  children: { id: Id; status: "accepted" | "challenged" }[];
  status: "accepted" | "disputed";
  /** How the marriage ended; absent or null = it didn't, or unknown. */
  ended?: "divorce" | "separation" | "death" | null;
  events: Id[]; // e.g. the marriage
  research_notes: string[];
  sources: Id[];
}

export type EventType =
  | "birth"
  | "death"
  | "marriage"
  | "immigration"
  | "migration"
  | "residence"
  | "name_change"
  | "military"
  | "education"
  | "career"
  | "award"
  | "imprisonment"
  | "publication"
  | "travel"
  | "census"
  | "naturalization"
  | "other";

export interface EventDate {
  text: string; // as recorded, e.g. "ABT 1851", "15 JUL 1934", "1936-1949"
  start: string | null; // "YYYY", "YYYY-MM" or "YYYY-MM-DD"
  end: string | null; // same as start except for ranges
  precision: "day" | "month" | "year" | "range" | "unknown";
  approximate: boolean;
  sort: number | null; // YYYYMMDD with 00 for unknown parts
}

export interface LifeEvent {
  id: Id;
  type: EventType;
  title: LocalizedText | null; // set for non-vital events; vital events use meta.event_type_labels
  date: EventDate | null;
  hebrew_date: string | null;
  place: Id | null;
  place_note: LocalizedText | null; // when the place is known only vaguely
  participants: { person: Id; role: "subject" | "spouse" | "child" }[];
  family: Id | null; // set for marriages
  description: LocalizedText | null;
  research_note: string | null; // English-only caveat about the sources
  sources: Id[];
  confidence: Confidence;
  alternative: boolean; // a competing claim for the same fact (e.g. a second birth date)
  burial?: Burial | null; // death events only: where and when they were buried
}

/**
 * The burial, kept on the death event. It has its own sources and confidence,
 * so a source that names only the grave is not read as evidence for the death
 * date, or the other way round. A reburial years later is its own event.
 */
export interface Burial {
  date: EventDate | null; // the funeral
  hebrew_date: string | null;
  place: Id | null; // usually a cemetery
  place_note: LocalizedText | null;
  research_note: string | null; // grave section and row, unveiling, caveats
  sources: Id[];
  confidence: Confidence;
}

export interface Place {
  id: Id;
  name: LocalizedText;
  country_today: string;
  historical?: null | { until: number; polity: string }[]; // who ruled it before that year
  lat: number;
  lon: number;
  kind:
    | "city"
    | "town"
    | "village"
    | "suburb"
    | "region"
    | "kibbutz"
    | "moshav"
    | "cemetery"
    | "airport"
    | "country";
  precision: "town" | "country";
  parent?: Id | null;
  coords_source: string;
}

export interface Source {
  title: string;
  kind: string;
  url?: string | null;
  date?: string | null;
  author?: string | null;
  note?: string | null;
  publ?: string | null;
}

export type MediaKind =
  "portrait" | "photo" | "document" | "clipping" | "gravestone";

export interface Media {
  id: Id;
  kind: MediaKind;
  file: string; // key under content/media/
  title: LocalizedText;
  date: EventDate | null;
  people: Id[];
  events: Id[];
  places: Id[];
  sources: Id[];
  credit: string | null; // archive and reference, shown in the lightbox
  page: string | null; // stable web page for the item
}

export type ContentIssue = {
  severity: "error" | "warning";
  path: string;
  message: string;
};

/** The family, plus where each photo or scan is served from. */
export type FamilyPayload = {
  data: FamilyData;
  mediaUrls: Record<Id, string>; // media id -> URL
};
