import { fileURLToPath, URL } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/**
 * Where the site sits on its domain. GitHub Pages serves a project at
 * https://<user>.github.io/<repo>/, so the publish workflow passes "/<repo>"
 * in BASE_PATH. Locally, or on a domain of your own, it is "/".
 */
const base =
  `/${(process.env.BASE_PATH ?? "").replace(/^\/+|\/+$/g, "")}/`.replace(
    "//",
    "/",
  );

export default defineConfig({
  base,
  plugins: [react()],

  // The site lives in client/. That folder is the Vite "root", so
  // client/index.html is the page that gets served.
  root: "client",

  build: {
    outDir: "../dist",
    emptyOutDir: true,
    // content/family.json becomes one file of its own, and a big family is
    // several hundred kB. That is expected, so only warn past this.
    chunkSizeWarningLimit: 1000,
  },

  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./client", import.meta.url)),
      "@shared": fileURLToPath(new URL("./shared", import.meta.url)),
    },
  },

  server: { port: 3000, strictPort: true },
});
