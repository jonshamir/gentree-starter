import type { Orientation } from "@/features/explorer/store";
import { SCALE } from "./camera";
import { metricsFor } from "./orient";

export type Level = 1 | 2 | 3 | 4;
export type Size = { w: number; h: number };

/**
 * A card's size on the canvas, before the zoom: on screen it is this times
 * the scale, so cards grow and shrink with the zoom like everything else.
 * Sideways, a sibling's slot is 60 across and a generation 260 along, so
 * there is always room around it.
 */
export const CARD_WORLD: Size = { w: 180, h: 48 };

/**
 * What a card shows by zoom: the scale a level starts at, and the height its
 * lines need. Only the content steps; the card's size never does. The text
 * keeps one size per level.
 */
export const LEVELS: Record<Level, { min: number; content: number }> = {
  1: { min: 0.4, content: 16 }, // the first name
  2: { min: 0.5, content: 16 }, // the full name
  3: { min: 0.6, content: 28 }, // the name, then "years · place"
  4: { min: 0.7, content: 30 }, // the same, beside a photo slot
};

/** The highest level. */
const TOP: Level = 4;

/**
 * Portraits load, and the photo slot opens, from this level. A card with no
 * portrait shows a placeholder in the slot, so every card is the same size.
 */
export const PHOTO_LEVEL: Level = 4;

/**
 * Below this scale even the first name would not fit, so the text shrinks
 * with the zoom (`--shrink` on the canvas).
 */
export const SHRINK_FROM = LEVELS[1].min;

/** How much the text and badges shrink at a scale: 1 from SHRINK_FROM up. */
export function shrinkFor(scale: number): number {
  return Math.min(1, scale / SHRINK_FROM);
}

/** A level is kept until the scale drops this fraction of its threshold. */
export const EXIT = 0.95;

export function exitScale(level: Level): number {
  return level === 1 ? SCALE.min : LEVELS[level].min * EXIT;
}

function freshLevel(scale: number): Level {
  for (let l = TOP; l > 1; l--)
    if (scale >= LEVELS[l as Level].min) return l as Level;
  return 1;
}

/** The level for a scale; with `prev`, a small hysteresis stops flicker at a threshold. */
export function levelFor(scale: number, prev?: Level): Level {
  if (prev !== undefined) {
    const next = prev === TOP ? Infinity : LEVELS[(prev + 1) as Level].min;
    if (exitScale(prev) <= scale && scale < next) return prev;
  }
  return freshLevel(scale);
}

/** Even, so a card centred on a whole pixel keeps its text on whole pixels. */
const even = (v: number) => 2 * Math.round(v / 2);

/** A card's size on screen at a scale, in whole, even pixels. */
export function cardSize(scale: number): Size {
  return { w: even(CARD_WORLD.w * scale), h: even(CARD_WORLD.h * scale) };
}

/**
 * The union badge at a level: full-size from level 4, else a small square
 * sized to the gap. Level 1's is sized at SHRINK_FROM; below that it shrinks
 * with the text (`shrinkFor`).
 */
export function badgeFor(
  level: Level,
  o: Orientation,
): { full: boolean; size: number } {
  if (level >= 4) return { full: true, size: 22 };
  const m = metricsFor(o);
  const s = level === 1 ? SHRINK_FROM : exitScale(level);
  const box = cardSize(s);
  const cross = o === "up" || o === "down" ? box.w : box.h;
  const free = (m.cardCross + m.coupleGap) * s - cross;
  // Even, so centred on a whole pixel it stays on whole pixels.
  const size = Math.max(6, Math.min(12, box.h, free - 2));
  return { full: false, size: Math.floor(size / 2) * 2 };
}

/** What the canvas carries for a level: the badge's size, and whether it is full or compact. */
export function levelStyle(
  level: Level,
  o: Orientation,
): Record<string, string> {
  const badge = badgeFor(level, o);
  return {
    "--badge": `${badge.size}px`,
    "data-badge": badge.full ? "full" : "compact",
  };
}
