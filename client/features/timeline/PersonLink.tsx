import { PreviewCard } from "@base-ui/react/preview-card";
import { UserIcon } from "@phosphor-icons/react/dist/csr/User";
import { useExplorer } from "@/features/explorer/store";
import { localized, personName } from "@/features/family/text";
import { birthPlace, firstName } from "@/features/tree/cardText";
import { yearRange } from "@/features/tree/strings";
import type { FamilyData, Id, Locale } from "@shared/family/types";
import styles from "./PersonLink.module.css";

/**
 * A person's name as a link: a click selects them and brings them to the
 * middle of the tree, and hovering or focusing
 * it shows a card about them (portrait, names, years, birthplace, and how
 * they are related, when the caller knows). Touch has no card; a tap selects.
 */
export function PersonLink({
  data,
  id,
  locale,
  mediaUrls,
  short,
  relation,
}: {
  data: FamilyData;
  id: Id;
  locale: Locale;
  mediaUrls?: Readonly<Record<Id, string>>;
  /** The first name, as in a row's title; else the full name. */
  short?: boolean;
  /** How they are related to the timeline's person, like "Daughter". */
  relation?: string;
}) {
  const select = useExplorer((s) => s.select);
  const centerOn = useExplorer((s) => s.centerOn);
  const person = data.people[id];
  if (!person) return null;

  const label = short ? firstName(person, locale) : personName(person, locale);
  const name = personName(person, locale);
  const other = localized(person.name, locale === "he" ? "en" : "he");
  const showOther = !other.fallback && other.text && other.text !== name.text;
  const years = yearRange(
    person.lifespan.birth_year,
    person.lifespan.death_year,
  );
  const place = birthPlace(data, person, locale);
  const portrait = person.portrait ? mediaUrls?.[person.portrait] : undefined;

  return (
    <PreviewCard.Root>
      <PreviewCard.Trigger
        delay={400}
        closeDelay={150}
        render={<button type="button" />}
        className={styles.link}
        lang={label.fallback ? "en" : undefined}
        onClick={() => {
          select(id, false);
          centerOn(id);
        }}
      >
        {label.text}
      </PreviewCard.Trigger>
      <PreviewCard.Portal>
        <PreviewCard.Positioner sideOffset={6} className={styles.positioner}>
          <PreviewCard.Popup className={styles.card}>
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
            <div className={styles.text}>
              <b lang={name.fallback ? "en" : undefined}>
                <bdi>{name.text}</bdi>
              </b>
              {showOther ? (
                <span lang={locale === "he" ? "en" : "he"}>
                  <bdi>{other.text}</bdi>
                </span>
              ) : null}
              {years || place ? (
                <span>
                  {years ? <bdi dir="ltr">{years}</bdi> : null}
                  {years && place ? " · " : null}
                  {place ? (
                    <span lang={place.fallback ? "en" : undefined}>
                      {place.text}
                    </span>
                  ) : null}
                </span>
              ) : null}
              {relation ? <i>{relation}</i> : null}
            </div>
          </PreviewCard.Popup>
        </PreviewCard.Positioner>
      </PreviewCard.Portal>
    </PreviewCard.Root>
  );
}
