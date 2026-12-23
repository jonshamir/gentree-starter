import { geoMercator } from "d3-geo";
import type { Pt } from "@/features/tree/orient";

/** The world is WORLD units wide: Web Mercator, the equator at y = WORLD / 2. */
export const WORLD = 1000;

/** Shared by the outlines and the pins, so they always line up. */
export const projection = geoMercator()
  .scale(WORLD / (2 * Math.PI))
  .translate([WORLD / 2, WORLD / 2])
  .precision(0.1);

export function project(lon: number, lat: number): Pt {
  const [x, y] = projection([lon, lat]) ?? [WORLD / 2, WORLD / 2];
  return { x, y };
}
