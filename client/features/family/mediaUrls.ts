import type { Id, Media } from "@shared/family/types";

/**
 * Media URLs from the files Vite found under content/media.
 * `files` is keyed by glob path; each is matched to `media[id].file` by its
 * basename. Media whose file is not there is left out.
 */
export function mediaUrlsFromFiles(
  media: Record<Id, Media>,
  files: Record<string, string>,
): Record<Id, string> {
  const byName = new Map<string, string>();
  for (const [path, url] of Object.entries(files))
    byName.set(path.slice(path.lastIndexOf("/") + 1), url);
  const out: Record<Id, string> = {};
  for (const [id, m] of Object.entries(media)) {
    const url = byName.get(m.file);
    if (url) out[id] = url;
  }
  return out;
}
