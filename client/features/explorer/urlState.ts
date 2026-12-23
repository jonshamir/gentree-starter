import { useLayoutEffect } from "react";
import { create } from "zustand";
import type { FamilyData, Id } from "@shared/family/types";
import { useExplorer, type ExplorerState } from "./store";

type UrlState = {
  focusId: Id | null;
  selection: ExplorerState["selection"];
};

/** Reads ?focus=a&sel=b,c&mode=manual, dropping ids that are not in the data. */
export function readUrlState(search: string, data: FamilyData): UrlState {
  const params = new URLSearchParams(search);
  const known = (id: string) => Object.hasOwn(data.people, id);
  const focus = params.get("focus");
  const ids = (params.get("sel") ?? "").split(",").filter(known);
  const mode = params.get("mode") === "manual" ? "manual" : "path";
  return {
    focusId: focus && known(focus) ? focus : null,
    selection: { mode: ids.length ? mode : "path", ids },
  };
}

const KEYS = ["focus", "sel", "mode"];

/**
 * `search` with the state's parameters in place of any old ones. Other
 * parameters (such as `?fixture` on the dev page) are kept, ahead of them.
 */
export function withUrlState(search: string, s: UrlState): string {
  const params = new URLSearchParams(search);
  for (const k of KEYS) params.delete(k);
  if (s.focusId) params.set("focus", s.focusId);
  if (s.selection.ids.length) {
    params.set("sel", s.selection.ids.join(","));
    if (s.selection.mode === "manual") params.set("mode", "manual");
  }
  // URLSearchParams escapes commas; keep them readable.
  const q = params.toString().replace(/%2C/g, ",");
  return q ? `?${q}` : "";
}

/** The query string for a state, or "" when there is nothing to say. */
export function writeUrlState(s: UrlState): string {
  return withUrlState("", s);
}

/** Whether the mounted explorer page has applied the URL yet. */
const useApplied = create<{ applied: boolean }>(() => ({ applied: false }));

/**
 * Applies the URL to the store when the data arrives, then keeps the URL in
 * step with the store. Returns false until the URL has been applied: render
 * the explorer only after that, so the tree's first frame is already on the
 * linked person instead of re-rooting there from the default.
 *
 * A layout effect, so the store is set and the explorer rendered before the
 * browser paints. Once applied it stays so while the page is mounted: new
 * data (a refetch) is applied again without unmounting the explorer.
 */
export function useUrlSync(family: FamilyData | null | undefined): boolean {
  const applied = useApplied((s) => s.applied);

  useLayoutEffect(() => {
    if (!family) return;
    useExplorer.setState(readUrlState(window.location.search, family));
    useApplied.setState({ applied: true });
    const write = () => {
      const { focusId, selection } = useExplorer.getState();
      const search = withUrlState(window.location.search, {
        focusId,
        selection,
      });
      if (search !== window.location.search) {
        history.replaceState(null, "", `${window.location.pathname}${search}`);
      }
    };
    write();
    return useExplorer.subscribe(write);
  }, [family]);

  // Unmounted, the next mount applies the URL afresh before it renders.
  useLayoutEffect(() => () => useApplied.setState({ applied: false }), []);

  return applied && Boolean(family);
}
