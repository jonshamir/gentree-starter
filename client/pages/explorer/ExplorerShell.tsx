import { useState, type CSSProperties } from "react";
import { ArrowLeftIcon } from "@phosphor-icons/react/dist/csr/ArrowLeft";
import { ClockCounterClockwiseIcon } from "@phosphor-icons/react/dist/csr/ClockCounterClockwise";
import { HouseIcon } from "@phosphor-icons/react/dist/csr/House";
import { MapTrifoldIcon } from "@phosphor-icons/react/dist/csr/MapTrifold";
import { Button, IconButton } from "@/components";
import { ColorModeToggle } from "@/features/color-mode/ColorModeToggle";
import {
  DEFAULT_MAP_HEIGHT,
  DEFAULT_WIDTH,
  fitWidth,
  maxWidth,
} from "@/features/explorer/panelWidths";
import { useExplorer } from "@/features/explorer/store";
import { surname } from "@/features/family/surname";
import { MapView } from "@/features/map/MapView";
import { PersonSearch } from "@/features/search/PersonSearch";
import { Timeline, TimelineEmpty } from "@/features/timeline/Timeline";
import { TreeView } from "@/features/tree/TreeView";
import type { FamilyIndexes } from "@shared/family/indexes";
import type { FamilyData, Id } from "@shared/family/types";
import { BottomSheet } from "./BottomSheet";
import styles from "./ExplorerPage.module.css";
import { SheetHeading } from "./SheetHeading";
import { SidePanel } from "./SidePanel";
import { STRINGS } from "./strings";
import { useMediaQuery } from "./useMediaQuery";
import { useWindowWidth } from "./useWindowWidth";

/** Matches the breakpoint in ExplorerPage.module.css. */
const NARROW = "(max-width: 719px)";

/**
 * The explorer itself: the tree as the page, a slim row of controls over it,
 * and the timeline with the map below it in a panel at its side (a bottom
 * sheet on phones).
 * Takes the data as props, so it can be drawn without a login (see
 * DevExplorerPage).
 */
