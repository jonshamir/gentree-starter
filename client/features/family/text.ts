import type { Locale, LocalizedText, Person } from "@shared/family/types";

/** Picks the text for a locale. `fallback` is true when Hebrew was wanted but only English exists. */
export function localized(
  text: LocalizedText | null,
  locale: Locale,
): { text: string; fallback: boolean } {
  if (!text) return { text: "", fallback: false };
  if (locale === "he") {
    return text.he === null
      ? { text: text.en, fallback: true }
      : { text: text.he, fallback: false };
  }
  return { text: text.en, fallback: false };
}

export function personName(p: Person, locale: Locale) {
  return localized(p.name, locale);
}
