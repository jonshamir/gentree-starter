import { Button, Spinner } from "@/components";
import { useExplorer } from "@/features/explorer/store";
import { useUrlSync } from "@/features/explorer/urlState";
import { useFamily } from "@/features/family/useFamily";
import styles from "./ExplorerPage.module.css";
import { ExplorerShell } from "./ExplorerShell";
import { STRINGS } from "./strings";

/**
 * The home page, `/`: loads the family, then hands it to the explorer.
 */
export default function ExplorerPage() {
  const { data, indexes, error, refetch, isFetching } = useFamily();
  const locale = useExplorer((s) => s.locale);
  const t = STRINGS[locale];
  // The URL's focus and selection go into the store before the explorer
  // first renders, so a shared link opens on its person.
  const urlApplied = useUrlSync(data?.data);

  if (data && indexes && urlApplied) {
    return (
      <ExplorerShell
        data={data.data}
        indexes={indexes}
        mediaUrls={data.mediaUrls}
      />
    );
  }

  if (error) {
    return (
      <div className={styles.centered}>
        <div className={styles.message}>
          <p>{t.loadFailed}</p>
          <p className={styles.detail} lang="en">
            {error.message}
          </p>
          <Button
            variant="secondary"
            loading={isFetching}
            onClick={() => void refetch()}
          >
            {t.retry}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.centered}>
      <Spinner label={t.loading} />
    </div>
  );
}
