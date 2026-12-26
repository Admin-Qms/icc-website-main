import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { articleLinks, guideLinks } from "../lib/article-links.ts";
import { MODULES } from "../lib/site.ts";
import { SOFTWARE_PAGES } from "../lib/software-pages/index.ts";

const read = (url) => readFileSync(join(process.env.SEO_EXPORT_DIR || "out", url, "index.html"), "utf8");
const escape = (text) => text.replaceAll("&", "&amp;").replaceAll("'", "&#x27;").replaceAll('"', "&quot;")
  .replaceAll("<", "&lt;").replaceAll(">", "&gt;");

test("each reviewed post and chapter links its existing phrase once to an exported page", () => {
  const sources = [
    ...Object.entries(articleLinks).map(([slug, link]) => [`/blog/${slug}/`, link]),
    ...Object.entries(guideLinks).map(([slug, link]) => [`/guides/${slug}/`, link]),
  ];
  for (const [slug, { href, text }] of sources) {
    const body = read(slug).split("<body")[1].split("</body>")[0];
    const links = [...body.matchAll(/<a\b([^>]*)>([^<]+)<\/a>/g)];
    const matches = links.filter(([, attrs, label]) => attrs.includes(`href="${href}"`) && label === escape(text));
    assert.equal(matches.length, 1, `${slug} → ${href}`);
    assert.ok(read(href).includes("<h1"), href);
  }
});

test("module headings describe the workflow independently of the search title", () => {
  for (const module of MODULES) {
    const html = read(`/solutions/${module.slug}/`);
    const heading = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1].replace(/<[^>]+>/g, "").trim();
    assert.ok(heading && heading !== module.name, module.slug);
    assert.doesNotMatch(heading, /\bsoftware\b/i, module.slug);
    assert.ok(html.includes(`<title>${escape(module.seoTitle)}`), module.slug);
  }
});

test("consulting pages link to the appropriate buyer question in the main content", () => {
  for (const [standard, slug] of [
    ["iso-9001", "iso-9001-certification-timeline-canada"],
    ["iatf-16949", "iso-9001-vs-iatf-16949"],
  ]) {
    const body = read(`/services/${standard}/`).split("<main>")[1].split("</main>")[0];
    assert.ok(body.includes(`href="/answers/${slug}/"`), standard);
  }
});

test("the linked consultant credit appears once before the first software section", () => {
  for (const page of SOFTWARE_PAGES) {
    const article = read(`/software/${page.slug}/`).split("<article")[1].split("</article>")[0];
    const credit = 'href="/about/anthony-mannella/"';
    assert.equal(article.split(credit).length, 2, page.slug);
    assert.ok(article.indexOf(credit) < article.indexOf("<h2"), page.slug);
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
