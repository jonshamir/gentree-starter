/// <reference types="vite/client" />

// Describes the VITE_ variables from .env, so TypeScript can check them.
// If you add a variable to .env, add it here too.
// There are none yet.
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
interface ImportMetaEnv {}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
