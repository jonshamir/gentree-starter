import { localized } from "@/features/family/text";
import type { FamilyData, Locale, Person } from "@shared/family/types";

type Token = { text: string; bracket: boolean };

/** The words of a name, each bracketed group kept whole as one token. */
function tokens(s: string): Token[] {
  return (s.match(/\([^)]*\)|[^\s()]+/g) ?? []).map((t) =>
    t.startsWith("(")
      ? { text: t.slice(1, -1).trim(), bracket: true }
      : { text: t, bracket: false },
  );
}

/**
 * A Hebrew nickname: a bracket after the first word and followed by a plain
 * word, as in "שמואל (סמי) בצרי". A bracket at the end, or followed only by
 * brackets, is a surname or a title, as in "אלגרה נחמיאס (כרמי)".
 */
function heNickname(he: string | null): string | null {
  if (he === null) return null;
  const t = tokens(he);
  for (let i = 1; i < t.length - 1; i++)
    if (t[i].bracket && t[i].text && !t[i + 1].bracket) return t[i].text;
  return null;
}

const HONORIFICS = new Set(["רבי", "הרב"]);

/** The Hebrew first name: the nickname, else the first word past "רבי" or "הרב". Null if the name starts with a bracket. */
function heRule(he: string): string | null {
  const t = tokens(he);
  if (!t.length || t[0].bracket) return null;
  const nick = heNickname(he);
  if (nick) return nick;
  return HONORIFICS.has(t[0].text) && t[1] && !t[1].bracket
    ? t[1].text
    : t[0].text;
}

/**
 * The English first name: a bracketed nickname in `given` only when the
 * Hebrew name has one too ("Shmuel (Sami)" with "שמואל (סמי) בצרי"), since an
 * English bracket is often another name ("Naim (Norman)"). Otherwise the
 * first word outside brackets. Null if `given` is only a bracket.
 */
function enRule(p: Person): string | null {
  const t = tokens(p.names_en.given);
  const bracket = t.find((x) => x.bracket && x.text);
  if (bracket && heNickname(p.name.he)) return bracket.text;
  return t.find((x) => !x.bracket)?.text ?? null;
}

/**
 * What the smallest card shows: a first name, or the nickname the family
 * uses. `short_name` overrides the guess. `fallback` is true when Hebrew was
 * wanted but only English is known.
 */
export function firstName(
  p: Person,
  locale: Locale,
): { text: string; fallback: boolean } {
  // With no first name to find, the full name.
  const en = p.short_name?.en ?? enRule(p) ?? p.name.en;
  if (locale === "en") return { text: en, fallback: false };
  const he =
    p.short_name?.he ??
    (p.name.he === null ? null : (heRule(p.name.he) ?? p.name.he));
  return he === null
    ? { text: en, fallback: true }
    : { text: he, fallback: false };
}

/**
 * Where the person was born, in the locale (falling back to English), from
 * their birth event: the one that is not an alternative claim, else the first.
 * `fallback` is true when Hebrew was wanted but only English is known.
 */
export function birthPlace(
  data: FamilyData,
  p: Person,
  locale: Locale,
): { text: string; fallback: boolean } | null {
  const births = p.events
    .map((id) => data.events[id])
    .filter(
      (e) =>
        e?.type === "birth" &&
        e.participants.some((x) => x.person === p.id && x.role === "subject"),
    );
  const ev = births.find((e) => !e.alternative) ?? births[0];
  const place = ev?.place ? data.places[ev.place] : undefined;
  return place ? localized(place.name, locale) : null;
}
