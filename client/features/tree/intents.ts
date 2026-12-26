import type { Id } from "@shared/family/types";
import type { TreeGraph } from "./graph";
import type { TreeIntents } from "./layout";

// What the tree opens around a focus. The store keeps only what was turned
// around from the default, so a new focus starts from its own default by
// clearing that; these two go between the store's toggles and what is open.

export type Toggles = {
  toggledUnions: readonly Id[];
  toggledMarriages: readonly Id[];
  toggledAncestors: readonly Id[];
};

const unionsOf = (graph: TreeGraph, id: Id): Id[] =>
  Object.hasOwn(graph.unionsOf, id) ? graph.unionsOf[id]! : [];

/** Before any toggle: the focus's every marriage, each with its children. */
function openByDefault(graph: TreeGraph, focus: Id) {
  const unions = unionsOf(graph, focus);
  return { open: unions, marriages: unions.length > 1 ? [focus] : [] };
}

/** What is in one of the two but not both. */
function flip(a: Iterable<Id>, b: Iterable<Id>): Set<Id> {
  const out = new Set(a);
  for (const id of new Set(b)) if (!out.delete(id)) out.add(id);
  return out;
}

export function intentsFrom(
  graph: TreeGraph,
  focus: Id,
  t: Toggles,
): TreeIntents {
  const start = openByDefault(graph, focus);
  return {
    focus,
    open: flip(start.open, t.toggledUnions),
    openMarriages: flip(start.marriages, t.toggledMarriages),
    toggledAncestors: new Set(t.toggledAncestors),
  };
}

/** The toggles that give these intents: the inverse of `intentsFrom`. */
export function togglesFrom(graph: TreeGraph, intents: TreeIntents) {
  const start = openByDefault(graph, intents.focus);
  return {
    toggledUnions: [...flip(start.open, intents.open)],
    toggledMarriages: [...flip(start.marriages, intents.openMarriages)],
    toggledAncestors: [...(intents.toggledAncestors ?? [])],
  } satisfies Toggles;
}

/** The same intents with all of a person's marriages and children open. */
export function withChildrenOf(
  graph: TreeGraph,
  intents: TreeIntents,
  id: Id,
): TreeIntents {
  return {
    ...intents,
    open: new Set([...intents.open, ...unionsOf(graph, id)]),
    openMarriages: new Set([...intents.openMarriages, id]),
  };
}
