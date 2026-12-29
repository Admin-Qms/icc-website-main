// PostgreSQL will not start on macOS without a locale.
process.env.LC_ALL ||= "C";
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { db } from "../lib/booking/store.ts";
import { formatFull } from "../lib/booking/rules.ts";
import { SITE } from "../lib/site.ts";
import booking from "../api/demo-booking.ts";
import availability from "../api/demo-availability.ts";
import host from "../api/demo-host.ts";
import reminders from "../api/demo-reminders.ts";
import contact from "../api/contact.ts";

const admin = randomUUID();
const cron = randomUUID();
let dir, sql, started;
const lead = { name: "Lee", email: "lee@example.org", company: "Shop" };
const joinUrl = "https://zoom.us/j/123456?pwd=test";
const mail = [], tasks = [], meetings = [], created = [];
const startUrl = "https://us02web.zoom.us/s/123456?zak=host";
let zoomList = [], startFailure, zoomFailure, crmFailure, mailFailure;

before(async () => {
  // Private Unix socket, no network listener, never use a configured database.
  dir = mkdtempSync("/tmp/icc-test-");
  execFileSync("initdb", ["-D", dir, "-U", "icc", "-A", "trust", "--no-sync", "--locale=C", "-E", "UTF8"]);
  execFileSync("pg_ctl", ["-D", dir, "-l", dir + "/log", "-o", `-F -k ${dir} -h ''`, "-w", "start"]);
  started = true;
  Object.assign(process.env, {
    ICC_DATABASE_URL: "postgres:///postgres", PGHOST: dir, PGUSER: "icc", PGPORT: "5432",
    BOOKING_SECRET: randomUUID(), BOOKING_ADMIN_KEY: admin, CRON_SECRET: cron,
    ZOOM_ACCOUNT_ID: "test", ZOOM_CLIENT_ID: "test", ZOOM_CLIENT_SECRET: "test", ZOOM_HOST_EMAIL: "host@example.org",
    CONTACT_FROM_EMAIL: "host@example.org", RESEND_API_KEY: "test",
    CLICKUP_API_TOKEN: "test", CLICKUP_LIST_ID: "1234", CLICKUP_ASSIGNEE_ID: "",
  });
  sql = db();
  assert.equal(sql.options.path, dir + "/.s.PGSQL.5432");
  execFileSync("psql", ["-X", "-v", "ON_ERROR_STOP=1", "-h", dir, "-U", "icc", "-d", "postgres", "-f", "scripts/booking.sql"]);
});

after(async () => {
  if (sql) await sql.end();
  if (started) execFileSync("pg_ctl", ["-D", dir, "-m", "fast", "-w", "stop"]);
  if (dir) rmSync(dir, { recursive: true, force: true });
});

beforeEach(async t => {
  await sql`truncate icc_demo_slots,icc_leads,icc_demo_codes,icc_demo_limits`;
  mail.length = tasks.length = meetings.length = created.length = 0;
  zoomList = [];
  startFailure = zoomFailure = crmFailure = mailFailure = 0;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url === "https://zoom.us/oauth/token") return Response.json({ access_token: "mock" });
    const data = options.body ? JSON.parse(options.body) : {};
    if (url.startsWith("https://api.zoom.us/")) {
      if (url === "https://api.zoom.us/v2/meetings/123456" && options.method === "GET") {
        return startFailure ? new Response(null, { status: startFailure }) : Response.json({ start_url: startUrl });
      }
      if (options.method === "GET") return zoomList ? Response.json({ meetings: zoomList }) : new Response(null, { status: 500 });
      meetings.push(options.method);
      if (options.method === "POST") created.push(data);
      if (zoomFailure) return new Response(null, { status: zoomFailure });
      return options.method === "POST" ? Response.json({ id: 123456, join_url: joinUrl, start_url: "forbidden" })
        : new Response(null, { status: 204 });
    }
    if (url === "https://api.resend.com/emails") {
      if (mailFailure) return new Response(null, { status: mailFailure });
      mail.push(data);
      return Response.json({ id: options.headers["Idempotency-Key"] });
    }
    if (url.startsWith("https://api.clickup.com/")) {
      if (crmFailure) return new Response(null, { status: crmFailure });
      tasks.push({ data, method: options.method, url });
      return Response.json({ id: "abc" });
    }
    throw new Error("Unexpected endpoint");
  });
});

