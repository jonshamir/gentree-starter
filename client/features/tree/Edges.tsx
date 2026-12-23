import { memo, useCallback } from "react";
import type { Connector } from "./connectors";
import styles from "./Tree.module.css";

export type RegisterEdge = (c: Connector, el: SVGPathElement | null) => void;

/**
 * The lines between cards, one SVG under them in the world layer. React only
 * mounts the paths; the scene writes their `d` every frame from the live node
 * positions.
 */
export function Edges({
  connectors,
  related,
  register,
}: {
  connectors: Connector[];
  /** While a card is hovered or selected, the lines of its line; the rest
      fade. */
  related: ReadonlySet<string> | null;
  register: RegisterEdge;
}) {
  return (
    <svg className={styles.edges} width="1" height="1" aria-hidden="true">
      {connectors.map((c) => (
        <Edge
          key={c.key}
          c={c}
          faded={related !== null && !related.has(c.key)}
          register={register}
        />
      ))}
    </svg>
  );
}

const Edge = memo(function Edge({
  c,
  faded,
  register,
}: {
  c: Connector;
  faded: boolean;
  register: RegisterEdge;
}) {
  const ref = useCallback(
    (el: SVGPathElement | null) => {
      register(c, el);
      return () => register(c, null);
    },
    [c, register],
  );
  return (
    <path
      ref={ref}
      className={styles.edge}
      data-dashed={c.dashed || undefined}
      data-faded={faded || undefined}
    />
  );
});
