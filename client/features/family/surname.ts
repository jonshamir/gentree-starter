import type { Locale, Person } from "@shared/family/types";

/** The words of a name outside brackets, which hold other names. */
function plainWords(name: string): string[] {
  return name
    .replace(/\([^)]*\)/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

/** The last plain word of a name of two or more; null for a lone name. */
function lastWord(name: string): string | null {
  const words = plainWords(name);
  return words.length > 1 ? words[words.length - 1] : null;
}

/**
 * A person's surname as their name is written in the locale, so it matches
 * the name on their card. English has it apart (`birth_surname`); Hebrew has
 * only the whole name, where it is the last word outside brackets (which
 * hold other surnames: "צבי כרמי (וינטראוב)" is כרמי). So the two can differ
 * for someone whose surname changed. Hebrew falls back to English, as names
 * do. Null when the name is a first name alone.
 */
export function surname(p: Person, locale: Locale): string | null {
  const en = p.names_en.birth_surname || lastWord(p.name.en);
  if (locale === "en" || p.name.he === null) return en;
  return lastWord(p.name.he);
}