async function call(api, data, key) {
  const headers = { "Content-Type": "application/json" };
  if (key) headers.Authorization = "Bearer " + key;
  const req = new Request("https://example.org/api", {
    method: data ? "POST" : "GET", headers, body: data ? JSON.stringify(data) : undefined,
  });
  const res = await api.fetch(req);
  return { status: res.status, body: await res.json() };
}
async function slots() {
  const result = await call(availability);
  assert.equal(result.status, 200);
  return result.body.slots;
}
async function verify(slot, email = lead.email) {
  const result = await call(booking, { action: "code", ...lead, slot, email });
  assert.equal(result.status, 200);
  const code = mail.at(-1).text.match(/\b\d{6}\b/)[0];
  return { action: "book", challenge: result.body.challenge, code };
}

test("only the host can block slots, and verification never reserves one", async () => {
  const [slot, other] = await slots();
  const proof = await verify(slot);
  const block = { action: "block", slots: [slot, other] };
  assert.equal((await call(availability, block, "wrong")).status, 401);
  assert.equal((await slots())[0], slot);
  assert.equal((await call(availability, block, admin)).status, 200);
  assert.ok(!(await slots()).includes(slot));
  assert.equal((await call(booking, proof)).status, 409);
  assert.deepEqual(meetings, []);
  assert.equal((await call(availability, { ...block, action: "open" }, admin)).status, 200);
  assert.equal((await slots())[0], slot);
});

test("concurrent booking, retry, stale edit, reschedule and cancellation keep one meeting and task", async () => {
  const [slot, next] = await slots();
  const proofs = [await verify(slot), await verify(slot, "second@example.org")];
  const results = await Promise.all(proofs.map(proof => call(booking, proof)));
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
  const index = results.findIndex(r => r.status === 200);
  const confirmed = results[index].body;
  const { token } = confirmed;
  assert.equal(confirmed.joinUrl, joinUrl);
  assert.deepEqual((await call(booking, proofs[index])).body, confirmed);
  assert.equal(mail.length, 4);
  assert.ok(mail[2].text.includes(token));
  assert.ok(!mail[3].text.includes(token));
  assert.ok(!(await slots()).includes(slot));
  assert.equal((await call(booking, { action: "view", token: token + "x" })).status, 404);
  assert.deepEqual((await call(booking, { action: "view", token })).body, confirmed);
  assert.equal((await call(availability, { action: "block", slots: [next, slot] }, admin)).status, 409);
  assert.ok((await slots()).includes(next));
  const move = { action: "move", token, previousSlot: slot, slot: next };
  assert.equal((await call(booking, move)).body.slot, next);
  assert.equal((await call(booking, move)).status, 409);
  assert.equal((await slots())[0], slot);
  const cancel = { action: "cancel", token, previousSlot: next };
  assert.equal((await call(booking, cancel)).body.status, "cancelled");
  assert.equal((await call(booking, cancel)).body.status, "cancelled");
  assert.equal((await call(booking, { ...move, previousSlot: next, slot })).body.status, "cancelled");
  assert.ok((await slots()).includes(next));
  assert.deepEqual(meetings, ["POST", "PATCH", "DELETE"]);
  assert.deepEqual(tasks.map(t => t.method), ["POST", "PUT", "PUT"]);
  assert.ok(tasks[2].data.name.includes("Cancelled"));
  assert.ok(!JSON.stringify(tasks).includes(token));
  assert.equal(mail.length, 8);
});

