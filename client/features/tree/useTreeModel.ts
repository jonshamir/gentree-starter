import { useMemo } from "react";
import { useExplorer } from "@/features/explorer/store";
import type { FamilyIndexes } from "@shared/family/indexes";
import type { FamilyData } from "@shared/family/types";
import { connectorsOf } from "./connectors";
import { buildTreeGraph } from "./graph";
import { intentsFrom } from "./intents";
import { countPeople, layoutTree, type LayoutItem } from "./layout";
import { TREE_ORIENTATION, metricsFor, toScreen } from "./orient";
import type { SceneTarget } from "./scene";

/**
 * What the tree draws, from the data and the store: data → graph → layout →
 * screen targets and lines, plus the selection. Memoised
 * step by step, so a pan or a selection does not lay the tree out again.
 */
export function useTreeModel(data: FamilyData, indexes: FamilyIndexes) {
  const locale = useExplorer((s) => s.locale);
  const orientation = TREE_ORIENTATION;
  const focusId = useExplorer((s) => s.focusId);
  const selection = useExplorer((s) => s.selection);
  const toggledUnions = useExplorer((s) => s.toggledUnions);
  const toggledMarriages = useExplorer((s) => s.toggledMarriages);
  const toggledAncestors = useExplorer((s) => s.toggledAncestors);

  const graph = useMemo(() => buildTreeGraph(data, indexes), [data, indexes]);
  // An unknown id (a stale link) falls back to the root.
  const focus =
    focusId !== null && Object.hasOwn(graph.people, focusId)
      ? focusId
      : graph.root;
  const focusKey = `p:${focus}`;
  const intents = useMemo(
    () =>
      intentsFrom(graph, focus, {
        toggledUnions,
        toggledMarriages,
        toggledAncestors,
      }),
    [graph, focus, toggledUnions, toggledMarriages, toggledAncestors],
  );
  const items = useMemo(
    () => layoutTree(graph, intents, metricsFor(orientation)),
    [graph, intents, orientation],
  );
  const byKey = useMemo(
    () => new Map<string, LayoutItem>(items.map((it) => [it.key, it])),
    [items],
  );
  const targets = useMemo(
    () =>
      new Map<string, SceneTarget>(
        items.map((it) => [
          it.key,
          { at: toScreen(it.x, it.g, orientation, locale), origin: it.origin },
        ]),
      ),
    [items, orientation, locale],
  );
  const connectors = useMemo(() => connectorsOf(items), [items]);
  const peopleShown = useMemo(() => countPeople(items), [items]);

  const selected = useMemo(() => new Set(selection.ids), [selection.ids]);

  return {
    graph,
    focus,
    focusKey,
    intents,
    byKey,
    targets,
    connectors,
    selected,
    peopleShown,
  };
}
