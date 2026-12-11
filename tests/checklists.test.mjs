import assert from "node:assert/strict";
import test from "node:test";
import { CHECKLIST_SLUGS, getChecklist } from "../lib/checklists.ts";

test("every offered checklist builds from its post with real checks", () => {
  for (const slug of CHECKLIST_SLUGS) {
    const list = getChecklist(slug);
    assert.ok(list, `${slug} has no published post`);
    assert.ok(list.items.length >= 4, `${slug} has only ${list.items.length} items`);
    const checks = list.items.reduce((n, item) => n + item.checks.length, 0);
    assert.ok(checks >= 8, `${slug} has only ${checks} checks`);
    for (const item of list.items) {
      assert.doesNotMatch(item.heading, /frequently asked|summary/i);
      for (const check of [item.heading, ...item.checks]) assert.doesNotMatch(check, /\]\(|\*\*/, `${slug}: Markdown left in "${check}"`);
    }
  }
});

test("posts without an offer have no checklist", () => {
  assert.equal(getChecklist("iso-13485-vs-iso-9001-differences-which-standard-does-your-plant-need"), undefined);
});
