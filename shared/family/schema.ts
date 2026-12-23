// Strict zod schema for FamilyData (schema v4). Used by scripts and tests
// only; never import it from client or server code.
import { z } from "zod";
import type { FamilyData } from "./types";

const id = z.string();
const text = z.strictObject({ he: z.string().nullable(), en: z.string() });
const confidence = z.enum(["high", "medium", "low"]);
const status = z.enum(["accepted", "challenged"]);

const eventTypes = [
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
] as const;
const eventType = z.enum(eventTypes);

const eventDate = z.strictObject({
  text: z.string(),
  start: z.string().nullable(),
  end: z.string().nullable(),
  precision: z.enum(["day", "month", "year", "range", "unknown"]),
  approximate: z.boolean(),
  sort: z.number().nullable(),
});

const meta = z.strictObject({
  title: text,
  schema_version: z.literal(4),
  root_person: id,
  compiled: z.string(),
  locales: z.array(z.enum(["he", "en"])),
  default_locale: z.enum(["he", "en"]),
  event_types: z.array(eventType),
  event_type_labels: z.record(eventType, text),
  demo: z.boolean().optional(),
  derived_from: z.string().optional(),
  privacy: z.string().optional(),
  notes: z.array(z.string()),
  open_questions: z.array(z.string()),
});

const person = z.strictObject({
  id,
  sex: z.enum(["M", "F", "U"]),
  living: z.boolean(),
  name: text,
  short_name: z
    .strictObject({
      he: z.string().min(1).nullable(),
      en: z.string().min(1),
    })
    .optional(),
  names_en: z.strictObject({
    given: z.string(),
    birth_surname: z.string().nullable(),
    married_surname: z.string().nullish(),
    later_surname: z.string().nullish(),
    also_known_as: z.array(z.string()),
  }),
  lifespan: z.strictObject({
    birth_year: z.number().nullable(),
    death_year: z.number().nullable(),
    birth_year_estimate: z.number().nullable(),
  }),
  generation: z.number(),
  occupation: text.nullable(),
  confidence,
  disputed: z.boolean(),
  events: z.array(id),
  parent_families: z.array(z.strictObject({ family: id, status })),
  spouse_families: z.array(id),
  portrait: id.nullable(),
  links: z.array(
    z.strictObject({
      url: z.string(),
      title: z.string(),
      source: id.nullable(),
    }),
  ),
  geni_profile_ids: z.array(z.string()),
  research_notes: z.array(z.string()),
  sources: z.array(id),
});

const family = z.strictObject({
  id,
  partners: z.array(id),
  children: z.array(z.strictObject({ id, status })),
  status: z.enum(["accepted", "disputed"]),
  ended: z.enum(["divorce", "separation", "death"]).nullable().optional(),
  events: z.array(id),
  research_notes: z.array(z.string()),
  sources: z.array(id),
});

const burial = z.strictObject({
  date: eventDate.nullable(),
  hebrew_date: z.string().nullable(),
  place: id.nullable(),
  place_note: text.nullable(),
  research_note: z.string().nullable(),
  sources: z.array(id),
  confidence,
});

const lifeEvent = z.strictObject({
  id,
  type: eventType,
  title: text.nullable(),
  date: eventDate.nullable(),
  hebrew_date: z.string().nullable(),
  place: id.nullable(),
  place_note: text.nullable(),
  participants: z.array(
    z.strictObject({
      person: id,
      role: z.enum(["subject", "spouse", "child"]),
    }),
  ),
  family: id.nullable(),
  description: text.nullable(),
  research_note: z.string().nullable(),
  sources: z.array(id),
  confidence,
  alternative: z.boolean(),
  burial: burial.nullish(),
});

const place = z.strictObject({
  id,
  name: text,
  country_today: z.string(),
  historical: z
    .array(z.strictObject({ until: z.number(), polity: z.string() }))
    .nullish(),
  lat: z.number(),
  lon: z.number(),
  kind: z.enum([
    "city",
    "town",
    "village",
    "suburb",
    "region",
    "kibbutz",
    "moshav",
    "cemetery",
    "airport",
    "country",
  ]),
  precision: z.enum(["town", "country"]),
  parent: id.nullish(),
  coords_source: z.string(),
});

const source = z.strictObject({
  title: z.string(),
  kind: z.string(),
  url: z.string().nullish(),
  date: z.string().nullish(),
  author: z.string().nullish(),
  note: z.string().nullish(),
  publ: z.string().nullish(),
});

const media = z.strictObject({
  id,
  kind: z.enum(["portrait", "photo", "document", "clipping", "gravestone"]),
  file: z.string(),
  title: text,
  date: eventDate.nullable(),
  people: z.array(id),
  events: z.array(id),
  places: z.array(id),
  sources: z.array(id),
  credit: z.string().nullable(),
  page: z.string().nullable(),
});

export const familyDataSchema = z.strictObject({
  meta,
  people: z.record(id, person),
  families: z.record(id, family),
  events: z.record(id, lifeEvent),
  places: z.record(id, place),
  sources: z.record(id, source),
  media: z.record(id, media),
});

// Compile-time check that the schema output stays assignable to FamilyData.
export type SchemaMatchesTypes =
  z.infer<typeof familyDataSchema> extends FamilyData ? true : never;
