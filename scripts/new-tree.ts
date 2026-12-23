// Replaces the made-up Karmi family with a new tree holding one person, you.
//
//   npm run new-tree -- --given Dana --surname Levi --sex F --he "דנה לוי"
//
// It deletes the demo images and overwrites content/family.json, so it only
// runs while family.json still says it is the demo (meta.demo).
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import type { FamilyData, Person } from "../shared/family/types";

const content = fileURLToPath(new URL("../content/", import.meta.url));
const file = `${content}family.json`;

const { values } = parseArgs({
  options: {
    given: { type: "string" },
    surname: { type: "string" },
    sex: { type: "string", default: "U" },
    he: { type: "string" },
  },
});
const { given, surname, sex, he } = values;
if (!given || !surname || !["M", "F", "U"].includes(sex)) {
  console.error(
    'Usage: npm run new-tree -- --given Dana --surname Levi --sex F|M|U [--he "דנה לוי"]',
  );
  process.exit(1);
}

const demo = JSON.parse(readFileSync(file, "utf8")) as FamilyData;
if (demo.meta.demo !== true) {
  console.error(
    "content/family.json is not the demo family, so nothing was changed.",
  );
  process.exit(1);
}

const id = given.toLowerCase().replace(/[^a-z0-9]+/g, "_") || "me";
const person: Person = {
  id,
  sex: sex as Person["sex"],
  living: true,
  name: { he: he ?? null, en: `${given} ${surname}` },
  names_en: {
    given,
    birth_surname: surname,
    married_surname: null,
    later_surname: null,
    also_known_as: [],
  },
  lifespan: { birth_year: null, death_year: null, birth_year_estimate: null },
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
  sources: ["F1"],
};

const { event_types, event_type_labels, locales, default_locale } = demo.meta;
const today = new Date().toISOString().slice(0, 10);
const tree: FamilyData = {
  meta: {
    title: { he: "עץ המשפחה", en: `${surname} family tree` },
    schema_version: 4,
    root_person: id,
    compiled: today,
    locales,
    default_locale,
    event_types,
    event_type_labels,
    notes: [],
    open_questions: [],
  },
  people: { [id]: person },
  families: {},
  events: {},
  places: {},
  sources: {
    F1: {
      title: `What ${given} ${surname} knows about the family`,
      kind: "family knowledge",
      date: today,
    },
  },
  media: {},
};

for (const m of Object.values(demo.media)) {
  const image = `${content}media/${m.file}`;
  if (existsSync(image)) rmSync(image);
}
writeFileSync(file, `${JSON.stringify(tree, null, 2)}\n`);
console.log(`Started a new tree with ${given} ${surname} ("${id}").`);
