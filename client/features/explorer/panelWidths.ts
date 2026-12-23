/**
 * How big the side panel is. It holds the timeline, with the map below it.
 * You set its width by dragging its edge, and the map's height by dragging
 * the line above the map (see collapse.ts); the window then decides how
 * much of each fits, so the tree always keeps some room beside the panel,
 * and the timeline some room above the map.
 */

export const DEFAULT_WIDTH = 320;
/** The narrowest a drag can make the panel. */
export const MIN_WIDTH = 240;
/** The narrowest a small window squeezes the open panel. */
const FLOOR = 200;
/** The tree's share, which the panel never takes. */
const TREE_MIN = 280;
/** The closed panel's rail. Matches --rail in ExplorerPage.module.css. */
export const RAIL = 40;
/** The shell's padding on both sides (--space-3 each). */
const FRAME = 2 * 12;
/** A keyboard step on an edge. */
export const KEY_STEP = 16;

export const DEFAULT_MAP_HEIGHT = 280;
/** The shortest a drag can make the map. */
export const MIN_MAP_HEIGHT = 160;
/** The timeline's share above the map. Matches .panelBody's min-block-size. */
const TIMELINE_MIN = 160;
/** The panel's two headers, the timeline's and the map's. Matches --rail. */
const HEADERS = 2 * RAIL;

/** The room beside the tree in a window this wide. */
function room(viewport: number): number {
  return viewport - FRAME - TREE_MIN;
}

/** The width the open panel is drawn at: the one set, or what fits. */
export function fitWidth(width: number, viewport: number): number {
  const space = room(viewport);
  return width <= space ? width : Math.max(FLOOR, space);
}

/** The widest the panel can be dragged in a window this wide. */
export function maxWidth(viewport: number): number {
  return Math.max(MIN_WIDTH, room(viewport));
}

/** The tallest the map can be dragged in a panel this tall. */
export function maxMapHeight(panelHeight: number): number {
  return Math.max(MIN_MAP_HEIGHT, panelHeight - HEADERS - TIMELINE_MIN);
}