test("off-hours, bot, expired and guessed codes, rate limits and unconfigured requests fail safely", async () => {
  const [slot] = await slots();
  const data = { action: "code", ...lead, slot };
  assert.equal((await call(booking, { ...data, slot: "2001-01-01" })).status, 409);
  await call(booking, { ...data, botcheck: "yes" });
  assert.equal(mail.length, 0);
  const proof = await verify(slot);
  const wrong = proof.code === "000000" ? "111111" : "000000";
  for (let i = 0; i < 5; i++) assert.equal((await call(booking, { ...proof, code: wrong })).status, 400);
  assert.equal((await call(booking, proof)).status, 400);
  const expired = await verify(slot);
  await sql`update icc_demo_codes set created_at=now()-interval '11 minutes'`;
  assert.equal((await call(booking, expired)).status, 400);
  await verify(slot);
  assert.equal((await call(booking, data)).status, 429);
  assert.deepEqual(meetings, []);
  process.env.DEMO_BOOKING_PAUSED = "1";
  try {
    assert.equal((await call(booking, data)).status, 503);
    assert.equal((await call(availability)).status, 503);
  } finally { delete process.env.DEMO_BOOKING_PAUSED; }
});

test("Zoom refusal frees a slot, uncertain response holds it for reconciliation", async () => {
  const [slot] = await slots();
  const proof = await verify(slot);
  zoomFailure = 403;
  assert.equal((await call(booking, proof)).status, 503);
  assert.ok((await slots()).includes(slot));
  zoomFailure = 503;
  assert.equal((await call(booking, proof)).status, 409);
  assert.equal((await call(booking, proof)).status, 409);
  assert.ok(!(await slots()).includes(slot));
  assert.equal(meetings.length, 2);
  assert.equal(mail.length, 1);
  assert.equal(tasks.length, 0);
});

test("failed email and ClickUp writes retry without another Zoom meeting, and reminders only send once", async () => {
  const proof = await verify((await slots())[0]);
  mailFailure = crmFailure = 429;
  assert.equal((await call(booking, proof)).status, 200);
  assert.equal(mail.length, 1);
  assert.equal(tasks.length, 0);
  mailFailure = crmFailure = 0;
  assert.equal((await call(reminders)).status, 401);
  assert.equal((await call(reminders, undefined, cron)).status, 200);
  assert.equal(mail.length, 3);
  await sql`update icc_leads set slot=now()+interval '3 hours'`;
  await call(reminders, undefined, cron);
  await call(reminders, undefined, cron);
  assert.equal(mail.length, 4);
  assert.match(mail.at(-1).subject, /Reminder/);
  assert.equal(tasks.length, 1);
  assert.equal(meetings.length, 1);
});

test("contact form email continues with ClickUp down, and an identical retry yields only one lead", async () => {
  crmFailure = 429;
  assert.equal((await call(contact, lead)).status, 200);
  crmFailure = 0;
  await call(contact, lead);
  await call(reminders, undefined, cron);
  assert.equal(tasks.length, 1);
  assert.equal(tasks[0].method, "POST");
  assert.ok(tasks[0].data.description.includes(lead.email));
});

test("a refused edit preserves the meeting and a pause still permits cancellation", async () => {
  const [slot, next] = await slots();
  const { token } = (await call(booking, await verify(slot))).body;
  const cancel = { action: "cancel", token, previousSlot: slot };
  const move = { ...cancel, action: "move", slot: next };
  zoomFailure = 403;
  assert.equal((await call(booking, move)).status, 503);
  assert.equal((await call(booking, cancel)).status, 503);
  assert.equal((await slots())[0], next);
  assert.equal(tasks.length, 1);
  assert.equal(mail.length, 3);
  zoomFailure = 0;
  process.env.DEMO_BOOKING_PAUSED = "1";
  try {
    assert.equal((await call(booking, { action: "view", token })).body.slot, slot);
    assert.equal((await call(booking, move)).status, 503);
    assert.equal((await call(booking, cancel)).body.status, "cancelled");
  } finally { delete process.env.DEMO_BOOKING_PAUSED; }
  assert.equal((await slots())[0], slot);
});

test("lost ClickUp create responses are flagged for review instead of duplicating leads", async () => {
  crmFailure = 503;
  const proof = await verify((await slots())[0]);
  assert.equal((await call(booking, proof)).status, 200);
  crmFailure = 0;
  await call(reminders, undefined, cron);
  const [row] = await sql`select crm_review, crm_pending from icc_leads`;
  assert.ok(row.crm_review && row.crm_pending);
  assert.deepEqual(tasks, []);
});

