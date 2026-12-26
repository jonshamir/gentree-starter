import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { pathToRoot, type FamilyIndexes } from "@shared/family/indexes";
import type { FamilyData, Id, Locale } from "@shared/family/types";
import { LANG } from "@/lib/config";
import { DEFAULT_MAP_HEIGHT, DEFAULT_WIDTH } from "./panelWidths";

/**
 * What the pointer is over in the timeline or the map. `from` says which
 * one set `places`: the map lights every timeline row at a hovered pin, but a
 * timeline row lights only its own pin, not its sibling rows.
 */
export type Hover = {
  event: Id | null;
  places: Id[];
  from: "timeline" | "map" | null;
};

/** Whether a timeline row at this place is lit by a pin hovered on the map. */
export function litByMap(hover: Hover, place: Id | null): boolean {
  return hover.from === "map" && place !== null && hover.places.includes(place);
}

export type Orientation = "up" | "down" | "left" | "right";
/** What the tree showed before a new focus: where it was, and what was open. */
export type FocusView = {
  focusId: Id | null;
  toggledUnions: Id[];
  toggledMarriages: Id[];
  toggledAncestors: Id[];
};
/** How many views back can go. */
const HISTORY = 50;
export type ExplorerState = {
  locale: Locale;
  /** The side panel (`timeline`), and the map at its foot, open or not. */
  panels: { timeline: boolean; map: boolean };
  /** The side panel's width and the map's height in px, as last dragged
      (see panelWidths.ts). */
  panelWidth: number;
  mapHeight: number;
  focusId: Id | null; // null = meta.root_person
  selection: { mode: "path" | "manual"; ids: Id[] };
  timeWindow: [number, number] | null; // years; null = all
  /** Unions whose children are the other way from the default: shown for the
      focus's own unions, hidden for the rest (see intents.ts). */
  toggledUnions: Id[];
  /** The same for people whose other marriages the tree shows or hides. */
  toggledMarriages: Id[];
  /** People whose ancestors are the other way from the default (see layout.ts). */
  toggledAncestors: Id[];
  /** The views before each new focus, oldest first; back pops the last. */
  focusHistory: FocusView[];
  /** What the pointer is over in the timeline or the map; lit in the others. */
  hover: Hover;
  /** An event the timeline should scroll to and open; `n` repeats a request. */
  reveal: { event: Id; n: number } | null;
  /** A person the tree should bring to the middle; `n` repeats a request. */
  center: { id: Id; n: number } | null;
  select(id: Id, additive: boolean): void;
  /** Adds the ids to a manual selection, without duplicates (the lasso). */
  selectMany(ids: Id[]): void;
  clearSelection(): void;
  setFocus(id: Id | null): void;
  /** Returns the tree to the view before the last new focus, if any. */
  back(): void;
  toggleUnion(id: Id): void;
  toggleMarriages(id: Id): void;
  toggleAncestors(id: Id): void;
  /**
   * Sets which unions, marriages and ancestors are toggled, keeping the
   * focus. Without `toggledAncestors`, those stay as they are.
   */
  showBranches(
    toggledUnions: Id[],
    toggledMarriages: Id[],
    toggledAncestors?: Id[],
  ): void;
  togglePanel(name: "timeline" | "map"): void;
  setPanel(name: "timeline" | "map", open: boolean): void;
  setPanelWidth(width: number): void;
  setMapHeight(height: number): void;
  setLocale(l: Locale): void;
  setTimeWindow(w: [number, number] | null): void;
  setHover(h: Partial<Hover>): void;
  revealEvent(id: Id): void;
  centerOn(id: Id): void;
};

const toggle = (ids: Id[], id: Id): Id[] =>
  ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];

