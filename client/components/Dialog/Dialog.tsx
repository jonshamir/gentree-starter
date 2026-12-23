import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { XIcon } from "@phosphor-icons/react/dist/csr/X";
import type { ComponentProps, ReactElement, ReactNode } from "react";
import { cx, type PlainClassName } from "../../lib/cx";
import { IconButton } from "../IconButton";
import styles from "./Dialog.module.css";

export type DialogProps = PlainClassName<
  Omit<ComponentProps<typeof BaseDialog.Root>, "children">
> & {
  /**
   * The element the user clicks to open it - a single element, e.g.
   * `<Button>Open</Button>`. Base UI clones it and attaches the
   * open/close behaviour, rather than wrapping it in another button.
   */
  trigger?: ReactElement;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  /** Buttons along the bottom. */
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
  /**
   * Shows a close button in the top corner, with this as its label. For
   * dialogs with no buttons of their own: on a phone there is no Escape key,
   * and the backdrop is a small target.
   */
  closeLabel?: string;
};

/**
 * A window that opens on top of the page for a side task.
 *
 *     <Dialog trigger={<Button>Edit</Button>} title="Edit event"
 *             footer={<Dialog.Close render={<Button>Close</Button>} />}>
 *       <EventForm ... />
 *     </Dialog>
 *
 * Base UI handles the hard parts: focus moves into the dialog and is trapped
 * there, Escape closes it, and the page behind is hidden from screen readers.
 */
export function Dialog({
  trigger,
  title,
  description,
  children,
  footer,
  size = "md",
  closeLabel,
  className,
  ...props
}: DialogProps) {
  return (
    <BaseDialog.Root {...props}>
      {trigger ? <BaseDialog.Trigger render={trigger} /> : null}
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className={styles.backdrop} />
        <BaseDialog.Popup className={cx(styles.popup, styles[size], className)}>
          {closeLabel ? (
            <BaseDialog.Close
              className={styles.close}
              render={<IconButton label={closeLabel} />}
            >
              <XIcon size={20} />
            </BaseDialog.Close>
          ) : null}
          <BaseDialog.Title className={styles.title}>{title}</BaseDialog.Title>
          {description ? (
            <BaseDialog.Description className={styles.description}>
              {description}
            </BaseDialog.Description>
          ) : null}
          <div className={styles.body}>{children}</div>
          {footer ? <div className={styles.footer}>{footer}</div> : null}
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}

Dialog.Close = BaseDialog.Close;
