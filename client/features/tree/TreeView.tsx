import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useExplorer } from "@/features/explorer/store";
import { personName } from "@/features/family/text";
import type { FamilyIndexes } from "@shared/family/indexes";
import type { FamilyData, Id } from "@shared/family/types";
import { birthPlace, firstName } from "./cardText";
import { pathConnectors, type Connector } from "./connectors";
import { Edges } from "./Edges";
import { lineageOf } from "./graph";
import { intentsFrom, togglesFrom, withChildrenOf } from "./intents";
import { keysInRect } from "./lasso";
import {
  TREE_ORIENTATION,
  ancestorSide,
  childrenSide,
  markerSide,
  metricsFor,
} from "./orient";
import { PersonNode } from "./PersonNode";
import type { PersonItem } from "./layout";
import { revealNearest } from "./reveal";
import { useTreePhotos } from "./photoStore";
import type { Box } from "./spatialNav";
import { STRINGS, yearRange } from "./strings";
import styles from "./Tree.module.css";
import { UnionNode } from "./UnionNode";
import { useTreeKeyboard } from "./useTreeKeyboard";
import { useTreeModel } from "./useTreeModel";
import { useTreeScene } from "./useTreeScene";
import { useViewportGestures } from "./useViewportGestures";
import { UNIT_SCALE } from "./camera";
import { ZoomControls } from "./ZoomControls";
import { PHOTO_LEVEL } from "./zoomLevels";

/** Whether a card has closed marriages the tree can open beside it. */
const marriagesOpenHere = (it: PersonItem) => it.more > 0 && !it.moreOpen;

/**
 * The family tree: the layout drawn as cards on a pannable, zoomable canvas.
 * Positions never pass through React; the scene animates them on the DOM.
 */
