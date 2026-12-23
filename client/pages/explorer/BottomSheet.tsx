import { XIcon } from "@phosphor-icons/react/dist/csr/X";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { IconButton, Tabs } from "@/components";
import styles from "./ExplorerPage.module.css";

type Snap = "peek" | "half" | "full";

/** Tall enough for the tabs. Matches --sheet-peek in the CSS (which adds the
    phone's bottom safe area). */
const PEEK = 56;
/** Full height stops short of the top, leaving the row of controls. Matches
    .sheet[data-snap="full"] in the CSS. */
const FULL_GAP = 56;
const heights = (): Record<Snap, number> => ({
  peek: PEEK,
  half: Math.round(window.innerHeight * 0.5),
  full: window.innerHeight - FULL_GAP,
});
/** Movement under this many pixels is a tap, not a drag. */
const TAP_SLOP = 4;
/** Opening, then closing (a little quicker), on a drawer's curve: a quick
    start that settles softly. */
const OPEN_MS = 300;
const CLOSE_MS = 240;
const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/** The snap nearest a height the sheet was let go at. */
function nearest(height: number): Snap {
  const h = heights();
  return (Object.keys(h) as Snap[]).reduce((a, b) =>
    Math.abs(h[b] - height) < Math.abs(h[a] - height) ? b : a,
  );
}

/** Where a drag began, and the height the pointer has the sheet at. */
type Drag = { y: number; height: number; now: number | null };

type Tab = {
  value: string;
  label: string;
  icon: ReactNode;
  content: ReactNode;
};

/**
 * The panels on a narrow screen: a sheet along the bottom with one tab per
 * panel. Tap a tab to open it to half height, or drag the row of tabs to any
 * of peek, half and full; the close button takes it back down. At the peek
 * no tab shows as picked: nothing is open. `heading`, the selected person's
 * name, sits at the bar's left, the tabs at its right. A tap anywhere else
 * on the bar, the name included, opens the first tab (the timeline).
 *
 * `onCover` hears how far up from the window's bottom the sheet rests, so
 * the tree can centre above it. At full height it reports half: the tree
 * is all but hidden then, and needn't move.
 */
