import { describe, expect, it } from "vitest";
import { familyDataSchema } from "@shared/family/schema";
import type { FamilyData, LifeEvent, Person } from "@shared/family/types";
import demo from "@shared/family/testdata/karmi.json";
import { birthPlace, firstName } from "./cardText";

const data = demo as FamilyData;
const people = Object.values(data.people);

function byGiven(given: string): Person {
  const p = people.find((q) => q.names_en.given === given);
  if (!p) throw new Error(`no one with given name ${given}`);
  return p;
}

/**
 * Someone from the data, with their Hebrew name pinned to what the rule is tested on
 * and no short_name, so the rule itself is what answers.
 */
function withHebrew(id: string, he: string | null): Person {
  const p = data.people[id];
  if (!p) throw new Error(`no person ${id}`);
  const q: Person = { ...p, name: { ...p.name, he } };
  delete q.short_name;
  return q;
}

function byHebrew(he: string): Person {
  const p = people.find((q) => q.name.he === he);
  if (!p) throw new Error(`no one named ${he}`);
  return p;
}

describe("firstName in English", () => {
  it.each([
    ["Shmuel (Sami)", "Sami"],
    ["Mordechai (Moti)", "Moti"],
    ["Abraham ben Löb", "Abraham"],
    ["Allegra", "Allegra"],
  ])("%s gives %s", (given, want) => {
    expect(firstName(byGiven(given), "en")).toEqual({
      text: want,
      fallback: false,
    });
  });
});

describe("firstName in English: the bracket must be confirmed in Hebrew", () => {
  it.each([
    // Unconfirmed: an alternative name, not a nickname.
    ["ernst", null, "Ernst"],
    ["berl_s", "ברל סובל", "Berl"],
    ["zvi", "צבי כרמי", "Zvi"],
    // Confirmed by a Hebrew nickname bracket.
    ["sami", "שמואל (סמי) בצרי", "Sami"],
    ["shabi", "שבתאי (שבי) נחמיאס", "Shabi"],
    ["isaco", "יצחק (איזקו) נחמיאס", "Isaco"],
  ] as const)("%s (he %s) gives %s", (id, he, want) => {
    expect(firstName(withHebrew(id, he), "en")).toEqual({
      text: want,
      fallback: false,
    });
  });

  it("a given name that is only a bracket gives the full name", () => {
    const p = data.people.yehoshua_wife1;
    expect(p.names_en.given).toBe("(first wife)");
    expect(firstName(p, "en")).toEqual({ text: p.name.en, fallback: false });
  });

  it("short_name still wins", () => {
    for (const id of ["ernst", "sami", "yehoshua_wife1"]) {
      const p = { ...data.people[id], short_name: { he: "א", en: "A" } };
      expect(firstName(p, "en").text).toBe("A");
      expect(firstName(p, "he").text).toBe("א");
    }
  });
});

describe("firstName in Hebrew", () => {
  it.each([
    ["שמואל (סמי) בצרי", "סמי"],
    ["מרדכי (מוטי) ברזל", "מוטי"],
    ["אלגרה נחמיאס (כרמי)", "אלגרה"],
    ["אברהם בן לב", "אברהם"],
  ])("%s gives %s", (he, want) => {
    expect(firstName(byHebrew(he), "he")).toEqual({
      text: want,
      fallback: false,
    });
  });

  it("skips a leading title, and a bracket at the end", () => {
    const p = withHebrew("anshel", "רבי אנשל מקיטוב (הסופר)");
    expect(firstName(p, "he")).toEqual({ text: "אנשל", fallback: false });
  });

  it("a bracket followed only by brackets is not a nickname", () => {
    const p = withHebrew("sosie", "סוסיה דבורה וינטראוב (סובל) (כהן)");
    expect(firstName(p, "he")).toEqual({ text: "סוסיה", fallback: false });
  });

  it("a name that starts with a bracket gives the full name", () => {
    const p = withHebrew("yehoshua_wife1", "(אשתו הראשונה) וינטראוב");
    expect(firstName(p, "he")).toEqual({
      text: "(אשתו הראשונה) וינטראוב",
      fallback: false,
    });
  });

  it("falls back to the English first name when there is no Hebrew", () => {
    // Everyone in the data has a Hebrew name, so take one away.
    const p = byGiven("Abraham ben Löb");
    const noHebrew = { ...p, name: { ...p.name, he: null } };
    expect(firstName(noHebrew, "he")).toEqual({
      text: "Abraham",
      fallback: true,
    });
  });
});

