import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { changedUrls, notify } from "../scripts/indexnow.mjs";
import { SITE } from "../lib/site.ts";

const root = SITE.url + "/";
const key = randomUUID();
const page = (path, date) => `<url><loc>${root}${path}</loc>${date ? `<lastmod>${date}</lastmod>` : ""}<priority>0.7</priority></url>`;
const xml = (...pages) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${page("")}
${pages.join("\n")}
</urlset>`;
const previous = xml(page("contact/"), page("guides/test/", "2026-10-22"), page("blog/older/", "2026-11-01"));
const current = xml(page("contact/"), page("guides/test/", "2026-11-03T14:00:00Z"), page("blog/new/"));
const changed = [root + "guides/test/", root + "blog/new/"];

// No external requests in these tests, including ownership verification.
function mock({ sitemap = current, proof = key, status = 200 } = {}) {
  const calls = [];
  async function request(url, options) {
    assert.equal(options.redirect, "error");
    calls.push({ url, ...options });
    if (url === root + "sitemap.xml") return new Response(sitemap);
    if (url === root + key + ".txt") return new Response(proof);
    assert.equal(url, "https://api.indexnow.org/indexnow");
    assert.equal(options.method, "POST");
    return new Response("", { status });
  }
  return { calls, options: { enabled: "true", key, request } };
}

test("local CLI defaults to a dry run even with production variables present", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "icc-indexnow-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  writeFileSync(join(cwd, "before.xml"), previous);
  writeFileSync(join(cwd, "after.xml"), current);
  const script = fileURLToPath(new URL("../scripts/indexnow.mjs", import.meta.url));
  const output = execFileSync(process.execPath, [script, "after.xml", "before.xml"], {
    cwd, env: { ...process.env, INDEXNOW_ENABLED: "true", INDEXNOW_KEY: key },
  });
  assert.deepEqual(JSON.parse(output), { dryRun: true, baseline: false, urls: changed });
});

test("only new URLs and strictly later dates qualify, ignoring deleted, undated and older pages", () => {
  assert.deepEqual(changedUrls(current, previous), changed);
  assert.deepEqual(changedUrls(xml(page("guides/test/", "2026-10-21")), previous), []);
  assert.deepEqual(changedUrls(current, current), []);
  assert.deepEqual(changedUrls(current, null), []);
});

test("foreign hosts, redirects, duplicate URLs, unknown formats and partial exports fail closed", () => {
  for (const invalid of [
    current.replace(SITE.url, "https://other.example"),
    current.replace(SITE.url, "http://" + SITE.domain),
    xml(page("contact")), xml(page("api/contact/")), xml(page("blog/?x=1")),
    xml(page("blog/"), page("blog/")), xml(page("blog/", "bad-date")),
    current.slice(0, -10), "<urlset></urlset>", "<html>unavailable</html>",
  ]) assert.throws(() => changedUrls(invalid, previous));
});

test("disabled or invalid configuration never reaches the network", async () => {
  const { options, calls } = mock();
  await assert.rejects(notify(previous, { ...options, enabled: "false" }), /enablement/);
  await assert.rejects(notify(previous, { ...options, key: "wrong" }), /key/);
  assert.equal(calls.length, 0);
});

test("the first successful run verifies ownership and saves a baseline without submitting", async () => {
  const { options, calls } = mock();
  const baseline = await notify(null, options);
  assert.equal(baseline.current, current);
  assert.equal(calls.length, 2);
  await notify(baseline.current, options);
  assert.equal(calls.length, 3);
  assert.ok(calls.every((call) => !call.method));
});

test("mismatched proof blocks submission and HTTP failures withhold the new snapshot", async () => {
  const { calls, options } = mock({ proof: "invalid" });
  await assert.rejects(notify(previous, options), /ownership/);
  assert.equal(calls.length, 2);
  await assert.rejects(notify(previous, mock({ status: 429 }).options), /429/);
});

test("a single POST contains the live canonical delta and distinguishes pending key validation", async () => {
  for (const status of [200, 202]) {
    const { calls, options } = mock({ status });
    const result = await notify(previous, options);
    assert.equal(calls.length, 3);
    assert.deepEqual(JSON.parse(calls.at(-1).body), { host: SITE.domain, key, urlList: changed });
    assert.match(result.message, status === 202 ? /pending/ : /received/);
    assert.equal(result.current, current);
    assert.ok(!JSON.stringify(result).includes(key));
  }
});
