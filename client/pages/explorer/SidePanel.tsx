import { ClockCounterClockwiseIcon } from "@phosphor-icons/react/dist/csr/ClockCounterClockwise";
import { MapTrifoldIcon } from "@phosphor-icons/react/dist/csr/MapTrifold";
import {
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { IconButton } from "@/components";
import {
  MIN_MAP_HEIGHT,
  MIN_WIDTH,
  RAIL,
  maxMapHeight,
} from "@/features/explorer/panelWidths";
import styles from "./ExplorerPage.module.css";
import { ResizeEdge } from "./ResizeEdge";

type SidePanelProps = {
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The width it is drawn at, and the widest a drag can make it. */
  width: number;
  maxWidth: number;
  onResize: (width: number) => void;
  /** Back to the width it started with, open (a double-click on the edge). */
  onResetWidth: () => void;
  /** The edge's name, for screen readers. */
  edgeLabel: string;
  children: ReactNode;
  /** The map, at the panel's foot. */
  foot: {
    title: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    height: number;
    onResize: (height: number) => void;
    onResetHeight: () => void;
    edgeLabel: string;
    children: ReactNode;
  };
};

/**
 * The surface card at the explorer's left: the timeline, and the map below
 * it. Collapsed, it shrinks to a thin rail holding only their toggles, the
 * timeline's at the top and the map's at the foot. Its inner edge drags to
 * resize it, and the line above the map sets the map's height; either
 * closes what it sizes when pulled far enough, and drags it open again
 * (see ResizeEdge).
 */
export function SidePanel({
  title,
  open,
  onOpenChange,
  width,
  maxWidth,
  onResize,
  onResetWidth,
  edgeLabel,
  children,
  foot,
}: SidePanelProps) {
  const [resizing, setResizing] = useState(false);
  const clipRef = useRef<HTMLDivElement>(null);
  const panelHeight = useHeight(clipRef);
  const footOpen = open && foot.open;
  // In the rail, the map's toggle opens the panel with the map.
  const toggleFoot = () => {
    if (!open) onOpenChange(true);
    foot.onOpenChange(!footOpen);
  };
  return (
    <aside
      className={styles.panel}
      data-open={open || undefined}
      data-resizing={resizing || undefined}
      aria-label={title}
    >
      <div ref={clipRef} className={styles.panelClip}>
        <div className={styles.panelHeader}>
          <IconButton
            className={styles.panelToggle}
            label={title}
            aria-expanded={open}
            aria-controls="panel-timeline"
            onClick={() => onOpenChange(!open)}
          >
            <ClockCounterClockwiseIcon size={20} />
          </IconButton>
          <h2 className={styles.panelTitle} inert={!open}>
            {title}
          </h2>
        </div>
        <div id="panel-timeline" className={styles.panelBody} inert={!open}>
          {children}
        </div>
        <section
          className={styles.panelFoot}
          data-open={footOpen || undefined}
          aria-label={foot.title}
        >
          {open ? (
            <ResizeEdge
              axis="y"
              className={styles.footEdge}
              label={foot.edgeLabel}
              controls="panel-map"
              open={foot.open}
              onOpenChange={foot.onOpenChange}
              size={foot.height}
              onResize={foot.onResize}
              bounds={{
                collapsed: 0,
                min: MIN_MAP_HEIGHT,
                max: maxMapHeight(panelHeight),
              }}
              onReset={foot.onResetHeight}
              onDragChange={setResizing}
            />
          ) : null}
          {/* The whole header, icon and title, opens and closes the map. */}
          <h2 className={styles.panelHeader}>
            <button
              type="button"
              className={styles.footToggle}
              // Named even in the rail, where the title is hidden.
              aria-label={foot.title}
              title={open ? undefined : foot.title}
              aria-expanded={footOpen}
              aria-controls="panel-map"
              onClick={toggleFoot}
            >
              <MapTrifoldIcon size={20} />
              <span className={styles.panelTitle}>{foot.title}</span>
            </button>
          </h2>
          <div
            id="panel-map"
            className={styles.footBody}
            // Grows to its height and shrinks to nothing, animated.
            style={{ flexBasis: footOpen ? foot.height : 0 }}
            inert={!footOpen}
          >
            {foot.children}
          </div>
        </section>
      </div>
      <ResizeEdge
        axis="x"
        className={styles.panelEdge}
        label={edgeLabel}
        controls="panel-timeline"
        open={open}
        onOpenChange={onOpenChange}
        size={width}
        onResize={onResize}
        bounds={{ collapsed: RAIL, min: MIN_WIDTH, max: maxWidth }}
        onReset={onResetWidth}
        onDragChange={setResizing}
      />
    </aside>
  );
}

/** An element's height, kept up to date as it changes. */
function useHeight(ref: RefObject<HTMLElement | null>): number {
  const [height, setHeight] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setHeight(el.clientHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return height;
}
