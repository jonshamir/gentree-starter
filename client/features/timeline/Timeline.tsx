import {
  Fragment,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ClockCounterClockwiseIcon } from "@phosphor-icons/react/dist/csr/ClockCounterClockwise";
import { litByMap, useExplorer } from "@/features/explorer/store";
import {
  dateBelowTitle,
  formatEventDate,
  startYear,
  titleYear,
} from "@/features/events/dates";
import { EventIcon } from "@/features/events/EventIcon";
import {
  ageAtDeath,
  eventPlaces,
  eventTitle,
  lineLayout,
  personTimeline,
  polityAt,
  type Segment,
  type TimelineEntry,
} from "@/features/events/events";
import { STRINGS, type EventStrings } from "@/features/events/strings";
import { localized } from "@/features/family/text";
import { firstName } from "@/features/tree/cardText";
import type { FamilyIndexes } from "@shared/family/indexes";
import type { FamilyData, Id, Locale, Media } from "@shared/family/types";
import { splitMedia } from "./media";
import { morphLightbox } from "./lightboxMorph";
import { MediaThumb, MediaViewer } from "./MediaViewer";
import { PersonHeader } from "./PersonHeader";
import { PersonLink } from "./PersonLink";
import styles from "./Timeline.module.css";

/**
 * One person's life: a header about them, then their events on a line from
 * birth to death, with their children's births, marriages and deaths among
 * them; undated events follow the line. The map
 * shows the same person. Hovering a row lights its place on the map and its
 * people on the tree; hovering a pin on the map lights the rows at that
 * place. A scan sits on the row of the event it supports; the header's strip
 * has the rest.
 */
