import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { db } from "../lib/booking/store.ts";
import { times } from "../lib/booking/schedule.ts";
import booking from "../api/demo-booking.ts";
import availability from "../api/demo-availability.ts";
import reminders from "../api/demo-reminders.ts";
import contact from "../api/contact.ts";

const admin = randomUUID();
const cron = randomUUID();
let dir, sql, started;
const lead = { name: "Lee", email: "lee@example.org", company: "Shop" };
const joinUrl = "https://zoom.us/j/123456?pwd=test";
const mail = [], tasks = [], meetings = [];
let zoomFailure, crmFailure, mailFailure;

before(async () => {
  // Private Unix socket, no network listener, never use a configured database.
  dir = mkdtempSync("/tmp/icc-test-");
  execFileSync("initdb", ["-D", dir, "-U", "icc", "-A", "trust", "--no-sync", "--locale=C", "-E", "UTF8"]);
  execFileSync("pg_ctl", ["-D", dir, "-l", dir + "/log", "-o", `-F -k ${dir} -h ''`, "-w", "start"]);
  started = true;
  Object.assign(process.env, {
    ICC_DATABASE_URL: "postgres:///postgres", PGHOST: dir, PGUSER: "icc", PGPORT: "5432",
    NEXT_PUBLIC_DEMO_BOOKING: "1", BOOKING_SECRET: randomUUID(), BOOKING_ADMIN_KEY: admin, CRON_SECRET: cron,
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
  mail.length = tasks.length = meetings.length = 0;
  zoomFailure = crmFailure = mailFailure = 0;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url === "https://zoom.us/oauth/token") return Response.json({ access_token: "mock" });
    const data = options.body ? JSON.parse(options.body) : {};
    if (url.startsWith("https://api.zoom.us/")) {
      meetings.push(options.method);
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

test("the seven-day window stays at 10–4 Toronto time across DST changes", () => {
  const week = times(Date.parse("2027-03-12T12:00:00Z"));
  assert.equal(week.length, 60);
  assert.equal(week[0], "2027-03-12T15:00:00.000Z");
  assert.equal(week[12], "2027-03-15T14:00:00.000Z");
  assert.equal(week[23], "2027-03-15T19:30:00.000Z");
});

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
  process.env.NEXT_PUBLIC_DEMO_BOOKING = "0";
  try {
    assert.equal((await call(booking, data)).status, 503);
    assert.equal((await call(availability)).status, 503);
  } finally { process.env.NEXT_PUBLIC_DEMO_BOOKING = "1"; }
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
  process.env.NEXT_PUBLIC_DEMO_BOOKING = "0";
  try {
    assert.equal((await call(booking, { action: "view", token })).body.slot, slot);
    assert.equal((await call(booking, move)).status, 503);
    assert.equal((await call(booking, cancel)).body.status, "cancelled");
  } finally { process.env.NEXT_PUBLIC_DEMO_BOOKING = "1"; }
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
    ["a".repeat(12001), "https://example.org", 413],
  ]) {
    const res = await booking.fetch(new Request("https://example.org/api/demo-booking", {
      method: "POST", headers: { origin, "Content-Type": "application/json" }, body,
    }));
    assert.equal(res.status, expected);
  }
  assert.deepEqual(mail, []);
});
