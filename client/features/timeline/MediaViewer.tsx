import { Dialog } from "@/components";
import { cx } from "@/lib/cx";
import { formatEventDate } from "@/features/events/dates";
import type { EventStrings } from "@/features/events/strings";
import { localized } from "@/features/family/text";
import type { Locale, Media } from "@shared/family/types";
import styles from "./Timeline.module.css";

/** A photo or scan as a small square that opens it full size. */
export function MediaThumb({
  media,
  url,
  locale,
  t,
  small = false,
  onOpen,
}: {
  media: Media;
  url: string;
  locale: Locale;
  t: EventStrings;
  /** The size that sits on a timeline row, not in the header strip. */
  small?: boolean;
  /** Opens it; `from` is the thumbnail, for the lightbox to grow out of. */
  onOpen(media: Media, from: HTMLElement): void;
}) {
  const title = localized(media.title, locale).text;
  return (
    <button
      type="button"
      className={cx(styles.thumb, small && styles.rowThumb)}
      title={title}
      aria-label={t.openPhoto(title)}
      onClick={(e) => onOpen(media, e.currentTarget)}
    >
      <img src={url} alt="" loading="lazy" decoding="async" />
    </button>
  );
}

/** One photo or scan full size, with its date and credit. */
export function MediaViewer({
  media,
  url,
  locale,
  closeLabel,
  onClose,
}: {
  media: Media | null;
  url: string | undefined;
  locale: Locale;
  closeLabel: string;
  onClose(): void;
}) {
  return (
    <Dialog
      open={media !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      size="lg"
      className={styles.lightbox}
      closeLabel={closeLabel}
      title={media ? localized(media.title, locale).text : ""}
    >
      {media ? (
        <figure className={styles.viewer}>
          {/* Named for the morph out of its thumbnail (lightboxMorph.ts). */}
          <img src={url} alt="" data-lightbox-photo />
          {media.date || media.credit ? (
            <figcaption className={styles.headerMeta}>
              {formatEventDate(media.date, locale) ?? ""}
              {media.date && media.credit ? " · " : null}
              {media.credit ? <span lang="en">{media.credit}</span> : null}
            </figcaption>
          ) : null}
        </figure>
      ) : null}
    </Dialog>
  );
}
