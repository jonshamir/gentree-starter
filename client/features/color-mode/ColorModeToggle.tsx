import { useEffect, useState } from "react";
import { IconButton } from "@/components";
import { useExplorer } from "@/features/explorer/store";
import { cx } from "@/lib/cx";
import styles from "./ColorModeToggle.module.css";
import { useColorMode } from "./useColorMode";

const LABEL = { he: "מצב כהה", en: "Dark mode" } as const;

/**
 * The half-moon light/dark switch, ported from the author's own site. One half of
 * the disc flips over like a coin when the mode changes.
 */
export function ColorModeToggle() {
  const { colorMode, toggleColorMode } = useColorMode();
  const locale = useExplorer((s) => s.locale);

  const [isLoaded, setIsLoaded] = useState(false);

  // No flip on the first render: the animation only switches on once the
  // page has settled, so loading in dark mode doesn't play it.
  useEffect(() => {
    const timer = setTimeout(() => setIsLoaded(true), 500);
    return () => clearTimeout(timer);
  }, []);

  return (
    <IconButton
      variant="ghost"
      label={LABEL[locale]}
      aria-pressed={colorMode === "dark"}
      className={cx(
        styles.ColorModeToggleContainer,
        isLoaded && styles.loaded,
        colorMode === "dark" && styles.dark,
      )}
      onClick={() => toggleColorMode()}
    >
      <svg
        className={styles.ColorModeToggle}
        width="24"
        height="24"
        viewBox="0 0 24 24"
        aria-hidden="true"
        focusable="false"
      >
        <path className={styles.RightSideBG} d="M 12 5 A 7 7 0 0 1 12 19" />
        <path className={styles.LeftSide} d="M 12 5 A 7 7 0 0 1 12 19" />
        <path className={styles.RightSide} d="M 12 5 A 7 7 0 0 1 12 19" />

        <circle cx="12" cy="12" r="7.75" strokeWidth="1.5" fill="none" />
      </svg>
    </IconButton>
  );
}
