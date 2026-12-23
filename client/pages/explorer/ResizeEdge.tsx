import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { cx } from "@/lib/cx";
import {
  dragTo,
  stepTo,
  type Bounds,
  type Landing,
} from "@/features/explorer/collapse";
import { KEY_STEP } from "@/features/explorer/panelWidths";
import styles from "./ResizeEdge.module.css";

type ResizeEdgeProps = {
  /** x: a width, grown by dragging right; y: a height, grown dragging up. */
  axis: "x" | "y";
  /** Places the strip; the parent knows where its boundary is. */
  className?: string;
  /** The edge's name, for screen readers, and the id of what it sizes. */
  label: string;
  controls: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The open size, kept while closed. */
  size: number;
  onResize: (size: number) => void;
  bounds: Bounds;
  /** Back to the size it started with, open (a double-click). */
  onReset: () => void;
  onDragChange?: (dragging: boolean) => void;
};

/**
 * A strip on a boundary that resizes what is beside it, and closes and
 * opens it too (see collapse.ts): drag it, or focus it and use the arrow
 * keys, Home and End; Enter opens or closes. Invisible until hovered, but
 * it takes the pointer from whatever is under it. Stays while closed, so a
 * closed panel can be dragged open again.
 */
export function ResizeEdge({
  axis,
  className,
  label,
  controls,
  open,
  onOpenChange,
  size,
  onResize,
  bounds,
  onReset,
  onDragChange,
}: ResizeEdgeProps) {
  const drag = useRef<{ at: number; from: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const sign = axis === "x" ? 1 : -1;
  const at = (e: PointerEvent) => (axis === "x" ? e.clientX : e.clientY);

  function land(to: Landing) {
    if (to.open) onResize(to.size);
    if (to.open !== open) onOpenChange(to.open);
  }

  function setDrag(on: boolean) {
    setDragging(on);
    onDragChange?.(on);
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    // No text selection while dragging.
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { at: at(e), from: open ? size : bounds.collapsed };
    setDrag(true);
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d) return;
    land(dragTo(d.from + sign * (at(e) - d.at), bounds));
  }

  function onPointerEnd() {
    if (!drag.current) return;
    drag.current = null;
    setDrag(false);
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const steps: Record<string, number> =
      axis === "x"
        ? { ArrowRight: KEY_STEP, ArrowLeft: -KEY_STEP }
        : { ArrowUp: KEY_STEP, ArrowDown: -KEY_STEP };
    const step = steps[e.key];
    let to: Landing | null = null;
    if (step !== undefined) to = stepTo(open, size, step, bounds);
    else if (e.key === "Home") to = { open: true, size: bounds.min };
    else if (e.key === "End") to = { open: true, size: bounds.max };
    else if (e.key === "Enter")
      to = open ? { open: false } : { open: true, size };
    if (to === null) return;
    e.preventDefault();
    land(to);
  }

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label={label}
      aria-controls={controls}
      // The line between side-by-side areas is vertical.
      aria-orientation={axis === "x" ? "vertical" : "horizontal"}
      aria-valuenow={open ? size : bounds.collapsed}
      aria-valuemin={bounds.collapsed}
      aria-valuemax={bounds.max}
      className={cx(styles.edge, className)}
      data-axis={axis}
      data-dragging={dragging || undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onLostPointerCapture={onPointerEnd}
      onDoubleClick={onReset}
      onKeyDown={onKeyDown}
    />
  );
}
