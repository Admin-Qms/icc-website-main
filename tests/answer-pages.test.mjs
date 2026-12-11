import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { ANSWER_PAGES } from "../lib/answer-pages/index.ts";
import { SOFTWARE_PAGES } from "../lib/software-pages/index.ts";
import { MODULES, STANDARDS } from "../lib/site.ts";

const ROOT = new URL("..", import.meta.url).pathname;
const count = (t) => t.trim().split(/\s+/).length;
const words = (p) => count([p.intro, ...p.sections.flatMap((s) => [s.heading, ...s.paragraphs, ...(s.bullets ?? [])]), ...p.faqs.flatMap((f) => [f.q, f.a])].join(" "));

test("answer pages are complete, quotable and link only to real pages", () => {
  assert.ok(ANSWER_PAGES.length >= 2);
  assert.equal(new Set(ANSWER_PAGES.map((p) => p.slug)).size, ANSWER_PAGES.length);
  for (const p of ANSWER_PAGES) {
    assert.ok(p.seoTitle.length <= 65, `${p.slug} title is ${p.seoTitle.length} characters`);
    assert.ok(p.metaDescription.length >= 120 && p.metaDescription.length <= 160, `${p.slug} description is ${p.metaDescription.length} characters`);
    assert.ok(p.metaDescription.toLowerCase().includes(p.primaryKeyword.toLowerCase()), `${p.slug} description lacks "${p.primaryKeyword}"`);
    assert.ok(words(p) >= 1500, `${p.slug} has ${words(p)} words`);
    const qa = count(p.quickAnswer.answer);
    assert.ok(qa >= 40 && qa <= 60, `${p.slug} quick answer is ${qa} words`);
    assert.ok(p.keyFacts.length >= 3, `${p.slug} needs key facts`);
    assert.match(p.updated, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(p.faqs.length >= 4, `${p.slug} needs FAQs`);
    if (p.standardCode) assert.ok(STANDARDS.some((s) => s.code === p.standardCode), `${p.slug}: unknown standard`);
    for (const slug of p.moduleSlugs) assert.ok(MODULES.some((m) => m.slug === slug), `${p.slug}: unknown module ${slug}`);
    for (const slug of p.relatedGuides) assert.ok(existsSync(`${ROOT}content/guides/${slug}/guide.json`), `${p.slug}: no guide ${slug}`);
    for (const slug of p.relatedPosts) assert.ok(existsSync(`${ROOT}content/blog/${slug}.md`), `${p.slug}: no post ${slug}`);
    const text = JSON.stringify(p);
    assert.doesNotMatch(text, /\b(?:[Ww]e|[Oo]ur|us)\b/, `${p.slug} uses first person`);
    assert.doesNotMatch(text, /\$\s?\d|\d+\s?%|free trial|sign up|YourQMS|Quro/i, `${p.slug} states a price, percentage, trial or product name`);
  }
});

test("software pages carry a stand-alone quick answer", () => {
  for (const p of SOFTWARE_PAGES) {
    assert.ok(p.quickAnswer, `${p.slug} has no quick answer`);
    const n = count(p.quickAnswer.answer);
    assert.ok(n >= 40 && n <= 60, `${p.slug} quick answer is ${n} words`);
    assert.doesNotMatch(p.quickAnswer.answer, /this page|below/i, `${p.slug} quick answer is not stand-alone`);
  }
});

test("standard pages carry a stand-alone quick answer", async () => {
  const { readdirSync } = await import("node:fs");
  const dir = `${ROOT}lib/page-copy/services/`;
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".ts"))) {
    const copy = (await import(`${dir}${file}`)).default;
    assert.ok(copy.quickAnswer, `${file} has no quick answer`);
    const n = count(copy.quickAnswer.answer);
    assert.ok(n >= 40 && n <= 60, `${file} quick answer is ${n} words`);
    assert.doesNotMatch(copy.quickAnswer.answer, /this page|below/i, `${file} quick answer is not stand-alone`);
    assert.ok(copy.faqs.length >= 5, `${file} has ${copy.faqs.length} FAQs`);
  }
});
