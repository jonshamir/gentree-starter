import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vitest/config";

// The tests are plain functions: no browser and no build needed.
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./client", import.meta.url)),
      "@shared": fileURLToPath(new URL("./shared", import.meta.url)),
    },
  },
  test: {
    environment: "node",
  },
});
