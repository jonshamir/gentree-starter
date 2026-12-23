import {
  useCallback,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type RefObject,
} from "react";
import type { Id } from "@shared/family/types";
import type { Orientation } from "@/features/explorer/store";
import type { Camera } from "./camera";
import type { LayoutItem } from "./layout";
import type { Pt } from "./orient";
import type { SceneController } from "./scene";
import { nearestInDirection, revealOffset, type Direction } from "./spatialNav";
import { badgeFor, cardSize, levelFor, type Level } from "./zoomLevels";

const ARROWS: Partial<Record<string, Direction>> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
};

/** How close to the canvas edge a focused item may sit before the view pans. */
const EDGE = 48;

/** Cards, and badges that open or close something: what the arrows visit. */
export function navigable(it: LayoutItem | undefined): boolean {
  if (!it) return false;
  return it.kind === "person" || (it.count > 0 && !it.ghost);
}

/** The node a DOM element belongs to: its wrapper carries `data-node`. */
export function nodeKeyOf(el: EventTarget | null): string | null {
  if (!(el instanceof Element)) return null;
  return el.closest<HTMLElement>("[data-node]")?.dataset.node ?? null;
}

/** Keyboard focus that a pointer gave would not move the view. */
function focusVisible(el: Element): boolean {
  try {
    return el.matches(":focus-visible");
  } catch {
    return true; // a browser without :focus-visible
  }
}

type Options = {
  byKey: ReadonlyMap<string, LayoutItem>;
  selectedIds: readonly Id[];
  focusKey: string;
  sceneRef: RefObject<SceneController | null>;
  viewportRef: RefObject<{ w: number; h: number }>;
  onScreen(
    keep: (key: string) => boolean,
    camera?: Camera,
  ): { key: string; at: Pt; scale: number }[];
  nodeEl(key: string): HTMLElement | null;
  /** The detail level the tree is drawn at now. */
  level(): Level;
  orientation: Orientation;
};

/**
 * Keyboard use of the tree, as one roving tab stop.
 *
 * - The tab stop is the selected card (the last one picked), else the focus
 *   card. Arrows move DOM focus to the nearest card or badge on screen in
 *   that direction, and the stop goes with it until the selection or the
 *   focus changes.
 * - Whatever keyboard focus lands on is panned into view, 48px clear of
 *   the canvas edge.
 *
 * Enter and Space are the buttons' own; Shift+Enter is the card's.
 */
export function useTreeKeyboard({
  byKey,
  selectedIds,
  focusKey,
  sceneRef,
  viewportRef,
  onScreen,
  nodeEl,
  level,
  orientation,
}: Options) {
  let home = focusKey;
  for (const id of selectedIds) if (byKey.has(`p:${id}`)) home = `p:${id}`;
  // The arrows' stop, remembered against the home it moved away from.
  const [roving, setRoving] = useState<{ key: string; home: string } | null>(
    null,
  );
  const tabStop =
    roving && roving.home === home && navigable(byKey.get(roving.key))
      ? roving.key
      : home;

  /** Gives DOM focus to a node's main button: a card or a badge. */
  const focusNode = useCallback(
    (key: string) =>
      nodeEl(key)
        ?.querySelector<HTMLElement>("button")
        ?.focus({ preventScroll: true }),
    [nodeEl],
  );

  const reveal = (key: string) => {
    const scene = sceneRef.current;
    const it = byKey.get(key);
    // Seen from where the camera is heading, so quick presses don't overshoot,
    // at the card size drawn there.
    const target = scene?.cameraTarget();
    const p = onScreen((k) => k === key, target)[0];
    if (!it || !p) return;
    const l = target ? levelFor(target.scale, level()) : level();
    // Only badges are navigable unions.
    const b = badgeFor(l, orientation).size;
    const size =
      it.kind === "person" ? cardSize(target?.scale ?? 1) : { w: b, h: b };
    const w = size.w * p.scale;
    const h = size.h * p.scale;
    const box = {
      x0: p.at.x - w / 2,
      y0: p.at.y - h / 2,
      x1: p.at.x + w / 2,
      y1: p.at.y + h / 2,
    };
    const { w: vw, h: vh } = viewportRef.current;
    const d = revealOffset(box, vw, vh, EDGE);
    if (d.x !== 0 || d.y !== 0) scene?.panBy(d.x, d.y, true);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const dir = ARROWS[e.key];
    if (!dir || e.altKey || e.ctrlKey || e.metaKey) return;
    const from = nodeKeyOf(e.target);
    if (!from) return;
    e.preventDefault();
    // Screen positions: in Hebrew the tree is already mirrored on screen, so
    // left is simply left.
    const pts = onScreen((k) => navigable(byKey.get(k)));
    const at = pts.find((p) => p.key === from)?.at;
    if (!at) return;
    const to = nearestInDirection(
      at,
      dir,
      pts.filter((p) => p.key !== from),
    );
    if (!to) return;
    setRoving({ key: to, home });
    focusNode(to);
  };

  const onFocus = (e: FocusEvent<HTMLElement>) => {
    if (!focusVisible(e.target)) return;
    const key = nodeKeyOf(e.target);
    if (key) reveal(key);
  };

  return { tabStop, onKeyDown, onFocus, focusNode };
}