test("cross-site changes, malformed payloads and oversize messages are refused", async () => {
  for (const [body, origin, expected] of [
    ['{"action":"view"}', "https://other.example", 403],
    ['{', "https://example.org", 400],
    ["a".repeat(24001), "https://example.org", 413],
  ]) {
    const res = await booking.fetch(new Request("https://example.org/api/demo-booking", {
      method: "POST", headers: { origin, "Content-Type": "application/json" }, body,
    }));
    assert.equal(res.status, expected);
  }
  assert.deepEqual(mail, []);
});

test("a time with any other Zoom meeting is hidden, refused and freed again when that meeting goes", async () => {
  const [slot, next] = await slots();
  const proof = await verify(slot);
  zoomList = [{ id: 9, start_time: slot, duration: 30 }, { id: 10, topic: "No fixed time" }];
  assert.ok(!(await slots()).includes(slot));
  const host = (await call(availability, { action: "list" }, admin)).body.schedule;
  assert.equal(host.find(item => item.slot === slot).state, "busy");
  const refused = await call(booking, proof);
  assert.equal(refused.status, 409);
  assert.equal(refused.body.code, "slot_taken");
  assert.deepEqual(meetings, []);
  zoomList = [];
  assert.ok((await slots()).includes(slot));
  const { token } = (await call(booking, proof)).body;
  // Its own meeting never blocks a move, another one does.
  zoomList = [{ id: 123456, start_time: slot, duration: 60 }];
  assert.equal((await call(booking, { action: "move", token, previousSlot: slot, slot: next })).body.slot, next);
  zoomList = [{ id: 9, start_time: slot, duration: 30 }];
  assert.equal((await call(booking, { action: "move", token, previousSlot: next, slot })).body.code, "slot_taken");
  assert.equal((await call(booking, { action: "view", token })).body.slot, next);
});

test("times are never guessed, and nothing is booked, when Zoom's list cannot be read", async () => {
  const [slot] = await slots();
  const proof = await verify(slot);
  zoomList = null;
  assert.equal((await call(availability)).status, 503);
  assert.equal((await call(booking, proof)).status, 503);
  assert.deepEqual(meetings, []);
  zoomList = [];
  assert.ok((await slots()).includes(slot));
});

test("the visitor reads their own time zone, the team reads Toronto time and every detail", async () => {
  const [slot] = await slots();
  const result = await call(booking, { action: "code", ...lead, slot, timeZone: "America/Vancouver", standard: "ISO 9001", phone: "+1 416 555 0123", message: "First audit in March" });
  const code = mail.at(-1).text.match(/\b\d{6}\b/)[0];
  const booked = await call(booking, { action: "book", challenge: result.body.challenge, code });
  assert.equal(booked.body.emailed, true);
  const [guest, team] = mail.slice(1);
  assert.ok(guest.subject.includes(formatFull(slot, "America/Vancouver")));
  assert.doesNotMatch(guest.text, /First audit|Lee|Shop/);
  assert.ok(team.subject.includes(formatFull(slot, "America/Toronto")));
  for (const part of [formatFull(slot, "America/Vancouver"), "ISO 9001", "+1 416 555 0123", "First audit in March", "Shop"]) assert.ok(team.text.includes(part), part);
  const moved = await call(booking, { action: "move", token: booked.body.token, previousSlot: slot, slot: (await slots())[1], timeZone: "America/Toronto", offset: 60 });
  assert.equal(moved.status, 200);
  assert.ok(mail.at(-2).subject.includes(formatFull(moved.body.slot, "+01:00")));
  assert.equal(created[0].settings.join_before_host, true);
  assert.equal(created[0].settings.waiting_room, false);
  assert.doesNotMatch(JSON.stringify(created), /Shop|Lee|example\.org/);
  assert.equal((await call(booking, { action: "code", ...lead, slot, timeZone: "Mars/Base" })).status, 400);
  assert.equal((await call(booking, { action: "code", ...lead, slot, standard: "ISO 0" })).status, 400);
});

