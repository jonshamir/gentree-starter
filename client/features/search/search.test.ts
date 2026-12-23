import { describe, expect, it } from "vitest";
import { makeFamily } from "@/features/tree/testFamily";
import type { FamilyData } from "@shared/family/types";
import { normalize, searchIndex, searchPeople } from "./search";

/** A small family, with the names filled in as the family data has them. */
function family(): FamilyData {
  const data = makeFamily({
    root: "sami",
    people: {
      sami: { born: 1950 },
      toba: { born: 1952 },
      avraham: { born: 1890 },
      dora: { born: 1925 },
      ran: { born: 1990 },
    },
    unions: {
      u1: { partners: ["sami", "toba"] },
      u0: { partners: ["avraham"], kids: ["sami"] },
    },
  });
  const set = (
    id: string,
    he: string | null,
    en: string,
    parts: Partial<FamilyData["people"][string]["names_en"]>,
  ) => {
    const p = data.people[id];
    p.name = { he, en };
    p.names_en = { ...p.names_en, ...parts };
  };
  set("sami", "שמואל (סמי) בצרי", "Shmuel (Sami) Basri", {
    given: "Shmuel (Sami)",
    birth_surname: "Basri",
  });
  set("toba", "טובה פרוכט (בצרי)", "Toba Frucht (Basri)", {
    given: "Toba",
    birth_surname: "Frucht",
    married_surname: "Basri",
  });
  set("avraham", "אַבְרָהָם ברוכין", "Avraham Brukhin", {
    given: "Avraham",
    birth_surname: "Brukhin",
    also_known_as: ["Abraham Baruchin"],
  });
  set("dora", null, "Dora Cohen", { given: "Dora", birth_surname: "Cohen" });
  set("ran", "רן", "Ran", { given: "Ran" });
  data.people.dora.generation = 2;
  data.people.avraham.generation = 3;
  data.people.ran.generation = 0;
  data.people.toba.generation = 0;
  return data;
}

const find = (query: string) => searchPeople(searchIndex(family()), query);

describe("normalize", () => {
  it("lowercases, and drops accents and Hebrew vowel points", () => {
    expect(normalize("Émile")).toBe("emile");
    expect(normalize("אַבְרָהָם")).toBe("אברהמ");
  });

  it("writes Hebrew final letters as their plain forms", () => {
    expect(normalize("כהן")).toBe("כהנ");
  });

  it("turns brackets and punctuation into spaces, and drops quotes", () => {
    expect(normalize("Shmuel (Sami)")).toBe("shmuel sami");
    expect(normalize("ז'רניק")).toBe("זרניק");
  });
});

describe("searchPeople", () => {
  it("finds nobody for an empty query", () => {
    expect(find("")).toEqual([]);
    expect(find("   ")).toEqual([]);
  });

  it("matches the start of any word in either language", () => {
    expect(find("ran")).toContain("ran");
    expect(find("רן")).toContain("ran");
    expect(find("fruc")).toEqual(["toba"]);
  });

  it("matches a nickname in brackets, and every surname", () => {
    expect(find("sami")).toContain("sami");
    expect(find("basri")).toEqual(expect.arrayContaining(["sami", "toba"]));
  });

  it("matches the names a person was also known as", () => {
    expect(find("baruchin")).toEqual(["avraham"]);
  });

  it("ignores vowel points and final letters in Hebrew", () => {
    expect(find("אברהם")).toEqual(["avraham"]);
    expect(find("ברוכין")).toEqual(["avraham"]);
  });

  it("needs every word of the query to match", () => {
    expect(find("sami basri")).toEqual(["sami"]);
    expect(find("toba brukhin")).toEqual([]);
  });

  it("matches a birth year", () => {
    expect(find("1925")).toEqual(["dora"]);
  });

  it("falls back to the middle of a word, ranked last", () => {
    expect(find("rukhi")).toEqual(["avraham"]);
    // "uk" is too short to look inside words.
    expect(find("uk")).toEqual([]);
  });

  it("ranks names that start with the query first, then nearer relatives", () => {
    // Ran's own name starts with "r"; nobody else's does.
    expect(find("r")[0]).toBe("ran");
    // Both Basris match a word; Sami is the root, Toba a generation 0 too:
    // then by name.
    expect(find("basri")).toEqual(["sami", "toba"]);
  });

  it("stops at the limit", () => {
    expect(searchPeople(searchIndex(family()), "b", 2)).toHaveLength(2);
  });
});
