import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { articleLinks } from "../lib/article-links.ts";
import { SOFTWARE_PAGES } from "../lib/software-pages/index.ts";

const read = (url) => readFileSync(join(process.env.SEO_EXPORT_DIR || "out", url, "index.html"), "utf8");
const escape = (text) => text.replaceAll("&", "&amp;").replaceAll("'", "&#x27;").replaceAll('"', "&quot;")
  .replaceAll("<", "&lt;").replaceAll(">", "&gt;");

test("each reviewed article links its existing phrase once to an exported page", () => {
  for (const [slug, { href, text }] of Object.entries(articleLinks)) {
    const body = read(`/blog/${slug}/`).split("<body")[1].split("</body>")[0];
    const links = [...body.matchAll(/<a\b([^>]*)>([^<]+)<\/a>/g)];
    const matches = links.filter(([, attrs, label]) => attrs.includes(`href="${href}"`) && label === escape(text));
    assert.equal(matches.length, 1, `${slug} → ${href}`);
    assert.ok(read(href).includes("<h1"), href);
  }
});

test("software cards retain their own text when search descriptions change", () => {
  const hub = read("/software/").split("<body")[1].split("</body>")[0];
  for (const page of SOFTWARE_PAGES) {
    const html = read(`/software/${page.slug}/`);
    assert.ok(hub.includes(`>${escape(page.cardDescription)}</span>`), page.slug);
    assert.ok(html.includes(`<meta name="description" content="${escape(page.metaDescription)}"`), page.slug);
    assert.ok(html.includes(`<title>${escape(page.seoTitle)}`), page.slug);
  }
});