export const useExplorer = create<ExplorerState>()(
  persist(
    (set) => ({
      locale: LANG,
      panels: { timeline: true, map: true },
      panelWidth: DEFAULT_WIDTH,
      mapHeight: DEFAULT_MAP_HEIGHT,
      focusId: null,
      selection: { mode: "path", ids: [] },
      timeWindow: null,
      toggledUnions: [],
      toggledMarriages: [],
      toggledAncestors: [],
      focusHistory: [],
      hover: { event: null, places: [], from: null },
      reveal: null,
      center: null,
      select: (id, additive) =>
        set((s) => {
          if (!additive) return { selection: { mode: "path", ids: [id] } };
          const ids = s.selection.ids.includes(id)
            ? s.selection.ids.filter((x) => x !== id)
            : [...s.selection.ids, id];
          return {
            selection: ids.length
              ? { mode: "manual", ids }
              : { mode: "path", ids },
          };
        }),
      selectMany: (more) =>
        set((s) => {
          if (more.length === 0) return {};
          const ids = [...new Set([...s.selection.ids, ...more])];
          return { selection: { mode: "manual", ids } };
        }),
      clearSelection: () => set({ selection: { mode: "path", ids: [] } }),
      // A new focus is a new tree: whatever was expanded belonged to the old
      // one. The old view goes on the history, for back.
      setFocus: (focusId) =>
        set((s) =>
          focusId === s.focusId
            ? {}
            : {
                focusId,
                toggledUnions: [],
                toggledMarriages: [],
                toggledAncestors: [],
                focusHistory: [
                  ...s.focusHistory,
                  {
                    focusId: s.focusId,
                    toggledUnions: s.toggledUnions,
                    toggledMarriages: s.toggledMarriages,
                    toggledAncestors: s.toggledAncestors,
                  },
                ].slice(-HISTORY),
              },
        ),
      back: () =>
        set((s) => {
          const last = s.focusHistory.at(-1);
          if (!last) return {};
          return { ...last, focusHistory: s.focusHistory.slice(0, -1) };
        }),
      toggleUnion: (id) =>
        set((s) => ({ toggledUnions: toggle(s.toggledUnions, id) })),
      toggleMarriages: (id) =>
        set((s) => ({ toggledMarriages: toggle(s.toggledMarriages, id) })),
      toggleAncestors: (id) =>
        set((s) => ({ toggledAncestors: toggle(s.toggledAncestors, id) })),
      showBranches: (toggledUnions, toggledMarriages, toggledAncestors) =>
        set(
          toggledAncestors
            ? { toggledUnions, toggledMarriages, toggledAncestors }
            : { toggledUnions, toggledMarriages },
        ),
      togglePanel: (name) =>
        set((s) => ({ panels: { ...s.panels, [name]: !s.panels[name] } })),
      setPanel: (name, open) =>
        set((s) => ({ panels: { ...s.panels, [name]: open } })),
      setPanelWidth: (panelWidth) => set({ panelWidth }),
      setMapHeight: (mapHeight) => set({ mapHeight }),
      setLocale: (locale) => set({ locale }),
      setTimeWindow: (timeWindow) => set({ timeWindow }),
      setHover: (h) => set((s) => ({ hover: { ...s.hover, ...h } })),
      revealEvent: (event) =>
        set((s) => ({ reveal: { event, n: (s.reveal?.n ?? 0) + 1 } })),
      centerOn: (id) =>
        set((s) => ({ center: { id, n: (s.center?.n ?? 0) + 1 } })),
    }),
    {
      name: "gentree-explorer",
      version: 2,
      migrate: (persisted) =>
        migrateExplorer(persisted) as unknown as ExplorerState,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        locale: s.locale,
        panels: s.panels,
        panelWidth: s.panelWidth,
        mapHeight: s.mapHeight,
      }),
    },
  ),
);

/**
 * Brings saved settings up to date. v1 dropped `orientation`; v2 keeps one
 * panel, whose width is the timeline's, with the map inside it.
 */
export function migrateExplorer(persisted: unknown): Record<string, unknown> {
  const old = { ...(persisted as Record<string, unknown>) };
  delete old.orientation;
  const widths = old.panelWidths as { timeline?: unknown } | undefined;
  if (typeof widths?.timeline === "number") old.panelWidth = widths.timeline;
  delete old.panelWidths;
  return old;
}

/** The people the timeline and map show. */
export function activePeople(
  s: Pick<ExplorerState, "selection">,
  data: FamilyData,
  idx: FamilyIndexes,
): Id[] {
  const { mode, ids } = s.selection;
  if (ids.length === 0) return [];
  if (mode === "manual") return ids;
  return pathToRoot(data, idx, ids[0]);
}
