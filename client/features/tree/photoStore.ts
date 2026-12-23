import { create } from "zustand";

/**
 * Whether the tree has ever reached the photo level. Portraits mount only
 * after that, so they load when first wanted and then stay for good.
 */
export const useTreePhotos = create<{ shown: boolean; show(): void }>()(
  (set) => ({ shown: false, show: () => set({ shown: true }) }),
);
