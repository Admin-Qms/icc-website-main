// Offline preview (Node 22.18+) compares two Next.js exports, newest first:
//   node scripts/indexnow.mjs out/sitemap.xml previous/sitemap.xml
// With no previous sitemap, establish a baseline without announcing old pages.
// Only the opt-in production workflow passes --submit. See indexnow.yml.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SITE } from "../lib/site.ts";

const endpoint = "https://api.indexnow.org/indexnow";
const snapshot = "indexnow-sitemap.xml.local";

// Only accept the flat, trailing-slash URL set emitted by app/sitemap.ts.
// Refuse partial responses so they cannot replace the last successful snapshot.
export function entries(xml) {
  const pages = new Map();
  const root = /^(?:<\?xml[^>]*>\s*)?<urlset\b[^>]*>([\s\S]*)<\/urlset>$/.exec(xml.trim());
  if (!root) throw new Error("Expected an ICC sitemap");
  const remainder = root[1].replace(/<url>([\s\S]*?)<\/url>/g, (_, block) => {
    const loc = block.match(/<loc>([^<]+)<\/loc>/)?.[1].trim();
    const modified = block.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1].trim();
    if (!loc?.startsWith(SITE.url + "/") || !/^\/(?:[a-z0-9-]+\/)*$/.test(loc.slice(SITE.url.length)) ||
        loc.startsWith(SITE.url + "/api/") || pages.has(loc) || /<url>|<loc>[\s\S]*<loc>/.test(block)) {
      throw new Error("Unexpected or duplicate sitemap URL");
    }
    const timestamp = modified ? Date.parse(modified) : null;
    if (block.includes("<lastmod") && !Number.isFinite(timestamp)) throw new Error("Invalid lastmod");
    pages.set(loc, timestamp);
    return "";
  });
  if (remainder.trim() || !pages.has(SITE.url + "/")) throw new Error("Incomplete ICC sitemap");
  return pages;
}

// Undated pages are announced on discovery only. Never infer changes from build time.
export function changedUrls(current, previous) {
  const pages = entries(current);
  if (previous == null) return [];
  const prior = entries(previous);
  const urls = [];
  for (const [loc, modified] of pages) {
    const before = prior.get(loc);
    if (!prior.has(loc) || (before != null && modified != null && modified > before)) urls.push(loc);
  }
  return urls;
}

export async function notify(previous, { enabled, key, request = fetch }) {
  if (enabled !== "true" || !key || !/^[a-zA-Z0-9-]{8,128}$/.test(key)) {
    throw new Error("IndexNow needs explicit enablement and a valid ownership key");
  }
  // Never forward a key or the POST to a redirect destination.
  const options = () => ({ redirect: "error", signal: AbortSignal.timeout(15_000) });
  const live = await request(SITE.url + "/sitemap.xml", options());
  if (live.status !== 200) throw new Error(`Sitemap returned HTTP ${live.status}`);
  const current = await live.text();
  const urls = changedUrls(current, previous);
  if (urls.length > 10_000) throw new Error("Exceeded the IndexNow single-request limit");
  if (!urls.length && previous != null) return { current, message: "No changed URLs" };

  // IndexNow's default root-file protocol. The key never goes into the snapshot.
  const proof = await request(`${SITE.url}/${key}.txt`, options());
  if (proof.status !== 200 || (await proof.text()).trim() !== key) {
    throw new Error("IndexNow ownership file is missing or mismatched");
  }
  if (previous == null) return { current, message: "Baseline established, no URLs submitted" };

  const response = await request(endpoint, {
    ...options(),
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: SITE.domain, key, urlList: urls }),
  });
  if (![200, 202].includes(response.status)) {
    throw new Error(`IndexNow returned HTTP ${response.status}. Preserve the previous snapshot and retry later.`);
  }
  const status = response.status === 202 ? "key validation pending" : "received";
  return { current, message: `IndexNow ${status} for ${urls.length} URL(s)` };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === "--submit") {
    const result = await notify(existsSync(snapshot) ? readFileSync(snapshot, "utf8") : null, {
      enabled: process.env.INDEXNOW_ENABLED,
      key: process.env.INDEXNOW_KEY,
    });
    writeFileSync(snapshot, result.current);
    console.log(result.message);
  } else {
    const [current = "out/sitemap.xml", previous] = args;
    const urls = changedUrls(readFileSync(current, "utf8"), previous && readFileSync(previous, "utf8"));
    console.log(JSON.stringify({ dryRun: true, baseline: !previous, urls }, null, 2));
  }
}
