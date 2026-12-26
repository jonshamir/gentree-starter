import type { Locale } from "@shared/family/types";

/** The tree's own words, in both languages. Names come from the data. */
export const STRINGS = {
  he: {
    showChildren: (n: number) =>
      n === 1 ? "הצגת עוד ילד אחד" : `הצגת עוד ${n} ילדים`,
    hideChildren: "הסתרת הילדים",
    recenterChildren: (n: number) =>
      n === 1
        ? "מרכוז העץ כאן להצגת עוד ילד אחד"
        : `מרכוז העץ כאן להצגת עוד ${n} ילדים`,
    otherMarriages: "נישואים",
    recenter: "מרכוז העץ כאן",
    showAncestors: "הצגת דורות קודמים",
    hideAncestors: "הסתרת דורות קודמים",
    ghost: (name: string) => `${name} (גם במקום אחר בעץ)`,
    zoomIn: "הגדלה",
    zoomOut: "הקטנה",
    fit: "התאמה למסך",
    zoomReset: "חזרה לגודל 100%",
    tree: "עץ המשפחה",
  },
  en: {
    showChildren: (n: number) =>
      n === 1 ? "Show 1 more child" : `Show ${n} more children`,
    hideChildren: "Hide children",
    recenterChildren: (n: number) =>
      n === 1
        ? "Re-centre the tree here to show 1 more child"
        : `Re-centre the tree here to show ${n} more children`,
    otherMarriages: "Marriages",
    recenter: "Re-centre the tree here",
    showAncestors: "Show ancestors",
    hideAncestors: "Hide ancestors",
    ghost: (name: string) => `${name} (also shown elsewhere in the tree)`,
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    fit: "Fit the tree",
    zoomReset: "Zoom to 100%",
    tree: "Family tree",
  },
} as const satisfies Record<Locale, Record<string, unknown>>;

export type TreeStrings = (typeof STRINGS)[Locale];

/**
 * A card's years: `1934–2026`, `1897–`, `?–1887`, or "" when neither is
 * known. Only recorded years: an estimate is for ordering, never shown.
 */
export function yearRange(birth: number | null, death: number | null): string {
  if (birth === null && death === null) return "";
  return `${birth ?? "?"}–${death ?? ""}`;
}
