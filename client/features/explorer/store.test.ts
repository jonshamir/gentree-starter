import { beforeEach, describe, expect, it, vi } from "vitest";

// The store persists to localStorage, which Node does not have.
const memory = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
  clear: () => memory.clear(),
  key: () => null,
  length: 0,
});

const { fixture } = await import("@shared/family/fixture");
const { buildIndexes, pathToRoot } = await import("@shared/family/indexes");
const { useExplorer, activePeople, litByMap, migrateExplorer } =
  await import("./store");

const initial = useExplorer.getState();

describe("explorer store", () => {
  beforeEach(() => {
    useExplorer.setState(initial, true);
  });

  it("a plain select replaces the selection with path mode", () => {
    useExplorer.getState().select("dad", true);
    useExplorer.getState().select("mum", false);
    expect(useExplorer.getState().selection).toEqual({
      mode: "path",
      ids: ["mum"],
    });
  });

  it("an additive select toggles in manual mode", () => {
    const { select } = useExplorer.getState();
    select("dad", false);
    select("mum", true);
    expect(useExplorer.getState().selection).toEqual({
      mode: "manual",
      ids: ["dad", "mum"],
    });
    select("dad", true);
    select("mum", true);
    expect(useExplorer.getState().selection).toEqual({
      mode: "path",
      ids: [],
    });
  });

  it("activePeople in path mode equals pathToRoot", () => {
    useExplorer.getState().select("dad", false);
    const idx = buildIndexes(fixture);
    expect(activePeople(useExplorer.getState(), fixture, idx)).toEqual(
      pathToRoot(fixture, idx, "dad"),
    );
  });

  it("activePeople in manual mode returns the ids", () => {
    const { select } = useExplorer.getState();
    select("dad", true);
    select("mum", true);
    const idx = buildIndexes(fixture);
    expect(activePeople(useExplorer.getState(), fixture, idx)).toEqual([
      "dad",
      "mum",
    ]);
  });

  it("toggles panels and sets locale", () => {
    useExplorer.getState().togglePanel("map");
    useExplorer.getState().setLocale("en");
    expect(useExplorer.getState().panels).toEqual({
      timeline: true,
      map: false,
    });
    expect(useExplorer.getState().locale).toBe("en");
  });

  it("keeps the panel's width and the map's height when they close", () => {
    useExplorer.getState().setPanelWidth(400);
    useExplorer.getState().setMapHeight(300);
    useExplorer.getState().togglePanel("map");
    useExplorer.getState().togglePanel("timeline");
    expect(useExplorer.getState()).toMatchObject({
      panelWidth: 400,
      mapHeight: 300,
    });
    expect(JSON.parse(memory.get("gentree-explorer")!).state).toMatchObject({
      panelWidth: 400,
      mapHeight: 300,
      panels: { timeline: false, map: false },
    });
  });

  it("opens and closes a panel", () => {
    useExplorer.getState().setPanel("map", false);
    useExplorer.getState().setPanel("map", false);
    expect(useExplorer.getState().panels.map).toBe(false);
    useExplorer.getState().setPanel("map", true);
    expect(useExplorer.getState().panels.map).toBe(true);
  });

  it("takes an old saved timeline width as the panel's", () => {
    expect(
      migrateExplorer({
        orientation: "down",
        panelWidths: { timeline: 400, map: 352 },
        locale: "en",
      }),
    ).toEqual({ panelWidth: 400, locale: "en" });
    expect(migrateExplorer({ locale: "he" })).toEqual({ locale: "he" });
  });

  it("toggleUnion adds and removes an id", () => {
    const { toggleUnion } = useExplorer.getState();
    toggleUnion("f1");
    toggleUnion("f2");
    expect(useExplorer.getState().toggledUnions).toEqual(["f1", "f2"]);
    toggleUnion("f1");
    expect(useExplorer.getState().toggledUnions).toEqual(["f2"]);
  });

  it("toggleMarriages adds and removes an id", () => {
    const { toggleMarriages } = useExplorer.getState();
    toggleMarriages("dad");
    expect(useExplorer.getState().toggledMarriages).toEqual(["dad"]);
    toggleMarriages("dad");
    expect(useExplorer.getState().toggledMarriages).toEqual([]);
  });

  it("toggleAncestors adds and removes an id", () => {
    const { toggleAncestors } = useExplorer.getState();
    toggleAncestors("w");
    toggleAncestors("dad");
    expect(useExplorer.getState().toggledAncestors).toEqual(["w", "dad"]);
    toggleAncestors("w");
    expect(useExplorer.getState().toggledAncestors).toEqual(["dad"]);
  });

  it("setFocus clears toggledAncestors and back restores them", () => {
    const { toggleAncestors, setFocus, back } = useExplorer.getState();
    toggleAncestors("w");
    setFocus("x");
    expect(useExplorer.getState().toggledAncestors).toEqual([]);
    back();
    expect(useExplorer.getState().toggledAncestors).toEqual(["w"]);
  });

  it("showBranches sets toggledAncestors and keeps them when omitted", () => {
    const { showBranches, toggleAncestors } = useExplorer.getState();
    toggleAncestors("w");
    showBranches(["u1"], []);
    expect(useExplorer.getState().toggledAncestors).toEqual(["w"]);
    showBranches(["u1"], [], ["dad"]);
    expect(useExplorer.getState().toggledAncestors).toEqual(["dad"]);
  });

  it("setFocus clears the open unions and marriages", () => {
    const { toggleUnion, toggleMarriages, setFocus } = useExplorer.getState();
    toggleUnion("f1");
    toggleMarriages("dad");
    setFocus("mum");
    const s = useExplorer.getState();
    expect(s.focusId).toBe("mum");
    expect(s.toggledUnions).toEqual([]);
    expect(s.toggledMarriages).toEqual([]);
  });

  it("back returns to the view before each new focus", () => {
    const { toggleUnion, setFocus, back } = useExplorer.getState();
    toggleUnion("f1");
    setFocus("mum");
    setFocus(null);
    expect(useExplorer.getState().focusHistory).toHaveLength(2);
    back();
    expect(useExplorer.getState().focusId).toBe("mum");
    back();
    const s = useExplorer.getState();
    expect(s.focusId).toBe(null);
    expect(s.toggledUnions).toEqual(["f1"]);
    expect(s.focusHistory).toEqual([]);
    back(); // nothing left: no change
    expect(useExplorer.getState().focusId).toBe(null);
  });

  it("a focus on the person already in focus leaves no history", () => {
    const { setFocus } = useExplorer.getState();
    setFocus("mum");
    setFocus("mum");
    expect(useExplorer.getState().focusHistory).toHaveLength(1);
  });

  it("selectMany into an empty selection is manual mode with those ids", () => {
    useExplorer.getState().selectMany(["dad", "mum"]);
    expect(useExplorer.getState().selection).toEqual({
      mode: "manual",
      ids: ["dad", "mum"],
    });
  });

  it("selectMany with overlapping ids adds no duplicates", () => {
    const { select, selectMany } = useExplorer.getState();
    select("dad", false);
    selectMany(["mum", "dad", "mum"]);
    expect(useExplorer.getState().selection).toEqual({
      mode: "manual",
      ids: ["dad", "mum"],
    });
  });

  it("selectMany with no ids leaves the selection alone", () => {
    const { select, selectMany } = useExplorer.getState();
    select("dad", false);
    selectMany([]);
    expect(useExplorer.getState().selection).toEqual({
      mode: "path",
      ids: ["dad"],
    });
  });

  it("merges hover updates and counts reveal requests", () => {
    const { setHover, revealEvent } = useExplorer.getState();
    setHover({ event: "e_birth" });
    setHover({ places: ["haifa"] });
    expect(useExplorer.getState().hover).toEqual({
      event: "e_birth",
      places: ["haifa"],
      from: null,
    });
    revealEvent("e_birth");
    revealEvent("e_birth");
    expect(useExplorer.getState().reveal).toEqual({ event: "e_birth", n: 2 });
  });

  it("lights a place's events only when the map is hovered", () => {
    const hover = (from: "map" | "timeline" | null) => ({
      event: null,
      places: ["haifa"],
      from,
    });
    expect(litByMap(hover("map"), "haifa")).toBe(true);
    expect(litByMap(hover("map"), "acre")).toBe(false);
    expect(litByMap(hover("map"), null)).toBe(false);
    // A timeline row's own place lights the map, not its sibling rows.
    expect(litByMap(hover("timeline"), "haifa")).toBe(false);
    expect(litByMap(hover(null), "haifa")).toBe(false);
  });

  it("counts requests to centre the tree on someone", () => {
    const { centerOn } = useExplorer.getState();
    centerOn("dad");
    centerOn("mum");
    expect(useExplorer.getState().center).toEqual({ id: "mum", n: 2 });
  });

  it("opens branches to show someone, without moving the focus", () => {
    const { setFocus, showBranches } = useExplorer.getState();
    setFocus("dad");
    showBranches(["u1", "u2"], ["mum"]);
    const s = useExplorer.getState();
    expect(s.focusId).toBe("dad");
    expect(s.toggledUnions).toEqual(["u1", "u2"]);
    expect(s.toggledMarriages).toEqual(["mum"]);
  });
});