export function BottomSheet({
  label,
  closeLabel,
  heading,
  tabs,
  onCover,
}: {
  label: string;
  closeLabel: string;
  /** Left of the tabs: whose timeline and map these are. */
  heading?: ReactNode;
  tabs: Tab[];
  onCover?: (px: number) => void;
}) {
  const [snap, setSnapState] = useState<Snap>("peek");
  const [tab, setTab] = useState(tabs[0]?.value);
  const sheetRef = useRef<HTMLElement>(null);
  // Where the sheet's top was on screen when it was sent to a new snap, and
  // how tall it was: the move starts there.
  const from = useRef<{ top: number; height: number } | null>(null);
  const [moves, setMoves] = useState(0);
  const motion = useRef<Animation | null>(null);

  /** Sends the sheet to a snap, animating from wherever it is now. */
  function setSnap(next: Snap | ((s: Snap) => Snap)) {
    const el = sheetRef.current;
    if (el) {
      const r = el.getBoundingClientRect();
      from.current = { top: r.top, height: r.height };
    }
    setSnapState(next);
    setMoves((n) => n + 1);
  }

  /** Stops a move part way, leaving the sheet at its snap's own size. */
  function stopMotion() {
    const el = sheetRef.current;
    motion.current?.cancel();
    motion.current = null;
    if (!el) return;
    el.style.removeProperty("block-size");
    delete el.dataset.moving;
  }

  // The move itself: only a translation, so nothing inside reflows while
  // it plays. Opening, the sheet takes its new size at once and slides up
  // from below; closing, it keeps its old size while it slides down, and
  // only then shrinks. Its content stays visible all the way.
  useLayoutEffect(() => {
    const start = from.current;
    from.current = null;
    const el = sheetRef.current;
    if (!start || !el) return;
    stopMotion();
    if (matchMedia(REDUCED_MOTION).matches) return;
    const rest = el.getBoundingClientRect();
    const size = Math.max(rest.height, start.height);
    if (size > rest.height) el.style.blockSize = `${size}px`;
    const top = rest.bottom - size; // where the held box's top rests
    const fromY = start.top - top;
    const toY = rest.top - top;
    if (Math.abs(fromY - toY) < 1) {
      stopMotion();
      return;
    }
    el.dataset.moving = "";
    const a = el.animate(
      { transform: [`translateY(${fromY}px)`, `translateY(${toY}px)`] },
      {
        duration: toY > fromY ? CLOSE_MS : OPEN_MS,
        easing: EASE,
      },
    );
    motion.current = a;
    a.onfinish = () => {
      if (motion.current === a) stopMotion();
    };
  }, [moves]);

  useEffect(() => {
    if (!onCover) return;
    const report = () => onCover(snap === "peek" ? PEEK : heights().half);
    report();
    window.addEventListener("resize", report);
    return () => window.removeEventListener("resize", report);
  }, [snap, onCover]);
  const [dragHeight, setDragHeight] = useState<number | null>(null);
  // `now` is the height the finger has the sheet at, kept here as well as in
  // state: a quick flick can lift before the last move has rendered.
  const drag = useRef<Drag | null>(null);
  // Set when a drag ends, so the click that follows it doesn't also land on
  // a tab.
  const suppressClick = useRef(false);

  // The row of tabs drags the sheet (it is marked with data-sheet-head). The drag follows the pointer on the window, not by
  // capturing it, so a tap still lands as a click on the tab under it.
  function onPointerDown(e: PointerEvent<HTMLElement>) {
    // Touch browsers send no click after a drag, so a flag left over from
    // the last drag must not swallow this new press.
    suppressClick.current = false;
    if (e.button !== 0 || drag.current) return;
    if (!(e.target as Element).closest("[data-sheet-head]")) return;
    const id = e.pointerId;
    // Measured, not looked up: the CSS adds the safe area to the peek. The
    // height that shows, from its top on screen, so a sheet caught while
    // it moves stays under the finger.
    const shown =
      window.innerHeight - e.currentTarget.getBoundingClientRect().top;
    const d: Drag = { y: e.clientY, height: shown, now: null };
    if (motion.current) {
      stopMotion();
      d.now = shown;
      setDragHeight(shown);
    }
    drag.current = d;
    const move = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== id) return;
      const dy = ev.clientY - d.y;
      if (d.now === null && Math.abs(dy) < TAP_SLOP) return;
      d.now = Math.min(heights().full, Math.max(PEEK, d.height - dy));
      setDragHeight(d.now);
    };
    const end = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== id) return;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      drag.current = null;
      if (d.now === null) return;
      suppressClick.current = true;
      setSnap(nearest(d.now));
      setDragHeight(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  }

  function onClickCapture(e: MouseEvent) {
    if (!suppressClick.current) return;
    suppressClick.current = false;
    e.stopPropagation();
    e.preventDefault();
  }

  return (
    <section
      ref={sheetRef}
      className={styles.sheet}
      aria-label={label}
      data-snap={snap}
      data-dragging={dragHeight !== null || undefined}
      style={dragHeight !== null ? { blockSize: dragHeight } : undefined}
      onPointerDown={onPointerDown}
      onClickCapture={onClickCapture}
    >
      <Tabs
        value={tab}
        onValueChange={(v: string) => setTab(v)}
        className={styles.sheetTabs}
      >
        <div
          className={styles.sheetBar}
          data-sheet-head
          onClick={(e) => {
            // The tabs and the close button do their own thing.
            if ((e.target as Element).closest("button")) return;
            setTab(tabs[0]?.value);
            setSnap((s) => (s === "peek" ? "half" : s));
          }}
        >
          <div className={styles.sheetHeading}>{heading}</div>
          <Tabs.List className={styles.sheetTabList}>
            {tabs.map((tab) => (
              <Tabs.Tab
                key={tab.value}
                value={tab.value}
                // Picking a tab from the peek means "show me": open the sheet.
                onClick={() => setSnap((s) => (s === "peek" ? "half" : s))}
              >
                {tab.icon}
                {tab.label}
              </Tabs.Tab>
            ))}
          </Tabs.List>
          <IconButton
            className={styles.sheetClose}
            label={closeLabel}
            onClick={() => setSnap("peek")}
          >
            <XIcon size={20} />
          </IconButton>
        </div>
        {tabs.map((tab) => (
          <Tabs.Panel
            key={tab.value}
            value={tab.value}
            className={styles.sheetPanel}
            // Switching tabs keeps the timeline's scroll and the map's view.
            keepMounted
          >
            {tab.content}
          </Tabs.Panel>
        ))}
      </Tabs>
    </section>
  );
}
