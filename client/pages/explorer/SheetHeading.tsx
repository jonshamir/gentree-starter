import { UserIcon } from "@phosphor-icons/react/dist/csr/User";
import { useState } from "react";
import { personName } from "@/features/family/text";
import type { Locale, Person } from "@shared/family/types";
import styles from "./ExplorerPage.module.css";

/**
 * The phone sheet's heading: a small square portrait, like a tree card's,
 * and the person's name. No portrait, or one that fails to load: the cards'
 * outline of a person.
 */
export function SheetHeading({
  person,
  portrait,
  locale,
}: {
  person: Person;
  portrait: string | undefined;
  locale: Locale;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const name = personName(person, locale);
  return (
    <>
      {portrait && failed !== portrait ? (
        <img
          className={styles.sheetPhoto}
          src={portrait}
          alt=""
          decoding="async"
          onError={() => setFailed(portrait)}
        />
      ) : (
        <span
          className={`${styles.sheetPhoto} ${styles.sheetNoPhoto}`}
          aria-hidden="true"
        >
          <UserIcon weight="light" />
        </span>
      )}
      <bdi className={styles.sheetName} lang={name.fallback ? "en" : undefined}>
        {name.text}
      </bdi>
    </>
  );
}
