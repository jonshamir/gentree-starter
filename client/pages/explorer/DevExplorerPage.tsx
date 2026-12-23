import { useEffect, useMemo, useState } from "react";
import { Spinner } from "@/components";
import { useUrlSync } from "@/features/explorer/urlState";
import { buildIndexes } from "@shared/family/indexes";
import { fixture } from "@shared/family/fixture";
import type { FamilyData } from "@shared/family/types";
import styles from "./ExplorerPage.module.css";
import { mediaUrlsFromFiles } from "@/features/family/mediaUrls";
import { ExplorerShell } from "./ExplorerShell";

// Vite turns each file under content/media into a dev-server URL. Only this
// page imports it, and App.tsx only loads this page in dev.
const mediaFiles = import.meta.glob("../../../content/media/*", {
  query: "?url",
  import: "default",
  eager: true,
}) as Record<string, string>;

/**
 * `/dev/explorer`, under `npm run dev` only (see client/App.tsx): the
 * explorer on its own, for checking the shell locally.
 *
 * It shows the family in content/family.json, read straight from
 * disk by the dev server. Add `?fixture` to the address for the small test
 * family from the tests instead. `?focus=` and `?sel=` deep links work as on
 * the real page. Media files are served by the dev
 * server straight from content/media (see features/family/mediaUrls.ts), so portraits show.
 *
 * None of this reaches a production build: App.tsx only imports this page
 * when import.meta.env.DEV is true, so the JSON import below is never
 * bundled into the client.
 */
export default function DevExplorerPage() {
  const useFixture = new URLSearchParams(window.location.search).has("fixture");
  const [real, setReal] = useState<FamilyData | null>(null);

  useEffect(() => {
    if (useFixture) return;
    let cancelled = false;
    void import("../../../content/family.json").then((mod) => {
      if (!cancelled) setReal(mod.default as unknown as FamilyData);
    });
    return () => {
      cancelled = true;
    };
  }, [useFixture]);

  const data = useFixture ? fixture : real;
  const indexes = useMemo(() => (data ? buildIndexes(data) : null), [data]);
  const mediaUrls = useMemo(
    () => (data ? mediaUrlsFromFiles(data.media, mediaFiles) : {}),
    [data],
  );
  // ?focus= and ?sel= work here as on the real page.
  const urlApplied = useUrlSync(data);

  if (!data || !indexes || !urlApplied) {
    return (
      <div className={styles.centered}>
        <Spinner label="Loading" />
      </div>
    );
  }
  return <ExplorerShell data={data} indexes={indexes} mediaUrls={mediaUrls} />;
}