test("a test recipient replaces the team in bookings and enquiries", async () => {
  process.env.CONTACT_TEAM_EMAIL = "tester@example.org";
  try {
    await call(booking, await verify((await slots())[0]));
    assert.equal((await call(contact, { ...lead, message: "Trial" })).status, 200);
  } finally { delete process.env.CONTACT_TEAM_EMAIL; }
  assert.deepEqual(mail.map(email => email.to[0]), [lead.email, lead.email, "tester@example.org", "tester@example.org"]);
  assert.ok(!JSON.stringify(mail).includes(SITE.email));
});

test("one address holds at most two upcoming calls, even when booking at the same moment", async () => {
  const [a, b, c] = await slots();
  const proofs = [await verify(a), await verify(b), await verify(c)];
  const results = await Promise.all(proofs.map(proof => call(booking, proof)));
  assert.deepEqual(results.map(result => result.status).sort(), [200, 200, 409]);
  const refused = results.findIndex(result => result.status === 409);
  assert.match(results[refused].body.error, /already have two calls/);
  assert.equal(results[refused].body.code, undefined);
  assert.ok((await slots()).includes([a, b, c][refused]));
  assert.equal(meetings.length, 2);
  const kept = results.find(result => result.status === 200).body;
  await call(booking, { action: "cancel", token: kept.token, previousSlot: kept.slot });
  assert.equal((await call(booking, proofs[refused])).status, 200);
});

test("a call can only be moved so often, and can still be cancelled", async () => {
  const free = await slots();
  const { token } = (await call(booking, await verify(free[0]))).body;
  const move = index => call(booking, { action: "move", token, previousSlot: free[index], slot: free[index + 1] });
  for (let i = 0; i < 5; i++) assert.equal((await move(i)).status, 200);
  assert.equal((await move(5)).status, 429);
  await sql`truncate icc_demo_limits`;
  await sql`update icc_leads set version=10`;
  assert.match((await move(5)).body.error, /too many times/);
  assert.equal((await call(booking, { action: "cancel", token, previousSlot: free[5] })).body.status, "cancelled");
});

test("only the team's email opens the call as host, and it falls back to joining", async () => {
  const [slot] = await slots();
  const booked = (await call(booking, await verify(slot))).body;
  const [guest, team] = mail.slice(1);
  const calendar = email => Buffer.from(email.attachments[0].content, "base64").toString().replace(/\r\n /g, "");
  const link = team.text.match(/https:\S+demo-host\S+/)[0];
  assert.ok(link.startsWith(SITE.url));
  assert.match(team.html, /demo-host[^>]*>[^<]*Join the Zoom call/);
  assert.ok(calendar(team).includes(link));
  // A reply would quote the link, so it must not go to the visitor.
  assert.deepEqual([team.reply_to, guest.reply_to], [SITE.email, SITE.email]);
  assert.ok(team.html.includes(`mailto:${lead.email}`));
  for (const shown of [JSON.stringify(guest), calendar(guest), JSON.stringify(booked), JSON.stringify(tasks)]) assert.doesNotMatch(shown, /demo-host/);
  const open = url => host.fetch(new Request(url));
  const opened = await open(link);
  assert.equal(opened.status, 302);
  assert.equal(opened.headers.get("location"), startUrl);
  assert.match(opened.headers.get("cache-control"), /no-store/);
  startFailure = 400;
  assert.equal((await open(link)).headers.get("location"), joinUrl);
  startFailure = 0;
  // The visitor's own link, a changed one and none at all give nothing.
  for (const token of [booked.token, new URL(link).searchParams.get("t") + "x", ""]) {
    const refused = await open(`${SITE.url}/api/demo-host/?t=${token}`);
    assert.equal(refused.status, 404);
    assert.equal(refused.headers.get("location"), null);
  }
  await call(booking, { action: "cancel", token: booked.token, previousSlot: slot });
  assert.equal(mail.at(-1).reply_to, lead.email);
  assert.doesNotMatch(JSON.stringify(mail.at(-1)), /demo-host/);
  assert.equal((await open(link)).status, 410);
  await sql`update icc_leads set state='confirmed', slot=now()-interval '25 hours'`;
  assert.equal((await open(link)).status, 410);
});
