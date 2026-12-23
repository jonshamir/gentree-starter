import { describe, expect, it } from "vitest";
import { makeFamily } from "@/features/tree/testFamily";
import type { Person } from "@shared/family/types";
import { surname } from "./surname";

function person(
  he: string | null,
  en: string,
  birth_surname: string | null,
): Person {
  const p = makeFamily({ root: "x", people: { x: {} }, unions: {} }).people.x;
  return {
    ...p,
    name: { he, en },
    names_en: { ...p.names_en, birth_surname },
  };
}

describe("surname", () => {
  it("in English, is the birth surname", () => {
    const p = person("דונה בר-לב כרמי", "Dona Bar-Lev (Karmi)", "Bar-Lev");
    expect(surname(p, "en")).toBe("Bar-Lev");
  });

  it("in English without one, is the name's last plain word", () => {
    expect(surname(person(null, "Bella Winter", null), "en")).toBe("Winter");
    expect(
      surname(person(null, "Luna (Lula) Saporta (Barzel)", null), "en"),
    ).toBe("Saporta");
  });

  it("in Hebrew, is the name's last word outside brackets", () => {
    expect(surname(person("מאיה כרמי", "Maya Karmi", "Karmi"), "he")).toBe(
      "כרמי",
    );
    expect(
      surname(
        person("צבי כרמי (וינטראוב)", "Zvi Weintraub (Karmi)", "Weintraub"),
        "he",
      ),
    ).toBe("כרמי");
    expect(
      surname(person("שמואל (סמי) כרמי", "Shmuel (Sami) Karmi", "Karmi"), "he"),
    ).toBe("כרמי");
  });

  it("is null for a lone first name", () => {
    expect(surname(person("ברוך", "Baruch", null), "he")).toBeNull();
    expect(surname(person("ברוך", "Baruch", null), "en")).toBeNull();
  });

  it("in Hebrew without a Hebrew name, falls back to English", () => {
    expect(surname(person(null, "Dona Cohen", "Cohen"), "he")).toBe("Cohen");
  });
});
