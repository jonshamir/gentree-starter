/**
 * Every setting the browser app reads, in one place.
 *
 * Nothing else in client/ should touch `import.meta.env` directly (App.tsx has
 * one explained exception). Keeping it here means you can see the app's whole
 * configuration on one screen, and it gives you somewhere to put the "is this
 * even set up yet?" checks below.
 *
 * Remember: everything in this file ends up inside the JavaScript sent to the
 * browser. It is all public.
 */

/**
 * Where the site sits on its domain. "/" locally; "/<repo>/" on GitHub Pages,
 * where the publish workflow sets it (see vite.config.ts).
 */
export const BASE_PATH = import.meta.env.BASE_URL;

/**
 * The starting language and text direction, matching client/index.html. To
 * start in English, set LANG to "en" here, and lang="en" dir="ltr" there. The
 * explorer's he/en toggle changes both at runtime (see useExplorer().locale).
 */
export const LANG: "he" | "en" = "he";
export const DIRECTION: "rtl" | "ltr" = LANG === "he" ? "rtl" : "ltr";

/**
 * Shows the link to the /components gallery. True under `npm run dev` and
 * false in a build. The page itself is left out of builds in client/App.tsx.
 */
export const SHOW_COMPONENT_GALLERY = import.meta.env.DEV;

/**
 * What the app calls itself before the family data has loaded. Once it has,
 * the explorer shows meta.title in the current language instead.
 */
export const APP_NAME = "עץ המשפחה";
