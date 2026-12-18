import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { SEO_OVERRIDES } from "../lib/seo-overrides.ts";
import { guideDates } from "../lib/guide-dates.ts";
import { sectionSchema } from "../lib/section-schema.ts";
import { withPagePreviews } from "../lib/social-metadata.ts";
import { INDUSTRIES, MODULES, OG_IMAGE, SITE, STANDARDS } from "../lib/site.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

test("search-result overrides fit Google's display and point at real pages", () => {
  for (const [path, { title, description }] of Object.entries(SEO_OVERRIDES)) {
    assert.ok(path.endsWith("/"), `${path} needs a trailing slash`);
    assert.ok(title.length <= 65, `${path} title is ${title.length} characters`);
    assert.ok(description.length >= 120 && description.length <= 160, `${path} description is ${description.length} characters`);
    const [, kind, a, b] = path.split("/");
    const file = kind === "blog" ? `content/blog/${a}.md` : `content/guides/${a}/chapters/${b}.md`;
    assert.ok(existsSync(ROOT + file), `${path} has no source page at ${file}`);
  }
});

test("page previews keep the original title, description, canonical and shared image", () => {
  for (const title of ["About Us", { absolute: "ISO Certification Questions, Answered" }]) {
    const fields = { title, description: "Page description", alternates: { canonical: "/answers" } };
    const metadata = withPagePreviews(fields);
    assert.deepEqual(metadata.alternates, fields.alternates);
    assert.equal(metadata.openGraph.url, fields.alternates.canonical);
    for (const output of [metadata, metadata.openGraph, metadata.twitter]) {
      assert.deepEqual(output.title, title);
      assert.equal(output.description, fields.description);
    }
    assert.deepEqual(metadata.openGraph.images, [OG_IMAGE]);
    assert.deepEqual(metadata.twitter.images, [OG_IMAGE.url]);
  }
});

test("a specialized preview never replaces the document title or description", () => {
  const fields = { title: "Page title", description: "Page description", alternates: { canonical: "/services/iso-17025" } };
  const preview = { title: "Lab Accreditation", description: "Laboratory accreditation" };
  const metadata = withPagePreviews(fields, preview);
  assert.equal(metadata.title, fields.title);
  assert.equal(metadata.description, fields.description);
  assert.equal(metadata.openGraph.title, preview.title);
  assert.equal(metadata.twitter.description, preview.description);
});

test("draft dates and same-day edits cannot backdate a published guide", () => {
  const publishedAt = "2026-10-22T13:15:00Z";
  const manifest = { slug: "guide", publishedAt };
  const chapter = { slug: "chapter", date: "2026-10-19" };
  for (const updated of [undefined, "2026-10-21", "2026-10-22"]) {
    assert.deepEqual(guideDates(manifest, { ...chapter, updated }), {
      published: publishedAt, modified: publishedAt,
    });
  }
  assert.equal(guideDates({ slug: "guide" }, chapter).published, chapter.date);
});

test("a guide update affects the introduction and leaves chapter updates independent", () => {
  const manifest = { slug: "guide", publishedAt: "2026-10-22T13:15:00Z", updated: "2026-10-30" };
  const chapter = { slug: "chapter", date: "2026-10-19", updated: "2026-10-25" };
  assert.equal(guideDates(manifest, chapter).modified, chapter.updated);
  const intro = { ...chapter, slug: manifest.slug };
  assert.equal(guideDates(manifest, intro).modified, manifest.updated);
  assert.equal(guideDates(manifest, { ...intro, updated: "2026-11-01" }).modified, "2026-11-01");
});

test("catalogue breadcrumbs use the existing index and detail URLs", () => {
  for (const [section, entries] of [["services", STANDARDS], ["solutions", MODULES], ["industries", INDUSTRIES]]) {
    for (const entry of entries) {
      const label = section === "services" ? entry.code : entry.name;
      const { url, breadcrumbs } = sectionSchema(section, entry.slug, label);
      const parent = `${SITE.url}/${section}/`;
      assert.equal(url, `${parent}${entry.slug}/`);
      const [first, last] = breadcrumbs.itemListElement;
      assert.equal(first.item, parent);
      assert.equal(last.item, url);
      assert.equal(last.name, label);
    }
  }
});
