import { Combobox } from "@base-ui/react/combobox";
import { MagnifyingGlassIcon } from "@phosphor-icons/react/dist/csr/MagnifyingGlass";
import { UserIcon } from "@phosphor-icons/react/dist/csr/User";
import { useEffect, useMemo, useRef, useState } from "react";
import { IconButton } from "@/components";
import { useExplorer } from "@/features/explorer/store";
import { localized, personName } from "@/features/family/text";
import { yearRange } from "@/features/tree/strings";
import type { FamilyData, Id, Locale } from "@shared/family/types";
import styles from "./PersonSearch.module.css";
import { searchIndex, searchPeople } from "./search";

const STRINGS = {
  he: {
    open: "חיפוש",
    label: "חיפוש בני משפחה",
    placeholder: "חיפוש",
    empty: "לא נמצא אף אחד",
  },
  en: {
    open: "Search",
    label: "Search the family",
    placeholder: "Search",
    empty: "Nobody by that name",
  },
} as const satisfies Record<Locale, Record<string, string>>;

/** Whether a key press was typed into a field, and so isn't a shortcut. */
function typing(e: KeyboardEvent): boolean {
  const el = e.target;
  return (
    el instanceof HTMLElement &&
    (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
  );
}

/**
 * Search in the explorer's bar: a magnifying glass that opens into a field.
 * Type part of a name, in Hebrew or English, and pick someone to select them
 * and bring them to the middle of the tree, like a person link in the
 * timeline. `/` or ⌘K opens it. It folds back into the glass when you pick
 * someone, press Escape in it empty, or leave it empty.
 */
export function PersonSearch({
  data,
  locale,
  mediaUrls,
}: {
  data: FamilyData;
  locale: Locale;
  mediaUrls?: Readonly<Record<Id, string>>;
}) {
  const select = useExplorer((s) => s.select);
  const centerOn = useExplorer((s) => s.centerOn);
  const index = useMemo(() => searchIndex(data), [data]);
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  // Whether the glass takes the focus back when the field folds.
  const refocus = useRef(false);
  const hits = useMemo(() => searchPeople(index, query), [index, query]);
  const t = STRINGS[locale];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const slash = e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey;
      const modK = e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey);
      if (!slash && !modK) return;
      if (slash && typing(e)) return;
      e.preventDefault();
      setExpanded(true);
      input.current?.focus();
      input.current?.select();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Opened: the field takes the focus. Folded by the keyboard: the glass does.
  useEffect(() => {
    if (expanded) input.current?.focus();
    else if (refocus.current) button.current?.focus();
    refocus.current = false;
  }, [expanded]);

  const fold = (focusGlass: boolean) => {
    refocus.current = focusGlass;
    setQuery("");
    setOpen(false);
    setExpanded(false);
  };

  const pick = (id: Id | null) => {
    if (id === null || !Object.hasOwn(data.people, id)) return;
    select(id, false);
    centerOn(id);
    fold(false);
  };

  if (!expanded)
    return (
      <IconButton
        ref={button}
        label={t.open}
        className={styles.glass}
        onClick={() => setExpanded(true)}
      >
        <MagnifyingGlassIcon size={20} />
      </IconButton>
    );

  return (
    <Combobox.Root<Id>
      items={hits}
      filter={null}
      value={null}
      onValueChange={pick}
      inputValue={query}
      onInputValueChange={(value, details) => {
        // Picking someone would write their id in the field: pick clears it.
        if (details.reason !== "item-press") setQuery(value);
      }}
      open={open && query.trim() !== ""}
      onOpenChange={setOpen}
      autoHighlight
    >
      {/* Marked open, so the bar can make room for it (ExplorerPage.module.css). */}
      <label className={styles.field} data-search-open>
        <MagnifyingGlassIcon className={styles.icon} size={16} aria-hidden />
        <Combobox.Input
          ref={input}
          className={styles.input}
          placeholder={t.placeholder}
          aria-label={t.label}
          dir={locale === "he" ? "rtl" : "ltr"}
          spellCheck={false}
          onKeyDown={(e) => {
            // Escape clears the field first, then folds it.
            if (e.key === "Escape" && query === "") fold(true);
          }}
          onBlur={() => {
            if (query === "") fold(false);
          }}
        />
      </label>

      <Combobox.Portal>
        <Combobox.Positioner sideOffset={6} className={styles.positioner}>
          <Combobox.Popup
            className={styles.popup}
            dir={locale === "he" ? "rtl" : "ltr"}
          >
            <Combobox.Empty className={styles.empty}>{t.empty}</Combobox.Empty>
            <Combobox.List>
              {(id: Id) => (
                <Hit
                  key={id}
                  data={data}
                  id={id}
                  locale={locale}
                  portrait={mediaUrls?.[data.people[id].portrait ?? ""]}
                />
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}

/**
 * One result: portrait, name, the name in the other language, and years. The
 * portrait is square like a tree card's, with the same outline of a person
 * when there is none, or it fails to load.
 */
function Hit({
  data,
  id,
  locale,
  portrait,
}: {
  data: FamilyData;
  id: Id;
  locale: Locale;
  portrait: string | undefined;
}) {
  const person = data.people[id];
  const [failed, setFailed] = useState(false);
  const name = personName(person, locale);
  const other = localized(person.name, locale === "he" ? "en" : "he");
  const showOther = !other.fallback && other.text && other.text !== name.text;
  const years = yearRange(
    person.lifespan.birth_year,
    person.lifespan.death_year,
  );
  return (
    <Combobox.Item value={id} className={styles.item}>
      {portrait && !failed ? (
        <img
          className={styles.photo}
          src={portrait}
          alt=""
          decoding="async"
          onError={() => setFailed(true)}
        />
      ) : (
        <span
          className={`${styles.photo} ${styles.noPhoto}`}
          aria-hidden="true"
        >
          <UserIcon weight="light" />
        </span>
      )}
      <span className={styles.text}>
        <span className={styles.name} lang={name.fallback ? "en" : undefined}>
          <bdi>{name.text}</bdi>
        </span>
        {showOther || years ? (
          <span className={styles.detail}>
            {showOther ? (
              <span lang={locale === "he" ? "en" : "he"}>
                <bdi>{other.text}</bdi>
              </span>
            ) : null}
            {showOther && years ? " · " : null}
            {years ? <bdi dir="ltr">{years}</bdi> : null}
          </span>
        ) : null}
      </span>
    </Combobox.Item>
  );
}
