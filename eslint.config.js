import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist/**"] },

  js.configs.recommended,
  ...tseslint.configs.recommended,

  // ---------------------------------------------------------------------
  // Build tooling that runs on your own machine with Node, not in the
  // browser.
  // ---------------------------------------------------------------------
  {
    files: ["scripts/**/*.{js,mjs}", "*.config.{js,ts}"],
    languageOptions: { globals: globals.node },
  },

  // ---------------------------------------------------------------------
  // Browser code.
  // ---------------------------------------------------------------------
  {
    files: ["client/**/*.{ts,tsx}"],
    languageOptions: { globals: globals.browser },
    plugins: { "react-hooks": reactHooks, "react-refresh": reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": "warn",
    },
  },

  // ---------------------------------------------------------------------
  // Shared code is imported by the site and by scripts/, so it may not import the site.
  // ---------------------------------------------------------------------
  {
    files: ["shared/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/*", "../client/*"],
              message:
                "shared/ is also used by scripts/, outside the browser, so it cannot import from client/.",
            },
          ],
        },
      ],
    },
  },

  { rules: { "@typescript-eslint/no-explicit-any": "error" } },
);