export function ExplorerShell({
  data,
  indexes,
  mediaUrls,
}: {
  data: FamilyData;
  indexes: FamilyIndexes;
  mediaUrls?: Readonly<Record<Id, string>>;
}) {
  const locale = useExplorer((s) => s.locale);
  const setLocale = useExplorer((s) => s.setLocale);
  const panels = useExplorer((s) => s.panels);
  const setPanel = useExplorer((s) => s.setPanel);
  const panelWidth = useExplorer((s) => s.panelWidth);
  const setPanelWidth = useExplorer((s) => s.setPanelWidth);
  const mapHeight = useExplorer((s) => s.mapHeight);
  const setMapHeight = useExplorer((s) => s.setMapHeight);
  const selection = useExplorer((s) => s.selection);
  const focusId = useExplorer((s) => s.focusId);
  const setFocus = useExplorer((s) => s.setFocus);
  const canGoBack = useExplorer((s) => s.focusHistory.length > 0);
  const back = useExplorer((s) => s.back);
  const narrow = useMediaQuery(NARROW);
  // How far up the phone's sheet reaches: the tree centres above it.
  const [sheetCover, setSheetCover] = useState(0);
  // How many people the tree draws, for the title.
  const [peopleShown, setPeopleShown] = useState(0);
  const viewport = useWindowWidth();
  // The width set, shrunk if the window is too narrow for it and the tree.
  const shownWidth = fitWidth(panelWidth, viewport);

  const t = STRINGS[locale];
  // The title: the surname of the person the tree is centred on, and how
  // many people it shows. An unknown focus (a stale link) is the root, as
  // in the tree.
  const focused =
    data.people[
      focusId !== null && Object.hasOwn(data.people, focusId)
        ? focusId
        : data.meta.root_person
    ];
  const family = focused ? surname(focused, locale) : null;
  // The timeline and the map are one person's: the one selected last. With
  // nobody selected, both are empty.
  const last = selection.ids.at(-1);
  const timelinePerson =
    last && Object.hasOwn(data.people, last) ? last : data.meta.root_person;
  // Nobody selected: the timeline says how to choose someone.
  const timeline =
    selection.ids.length === 0 ? (
      <TimelineEmpty
        locale={locale}
        note={data.meta.demo ? t.demoNote : undefined}
      />
    ) : (
      <Timeline
        data={data}
        indexes={indexes}
        personId={timelinePerson}
        locale={locale}
        mediaUrls={mediaUrls}
      />
    );
  // The phone sheet's heading: the selected person, if anyone is.
  const shown = selection.ids.length ? data.people[timelinePerson] : undefined;
  const sheetHeading = shown ? (
    <SheetHeading
      key={shown.id}
      person={shown}
      portrait={shown.portrait ? mediaUrls?.[shown.portrait] : undefined}
      locale={locale}
    />
  ) : null;
  const map = (
    <MapView
      data={data}
      personId={selection.ids.length === 0 ? null : timelinePerson}
      locale={locale}
    />
  );
  // Re-centred on someone other than the root: home goes back to the start.
  const away = focusId !== null && focusId !== data.meta.root_person;

  return (
    <div
      className={styles.shell}
      style={{ "--panel-width": `${shownWidth}px` } as CSSProperties}
    >
      {narrow ? null : (
        <SidePanel
          title={t.timeline}
          open={panels.timeline}
          onOpenChange={(o) => setPanel("timeline", o)}
          width={shownWidth}
          maxWidth={maxWidth(viewport)}
          onResize={setPanelWidth}
          onResetWidth={() => {
            setPanelWidth(DEFAULT_WIDTH);
            setPanel("timeline", true);
          }}
          edgeLabel={t.timelineWidth}
          foot={{
            title: t.map,
            open: panels.map,
            onOpenChange: (o) => setPanel("map", o),
            height: mapHeight,
            onResize: setMapHeight,
            onResetHeight: () => {
              setMapHeight(DEFAULT_MAP_HEIGHT);
              setPanel("map", true);
            },
            edgeLabel: t.mapHeight,
            children: map,
          }}
        >
          {timeline}
        </SidePanel>
      )}

      <main className={styles.main}>
        <header className={styles.bar}>
          <div className={styles.start}>
            {canGoBack ? (
              <IconButton label={t.back} onClick={back}>
                {/* Left in both languages, like the bar it sits in. */}
                <ArrowLeftIcon size={20} />
              </IconButton>
            ) : null}
            {away ? (
              <IconButton label={t.home} onClick={() => setFocus(null)}>
                <HouseIcon size={20} />
              </IconButton>
            ) : null}
            <h1 className={styles.title} dir={locale === "he" ? "rtl" : "ltr"}>
              <b
                lang={
                  locale === "he" && focused?.name.he === null
                    ? "en"
                    : undefined
                }
              >
                {family ? t.family(family) : t.noSurname}
              </b>
              {peopleShown > 0 ? (
                <span className={styles.count}> ({t.people(peopleShown)})</span>
              ) : null}
            </h1>
            {data.meta.demo ? (
              <span className={styles.demo} title={t.demoNote}>
                {t.demo}
              </span>
            ) : null}
          </div>
          <div className={styles.controls}>
            <PersonSearch data={data} locale={locale} mediaUrls={mediaUrls} />
            <Button
              variant="ghost"
              size="sm"
              // Read out as the language it switches to.
              aria-label={t.otherLanguage}
              lang={t.otherLocale}
              className={styles.languageToggle}
              onClick={() => setLocale(t.otherLocale)}
            >
              {t.otherLanguageShort}
            </Button>
            <ColorModeToggle />
          </div>
        </header>
        <TreeView
          data={data}
          indexes={indexes}
          mediaUrls={mediaUrls}
          cover={narrow ? sheetCover : 0}
          onPeopleShown={setPeopleShown}
        />
      </main>

      {narrow ? (
        <BottomSheet
          label={t.panels}
          closeLabel={t.closePanels}
          heading={sheetHeading}
          onCover={setSheetCover}
          tabs={[
            {
              value: "timeline",
              label: t.timeline,
              icon: <ClockCounterClockwiseIcon size={18} />,
              content: timeline,
            },
            {
              value: "map",
              label: t.map,
              icon: <MapTrifoldIcon size={18} />,
              content: map,
            },
          ]}
        />
      ) : null}
    </div>
  );
}
