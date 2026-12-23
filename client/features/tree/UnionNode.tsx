import { memo, useCallback } from "react";
import { cx } from "@/lib/cx";
import type { Id } from "@shared/family/types";
import type { RegisterNode } from "./PersonNode";
import styles from "./Tree.module.css";

type UnionNodeProps = {
  nodeKey: string;
  id: Id;
  /** Children this badge shows or hides; 0 draws nothing, only the point the lines meet at. */
  count: number;
  open: boolean;
  ghost: boolean;
  exiting: boolean;
  /** Outside the hovered card's line. */
  faded: boolean;
  label: string;
  /** The tree's one tab stop. */
  tabbable: boolean;
  register: RegisterNode;
  onToggle(key: string, id: Id): void;
};

/**
 * A marriage: a round badge that shows or hides its children. A marriage
 * with none to show draws nothing: the line between the couple is enough.
 * Zoomed out, the badge is compact: a small ring with no number, still the
 * same button with the same label.
 */
export const UnionNode = memo(function UnionNode({
  nodeKey,
  id,
  count,
  open,
  ghost,
  exiting,
  faded,
  label,
  tabbable,
  register,
  onToggle,
}: UnionNodeProps) {
  const ref = useCallback(
    (el: HTMLDivElement | null) => {
      register(nodeKey, el);
      return () => register(nodeKey, null);
    },
    [nodeKey, register],
  );
  const badge = count > 0 && !ghost;

  // Sized in CSS: a badge by the canvas's --badge; without one, an empty
  // anchor the scene still places, so it fades and moves like the rest.
  return (
    <div
      ref={ref}
      className={cx(styles.node, badge ? styles.badgeNode : styles.anchorNode)}
      data-node={nodeKey}
      data-exiting={exiting || undefined}
      data-faded={faded || undefined}
      inert={exiting}
    >
      {badge && (
        <button
          type="button"
          className={styles.badge}
          tabIndex={tabbable ? 0 : -1}
          aria-expanded={open}
          aria-label={label}
          title={label}
          onClick={() => onToggle(nodeKey, id)}
        >
          <span className={styles.badgeText}>{open ? "−" : `+${count}`}</span>
        </button>
      )}
    </div>
  );
});
