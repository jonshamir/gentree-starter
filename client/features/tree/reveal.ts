import type { Id } from "@shared/family/types";
import { mainSpouseOf, type TreeGraph } from "./graph";
import {
  layoutTree,
  spouseAncestorsByDefault,
  type Metrics,
  type TreeIntents,
} from "./layout";

type Step = { child: Id; union: Id; kind: "parent" | "spouse" };

const own = <T>(rec: Record<Id, T>, id: Id): T | undefined =>
  Object.hasOwn(rec, id) ? rec[id] : undefined;

/**
 * What the tree should open so it draws `target`, without moving its focus:
 * the collapsed unions (and, if need be, the other marriages) between the
 * target and the nearest person already drawn, and the closed ancestors
 * toggles above them, such as the focus's spouse's. The same intents when the
 * target is already drawn; null when no such way shows them.
 */
export function revealIntents(
  graph: TreeGraph,
  intents: TreeIntents,
  m: Metrics,
  target: Id,
): TreeIntents | null {
  const direct = revealByUnions(graph, intents, m, target);
  if (direct || !own(graph.people, target)) return direct;
  // Every toggle open: the focus's line, and the spouse's if they have one
  // (toggled, unless their family starts open).
  const was = intents.toggledAncestors ?? new Set<Id>();
  const sp = mainSpouseOf(graph, intents.focus);
  const allOpen = new Set<Id>(
    sp !== null &&
      own(graph.parentUnion, sp) &&
      !spouseAncestorsByDefault(graph, intents.focus)
      ? [sp]
      : [],
  );
  const with_ = (toggled: Set<Id>) => ({
    ...intents,
    toggledAncestors: toggled,
  });
  if (!revealByUnions(graph, with_(allOpen), m, target)) return null;
  // Then put back, one at a time, each toggle the target doesn't need open.
  const changed = [
    ...[...was].filter((id) => !allOpen.has(id)),
    ...[...allOpen].filter((id) => !was.has(id)),
  ];
  let toggled = allOpen;
  for (const id of changed) {
    const back = new Set(toggled);
    if (!back.delete(id)) back.add(id);
    if (revealByUnions(graph, with_(back), m, target)) toggled = back;
  }
  return revealByUnions(graph, with_(toggled), m, target);
}

/** `revealIntents` with the ancestors toggles as they are. */
function revealByUnions(
  graph: TreeGraph,
  intents: TreeIntents,
  m: Metrics,
  target: Id,
): TreeIntents | null {
  if (!own(graph.people, target)) return null;
  const items = layoutTree(graph, intents, m);
  const isTarget = (it: (typeof items)[number]) =>
    it.kind === "person" && it.id === target;
  if (items.some(isTarget)) return intents;
  const drawn = new Set(
    items.flatMap((it) => (it.kind === "person" && !it.ghost ? [it.id] : [])),
  );

  // Breadth-first from the target, up to parents and across to spouses,
  // until someone drawn: `prev` leads from each person back towards the target.
  const prev = new Map<Id, Step>();
  const queue: Id[] = [target];
  let found: Id | null = null;
  while (queue.length) {
    const x = queue.shift()!;
    if (drawn.has(x)) {
      found = x;
      break;
    }
    const next: [Id, Step][] = [];
    const pu = own(graph.parentUnion, x);
    const parents = pu ? own(graph.unions, pu) : undefined;
    if (pu && parents)
      for (const p of [parents.a, parents.b])
        if (p !== null) next.push([p, { child: x, union: pu, kind: "parent" }]);
    for (const uid of own(graph.unionsOf, x) ?? []) {
      const u = own(graph.unions, uid);
      const spouse = u ? (u.a === x ? u.b : u.a) : null;
      if (spouse !== null)
        next.push([spouse, { child: x, union: uid, kind: "spouse" }]);
    }
    for (const [p, step] of next)
      if (p !== target && !prev.has(p)) {
        prev.set(p, step);
        queue.push(p);
      }
  }
  if (found === null) return null;

  // Back down the way: open each parents' union; the people whose union it
  // is may need that marriage shown too, if it is not their main one.
  const open = new Set(intents.open);
  const owners: Id[] = [];
  for (let cur = found; cur !== target;) {
    const step = prev.get(cur)!;
    if (step.kind === "parent") open.add(step.union);
    owners.push(cur);
    cur = step.child;
  }
  const shows = (i: TreeIntents) => layoutTree(graph, i, m).some(isTarget);
  const opened = { ...intents, open };
  // As few marriages as will do: none, then those below the person already
  // drawn, then theirs too.
  for (const extra of [[], owners.slice(1), owners]) {
    const next = extra.length
      ? {
          ...opened,
          openMarriages: new Set([...intents.openMarriages, ...extra]),
        }
      : opened;
    if (shows(next)) return next;
  }
  return null;
}

/**
 * Where the tree should go to show `target`: the target itself if it can be
 * drawn from this focus, else the closest relative who can (by parents,
 * spouses and children), like an in-law for their own parents, which only the
 * focus's spouse can show. With the intents that draw them; null if nobody
 * can be.
 */
export function revealNearest(
  graph: TreeGraph,
  intents: TreeIntents,
  m: Metrics,
  target: Id,
): { id: Id; intents: TreeIntents } | null {
  if (!own(graph.people, target)) return null;
  const seen = new Set<Id>([target]);
  const queue: Id[] = [target];
  while (queue.length) {
    const x = queue.shift()!;
    const next = revealIntents(graph, intents, m, x);
    if (next) return { id: x, intents: next };
    const near: (Id | null)[] = [];
    const pu = own(graph.parentUnion, x);
    const parents = pu ? own(graph.unions, pu) : undefined;
    if (parents) near.push(parents.a, parents.b);
    for (const uid of own(graph.unionsOf, x) ?? []) {
      const u = own(graph.unions, uid);
      if (u) near.push(u.a, u.b, ...u.kids);
    }
    for (const p of near)
      if (p !== null && !seen.has(p)) {
        seen.add(p);
        queue.push(p);
      }
  }
  return null;
}
