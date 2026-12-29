import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { checkPartnerExport } from "../scripts/check-partner-export.mjs";
import { acceptScopedAnswer } from "../lib/chatScope.ts";

test("the release gate covers article and guide output, client scripts and media", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "icc-export-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  assert.throws(() => checkPartnerExport(dir), /Missing website export/);
  writeFileSync(join(dir, "index.html"), "Keep your QMS audit-ready");
  for (const [path, value] of [
    ["blog/post/index.html", '<meta content="YourQMS">'],
    ["guides/page.txt", "Q&#117;ro"],
    ["_next/static/chunk.js", "your\\u0071ms"],
    ["images/YourQMS.webp", ""],
    ["images/photo.jpg", Buffer.from("\0EXIF\0YourQMS\0")],
    ["videos/intro.vtt", "https://%79ourqms.com"],
    ["videos/metadata.mp4", Buffer.from("\0\0\0\x0cmdatqURO\0\0\0\x0cmoovQuro")],
    ["llms.txt", "your\u200bqms"],
  ]) {
    const file = join(dir, path);
    mkdirSync(join(file, ".."), { recursive: true });
    writeFileSync(file, value);
    assert.throws(() => checkPartnerExport(dir), /Private product reference/, path);
    rmSync(file);
  }
  writeFileSync(join(dir, "videos/video.mp4"), Buffer.from("\0\0\0\x0cmdatqURO"));
  checkPartnerExport(dir);
});

test("the chat guard keeps ordinary replies and replaces brand disclosures", () => {
  const chat = answer => acceptScopedAnswer(JSON.stringify({ in_scope: true, answer }));
  assert.equal(chat("Review your QMS."), "Review your QMS.");
  for (const disclosure of ["YourQMS", "QURO", "your%71ms.com"]) {
    const reply = chat(disclosure);
    assert.match(reply, /\/contact\//);
    assert.doesNotMatch(reply, /yourqms|quro/i);
  }
});

test("lead analytics separates requests without passing visitor details", async (t) => {
  const previous = process.env.NODE_ENV;
  const original = globalThis.window;
  t.after(() => {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
    if (original === undefined) delete globalThis.window;
    else globalThis.window = original;
  });
  process.env.NODE_ENV = "production";
  const { trackLead, analyticsEnabled } = await import("../lib/analytics.ts?partner");
  const events = [];
  globalThis.window = { location: { hostname: "localhost" }, gtag: (...args) => events.push(args) };
  trackLead("contact_form");
  window.location.hostname = "isocertificationconsultants.ca";
  trackLead("visitor@example.invalid");
  assert.equal(events.length, 0);
  const sources = {
    demo_booking: "demo_confirmed",
    contact_form: "demo_request", contact_form_compact: "demo_request",
    checklist_download: "download", assessment_breakdown: "assessment", chat_follow_up: "chat",
  };
  for (const source of Object.keys(sources)) trackLead(source);
  assert.deepEqual(events, analyticsEnabled ? Object.entries(sources).map(([lead_source, lead_type]) =>
    ["event", "generate_lead", { lead_source, lead_type }]) : []);
  window.gtag = () => { throw new Error("Tag blocked"); };
  assert.doesNotThrow(() => trackLead("contact_form"));
});
