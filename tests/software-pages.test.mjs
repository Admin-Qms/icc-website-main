import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { SOFTWARE_PAGES } from "../lib/software-pages/index.ts";
import { MODULES, STANDARDS } from "../lib/site.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const words = (p) => [p.intro, ...p.sections.flatMap((s) => [s.heading, ...s.paragraphs, ...(s.bullets ?? [])]), ...p.faqs.flatMap((f) => [f.q, f.a])].join(" ").split(/\s+/).length;

test("software landing pages are complete, unique and link only to real pages", () => {
  assert.equal(new Set(SOFTWARE_PAGES.map((p) => p.slug)).size, SOFTWARE_PAGES.length);
  for (const p of SOFTWARE_PAGES) {
    assert.ok(p.seoTitle.length <= 65, `${p.slug} title is ${p.seoTitle.length} characters`);
    assert.ok(p.metaDescription.length >= 120 && p.metaDescription.length <= 160, `${p.slug} description is ${p.metaDescription.length} characters`);
    assert.ok(p.metaDescription.toLowerCase().includes(p.primaryKeyword.toLowerCase()), `${p.slug} description lacks "${p.primaryKeyword}"`);
    assert.ok(words(p) >= 1500, `${p.slug} has ${words(p)} words`);
    assert.ok(p.faqs.length >= 4, `${p.slug} needs FAQs`);
    if (p.standardCode) assert.ok(STANDARDS.some((s) => s.code === p.standardCode), `${p.slug}: unknown standard ${p.standardCode}`);
    for (const slug of p.moduleSlugs) assert.ok(MODULES.some((m) => m.slug === slug), `${p.slug}: unknown module ${slug}`);
    for (const slug of p.relatedGuides) assert.ok(existsSync(`${ROOT}content/guides/${slug}/guide.json`), `${p.slug}: no guide ${slug}`);
    for (const slug of p.relatedPosts) assert.ok(existsSync(`${ROOT}content/blog/${slug}.md`), `${p.slug}: no post ${slug}`);
    const text = JSON.stringify(p);
    assert.doesNotMatch(text, /\b(?:[Ww]e|[Oo]ur|us)\b/, `${p.slug} uses first person`);
    assert.doesNotMatch(text, /\$\s?\d|\d+\s?%|free trial|sign up/i, `${p.slug} states a price, percentage or trial`);
  }
});
