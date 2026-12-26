import { CrosshairIcon } from "@phosphor-icons/react/dist/csr/Crosshair";
import { UserIcon } from "@phosphor-icons/react/dist/csr/User";
import { memo, useCallback, useId, useState } from "react";
import { cx } from "@/lib/cx";
import type { Id } from "@shared/family/types";
import { useTreePhotos } from "./photoStore";
import { RingsIcon } from "./icons";
import styles from "./Tree.module.css";

export type RegisterNode = (key: string, el: HTMLElement | null) => void;

type PersonNodeProps = {
  nodeKey: string;
  id: Id;
  name: string;
  /** Hebrew was wanted but only the English name is known. */
  fallback: boolean;
  /** What the smallest card shows; `firstNameFallback` as `fallback`. */
  firstName: string;
  firstNameFallback: boolean;
  years: string;
  /** Where the person was born, or null if unknown; `placeFallback` as `fallback`. */
  place: string | null;
  placeFallback: boolean;
  /** The portrait's URL, or null if there is none. From PHOTO_LEVEL; else a placeholder. */
  photo: string | null;
  /** The accessible name: the name, or for a ghost, that it is shown elsewhere too. */
  label: string;
  ghost: boolean;
  exiting: boolean;
  selected: boolean;
  focus: boolean;
  dimmed: boolean;
  /** In the event under the pointer in the timeline or the map. */
  hovered: boolean;
  /** The tree's one tab stop: this card, then its marker and re-centre. */
  tabbable: boolean;
  /** Other marriages behind the marker; 0 hides it. */
  more: number;
  moreOpen: boolean;
  markerSide: "left" | "right" | "top" | "bottom";
  markerLabel: string;
  /** Direct ancestors behind the ancestors toggle; 0 hides it. */
  ancestors: number;
  ancestorsOpen: boolean;
  /** The card's edge that faces its parents. */
  ancestorsSide: "left" | "right" | "top" | "bottom";
  ancestorsLabel: string;
  /** Children with no badge of their own to open them; 0 hides the toggle. */
  hiddenKids: number;
  /** Whether they open here; else the tree re-centres on the person. */
  kidsOpenHere: boolean;
  /** The card's edge that faces their children. */
  kidsSide: "left" | "right" | "top" | "bottom";
  kidsLabel: string;
  recenter: boolean;
  recenterLabel: string;
  register: RegisterNode;
  onSelect(id: Id, additive: boolean): void;
  onReroot(id: Id): void;
  onToggleMarriages(key: string, id: Id): void;
  onToggleAncestors(key: string, id: Id): void;
  onShowKids(key: string, id: Id): void;
  /** The mouse entered this card (its id) or left it (null). */
  onHover(id: Id | null): void;
};

/**
 * One person on the tree. The wrapper is placed by the scene, straight on the
 * DOM; everything React sees is primitive, so a pan or an animation never
 * re-renders a card.
 */
