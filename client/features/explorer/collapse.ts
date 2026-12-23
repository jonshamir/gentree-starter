/**
 * How an edge that resizes something collapsible behaves: the side panel's
 * width, and the map's height inside it. Drag the edge and the size
 * follows, within its bounds; pull it past halfway to the collapsed size
 * and it closes; pull a closed one back past halfway and it opens.
 */

export type Bounds = {
  /** The size when closed: the panel's rail, or 0 for the map. */
  collapsed: number;
  /** The smallest it can be open, and the largest. */
  min: number;
  max: number;
};

export type Landing = { open: false } | { open: true; size: number };

/** Where a drag to this raw size lands. */
export function dragTo(raw: number, { collapsed, min, max }: Bounds): Landing {
  if (raw < (collapsed + min) / 2) return { open: false };
  return { open: true, size: Math.round(Math.min(max, Math.max(min, raw))) };
}

/**
 * Where a keyboard step lands. Closed, a step up opens it at the size it
 * had; open, a step down from the minimum closes it.
 */
export function stepTo(
  open: boolean,
  size: number,
  step: number,
  { min, max }: Bounds,
): Landing {
  if (!open) return step > 0 ? { open: true, size } : { open: false };
  if (step < 0 && size <= min) return { open: false };
  return { open: true, size: Math.min(max, Math.max(min, size + step)) };
}
