import { CornersOutIcon } from "@phosphor-icons/react/dist/csr/CornersOut";
import { MinusIcon } from "@phosphor-icons/react/dist/csr/Minus";
import { PlusIcon } from "@phosphor-icons/react/dist/csr/Plus";
import type { RefObject } from "react";
import { IconButton } from "@/components";
import type { TreeStrings } from "./strings";
import styles from "./Tree.module.css";

const ZOOM_STEP = 1.25;

/**
 * Zoom in, zoom out, fit, and the zoom as a percentage (click it for 100%),
 * at the tree's bottom-right corner in both languages, like the bar above.
 * The scene writes the percentage straight into `labelRef` every frame.
 */
export function ZoomControls({
  t,
  zoom,
  reset,
  fit,
  labelRef,
}: {
  t: TreeStrings;
  zoom(factor: number): void;
  reset(): void;
  fit(): void;
  labelRef: RefObject<HTMLElement | null>;
}) {
  return (
    <div className={styles.controls}>
      <IconButton label={t.zoomIn} onClick={() => zoom(ZOOM_STEP)}>
        <PlusIcon size={20} />
      </IconButton>
      <IconButton
        label={t.zoomOut}

        onClick={() => zoom(1 / ZOOM_STEP)}
      >
        <MinusIcon size={20} />
      </IconButton>
      <IconButton label={t.fit} onClick={fit}>
        <CornersOutIcon size={20} />
      </IconButton>
      <span className={styles.zoomRule} aria-hidden="true" />
      <button
        type="button"
        className={styles.zoomLevel}
        aria-label={t.zoomReset}
        title={t.zoomReset}
        onClick={reset}
      >
        <span ref={labelRef} />
      </button>
    </div>
  );
}
