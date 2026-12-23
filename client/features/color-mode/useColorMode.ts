import { useState } from "react";
import { flushSync } from "react-dom";

// Ported from the author's own site (src/features/color-mode/). The inline script in
// client/index.html sets the `dark` class before first paint; this hook reads
// it back and owns it from then on. The choice is kept under `color-mode`.

type ColorMode = "dark" | "light";

export function useColorMode() {
  // The source reads the class in an effect, because it renders on a server
  // first. This app only renders in the browser, so it reads it straight away
  // and the first render is already right. The type keeps `undefined` to
  // match the source's interface.
  const [colorMode, rawSetColorMode] = useState<ColorMode | undefined>(() =>
    window.document.documentElement.classList.contains("dark")
      ? "dark"
      : "light",
  );

  const setColorMode = (value: ColorMode) => {
    window.localStorage.setItem("color-mode", value);
    const root = window.document.documentElement;
    // The state changes with the class, inside the transition, so the
    // toggle's flip starts as the new view does.
    const apply = () => {
      flushSync(() => rawSetColorMode(value));
      root.classList.remove("dark", "light");
      root.classList.add(value);
    };
    // A view transition cross-fades a snapshot of the old page into the new
    // one, so every colour changes together (see global.css). Without it, or
    // for reduced motion, the colours switch at once.
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if ("startViewTransition" in document && !still)
      document.startViewTransition(apply);
    else apply();
  };

  const toggleColorMode = () => {
    setColorMode(colorMode === "dark" ? "light" : "dark");
  };

  return {
    colorMode,
    setColorMode,
    toggleColorMode,
  };
}