export function Timeline({
  data,
  indexes,
  personId,
  locale,
  mediaUrls,
}: {
  data: FamilyData;
  indexes: FamilyIndexes;
  personId: Id;
  locale: Locale;
  mediaUrls?: Readonly<Record<Id, string>>;
}) {
  const t = STRINGS[locale];
  const setHover = useExplorer((s) => s.setHover);
  const reveal = useExplorer((s) => s.reveal);
  const hover = useExplorer((s) => s.hover);

  const entries = useMemo(
    () => personTimeline(data, personId),
    [data, personId],
  );
  const layout = useMemo(
    () => lineLayout(entries, personId),
    [entries, personId],
  );
  const { strip, byEvent } = useMemo(
    () =>
      splitMedia(
        data,
        indexes,
        personId,
        new Set(entries.map((e) => e.event.id)),
      ),
    [data, indexes, personId, entries],
  );
  // Resolved once per person, so each row gets a stable array (Row is memo).
  const rowMedia = useMemo(() => {
    const out: Record<Id, Media[]> = {};
    for (const [eid, ids] of Object.entries(byEvent)) {
      const media = ids
        .map((mid) => data.media[mid])
        .filter((m): m is Media => !!m && !!mediaUrls?.[m.id]);
      if (media.length) out[eid] = media;
    }
    return out;
  }, [byEvent, data, mediaUrls]);
  const [viewing, setViewing] = useState<Media | null>(null);
  // The thumbnail the lightbox opened from, to close back into.
  const openedFrom = useRef<HTMLElement | null>(null);
  const openMedia = useCallback((media: Media, from: HTMLElement) => {
    openedFrom.current = from;
    morphLightbox(from, "open", () => setViewing(media));
  }, []);
  const closeMedia = () => {
    const from = openedFrom.current;
    openedFrom.current = null;
    morphLightbox(from?.isConnected ? from : null, "close", () =>
      setViewing(null),
    );
  };

  // A row under the pointer when the person changes is unmounted without a
  // pointerleave: let go of its highlight on the map and the tree.
  useEffect(
    () => () => setHover({ event: null, places: [], from: null }),
    [personId, setHover],
  );

  // The open rows, per person: another person's timeline starts closed.
  const [openState, setOpenState] = useState<{
    person: Id;
    ids: ReadonlySet<Id>;
  }>(() => ({ person: personId, ids: new Set() }));
  const open: ReadonlySet<Id> =
    openState.person === personId ? openState.ids : new Set();
  const setOpen = (f: (ids: ReadonlySet<Id>) => ReadonlySet<Id>) =>
    setOpenState((s) => ({
      person: personId,
      ids: f(s.person === personId ? s.ids : new Set()),
    }));
  const toggle = (id: Id) =>
    setOpen((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  // A request from the map: open the event and scroll to it once drawn.
  const listRef = useRef<HTMLDivElement | null>(null);
  // From 0, so a request made while the timeline was not mounted (the
  // phone sheet shows one tab at a time) is still carried out.
  const handled = useRef(0);
  useEffect(() => {
    if (!reveal || reveal.n === handled.current) return;
    handled.current = reveal.n;
    const ev = data.events[reveal.event];
    if (!ev || !entries.some((e) => e.event.id === ev.id)) return;
    const id = reveal.event;
    // Opened, then scrolled to once drawn open.
    requestAnimationFrame(() => {
      setOpen((s) => new Set(s).add(id));
      requestAnimationFrame(() => {
        const row = listRef.current?.querySelector<HTMLElement>(
          `[data-event="${CSS.escape(id)}"]`,
        );
        row?.scrollIntoView({ block: "nearest", behavior: "smooth" });
        row
          ?.querySelector<HTMLElement>("[data-toggle]")
          ?.focus({ preventScroll: true });
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setOpen is fresh each render
  }, [reveal, data, entries]);

  const row = (entry: TimelineEntry, above: Segment, below: Segment) => (
    <Row
      key={entry.event.id}
      data={data}
      entry={entry}
      locale={locale}
      t={t}
      open={open.has(entry.event.id)}
      hot={eventPlaces(entry.event).some((p) => litByMap(hover, p))}
      personId={personId}
      above={above}
      below={below}
      onToggle={toggle}
      media={rowMedia[entry.event.id]}
      mediaUrls={mediaUrls}
      onOpen={openMedia}
    />
  );

  return (
    <div className={styles.timeline}>
      <PersonHeader
        data={data}
        indexes={indexes}
        id={personId}
        locale={locale}
        mediaUrls={mediaUrls}
        strip={strip}
        onOpen={openMedia}
        t={t}
      />
      <div ref={listRef}>
        {entries.length === 0 ? (
          <p className={styles.hint}>{t.noEvents}</p>
        ) : (
          <>
            {layout.rows.length ? (
              <ol className={styles.list}>
                {layout.rows.map(({ entry, above, below }) =>
                  row(entry, above, below),
                )}
              </ol>
            ) : null}
            {layout.undated.length ? (
              <>
                <p className={styles.undated}>
                  <i>{t.undated}</i>
                </p>
                <ol className={styles.list}>
                  {layout.undated.map((entry) => row(entry, "none", "none"))}
                </ol>
              </>
            ) : null}
          </>
        )}
      </div>
      <MediaViewer
        media={viewing}
        url={viewing ? mediaUrls?.[viewing.id] : undefined}
        locale={locale}
        closeLabel={t.close}
        onClose={closeMedia}
      />
    </div>
  );
}

type RowProps = {
  data: FamilyData;
  entry: TimelineEntry;
  locale: Locale;
  t: EventStrings;
  open: boolean;
  hot: boolean;
  /** Whose timeline this is: not repeated among each event's people. */
  personId: Id;
  /** The row's piece of the line, above and below its icon. */
  above: Segment;
  below: Segment;
  onToggle(id: Id): void;
  /** The scans that back this event, with a link each. */
  media: Media[] | undefined;
  mediaUrls?: Readonly<Record<Id, string>>;
  onOpen(media: Media, from: HTMLElement): void;
};

const Row = memo(function Row({
  data,
  entry,
  locale,
  t,
  open,
  hot,
  personId,
  above,
  below,
  onToggle,
  media,
  mediaUrls,
  onOpen,
}: RowProps) {
  const setHover = useExplorer((s) => s.setHover);
  const { event, alternatives, relation } = entry;
  const relative = relation ? data.people[relation.person] : undefined;
  const year = titleYear(event.date, locale);
  // Under the title, the day and month only: the year is in the title.
  const date = dateBelowTitle(event.date, locale);
  const place = event.place ? data.places[event.place] : undefined;
  const placeName = place
    ? localized(place.name, locale)
    : event.place_note
      ? localized(event.place_note, locale)
      : null;
  const polity = place ? polityAt(place, startYear(event.date), locale) : null;
  const description = localized(event.description, locale);
  const uncertain = event.confidence === "low" || event.alternative;
  // A death's burial: a line of its own under the date, on the person's own row.
  const burial = relation ? null : (event.burial ?? null);
  const burialDate = burial ? formatEventDate(burial.date, locale) : null;
  const burialPlace = burial?.place ? data.places[burial.place] : undefined;
  const burialPlaceName = burialPlace
    ? localized(burialPlace.name, locale)
    : burial?.place_note
      ? localized(burial.place_note, locale)
      : null;
  const subjectSex =
    data.people[
      event.participants.find((p) => p.role === "subject")?.person ?? ""
    ]?.sex ?? "U";

  const detail =
    !!description.text ||
    !!event.hebrew_date ||
    !!polity ||
    (!!place && !!event.place_note) ||
    alternatives.length > 0 ||
    !!event.research_note ||
    !!burial?.hebrew_date ||
    (!!burialPlace && !!burial?.place_note) ||
    !!burial?.research_note;

  const hover = (on: boolean) =>
    setHover({
      event: on ? event.id : null,
      places: on ? eventPlaces(event) : [],
      from: on ? "timeline" : null,
    });

  const link = (pid: Id, relationLabel?: string) => (
    <PersonLink
      key={pid}
      data={data}
      id={pid}
      locale={locale}
      mediaUrls={mediaUrls}
      short
      relation={relationLabel}
    />
  );
  const nameOf = (pid: Id) => {
    const p = data.people[pid];
    return p ? firstName(p, locale).text : "";
  };

  // The title, as shown (with links) and as plain text for the toggle.
  let title: ReactNode;
  let plain: string;
  let titleLang: string | undefined;
  if (relation && relative) {
    const parts = t.relationTitle(relation, relative.sex);
    title = (
      <b>
        {parts.before}
        {link(relation.person, t.kin(relation.depth, relative.sex))}
        {parts.after}
      </b>
    );
    plain = `${parts.before}${nameOf(relation.person)}${parts.after}`;
  } else {
    const own = eventTitle(event, data.meta, locale);
    titleLang = own.fallback ? "en" : undefined;
    const others = [
      ...new Set(
        event.participants
          .map((p) => p.person)
          .filter((p) => p !== personId && data.people[p]),
      ),
    ];
    title = (
      <>
        <b lang={titleLang}>{own.text}</b>
        {others.length ? (
          <>
            {` ${t.with} `}
            {others.map((pid, i) => (
              <Fragment key={pid}>
                {i > 0 ? ", " : null}
                {link(pid)}
              </Fragment>
            ))}
          </>
        ) : null}
      </>
    );
    plain = others.length
      ? `${own.text} ${t.with} ${others.map(nameOf).join(", ")}`
      : own.text;
  }
  // A death says how old they were, worked out from their birth.
  const age = event.type === "death" ? ageAtDeath(data, event) : null;
  const aged = age ? t.aged(age) : null;
  const label = [year, plain, aged, date].filter(Boolean).join(", ");

  return (
    <li
      className={styles.row}
      data-event={event.id}
      data-above={above}
      data-below={below}
      data-hot={hot || undefined}
      data-relative={relation ? true : undefined}
      onPointerEnter={() => hover(true)}
      onPointerLeave={() => hover(false)}
    >
      <div className={styles.rowHead}>
        {detail ? (
          // Stretched over the whole head: a click anywhere opens the row.
          <button
            type="button"
            className={styles.toggle}
            data-toggle
            aria-expanded={open}
            aria-label={label}
            onClick={() => onToggle(event.id)}
            onFocus={() => hover(true)}
            onBlur={() => hover(false)}
          >
            <EventIcon type={event.type} size={18} bold />
          </button>
        ) : (
          <span className={styles.icon} aria-hidden="true">
            <EventIcon type={event.type} size={18} bold />
          </span>
        )}
        <span className={styles.rowText}>
          <span dir="auto">
            {year ? (
              <>
                <b>
                  <bdi>{year}</bdi>
                </b>{" "}
              </>
            ) : null}
            {uncertain ? <i>{title}</i> : title}
            {aged ? `, ${aged}` : null}
            {uncertain ? (
              <span className={styles.srOnly}> ({t.lowConfidence})</span>
            ) : null}
          </span>
          {date || placeName ? (
            <span>
              {date ? <bdi>{date}</bdi> : null}
              {date && placeName ? (
                <span className={styles.sep} aria-hidden="true">
                  ·
                </span>
              ) : null}
              {placeName ? (
                <span lang={placeName.fallback ? "en" : undefined}>
                  {placeName.text}
                </span>
              ) : null}
            </span>
          ) : null}
          {burial && (burialDate || burialPlaceName) ? (
            <span>
              {t.buried(subjectSex)}{" "}
              {burialDate ? <bdi>{burialDate}</bdi> : null}
              {burialDate && burialPlaceName ? (
                <span className={styles.sep} aria-hidden="true">
                  ·
                </span>
              ) : null}
              {burialPlaceName ? (
                <span lang={burialPlaceName.fallback ? "en" : undefined}>
                  {burialPlaceName.text}
                </span>
              ) : null}
            </span>
          ) : null}
        </span>
        {media ? (
          // Above the stretched toggle: a tile opens the scan only.
          <span className={styles.rowMedia}>
            {media.map((m) => (
              <MediaThumb
                key={m.id}
                media={m}
                url={mediaUrls![m.id]!}
                locale={locale}
                t={t}
                small
                onOpen={onOpen}
              />
            ))}
          </span>
        ) : null}
      </div>

      {open && detail ? (
        <div className={styles.detail}>
          {polity || (place && event.place_note) ? (
            <p className={styles.aside}>
              {polity ? <span>{polity}</span> : null}
              {place && event.place_note ? (
                <span>{localized(event.place_note, locale).text}</span>
              ) : null}
            </p>
          ) : null}
          {event.hebrew_date ? (
            <p>
              {t.hebrewDate}: <bdi dir="ltr">{event.hebrew_date}</bdi>
            </p>
          ) : null}
          {description.text ? (
            <p dir="auto" lang={description.fallback ? "en" : undefined}>
              {description.text}
            </p>
          ) : null}
          {alternatives.map((alt) => {
            const altDate = formatEventDate(alt.date, locale);
            const altPlace = alt.place ? data.places[alt.place] : undefined;
            return (
              <p key={alt.id}>
                <i>{t.or}</i> {altDate ? <bdi>{altDate}</bdi> : null}
                {altDate && altPlace ? " · " : null}
                {altPlace ? localized(altPlace.name, locale).text : null}
              </p>
            );
          })}
          {burial?.hebrew_date || (burialPlace && burial?.place_note) ? (
            <p className={styles.aside}>
              <span>{t.burial}</span>
              {burial.hebrew_date ? (
                <span>
                  {t.hebrewDate}: <bdi dir="ltr">{burial.hebrew_date}</bdi>
                </span>
              ) : null}
              {burialPlace && burial.place_note ? (
                <span>{localized(burial.place_note, locale).text}</span>
              ) : null}
            </p>
          ) : null}
          {event.research_note || burial?.research_note ? (
            <details className={styles.notes}>
              <summary>
                <i>{t.research}</i>
              </summary>
              {event.research_note ? (
                <p lang="en" dir="ltr">
                  {event.research_note}
                </p>
              ) : null}
              {burial?.research_note ? (
                <p lang="en" dir="ltr">
                  Burial: {burial.research_note}
                </p>
              ) : null}
            </details>
          ) : null}
        </div>
      ) : null}
    </li>
  );
});

/** The timeline with nobody selected: a word on how to choose someone. */
export function TimelineEmpty({
  locale,
  note,
}: {
  locale: Locale;
  /** A second line, under how to choose someone. */
  note?: string;
}) {
  return (
    <div className={styles.empty}>
      <ClockCounterClockwiseIcon size={32} weight="light" aria-hidden />
      <p>{STRINGS[locale].empty}</p>
      {note ? <p>{note}</p> : null}
    </div>
  );
}
