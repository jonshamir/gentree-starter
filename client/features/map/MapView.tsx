import { CornersOutIcon } from "@phosphor-icons/react/dist/csr/CornersOut";
import { MinusIcon } from "@phosphor-icons/react/dist/csr/Minus";
import { PlusIcon } from "@phosphor-icons/react/dist/csr/Plus";
import { XIcon } from "@phosphor-icons/react/dist/csr/X";
import {
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { IconButton } from "@/components";
import { useExplorer } from "@/features/explorer/store";
import { formatEventDate } from "@/features/events/dates";
import { EventIcon } from "@/features/events/EventIcon";
import {
  eventTitle,
  moveLines,
  personTimeline,
  placePins,
  type Pin,
} from "@/features/events/events";
import { STRINGS } from "@/features/events/strings";
import { localized } from "@/features/family/text";
import type { Pt } from "@/features/tree/orient";
import { useViewportGestures } from "@/features/tree/useViewportGestures";
import type { FamilyData, Id, Locale } from "@shared/family/types";
import { MapCameraController } from "./cameraController";
import {
  clusterPoints,
  labelWidth,
  placeLabels,
  shortPlaceName,
} from "./labels";
import { boundsOf, fitBounds, toScreen, type MapCamera } from "./mapCamera";
import styles from "./Map.module.css";
import { useOutlines, type Outlines } from "./outlines";
import { project } from "./projection";

const ZOOM_STEP = 1.5;
/** From a pin's edge to its label. */
const LABEL_GAP = 4;
const markerRadius = (events: number) =>
  Math.min(8, 3 + Math.sqrt(events) * 1.2);
/** Pins closer than this on screen are drawn as one marker. */
const CLUSTER_PX = 14;

const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The places of one person's timeline on a map of today's countries: a pin
 * per place, sized by its events, and a line through the person's own moves.
 * Places only in relatives' events (a child's birth) are drawn lighter.
 * Click a pin for its events; each one opens in the timeline. With nobody
 * selected, it is the bare map of the world: the timeline above says how
 * to choose someone.
 */
