import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { buildIndexes } from "@shared/family/indexes";
import type { FamilyData, FamilyPayload } from "@shared/family/types";
import { mediaUrlsFromFiles } from "./mediaUrls";

// Vite turns each file under content/media into a URL. In a build it copies
// them into dist/client/assets/ with a hash in the name, so a changed photo
// gets a new address and is never stuck in a browser cache.
const mediaFiles = import.meta.glob("../../../content/media/*", {
  query: "?url",
  import: "default",
  eager: true,
}) as Record<string, string>;

/**
 * Loads content/family.json, bundled into the site at build time, along with
 * the address of every photo and scan.
 *
 * The site is public, so there is no server call: the JSON is its own file,
 * downloaded the first time the explorer opens.
 */
async function loadFamily(): Promise<FamilyPayload> {
  const mod = await import("../../../content/family.json");
  const data = mod.default as unknown as FamilyData;
  return { data, mediaUrls: mediaUrlsFromFiles(data.media, mediaFiles) };
}

/** The whole family, loaded once per session, with lookup tables built from it. */
export function useFamily() {
  const query = useQuery({
    queryKey: ["family"],
    queryFn: loadFamily,
    staleTime: Infinity,
  });
  const data = query.data?.data;
  const indexes = useMemo(
    () => (data ? buildIndexes(data) : undefined),
    [data],
  );
  return { ...query, indexes };
}
