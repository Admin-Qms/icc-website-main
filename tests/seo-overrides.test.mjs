import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { SEO_OVERRIDES } from "../lib/seo-overrides.ts";

const ROOT = new URL("..", import.meta.url).pathname;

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
