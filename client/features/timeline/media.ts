import type { FamilyIndexes } from "@shared/family/indexes";
import type { FamilyData, Id } from "@shared/family/types";

/** The most scans a timeline row shows. */
export const MAX_ROW_MEDIA = 2;

/**
 * Where a person's media show on their timeline. A scan sits on the row of
 * each event it supports that is on this timeline (`byEvent`, at most
 * MAX_ROW_MEDIA per row). The strip in the header gets the person's other
 * media, any that didn't fit on a row included, without their portrait.
 */
export function splitMedia(
  data: FamilyData,
  indexes: FamilyIndexes,
  personId: Id,
  eventIds: ReadonlySet<Id>,
): { strip: Id[]; byEvent: Record<Id, Id[]> } {
  const byEvent: Record<Id, Id[]> = {};
  const onRows = new Set<Id>();
  // Scans past a row's limit, even a relative's, so none is out of reach.
  const overflow: Id[] = [];
  for (const eid of eventIds) {
    const ids = indexes.mediaOfEvent[eid];
    if (!ids?.length) continue;
    byEvent[eid] = ids.slice(0, MAX_ROW_MEDIA);
    for (const mid of byEvent[eid]) onRows.add(mid);
    overflow.push(...ids.slice(MAX_ROW_MEDIA));
  }
  const portrait = data.people[personId]?.portrait ?? null;
  const strip = [
    ...new Set([...(indexes.mediaOf[personId] ?? []), ...overflow]),
  ].filter((mid) => mid !== portrait && !onRows.has(mid));
  return { strip, byEvent };
}
