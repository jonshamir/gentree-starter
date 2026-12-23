import type { Locale, Person } from "@shared/family/types";
import type { Relation } from "./events";

type Sex = Person["sex"];
/** Picks by sex: male, female, unknown. */
const bySex = (sex: Sex, m: string, f: string, u: string) =>
  sex === "M" ? m : sex === "F" ? f : u;

const KIN_EN = [
  ["Son", "Daughter", "Child"],
  ["Grandson", "Granddaughter", "Grandchild"],
  ["Great-grandson", "Great-granddaughter", "Great-grandchild"],
] as const;
const KIN_HE = [
  ["בן", "בת", "ילד"],
  ["נכד", "נכדה", "נכד"],
  ["נין", "נינה", "נין"],
] as const;

function kin(table: typeof KIN_EN | typeof KIN_HE, depth: number, sex: Sex) {
  const row = table[Math.min(depth, table.length) - 1]!;
  return bySex(sex, row[0], row[1], row[2]);
}

/** The timeline's and the map's own words. Family text comes from the data. */
export const STRINGS = {
  he: {
    empty: "בחרו אדם בעץ, או חפשו אותו, כדי לראות את ציר הזמן שלו.",
    relation: (r: Relation, sex: Sex) => {
      const k = kin(KIN_HE, r.depth, sex);
      if (r.what === "birth")
        return bySex(sex, `נולד ${k}`, `נולדה ${k}`, `נולד ${k}`);
      if (r.what === "marriage") return `נישואי ה${k}`;
      return `פטירת ה${k}`;
    },
    /** A relative's event, with their name to go between the two parts. */
    relationTitle: (r: Relation, sex: Sex) => {
      const k = kin(KIN_HE, r.depth, sex);
      if (r.what === "birth")
        return {
          before: `${bySex(sex, "נולד", "נולדה", "נולד")} ה${k} `,
          after: "",
        };
      if (r.what === "marriage") return { before: `נישואי ה${k} `, after: "" };
      return { before: `פטירת ה${k} `, after: "" };
    },
    kin: (depth: number, sex: Sex) => kin(KIN_HE, depth, sex),
    with: "עם",
    aged: (a: { years: number; approx: boolean }) =>
      a.approx ? `בגיל ${a.years} בערך` : `בגיל ${a.years}`,
    parents: "הורים",
    siblings: "אחים",
    sibling: (sex: Sex) => bySex(sex, "אח", "אחות", "אח/אחות"),
    spouses: "בני זוג",
    spouse: (sex: Sex) => bySex(sex, "בן זוג", "בת זוג", "בן/בת זוג"),
    children: "ילדים",
    photos: "תמונות ומסמכים",
    openPhoto: (title: string) => `פתיחת ${title}`,
    close: "סגירה",
    disputed: "הקשר המשפחתי של אדם זה שנוי במחלוקת.",
    noEvents: "אין אירועים רשומים לאנשים האלה.",
    undated: "ללא תאריך",
    or: "או",
    research: "הערות מחקר",
    hebrewDate: "תאריך עברי",
    buried: (sex: Sex) => bySex(sex, "נקבר", "נקברה", "נקבר/ה"),
    burial: "קבורה",
    lowConfidence: "לא ודאי",
    map: "מפת המקומות",
    zoomIn: "הגדלה",
    zoomOut: "הקטנה",
    fit: "התאמה למקומות",
    closePlace: "סגירה",
    eventsAt: (n: number) => (n === 1 ? "אירוע אחד" : `${n} אירועים`),
    countryOnly: "ידוע רק ברמת המדינה",
    noPlaces: "אין מקומות לאירועים האלה.",
  },
  en: {
    empty:
      "Select someone on the tree, or search for them, to see their timeline.",
    relation: (r: Relation, sex: Sex) => {
      const k = kin(KIN_EN, r.depth, sex);
      if (r.what === "birth") return `${k} born`;
      if (r.what === "marriage") return `${k} married`;
      return `${k} died`;
    },
    relationTitle: (r: Relation, sex: Sex) => {
      const k = kin(KIN_EN, r.depth, sex);
      const what =
        r.what === "birth"
          ? "born"
          : r.what === "marriage"
            ? "married"
            : "died";
      return { before: `${k} `, after: ` ${what}` };
    },
    kin: (depth: number, sex: Sex) => kin(KIN_EN, depth, sex),
    with: "with",
    aged: (a: { years: number; approx: boolean }) =>
      a.approx ? `aged about ${a.years}` : `aged ${a.years}`,
    parents: "Parents",
    siblings: "Siblings",
    sibling: (sex: Sex) => bySex(sex, "Brother", "Sister", "Sibling"),
    spouses: "Spouses",
    spouse: () => "Spouse",
    children: "Children",
    photos: "Photos and documents",
    openPhoto: (title: string) => `Open ${title}`,
    close: "Close",
    disputed: "This person's family link is disputed.",
    noEvents: "No events are recorded for these people.",
    undated: "Undated",
    or: "or",
    research: "Research notes",
    hebrewDate: "Hebrew date",
    buried: () => "Buried",
    burial: "Burial",
    lowConfidence: "uncertain",
    map: "Map of places",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    fit: "Fit the places",
    closePlace: "Close",
    eventsAt: (n: number) => (n === 1 ? "1 event" : `${n} events`),
    countryOnly: "Known only to the country",
    noPlaces: "No places for these events.",
  },
} as const satisfies Record<Locale, Record<string, unknown>>;

export type EventStrings = (typeof STRINGS)[Locale];