export function TreeView({
  data,
  indexes,
  mediaUrls,
  cover = 0,
  onPeopleShown,
}: {
  data: FamilyData;
  indexes: FamilyIndexes;
  /** Media id to URL; without it, no card has a portrait. */
  mediaUrls?: Readonly<Record<Id, string>>;
  /** How far up from the window's bottom the phone's sheet reaches, in px:
      the tree centres in what is left above it. */
  cover?: number;
  /** Hears how many people the tree draws, whenever that changes. */
  onPeopleShown?: (n: number) => void;
}) {
  const locale = useExplorer((s) => s.locale);
  const orientation = TREE_ORIENTATION;
  const selection = useExplorer((s) => s.selection);
  const select = useExplorer((s) => s.select);
  const selectMany = useExplorer((s) => s.selectMany);
  const clearSelection = useExplorer((s) => s.clearSelection);
  const setFocus = useExplorer((s) => s.setFocus);
  const toggleUnion = useExplorer((s) => s.toggleUnion);
  const toggleMarriages = useExplorer((s) => s.toggleMarriages);
  const toggleAncestors = useExplorer((s) => s.toggleAncestors);
  const hoverEvent = useExplorer((s) => s.hover.event);
  const center = useExplorer((s) => s.center);
  const showBranches = useExplorer((s) => s.showBranches);
  const t = STRINGS[locale];
  // The people in the event under the pointer in the timeline or the map.
  const hovered = useMemo(
    () =>
      new Set<Id>(
        hoverEvent
          ? (data.events[hoverEvent]?.participants.map((p) => p.person) ?? [])
          : [],
      ),
    [data, hoverEvent],
  );

  const {
    graph,
    focus,
    focusKey,
    intents,
    byKey,
    targets,
    connectors,
    selected,
    peopleShown,
  } = useTreeModel(data, indexes);
  useEffect(() => onPeopleShown?.(peopleShown), [peopleShown, onPeopleShown]);

  // --- the lens: a hovered or selected card fades all outside its line ---
  // The line is the person, their ancestors and their descendants; the
  // lines between them stay clear too. Hovering wins over the selection.
  // A selection made by hand (shift-click, lasso) has no lens: only the
  // people picked stay clear.
  const [lensId, setLensId] = useState<Id | null>(null);
  const lensTimer = useRef<number | undefined>(undefined);
  const onHover = useCallback((id: Id | null) => {
    window.clearTimeout(lensTimer.current);
    // Leaving waits a moment, so crossing the gap from one card to the next
    // doesn't flash the whole tree back in between.
    if (id === null)
      lensTimer.current = window.setTimeout(() => setLensId(null), 80);
    else setLensId(id);
  }, []);
  useEffect(() => () => window.clearTimeout(lensTimer.current), []);
  const lensOf =
    lensId ??
    (selection.mode === "path" && selection.ids.length === 1
      ? selection.ids[0]!
      : null);
  const lens = useMemo(
    () =>
      lensOf !== null && Object.hasOwn(graph.people, lensOf)
        ? lineageOf(graph, lensOf)
        : null,
    [graph, lensOf],
  );
  const lensEdges = useMemo(
    () => (lens ? pathConnectors(connectors, byKey, lens) : null),
    [lens, connectors, byKey],
  );
  // A marriage stays clear when one of its lines does.
  const lensUnions = useMemo(
    () =>
      lensEdges
        ? new Set([...lensEdges].map((k) => k.slice(0, k.indexOf(">"))))
        : null,
    [lensEdges],
  );

  // --- the scene ---
  const {
    canvasRef,
    worldRef,
    sceneRef,
    liveRef,
    viewportRef,
    setCover,
    shown,
    registerNode,
    registerEdge,
    onScreen,
    nodeEl,
    level,
    onLevel,
    zoomLabelRef,
  } = useTreeScene();

  useLayoutEffect(() => setCover(cover), [cover, setCover]);

  // Portraits load the first time the closest level is reached.
  const showPhotos = useTreePhotos((s) => s.show);
  useEffect(() => {
    if (level() === PHOTO_LEVEL) showPhotos();
    return onLevel((l) => {
      if (l === PHOTO_LEVEL) showPhotos();
    });
  }, [level, onLevel, showPhotos]);

  // --- the lasso: the real cards whose centres it takes in ---
  const lassoRef = useRef<HTMLDivElement | null>(null);
  const onLasso = useCallback(
    (rect: Box) => {
      const live = liveRef.current?.byKey;
      if (!live) return;
      const card = (k: string) => {
        const it = live.get(k);
        return it?.kind === "person" && !it.ghost;
      };
      const ids = keysInRect(rect, onScreen(card)).map((k) => live.get(k)!.id);
      selectMany(ids);
    },
    [liveRef, onScreen, selectMany],
  );
  const { consumeClick } = useViewportGestures(canvasRef, sceneRef, {
    overlayRef: lassoRef,
    onEnd: onLasso,
  });
  const keyboard = useTreeKeyboard({
    byKey,
    selectedIds: selection.ids,
    focusKey,
    sceneRef,
    viewportRef,
    onScreen,
    nodeEl,
    level,
    orientation,
  });
  const { focusNode } = keyboard;

  /** The key the user last touched: the world rearranges around it. */
  const anchorRef = useRef<string | null>(null);
  const pendingFit = useRef<"instant" | "animate" | null>(null);
  const seen = useRef<{
    scene: unknown;
    data: FamilyData;
    focus: Id;
    orientation: string;
    locale: string;
  } | null>(null);

  useLayoutEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const prev = seen.current;
    if (!prev || prev.scene !== scene || prev.data !== data)
      pendingFit.current = "instant";
    else if (prev.focus !== focus) {
      // A re-root from anywhere (a card, or later a panel or search).
      anchorRef.current = focusKey;
      pendingFit.current = "animate";
    } else if (prev.orientation !== orientation || prev.locale !== locale)
      anchorRef.current = focusKey;
    seen.current = { scene, data, focus, orientation, locale };

    liveRef.current = { byKey, connectors, orientation };
    scene.setTargets(targets, anchorRef.current);
    if (pendingFit.current) {
      scene.fit(focusKey, pendingFit.current === "animate");
      pendingFit.current = null;
    }
  }, [
    sceneRef,
    liveRef,
    data,
    orientation,
    locale,
    focus,
    focusKey,
    byKey,
    connectors,
    targets,
  ]);

  // --- intents. Stable, so the memoised cards keep their props. ---
  const onSelect = useCallback(
    (id: Id, additive: boolean) => select(id, additive),
    [select],
  );
  const onReroot = useCallback(
    (id: Id) => {
      anchorRef.current = `p:${id}`;
      pendingFit.current = "animate";
      // The re-centre button goes away with the re-root: keep keyboard
      // focus in the tree, on the card itself.
      const canvas = canvasRef.current;
      if (canvas?.contains(document.activeElement)) focusNode(`p:${id}`);
      setFocus(id);
    },
    [setFocus, canvasRef, focusNode],
  );
  // A request from a name in the timeline: bring that person to the middle,
  // at the same zoom, keeping the focus. Someone hidden is first shown by
  // opening the branches down to them; someone the tree can't draw from this
  // focus (a spouse's parents) is stood in for by the nearest relative it
  // can. From 0, like the timeline's reveal, so a request made while the
  // tree was not mounted still counts.
  const centered = useRef(0);
  const pendingCenter = useRef<Id | null>(null);
  useEffect(() => {
    if (!center || center.n === centered.current) return;
    centered.current = center.n;
    pendingCenter.current = null;
    if (byKey.has(`p:${center.id}`)) {
      sceneRef.current?.centerOn(`p:${center.id}`, true);
      return;
    }
    const next = revealNearest(
      graph,
      intents,
      metricsFor(orientation),
      center.id,
    );
    if (!next) return;
    if (byKey.has(`p:${next.id}`)) {
      sceneRef.current?.centerOn(`p:${next.id}`, true);
      return;
    }
    pendingCenter.current = next.id;
    const to = togglesFrom(graph, next.intents);
    showBranches(to.toggledUnions, to.toggledMarriages, to.toggledAncestors);
  }, [center, byKey, graph, intents, orientation, sceneRef, showBranches]);
  // Once the opened branches are drawn, centre on them.
  useEffect(() => {
    const id = pendingCenter.current;
    if (id === null || !byKey.has(`p:${id}`)) return;
    pendingCenter.current = null;
    sceneRef.current?.centerOn(`p:${id}`, true);
  }, [byKey, sceneRef]);

  const onToggleUnion = useCallback(
    (key: string, id: Id) => {
      anchorRef.current = key;
      toggleUnion(id);
    },
    [toggleUnion],
  );
  const onToggleMarriages = useCallback(
    (key: string, id: Id) => {
      anchorRef.current = key;
      toggleMarriages(id);
    },
    [toggleMarriages],
  );
  const onToggleAncestors = useCallback(
    (key: string, id: Id) => {
      anchorRef.current = key;
      toggleAncestors(id);
    },
    [toggleAncestors],
  );
  // Children no drawn marriage has a badge for. A person whose marriages open
  // here opens them all; for a spouse, whose other marriages can't be drawn
  // beside them, the tree re-centres on them, which shows the children.
  const onShowKids = useCallback(
    (key: string, id: Id) => {
      const it = liveRef.current?.byKey.get(key);
      if (it?.kind !== "person" || !marriagesOpenHere(it)) {
        onReroot(id);
        return;
      }
      anchorRef.current = key;
      const now = intentsFrom(graph, focus, useExplorer.getState());
      const to = togglesFrom(graph, withChildrenOf(graph, now, id));
      showBranches(to.toggledUnions, to.toggledMarriages, to.toggledAncestors);
    },
    [graph, focus, liveRef, onReroot, showBranches],
  );
  const zoom = (factor: number) => {
    const { w, h } = viewportRef.current;
    sceneRef.current?.zoomAt({ x: w / 2, y: h / 2 }, factor);
  };
  const zoomReset = () => {
    const s = sceneRef.current?.cameraTarget().scale;
    if (s) zoom(UNIT_SCALE / s);
  };

  // --- what is on screen: current items, then the ones still leaving ---
  const edges = useMemo(() => {
    const out: Connector[] = [];
    for (const c of connectors)
      if (shown.items.has(c.from) && shown.items.has(c.to)) out.push(c);
    for (const c of shown.connectors.values())
      if (!byKey.has(c.from) || !byKey.has(c.to)) out.push(c);
    return out;
  }, [connectors, shown, byKey]);

  const hasSelection = selection.ids.length > 0;

  return (
    <div className={styles.tree}>
      <section
        ref={canvasRef}
        className={styles.canvas}
        dir="ltr"
        data-locale={locale}
        aria-label={t.tree}
        onKeyDown={keyboard.onKeyDown}
        onFocus={keyboard.onFocus}
        onClickCapture={(e) => {
          // Pointer clicks only (detail > 0): a keyboard Enter or Space is
          // never the click that ends a drag.
          if (e.detail > 0 && consumeClick()) {
            e.stopPropagation();
            e.preventDefault();
          }
        }}
        onClick={(e) => {
          if (!(e.target as Element).closest("button")) clearSelection();
        }}
        onPointerLeave={() => onHover(null)}
      >
        <div ref={worldRef} className={styles.world}>
          <Edges
            connectors={edges}
            related={lensEdges}
            register={registerEdge}
          />
          {[...shown.items.keys()].map((key) => {
            const it = byKey.get(key) ?? shown.items.get(key);
            if (!it) return null;
            const exiting = !byKey.has(key);
            if (it.kind === "union")
              return (
                <UnionNode
                  key={key}
                  nodeKey={key}
                  id={it.id}
                  count={it.count}
                  open={it.open}
                  ghost={it.ghost}
                  exiting={exiting}
                  label={it.open ? t.hideChildren : t.showChildren(it.count)}
                  faded={lensUnions !== null && !lensUnions.has(key)}
                  tabbable={key === keyboard.tabStop}
                  register={registerNode}
                  onToggle={onToggleUnion}
                />
              );
            const person = data.people[it.id];
            if (!person) return null;
            const name = personName(person, locale);
            const first = firstName(person, locale);
            const place = birthPlace(data, person, locale);
            const isSelected = selected.has(it.id);
            return (
              <PersonNode
                key={key}
                nodeKey={key}
                id={it.id}
                name={name.text}
                fallback={name.fallback}
                firstName={first.text}
                firstNameFallback={first.fallback}
                years={yearRange(
                  person.lifespan.birth_year,
                  person.lifespan.death_year,
                )}
                place={place?.text ?? null}
                placeFallback={place?.fallback ?? false}
                photo={
                  (person.portrait && mediaUrls?.[person.portrait]) || null
                }
                label={it.ghost ? t.ghost(name.text) : name.text}
                ghost={it.ghost}
                exiting={exiting}
                selected={isSelected}
                focus={!it.ghost && it.id === focus}
                dimmed={lens ? !lens.has(it.id) : hasSelection && !isSelected}
                hovered={hovered.has(it.id)}
                tabbable={key === keyboard.tabStop}
                more={it.more}
                moreOpen={it.moreOpen}
                markerSide={markerSide(it.dir, orientation, locale)}
                markerLabel={t.otherMarriages}
                ancestors={it.ancestors}
                ancestorsOpen={it.ancestorsOpen}
                ancestorsSide={ancestorSide(orientation, locale)}
                ancestorsLabel={
                  it.ancestorsOpen ? t.hideAncestors : t.showAncestors
                }
                hiddenKids={it.hiddenKids}
                kidsOpenHere={marriagesOpenHere(it)}
                kidsSide={childrenSide(orientation, locale)}
                kidsLabel={(marriagesOpenHere(it)
                  ? t.showChildren
                  : t.recenterChildren)(it.hiddenKids)}
                recenter={
                  !it.ghost &&
                  it.id !== focus &&
                  selection.ids.length === 1 &&
                  isSelected
                }
                recenterLabel={t.recenter}
                register={registerNode}
                onSelect={onSelect}
                onReroot={onReroot}
                onToggleMarriages={onToggleMarriages}
                onToggleAncestors={onToggleAncestors}
                onShowKids={onShowKids}
                onHover={onHover}
              />
            );
          })}
        </div>
        <div ref={lassoRef} className={styles.lasso} />
      </section>

      <ZoomControls
        t={t}
        zoom={zoom}
        reset={zoomReset}
        fit={() => sceneRef.current?.fit(focusKey, true)}
        labelRef={zoomLabelRef}
      />
    </div>
  );
}
