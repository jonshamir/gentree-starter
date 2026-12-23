import type { FamilyData, Id } from "./types";

export type FamilyIndexes = {
  childrenOf: Record<Id, Id[]>; // family id -> child ids
  parentFamilyOf: Record<Id, Id | null>; // person -> first "accepted" parent family, else first
  spouseFamiliesOf: Record<Id, Id[]>; // person -> families, sorted by marriage event date.sort, unknown last
  eventsOf: Record<Id, Id[]>; // person -> event ids sorted by date.sort, unknown last
  mediaOf: Record<Id, Id[]>; // person -> media ids
  mediaOfEvent: Record<Id, Id[]>; // event -> media ids, only events that have some
};

const LAST = Number.POSITIVE_INFINITY;

/** Stable sort by a key, with `LAST` (unknown) after everything else. */
function sortedBy<T>(items: T[], key: (item: T) => number): T[] {
  return items
    .map((item, i) => ({ item, i, k: key(item) }))
    .sort((a, b) => (a.k === b.k ? a.i - b.i : a.k < b.k ? -1 : 1))
    .map((x) => x.item);
}

export function buildIndexes(data: FamilyData): FamilyIndexes {
  const eventSort = (id: Id): number => data.events[id]?.date?.sort ?? LAST;

  const marriageSort = (familyId: Id): number => {
    const family = data.families[familyId];
    if (!family) return LAST;
    let best = LAST;
    for (const e of family.events) {
      if (data.events[e]?.type === "marriage")
        best = Math.min(best, eventSort(e));
    }
    return best;
  };

  const childrenOf: Record<Id, Id[]> = {};
  for (const f of Object.values(data.families)) {
    childrenOf[f.id] = f.children.map((c) => c.id);
  }

  const parentFamilyOf: Record<Id, Id | null> = {};
  const spouseFamiliesOf: Record<Id, Id[]> = {};
  const eventsOf: Record<Id, Id[]> = {};
  const mediaOf: Record<Id, Id[]> = {};

  for (const p of Object.values(data.people)) {
    const accepted = p.parent_families.find((pf) => pf.status === "accepted");
    parentFamilyOf[p.id] = (accepted ?? p.parent_families[0])?.family ?? null;
    spouseFamiliesOf[p.id] = sortedBy(p.spouse_families, marriageSort);
    eventsOf[p.id] = sortedBy(p.events, eventSort);
    mediaOf[p.id] = [];
  }
  const mediaOfEvent: Record<Id, Id[]> = {};
  for (const m of Object.values(data.media)) {
    for (const pid of m.people) mediaOf[pid]?.push(m.id);
    for (const eid of m.events) (mediaOfEvent[eid] ??= []).push(m.id);
  }

  return {
    childrenOf,
    parentFamilyOf,
    spouseFamiliesOf,
    eventsOf,
    mediaOf,
    mediaOfEvent,
  };
}

/** People on the shortest path from `id` to meta.root_person, both ends included. */
export function pathToRoot(
  data: FamilyData,
  _idx: FamilyIndexes,
  id: Id,
): Id[] {
  const root = data.meta.root_person;
  if (id === root) return [root];
  if (!Object.hasOwn(data.people, id)) return [id];

  // Nodes are "p:<id>" for people and "f:<id>" for families.
  const neighbours = (node: string): string[] => {
    const kind = node[0];
    const key = node.slice(2);
    if (kind === "p") {
      const p = data.people[key];
      if (!p) return [];
      return [
        ...p.parent_families.map((pf) => `f:${pf.family}`),
        ...p.spouse_families.map((f) => `f:${f}`),
      ];
    }
    const f = data.families[key];
    if (!f) return [];
    return [
      ...f.partners.map((x) => `p:${x}`),
      ...f.children.map((c) => `p:${c.id}`),
    ];
  };

  const start = `p:${id}`;
  const goal = `p:${root}`;
  const prev = new Map<string, string | null>([[start, null]]);
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const node = queue[head];
    if (node === goal) break;
    for (const next of neighbours(node)) {
      if (prev.has(next)) continue;
      prev.set(next, node);
      queue.push(next);
    }
  }
  if (!prev.has(goal)) return [id];

  const path: Id[] = [];
  for (let n: string | null = goal; n !== null; n = prev.get(n) ?? null) {
    if (n.startsWith("p:")) path.push(n.slice(2));
  }
  return path.reverse();
}
