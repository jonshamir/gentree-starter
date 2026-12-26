import type { Locale } from "@shared/family/types";
import type { Orientation } from "@/features/explorer/store";
import type { Metrics } from "./layout";

export const CARD = { w: 180, h: 44 }; // the room the layout spaces cards by; the drawn card is CARD_WORLD (zoomLevels.ts)
export const ROW = 126; // generation spacing when vertical
export const COL = 260; // generation spacing when sideways: the card, and room for the lines' elbows

export type Pt = { x: number; y: number };

/**
 * The tree's orientation, the same in both languages: ancestors on the left,
 * time running left to right, so the tree doesn't flip with the language.
 */
export const TREE_ORIENTATION: Orientation = "left";

const vertical = (o: Orientation) => o === "up" || o === "down";

/** Spacing constants per orientation: a card is narrower on the cross axis when sideways. */
export function metricsFor(o: Orientation): Metrics {
  return vertical(o)
    ? { cardCross: CARD.w, gap: 16, coupleGap: 40, familyGap: 60 }
    : { cardCross: CARD.h, gap: 16, coupleGap: 44, familyGap: 80 };
}

/** Which screen axis the generations run along. */
export function genAxis(o: Orientation): "x" | "y" {
  return vertical(o) ? "y" : "x";
}

/**
 * Abstract layout position (cross x, generation g) to screen px. The
 * orientation names where the ancestors go. Vertical trees put the paternal
 * side on the right in Hebrew and the left in English; sideways trees put it
 * on top in both.
 */
export function toScreen(
  x: number,
  g: number,
  o: Orientation,
  locale: Locale,
): Pt {
  const sgn = o === "up" || o === "left" ? 1 : -1;
  if (vertical(o))
    return { x: x * (locale === "he" ? 1 : -1), y: g * ROW * sgn };
  return { x: g * COL * sgn, y: -x };
}

/**
 * Where a card's other-marriages marker sits. Up or down, on the side its
 * cross-axis `dir` points to, where those marriages open. Sideways (the
 * tree today), always on top, so every marker is in the same corner, even
 * where the marriages open below.
 */
export function markerSide(
  dir: 1 | -1,
  o: Orientation,
  locale: Locale,
): "left" | "right" | "top" | "bottom" {
  if (vertical(o)) return (dir === 1) === (locale === "he") ? "right" : "left";
  return "top";
}

/** The screen side of a card that faces its parents, one generation up. */
export function ancestorSide(
  o: Orientation,
  locale: Locale,
): "left" | "right" | "top" | "bottom" {
  const here = toScreen(0, 0, o, locale);
  const up = toScreen(0, -1, o, locale);
  const dx = up.x - here.x;
  const dy = up.y - here.y;
  if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? "left" : "right";
  return dy < 0 ? "top" : "bottom";
}

/** The screen side of a card that faces its children, one generation down. */
export function childrenSide(
  o: Orientation,
  locale: Locale,
): "left" | "right" | "top" | "bottom" {
  const opposite = {
    left: "right",
    right: "left",
    top: "bottom",
    bottom: "top",
  } as const;
  return opposite[ancestorSide(o, locale)];
}
