import type { GuideManifest, GuidePage } from "./guide-contract.cjs";

// A guide can be drafted days before it goes live. Keep the release timestamp
// until a later editorial update, including when an update has only day precision.
export function guideDates(manifest: GuideManifest, page: GuidePage) {
  const published = manifest.publishedAt || page.date;
  let modified = published;
  const guideUpdate = page.slug === manifest.slug ? manifest.updated : undefined;
  for (const update of [page.updated, guideUpdate]) {
    if (update && update.slice(0, 10) > modified.slice(0, 10)) {
      modified = update;
    }
  }
  return { published, modified };
}
