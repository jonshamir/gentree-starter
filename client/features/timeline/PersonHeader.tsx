import { CrosshairIcon } from "@phosphor-icons/react/dist/csr/Crosshair";
import { UserIcon } from "@phosphor-icons/react/dist/csr/User";
import { useExplorer } from "@/features/explorer/store";
import type { EventStrings } from "@/features/events/strings";
import { localized, personName } from "@/features/family/text";
import { birthPlace } from "@/features/tree/cardText";
import { STRINGS as TREE_STRINGS, yearRange } from "@/features/tree/strings";
import type { FamilyIndexes } from "@shared/family/indexes";
import type {
  FamilyData,
  Id,
  Locale,
  Media,
  Person,
} from "@shared/family/types";
import { MediaThumb } from "./MediaViewer";
import { PersonLink } from "./PersonLink";
import styles from "./Timeline.module.css";

/** The re-centre button is hidden for now; true brings it back. */
const SHOW_RECENTER = false;

/**
 * The top of the timeline: who it is about. Their portrait, name in both
 * languages, years and birthplace, occupation, close family
 * (each a link to that person), and a strip of the photos and documents
 * that no row of their timeline shows. Unless the tree is already centred
 * on them, a green button re-centres it here, like the one on their card
 * (hidden for now: SHOW_RECENTER).
 */
export function PersonHeader({
  data,
  indexes,
  id,
  locale,
  mediaUrls,
  strip,
  onOpen,
  t,
}: {
  data: FamilyData;
  indexes: FamilyIndexes;
  id: Id;
  locale: Locale;
  mediaUrls?: Readonly<Record<Id, string>>;
  /** Media ids for the strip, from splitMedia. */
  strip: readonly Id[];
  onOpen(media: Media, from: HTMLElement): void;
  t: EventStrings;
}) {
  const focusId = useExplorer((s) => s.focusId);
  const setFocus = useExplorer((s) => s.setFocus);
  const person = data.people[id];
  if (!person) return null;

  // The tree's centre: an unknown focus (a stale link) is the root, as there.
  const centre =
    focusId !== null && Object.hasOwn(data.people, focusId)
      ? focusId
      : data.meta.root_person;
  const recenterLabel = TREE_STRINGS[locale].recenter;

  const name = personName(person, locale);
  const other = localized(person.name, locale === "he" ? "en" : "he");
  const showOther = !other.fallback && other.text && other.text !== name.text;
  const years = yearRange(
    person.lifespan.birth_year,
    person.lifespan.death_year,
  );
  const place = birthPlace(data, person, locale);
  const occupation = localized(person.occupation, locale);

  const portrait = person.portrait ? mediaUrls?.[person.portrait] : undefined;
  const media = strip
    .map((mid) => data.media[mid])
    .filter((m): m is Media => !!m && !!mediaUrls?.[m.id]);

  const parentFamily = indexes.parentFamilyOf[id];
  const parents = parentFamily
    ? (data.families[parentFamily]?.partners ?? [])
    : [];
  // Siblings: the other children of the same parents.
  const siblings = parentFamily
    ? (data.families[parentFamily]?.children ?? [])
        .map((c) => c.id)
        .filter((c) => c !== id)
    : [];
  const spouseFamilies = indexes.spouseFamiliesOf[id] ?? [];
  const spouses = spouseFamilies.flatMap(
    (f) => data.families[f]?.partners.filter((p) => p !== id) ?? [],
  );
  const children = spouseFamilies.flatMap(
    (f) => data.families[f]?.children.map((c) => c.id) ?? [],
  );

  /**
   * One line of close family, by first name. `label` is the plural, `one`
   * the word for a single person of that sex ("Sister", "בת זוג").
   */
  const people = (
    label: string,
    ids: Id[],
    one?: (sex: Person["sex"]) => string,
  ) => {
    const known = [...new Set(ids)].filter((p) => data.people[p]);
    if (known.length === 0) return null;
    const only = known.length === 1 ? data.people[known[0]!] : undefined;
    if (one && only) label = one(only.sex);
    return (
      <p className={styles.kin}>
        <b>{label}:</b>{" "}
        {known.map((pid, i) => (
          <span key={pid}>
            {i > 0 ? ", " : null}
            <PersonLink
              data={data}
              id={pid}
              locale={locale}
              mediaUrls={mediaUrls}
              short
            />
          </span>
        ))}
      </p>
    );
  };

  return (
    <header className={styles.header}>
      <div className={styles.headerTop}>
        {portrait ? (
          <img
            className={styles.portrait}
            src={portrait}
            alt=""
            decoding="async"
          />
        ) : (
          <span
            className={`${styles.portrait} ${styles.noPortrait}`}
            aria-hidden="true"
          >
            <UserIcon weight="light" />
          </span>
        )}
        <div className={styles.headerText}>
          {/*
            Names line up with the page (left in English, right in Hebrew);
            <bdi> keeps each name's own direction inside the line.
          */}
          <h3 className={styles.name} lang={name.fallback ? "en" : undefined}>
            <bdi>{name.text}</bdi>
          </h3>
          {showOther ? (
            <p
              className={styles.otherName}
              lang={locale === "he" ? "en" : "he"}
            >
              <bdi>{other.text}</bdi>
            </p>
          ) : null}
          {years || place ? (
            <p className={styles.headerMeta}>
              {years ? <bdi dir="ltr">{years}</bdi> : null}
              {years && place ? (
                <span className={styles.sep} aria-hidden="true">
                  ·
                </span>
              ) : null}
              {place ? (
                <span lang={place.fallback ? "en" : undefined}>
                  {place.text}
                </span>
              ) : null}
            </p>
          ) : null}
          {occupation.text ? (
            <p
              className={styles.headerMeta}
              lang={occupation.fallback ? "en" : undefined}
            >
              {occupation.text}
            </p>
          ) : null}
        </div>
        {SHOW_RECENTER && id !== centre ? (
          <button
            type="button"
            className={styles.recenter}
            aria-label={recenterLabel}
            title={recenterLabel}
            onClick={() => setFocus(id)}
          >
            <CrosshairIcon size={16} weight="bold" />
          </button>
        ) : null}
      </div>

      {person.disputed ? (
        <p className={styles.headerMeta}>{t.disputed}</p>
      ) : null}

      {people(t.parents, parents)}
      {people(t.siblings, siblings, t.sibling)}
      {people(t.spouses, spouses, t.spouse)}
      {people(t.children, children)}

      {media.length ? (
        <ul className={styles.strip} aria-label={t.photos}>
          {media.map((m) => (
            <li key={m.id}>
              <MediaThumb
                media={m}
                url={mediaUrls![m.id]!}
                locale={locale}
                t={t}
                onOpen={onOpen}
              />
            </li>
          ))}
        </ul>
      ) : null}
    </header>
  );
}
