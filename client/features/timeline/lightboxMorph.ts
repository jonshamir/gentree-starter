import { flushSync } from "react-dom";

/**
 * The lightbox opening out of its thumbnail and closing back into it, as a
 * view transition: the thumbnail and the lightbox's photo share a name, so
 * the browser moves and grows the one into the other while the rest of the
 * page (the dialog and its backdrop) cross-fades. The CSS is in global.css.
 *
 * Without view transitions, or with reduced motion, the update just happens
 * and the dialog fades as before.
 */

const NAME = "lightbox-photo";
/** Marks <html> while a morph runs: global.css times it, and holds the
    dialog's own fade still so the snapshots show it open or gone. */
const FLAG = "lightboxMorph";
/** The lightbox's photo (MediaViewer marks it). */
const PHOTO = "[data-lightbox-photo]";
/** How long to wait for React and the dialog to show or drop the photo. */
const WAIT_MS = 400;

function canMorph(): boolean {
  return (
    typeof document.startViewTransition === "function" &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

const photo = () => document.querySelector<HTMLImageElement>(PHOTO);

/** Waits, a little at a time, until `test` holds or the time is up. */
async function until(test: () => boolean): Promise<void> {
  const start = performance.now();
  while (!test() && performance.now() - start < WAIT_MS)
    await new Promise((r) => setTimeout(r, 10));
}

/**
 * Runs `update` (a state change that opens or closes the lightbox) as a
 * morph between the thumbnail `thumb` and the lightbox's photo. Without a
 * thumbnail on the page (the timeline moved on), the dialog just cross-fades.
 */
export function morphLightbox(
  thumb: HTMLElement | null,
  direction: "open" | "close",
  update: () => void,
): void {
  if (!canMorph()) {
    update();
    return;
  }
  const root = document.documentElement;
  const name = (el: HTMLElement | null, on: boolean) => {
    if (el) el.style.viewTransitionName = on ? NAME : "";
  };
  root.dataset[FLAG] = "";
  // Only one element may carry the name at a time: the thumbnail before
  // opening and after closing, the lightbox's photo (by its CSS) between.
  if (direction === "open") name(thumb, true);
  const transition = document.startViewTransition(async () => {
    flushSync(update);
    if (direction === "open") {
      name(thumb, false);
      await until(() => photo() !== null);
      // The thumbnail's own file, so it is loaded; decoded, it is drawn in
      // the new snapshot, not a blank box.
      await photo()
        ?.decode()
        .catch(() => {});
    } else {
      await until(() => photo() === null);
      name(thumb, true);
    }
  });
  void transition.finished.finally(() => {
    delete root.dataset[FLAG];
    if (direction === "close") name(thumb, false);
  });
}
