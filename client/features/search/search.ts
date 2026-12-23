import type { FamilyData, Id, Person } from "@shared/family/types";

/** Hebrew final letters, and the plain forms they are searched as. */
const FINALS: Record<string, string> = {
  ך: "כ",
  ם: "מ",
  ן: "נ",
  ף: "פ",
  ץ: "צ",
};

/**
 * Text as search compares it: lowercase, without accents, Hebrew vowel points
 * or quotes (so צ'כוב is צכוב), Hebrew final letters as plain ones (so כהן
 * finds כהנים), and anything else that is not a letter or a digit as a space.
 */
export function normalize(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f\u0591-\u05c7]/g, "")
    .toLowerCase()
    .replace(/['"`’‘׳״]/g, "")
    .replace(/[ךםןףץ]/g, (c) => FINALS[c])
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** One person, as search sees them. */
type Entry = {
  id: Id;
  /** Each of their names whole, normalized: a query starting one ranks first. */
  names: string[];
  /** Every word of those names, and the years they were born and died. */
  words: string[];
  /** How far from the root, for ranking: nearer relatives first. */
  distance: number;
  /** For ties: the English name. */
  sortName: string;
};

export type SearchIndex = Entry[];

const present = (xs: (string | null | undefined)[]) =>
  xs
    .filter((s): s is string => !!s)
    .map(normalize)
    .filter(Boolean);

/** A person's whole names: what they are called, in full or short. */
function namesOf(p: Person): string[] {
  const en = p.names_en;
  return present([
    p.name.he,
    p.name.en,
    p.short_name?.he,
    p.short_name?.en,
    [en.given, en.birth_surname].filter(Boolean).join(" "),
    ...en.also_known_as,
  ]);
}

/** Everything search needs, worked out once per family. */
export function searchIndex(data: FamilyData): SearchIndex {
  return Object.values(data.people).map((p) => {
    const names = [...new Set(namesOf(p))];
    // Other surnames match as words, but are not a name on their own.
    const surnames = present([
      p.names_en.married_surname,
      p.names_en.later_surname,
    ]);
    const years = [p.lifespan.birth_year, p.lifespan.death_year]
      .filter((y): y is number => y !== null)
      .map(String);
    const words = [
      ...new Set([
        ...[...names, ...surnames].flatMap((n) => n.split(" ")),
        ...years,
      ]),
    ];
    return {
      id: p.id,
      names,
      words,
      distance: Math.abs(p.generation),
      sortName: p.name.en,
    };
  });
}

/** Query words shorter than this are only looked for at a word's start. */
const INSIDE_MIN = 3;

/**
 * How well an entry matches the query's words, lower is better; null if it
 * doesn't. 0: one of the names starts with the whole query. 1: every query
 * word starts a word of theirs. 2: some query word only appears inside one.
 */
function score(e: Entry, query: string, terms: string[]): number | null {
  let worst = 0;
  for (const t of terms) {
    if (e.words.some((w) => w.startsWith(t))) continue;
    if (t.length >= INSIDE_MIN && e.words.some((w) => w.includes(t))) worst = 2;
    else return null;
  }
  if (worst === 0 && !e.names.some((n) => n.startsWith(query))) worst = 1;
  return worst;
}

/**
 * The people whose names match `query`, in either language, best first: by
 * how well they match, then nearest the root, then by name. Each word of the
 * query has to match.
 */
export function searchPeople(
  index: SearchIndex,
  query: string,
  limit = 8,
): Id[] {
  const q = normalize(query);
  if (!q) return [];
  const terms = q.split(" ");
  const hits: { e: Entry; s: number }[] = [];
  for (const e of index) {
    const s = score(e, q, terms);
    if (s !== null) hits.push({ e, s });
  }
  hits.sort(
    (a, b) =>
      a.s - b.s ||
      a.e.distance - b.e.distance ||
      a.e.sortName.localeCompare(b.e.sortName),
  );
  return hits.slice(0, limit).map((h) => h.e.id);
}
