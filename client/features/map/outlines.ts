import { geoPath } from "d3-geo";
import { feature, mesh } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import { useEffect, useState } from "react";
import worldUrl from "world-atlas/countries-50m.json?url";
import { projection } from "./projection";

/** Today's countries as SVG paths in world units: the land, and the borders. */
export type Outlines = { land: string; borders: string };

let cache: Promise<Outlines> | null = null;

/** Fetched once, on first use: the file is large and only the map needs it. */
function loadOutlines(): Promise<Outlines> {
  cache ??= fetch(worldUrl)
    .then((r) => {
      if (!r.ok) throw new Error(`map outlines: ${r.status}`);
      return r.json() as Promise<Topology<{ countries: GeometryCollection }>>;
    })
    .then((topo) => {
      const countries = topo.objects.countries;
      const path = geoPath(projection);
      return {
        land: path(feature(topo, countries)) ?? "",
        borders: path(mesh(topo, countries, (a, b) => a !== b)) ?? "",
      };
    })
    .catch((e: unknown) => {
      cache = null; // try again next time
      throw e;
    });
  return cache;
}

/** The outlines, or null until they arrive (or if they could not load). */
export function useOutlines(): Outlines | null {
  const [outlines, setOutlines] = useState<Outlines | null>(null);
  useEffect(() => {
    let live = true;
    loadOutlines().then(
      (o) => live && setOutlines(o),
      () => {}, // the pins still work on a blank map
    );
    return () => {
      live = false;
    };
  }, []);
  return outlines;
}