export const PersonNode = memo(function PersonNode({
  nodeKey,
  id,
  name,
  fallback,
  firstName,
  firstNameFallback,
  years,
  place,
  placeFallback,
  photo,
  label,
  ghost,
  exiting,
  selected,
  focus,
  dimmed,
  hovered,
  tabbable,
  more,
  moreOpen,
  markerSide,
  markerLabel,
  ancestors,
  ancestorsOpen,
  ancestorsSide,
  ancestorsLabel,
  hiddenKids,
  kidsOpenHere,
  kidsSide,
  kidsLabel,
  recenter,
  recenterLabel,
  register,
  onSelect,
  onReroot,
  onToggleMarriages,
  onToggleAncestors,
  onShowKids,
  onHover,
}: PersonNodeProps) {
  const ref = useCallback(
    (el: HTMLDivElement | null) => {
      register(nodeKey, el);
      return () => register(nodeKey, null);
    },
    [nodeKey, register],
  );
  // A link that fails (expired, missing) drops the photo for this card: it
  // shows the placeholder instead, with no broken-image icon.
  const [failed, setFailed] = useState<string | null>(null);
  // Only cards with a portrait follow the flag, so the first 3 to 4 change
  // re-renders those and not every card.
  const photoShown = useTreePhotos((s) => s.shown && photo !== null);
  const hasPhoto = photo !== null && failed !== photo;
  const yearsId = useId();
  const placeId = useId();
  const describedBy =
    [years && yearsId, place && placeId].filter(Boolean).join(" ") || undefined;
  const tabIndex = tabbable ? 0 : -1;

  return (
    <div
      ref={ref}
      className={cx(styles.node, styles.personNode)}
      data-node={nodeKey}
      data-exiting={exiting || undefined}
      inert={exiting}
    >
      <button
        type="button"
        className={cx(
          styles.card,
          selected && styles.selected,
          focus && styles.focus,
          ghost && styles.ghost,
          dimmed && styles.dimmed,
          hovered && styles.hovered,
        )}
        tabIndex={tabIndex}
        aria-pressed={selected}
        aria-label={label}
        aria-describedby={describedBy}
        title={name}
        onClick={(e) => onSelect(id, e.shiftKey)}
        onKeyDown={(e) => {
          // A keyboard click may not carry the shift key: add it here.
          if (e.key === "Enter" && e.shiftKey) {
            e.preventDefault();
            onSelect(id, true);
          }
        }}
        onDoubleClick={() => onReroot(id)}
        // A mouse only, and not mid-drag: a pan sweeps cards under it.
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse" && e.buttons === 0) onHover(id);
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") onHover(null);
        }}
      >
        {/* The photo slot: opened and closed by the level, sized by the
          card. No portrait (or not loaded yet): a placeholder in its place. */}
        <span className={styles.photoSlot}>
          <span className={styles.photoClip}>
            {hasPhoto && photoShown ? (
              <img
                className={styles.photo}
                src={photo}
                alt=""
                decoding="async"
                draggable={false}
                onError={() => setFailed(photo)}
              />
            ) : (
              <span
                className={cx(styles.photo, styles.noPhoto)}
                aria-hidden="true"
              >
                <UserIcon weight="light" />
              </span>
            )}
          </span>
        </span>
        <span className={styles.body}>
          {/* Every line is always here; the canvas's data-level picks which
            show. The first name and the full name share one place. */}
          <span className={styles.title}>
            <span
              className={styles.first}
              dir="auto"
              lang={firstNameFallback ? "en" : undefined}
            >
              {firstName}
            </span>
            <span
              className={styles.name}
              dir="auto"
              lang={fallback ? "en" : undefined}
            >
              {name}
            </span>
          </span>
          {/* One line from level 3: "years · place". Its direction comes
            from the place; the years are isolated, left to right. */}
          <span className={cx(styles.row, styles.yearsRow)}>
            <span className={cx(styles.line, styles.meta)} dir="auto">
              {years ? (
                <bdi id={yearsId} dir="ltr">
                  {years}
                </bdi>
              ) : null}
              {years && place ? (
                <span className={styles.sep} aria-hidden="true">
                  ·
                </span>
              ) : null}
              {place ? (
                <span id={placeId} lang={placeFallback ? "en" : undefined}>
                  {place}
                </span>
              ) : null}
              {fallback ? (
                <span className={styles.enMark} aria-hidden="true">
                  EN
                </span>
              ) : null}
            </span>
          </span>
        </span>
      </button>

      {more > 0 ? (
        <button
          type="button"
          className={styles.marker}
          tabIndex={tabIndex}
          data-side={markerSide}
          aria-expanded={moreOpen}
          aria-label={markerLabel}
          title={markerLabel}
          onClick={() => onToggleMarriages(nodeKey, id)}
        >
          <RingsIcon />
        </button>
      ) : null}

      {ancestors > 0 ? (
        <button
          type="button"
          className={cx(styles.badge, styles.edgeBadge, styles.ancestors)}
          tabIndex={tabIndex}
          data-side={ancestorsSide}
          aria-expanded={ancestorsOpen}
          aria-label={ancestorsLabel}
          title={ancestorsLabel}
          onClick={() => onToggleAncestors(nodeKey, id)}
        >
          <span className={styles.badgeText}>
            {ancestorsOpen ? "−" : `+${ancestors}`}
          </span>
        </button>
      ) : null}

      {hiddenKids > 0 ? (
        <button
          type="button"
          className={cx(styles.badge, styles.edgeBadge)}
          tabIndex={tabIndex}
          data-side={kidsSide}
          aria-expanded={kidsOpenHere ? false : undefined}
          aria-label={kidsLabel}
          title={kidsLabel}
          onClick={() => onShowKids(nodeKey, id)}
        >
          <span className={styles.badgeText}>{`+${hiddenKids}`}</span>
        </button>
      ) : null}

      {recenter ? (
        <button
          type="button"
          className={styles.recenter}
          tabIndex={tabIndex}
          aria-label={recenterLabel}
          title={recenterLabel}
          onClick={() => onReroot(id)}
        >
          <CrosshairIcon size={14} weight="bold" />
        </button>
      ) : null}
    </div>
  );
});