describe("short_name", () => {
  it("wins in both languages", () => {
    const p = {
      ...byGiven("Shmuel (Sami)"),
      short_name: { he: "אבא", en: "Dad" },
    };
    expect(firstName(p, "he")).toEqual({ text: "אבא", fallback: false });
    expect(firstName(p, "en")).toEqual({ text: "Dad", fallback: false });
  });

  it("without a Hebrew short name, uses the Hebrew rule", () => {
    const p = {
      ...byGiven("Shmuel (Sami)"),
      short_name: { he: null, en: "Dad" },
    };
    expect(firstName(p, "he")).toEqual({ text: "סמי", fallback: false });
    expect(firstName(p, "en")).toEqual({ text: "Dad", fallback: false });
  });
});

describe("birthPlace", () => {
  const birth = (id: string, over: Partial<LifeEvent>): LifeEvent => ({
    id,
    type: "birth",
    title: null,
    date: null,
    hebrew_date: null,
    place: null,
    place_note: null,
    participants: [{ person: "synthetic", role: "subject" }],
    family: null,
    description: null,
    research_note: null,
    sources: [],
    confidence: "high",
    alternative: false,
    ...over,
  });
  const placeIds = Object.keys(data.places);
  const nowhere = {
    ...Object.values(data.places)[0],
    id: "nowhere",
    name: { he: null, en: "Nowhere" },
  };
  const synthetic = (events: LifeEvent[]) => {
    const p: Person = {
      ...data.people.maya,
      id: "synthetic",
      events: events.map((e) => e.id),
    };
    const d: FamilyData = {
      ...data,
      places: { ...data.places, nowhere },
      people: { ...data.people, synthetic: p },
      events: {
        ...data.events,
        ...Object.fromEntries(events.map((e) => [e.id, e])),
      },
    };
    return { d, p };
  };

  it("gives maya's birthplace in each language", () => {
    expect(birthPlace(data, data.people.maya, "he")).toEqual({
      text: "חיפה",
      fallback: false,
    });
    expect(birthPlace(data, data.people.maya, "en")).toEqual({
      text: "Haifa",
      fallback: false,
    });
  });

  it("is null with no birth event", () => {
    const p = people.find(
      (q) => !q.events.some((e) => data.events[e]?.type === "birth"),
    );
    expect(p).toBeDefined();
    expect(birthPlace(data, p!, "en")).toBeNull();
  });

  it("prefers the event that is not an alternative", () => {
    const [a, b] = placeIds;
    const { d, p } = synthetic([
      birth("x1", { place: a, alternative: true }),
      birth("x2", { place: b }),
    ]);
    expect(birthPlace(d, p, "en")?.text).toBe(data.places[b].name.en);
  });

  it("marks an English place name shown in Hebrew", () => {
    const { d, p } = synthetic([birth("x1", { place: "nowhere" })]);
    expect(birthPlace(d, p, "he")).toEqual({ text: "Nowhere", fallback: true });
    expect(birthPlace(d, p, "en")).toEqual({
      text: "Nowhere",
      fallback: false,
    });
  });

  it("ignores a birth the person is not the subject of", () => {
    const [a] = placeIds;
    const { d, p } = synthetic([
      birth("x1", {
        place: a,
        participants: [
          { person: "synthetic", role: "spouse" },
          { person: "maya", role: "subject" },
        ],
      }),
    ]);
    expect(birthPlace(d, p, "en")).toBeNull();
  });

  it("is null when the birth has no place", () => {
    const { d, p } = synthetic([birth("x1", { place: null })]);
    expect(birthPlace(d, p, "en")).toBeNull();
  });
});

describe("the schema", () => {
  it("still accepts content/family.json", () => {
    expect(familyDataSchema.safeParse(demo).success).toBe(true);
  });

  it("accepts a person with a short_name", () => {
    const d = structuredClone(data);
    d.people.maya = { ...d.people.maya, short_name: { he: "מיוש", en: "May" } };
    const r = familyDataSchema.safeParse(d);
    expect(r.error?.issues).toBeUndefined();
    expect(r.success).toBe(true);
  });
});
