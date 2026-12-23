import type { FamilyIndexes } from "@shared/family/indexes";
import type { FamilyData, Id } from "@shared/family/types";

export type TreePerson = { id: Id; sex: "M" | "F" | "U"; birth: number | null };
export type TreeUnion = {
  id: Id;
  a: Id | null; // paternal partner
  b: Id | null; // maternal partner
  kids: Id[]; // people whose parentFamilyOf is this union, eldest first
  year: number | null; // year of the earliest marriage event, else null
  ended: boolean; // family.ended is "divorce" or "separation"
};
export type TreeGraph = {
  root: Id; // meta.root_person
  people: Record<Id, TreePerson>;
  unions: Record<Id, TreeUnion>;
  parentUnion: Record<Id, Id | null>;
  unionsOf: Record<Id, Id[]>;
};

const SEX_RANK = { M: 0, U: 1, F: 2 } as const;

/** The year of the earliest marriage event of a family, or null. */
function marriageYear(data: FamilyData, eventIds: Id[]): number | null {
  let best: number | null = null;
  for (const eid of eventIds) {
    const ev = data.events[eid];
    if (ev?.type !== "marriage" || !ev.date) continue;
    const fromSort =
      ev.date.sort !== null ? Math.floor(ev.date.sort / 10000) : NaN;
    const fromStart = ev.date.start ? Number.parseInt(ev.date.start, 10) : NaN;
    const year = Number.isFinite(fromSort) ? fromSort : fromStart;
    if (Number.isFinite(year) && (best === null || year < best)) best = year;
  }
  return best;
}

export function buildTreeGraph(
  data: FamilyData,
  idx: FamilyIndexes,
): TreeGraph {
  const people: Record<Id, TreePerson> = {};
  for (const p of Object.values(data.people)) {
    people[p.id] = {
      id: p.id,
      sex: p.sex,
      birth: p.lifespan.birth_year ?? p.lifespan.birth_year_estimate ?? null,
    };
  }

  const unions: Record<Id, TreeUnion> = {};
  for (const f of Object.values(data.families)) {
    // Stable: males first, then unknown, then females; ties keep data order.
    const partners = f.partners
      .map((pid, i) => ({ pid, i, r: SEX_RANK[people[pid]?.sex ?? "U"] }))
      .sort((x, y) => x.r - y.r || x.i - y.i)
      .map((x) => x.pid);
    let a: Id | null = null;
    let b: Id | null = null;
    if (partners.length === 1) {
      const only = partners[0] as Id;
      if (people[only]?.sex === "F") b = only;
      else a = only;
    } else if (partners.length >= 2) {
      a = partners[0] as Id;
      b = partners[1] as Id;
    }

    const kids = f.children
      .map((c) => c.id)
      .filter((cid) => idx.parentFamilyOf[cid] === f.id)
      .map((cid, i) => ({ cid, i, birth: people[cid]?.birth ?? null }))
      .sort((x, y) => {
        if (x.birth === y.birth) return x.i - y.i;
        if (x.birth === null) return 1;
        if (y.birth === null) return -1;
        return x.birth - y.birth;
      })
      .map((x) => x.cid);

    unions[f.id] = {
      id: f.id,
      a,
      b,
      kids,
      year: marriageYear(data, f.events),
      ended: f.ended === "divorce" || f.ended === "separation",
    };
  }

  return {
    root: data.meta.root_person,
    people,
    unions,
    parentUnion: idx.parentFamilyOf,
    unionsOf: idx.spouseFamiliesOf,
  };
}

/** The other partner of `id` in a union, or null. */
export function spouseIn(u: TreeUnion, id: Id): Id | null {
  if (u.a === id) return u.b;
  if (u.b === id) return u.a;
  return null;
}

/**
 * A person's line: the person, every ancestor and every descendant. Siblings,
 * cousins and spouses are not in it, unless they are also one of those.
 */
export function lineageOf(g: TreeGraph, id: Id): Set<Id> {
  const own = <T>(rec: Record<Id, T>, k: Id | null | undefined) =>
    k != null && Object.hasOwn(rec, k) ? rec[k] : undefined;
  const out = new Set<Id>([id]);
  for (const up = [id]; up.length;) {
    const u = own(g.unions, own(g.parentUnion, up.pop()));
    if (!u) continue;
    for (const p of [u.a, u.b])
      if (p !== null && !out.has(p)) {
        out.add(p);
        up.push(p);
      }
  }
  const seen = new Set<Id>([id]);
  for (const down = [id]; down.length;) {
    for (const uid of own(g.unionsOf, down.pop()) ?? [])
      for (const k of own(g.unions, uid)?.kids ?? [])
        if (!seen.has(k)) {
          seen.add(k);
          out.add(k);
          down.push(k);
        }
  }
  return out;
}

/**
 * The partner of a person's latest union, the one the tree draws beside them
 * (`desc` takes the last of `unionsOf`); null without one.
 */
export function mainSpouseOf(g: TreeGraph, id: Id): Id | null {
  const us = Object.hasOwn(g.unionsOf, id) ? g.unionsOf[id] : undefined;
  const last = us?.[us.length - 1];
  const u =
    last !== undefined && Object.hasOwn(g.unions, last)
      ? g.unions[last]
      : undefined;
  return u ? spouseIn(u, id) : null;
}

/** How many distinct direct ancestors a person has, through accepted parents. */
export function ancestorCount(g: TreeGraph, id: Id): number {
  const seen = new Set<Id>();
  for (const up = [id]; up.length;) {
    const x = up.pop() as Id;
    const pu = Object.hasOwn(g.parentUnion, x) ? g.parentUnion[x] : null;
    const u = pu && Object.hasOwn(g.unions, pu) ? g.unions[pu] : undefined;
    if (!u) continue;
    for (const p of [u.a, u.b])
      if (p !== null && p !== id && !seen.has(p)) {
        seen.add(p);
        up.push(p);
      }
  }
  return seen.size;
}