export function MapView({
  data,
  personId,
  locale,
}: {
  data: FamilyData;
  /** Whose timeline the map shows: the same person as the timeline. Null
      when nobody is selected. */
  personId: Id | null;
  locale: Locale;
}) {
  const t = STRINGS[locale];
  const hotPlaces = useExplorer((s) => s.hover.places);
  const setHover = useExplorer((s) => s.setHover);
  const revealEvent = useExplorer((s) => s.revealEvent);

  const entries = useMemo(
    () => (personId === null ? [] : personTimeline(data, personId)),
    [data, personId],
  );
  const pins = useMemo(() => placePins(data, entries), [data, entries]);
  const relations = useMemo(
    () => new Map(entries.map((e) => [e.event.id, e.relation])),
    [entries],
  );
  /** As the timeline titles it: "Son born" for a relative's event. */
  const titleOf = (eid: Id) => {
    const ev = data.events[eid]!;
    const rel = relations.get(eid);
    const relative = rel ? data.people[rel.person] : undefined;
    return rel && relative
      ? { text: t.relation(rel, relative.sex), fallback: false }
      : eventTitle(ev, data.meta, locale);
  };
  const lines = useMemo(
    () => (personId === null ? [] : moveLines(data, [personId], null)),
    [data, personId],
  );
  const at = useMemo(
    () =>
      new Map<Id, Pt>(
        Object.values(data.places).map((p) => [p.id, project(p.lon, p.lat)]),
      ),
    [data],
  );
  const outlines = useOutlines();

  // --- the camera, sized to the box ---
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [cam, setCam] = useState<MapCamera>(() => fitBounds(null, 1, 1));
  const ctrlRef = useRef<MapCameraController | null>(null);
  ctrlRef.current ??= new MapCameraController(cam, setCam, reducedMotion);
  useEffect(() => () => ctrlRef.current?.dispose(), []);

  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) {
        ctrlRef.current?.setViewport(w, h);
        setSize((s) => (s && s.w === w && s.h === h ? s : { w, h }));
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Fit the pins whenever the set of places changes (instantly the first time).
  const pinKey = pins.map((p) => p.place.id).join(",");
  const fitted = useRef(false);
  const fit = (animate: boolean) => {
    if (!size) return;
    const b = boundsOf(pins.map((p) => at.get(p.place.id)!));
    ctrlRef.current?.flyTo(fitBounds(b, size.w, size.h), animate);
  };
  useEffect(() => {
    if (!size) return;
    fit(fitted.current);
    fitted.current = true;
    // Only a new set of places (or the first size) refits; a resize does not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinKey, size !== null]);

  const { consumeClick } = useViewportGestures(boxRef, ctrlRef);

  // --- the open marker's places: closed when the person changes ---
  const [open, setOpen] = useState<{
    person: Id | null;
    places: Id[];
  } | null>(null);
  const openPlaces = open?.person === personId ? open.places : [];
  const setOpenPlaces = (places: Id[]) =>
    setOpen(places.length ? { person: personId, places } : null);
  const byId = new Map(pins.map((p) => [p.place.id, p]));
  const openPins = openPlaces
    .map((id) => byId.get(id))
    .filter((p): p is Pin => !!p);

  // --- markers: pins that would overlap at this zoom are drawn as one ---
  const w = size?.w ?? 0;
  const h = size?.h ?? 0;
  const screen = (id: Id) => toScreen(cam, at.get(id)!, w, h);
  const markers = clusterPoints(
    pins.map((p) => {
      const s = screen(p.place.id);
      // A town anchors a marker before a country, at an equal count.
      const town = p.place.precision === "town" ? 0.5 : 0;
      return { id: p.place.id, x: s.x, y: s.y, weight: p.events.length + town };
    }),
    CLUSTER_PX,
  ).map((c) => {
    const members = c.ids.map((id) => byId.get(id)!);
    const anchor = members[0]!;
    const name = localized(anchor.place.name, locale);
    const count = members.reduce((n, p) => n + p.events.length, 0);
    return {
      ...c,
      count,
      name,
      text:
        c.ids.length > 1
          ? `${shortPlaceName(name.text)} +${c.ids.length - 1}`
          : shortPlaceName(name.text),
      lit:
        c.ids.some((id) => hotPlaces.includes(id)) ||
        openPlaces[0] === c.ids[0],
      vague: members.every((p) => p.place.precision === "country"),
      relative: members.every((p) => p.relativesOnly),
      label: `${members
        .map((p) => localized(p.place.name, locale).text)
        .join(", ")}, ${t.eventsAt(count)}${
        members.every((p) => p.place.precision === "country")
          ? `. ${t.countryOnly}`
          : ""
      }`,
    };
  });

  // --- labels, most important first: the lit marker, then the busiest ---
  const sides = placeLabels(
    [...markers]
      .sort((a, b) => Number(b.lit) - Number(a.lit) || b.count - a.count)
      .map((m) => ({
        id: m.ids[0]!,
        x: m.x,
        y: m.y,
        width: labelWidth(m.text),
        gap: markerRadius(m.count) + LABEL_GAP,
      })),
    w,
    h,
  );

  // Someone with no places says so; nobody selected is just the map.
  const empty = personId !== null && pins.length === 0 && lines.length === 0;

  return (
    <div
      ref={boxRef}
      className={styles.map}
      role="region"
      aria-label={t.map}
      onClickCapture={(e) => {
        if (e.detail > 0 && consumeClick()) {
          e.stopPropagation();
          e.preventDefault();
        }
      }}
      onClick={(e) => {
        if (!(e.target as Element).closest("[data-pin], [data-card]"))
          setOpenPlaces([]);
      }}
    >
      {empty ? <p className={styles.empty}>{t.noPlaces}</p> : null}
      {size ? (
        <svg
          className={styles.svg}
          width={w}
          height={h}
          viewBox={`0 0 ${w} ${h}`}
          direction="ltr"
        >
          <g
            transform={`translate(${w / 2 - cam.x * cam.scale} ${
              h / 2 - cam.y * cam.scale
            }) scale(${cam.scale})`}
          >
            <Land outlines={outlines} />
          </g>

          <g className={styles.lines}>
            {lines.map((line) => (
              <path
                key={line.person}
                className={styles.line}
                d={curve(line.stops.map((s) => screen(s.place.id)))}
              />
            ))}
          </g>

          <g>
            {markers.map((m) => (
              <Marker
                key={m.ids[0]}
                x={m.x}
                y={m.y}
                r={markerRadius(m.count)}
                text={m.text}
                fallback={m.name.fallback}
                side={sides.get(m.ids[0]!) ?? null}
                lit={m.lit}
                vague={m.vague}
                relative={m.relative}
                label={m.label}
                onHover={(on) =>
                  setHover(
                    on
                      ? { places: m.ids, from: "map" }
                      : { places: [], from: null },
                  )
                }
                onOpen={() =>
                  setOpenPlaces(openPlaces[0] === m.ids[0] ? [] : m.ids)
                }
              />
            ))}
          </g>
        </svg>
      ) : null}

      <div className={styles.controls}>
        <IconButton
          label={t.zoomIn}
          onClick={() => ctrlRef.current?.zoomBy(ZOOM_STEP)}
        >
          <PlusIcon size={20} />
        </IconButton>
        <IconButton
          label={t.zoomOut}
          onClick={() => ctrlRef.current?.zoomBy(1 / ZOOM_STEP)}
        >
          <MinusIcon size={20} />
        </IconButton>
        <IconButton label={t.fit} onClick={() => fit(true)}>
          <CornersOutIcon size={20} />
        </IconButton>
      </div>

      {openPins.length ? (
        <div className={styles.card} data-card>
          <div className={styles.cardHead}>
            <h3 className={styles.cardTitle}>
              {openPins
                .map((p) => localized(p.place.name, locale).text)
                .join(" · ")}
            </h3>
            <IconButton
              label={t.closePlace}
              size="sm"
              onClick={() => setOpenPlaces([])}
            >
              <XIcon size={14} />
            </IconButton>
          </div>
          <ol className={styles.cardList}>
            {openPins.map((pin) => (
              <li key={pin.place.id}>
                {openPins.length > 1 ? (
                  <h4 className={styles.cardPlace}>
                    {localized(pin.place.name, locale).text}
                  </h4>
                ) : null}
                <ol className={styles.cardList}>
                  {pin.events.map((eid) => {
                    const ev = data.events[eid];
                    if (!ev) return null;
                    const title = titleOf(eid);
                    const date = formatEventDate(ev.date, locale);
                    return (
                      <li key={eid}>
                        <button
                          type="button"
                          className={styles.cardEvent}
                          onClick={() => revealEvent(eid)}
                          onPointerEnter={() => setHover({ event: eid })}
                          onPointerLeave={() => setHover({ event: null })}
                        >
                          <span className={styles.cardIcon} aria-hidden="true">
                            <EventIcon type={ev.type} size={14} />
                          </span>
                          <span lang={title.fallback ? "en" : undefined}>
                            {title.text}
                          </span>
                          {date ? (
                            <bdi className={styles.cardDate}>{date}</bdi>
                          ) : null}
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </div>
  );
}

/** The countries, in world units: the whole layer scales with the camera. */
const Land = memo(function Land({ outlines }: { outlines: Outlines | null }) {
  if (!outlines) return null;
  return (
    <>
      <path className={styles.land} d={outlines.land} />
      <path
        className={styles.borders}
        d={outlines.borders}
        vectorEffect="non-scaling-stroke"
      />
    </>
  );
});

/** A line through the points, each leg bowed a little to one side. */
function curve(points: Pt[]): string {
  if (points.length === 0) return "";
  let d = `M${points[0]!.x},${points[0]!.y}`;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    // A fifth of the leg's length, at right angles to it.
    const cx = mx - (b.y - a.y) * 0.2;
    const cy = my + (b.x - a.x) * 0.2;
    d += ` Q${cx},${cy} ${b.x},${b.y}`;
  }
  return d;
}

/** One marker: a place, or several that would overlap at this zoom. */
function Marker({
  x,
  y,
  r,
  text,
  fallback,
  side,
  lit,
  vague,
  relative,
  label,
  onHover,
  onOpen,
}: {
  x: number;
  y: number;
  r: number;
  text: string;
  fallback: boolean;
  side: "left" | "right" | null;
  lit: boolean;
  vague: boolean;
  relative: boolean;
  label: string;
  onHover(on: boolean): void;
  onOpen(): void;
}) {
  return (
    <g
      className={styles.pin}
      data-pin
      data-lit={lit || undefined}
      data-vague={vague || undefined}
      data-relative={relative || undefined}
      transform={`translate(${x} ${y})`}
      role="button"
      tabIndex={0}
      aria-label={label}
      onPointerEnter={() => onHover(true)}
      onPointerLeave={() => onHover(false)}
      onFocus={() => onHover(true)}
      onBlur={() => onHover(false)}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
        }
      }}
    >
      {/* A bigger, invisible target for fingers. */}
      <circle className={styles.hit} r={Math.max(r, 12)} />
      <circle className={styles.dot} r={r} />
      {side ? (
        <text
          className={styles.label}
          x={side === "right" ? r + LABEL_GAP : -(r + LABEL_GAP)}
          dy="0.35em"
          textAnchor={side === "right" ? "start" : "end"}
          lang={fallback ? "en" : undefined}
        >
          {text}
        </text>
      ) : null}
    </g>
  );
}
