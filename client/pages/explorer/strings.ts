import type { Locale } from "@shared/family/types";

/** The explorer's own words, in both languages. Family text comes from the data. */
export const STRINGS = {
  he: {
    timeline: "ציר זמן",
    map: "מפה",
    timelineWidth: "רוחב ציר הזמן",
    mapHeight: "גובה המפה",
    panels: "ציר זמן ומפה",
    closePanels: "סגירה",
    otherLanguage: "English",
    otherLanguageShort: "En",
    otherLocale: "en",
    home: "חזרה לעץ המלא",
    family: (surname: string) => `משפחת ${surname}`,
    noSurname: "עץ המשפחה",
    people: (n: number) => (n === 1 ? "אדם אחד" : `${n} אנשים`),
    back: "חזרה לתצוגה הקודמת",
    demo: "הדגמה",
    demoNote: "המשפחה, המסמכים והדיוקנאות בעץ הזה בדיוניים.",
    loading: "טוען את המשפחה",
    loadFailed: "לא הצלחנו לטעון את עץ המשפחה.",
    retry: "לנסות שוב",
  },
  en: {
    timeline: "Timeline",
    map: "Map",
    timelineWidth: "Timeline width",
    mapHeight: "Map height",
    panels: "Timeline and map",
    closePanels: "Close",
    otherLanguage: "עברית",
    otherLanguageShort: "עב",
    otherLocale: "he",
    home: "Back to the whole tree",
    family: (surname: string) => `${surname} family`,
    noSurname: "Family tree",
    people: (n: number) => (n === 1 ? "1 person" : `${n} people`),
    back: "Back to the previous view",
    demo: "Demo",
    demoNote: "The family, documents and portraits in this tree are fictional.",
    loading: "Loading the family",
    loadFailed: "We couldn't load the family tree.",
    retry: "Try again",
  },
} as const satisfies Record<Locale, Record<string, unknown>>;

export type Strings = (typeof STRINGS)[Locale];
