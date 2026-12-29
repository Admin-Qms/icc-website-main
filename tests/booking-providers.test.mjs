import assert from "node:assert/strict";
import test from "node:test";
import { SITE } from "../lib/site.ts";
import { connectionString } from "../lib/booking/store.ts";
import {
  ProviderError, createMeeting, moveMeeting, cancelMeeting,
  sendCode, sendNotice, syncLead,
} from "../lib/booking/providers.ts";

const lead = {
  email: "guest@example.org", name: "Guest", company: "Quality & Co",
  phone: "555-0100", message: "<script>example</script>", standard: "ISO 9001", request: "demo",
};
const booking = {
  ...lead, id: "demo-id", token: "private-link", version: 1, slot: "2027-03-16T15:00:00.000Z",
  joinUrl: "https://us02web.zoom.us/j/123456789?pwd=meeting", updatedAt: "2027-03-15T10:00:00.000Z",
  hostUrl: "https://example.org/api/demo-host/?t=host-secret",
};
const moved = { ...booking, slot: "2027-03-17T15:30:00.000Z", version: 2 };

function setup(t, handler) {
  const env = {
    ZOOM_CLIENT_ID: "test-client", ZOOM_ACCOUNT_ID: "test-account",
    ZOOM_CLIENT_SECRET: "test-secret", ZOOM_HOST_EMAIL: "host@example.org",
    CLICKUP_LIST_ID: "1234", CLICKUP_ASSIGNEE_ID: "56", CLICKUP_API_TOKEN: "test-clickup",
    CONTACT_FROM_EMAIL: "ICC <test@example.org>", RESEND_API_KEY: "test-mail",
  };
  for (const [key, value] of Object.entries(env)) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[key];
      else process.env[key] = previous;
    });
  }
  t.mock.method(globalThis, "fetch", handler);
}

test("a single scheduled Zoom meeting is moved and can be cancelled again without exposing host access", async t => {
  const requests = [];
  setup(t, async (url, options) => {
    requests.push({ url, ...options });
    if (url === "https://zoom.us/oauth/token") return Response.json({ access_token: "test-access" });
    if (options.method === "POST") {
      return Response.json({ id: 123456789, join_url: booking.joinUrl, start_url: "host-only" }, { status: 201 });
    }
    if (requests.length === 8) return Response.json({ code: 3001 }, { status: 404 });
    return new Response(null, { status: 204 });
  });
  const meeting = await createMeeting(booking.id, booking.slot);
  assert.deepEqual(meeting, { meetingId: "123456789", joinUrl: booking.joinUrl });
  await moveMeeting(meeting.meetingId, moved.slot);
  await cancelMeeting(meeting.meetingId);
  await cancelMeeting(meeting.meetingId);
  const [token, creation, , move, , cancellation] = requests;
  assert.equal(token.body.get("grant_type"), "account_credentials");
  assert.equal(token.body.get("account_id"), "test-account");
  assert.equal(creation.url, "https://api.zoom.us/v2/users/host%40example.org/meetings");
  assert.equal(creation.headers.Authorization, "Bearer test-access");
  const details = JSON.parse(creation.body);
  assert.equal(details.duration, 30);
  assert.equal(details.settings.use_pmi, false);
  assert.ok(details.topic.includes(booking.id));
  assert.equal(move.method, "PATCH");
  assert.equal(move.url, "https://api.zoom.us/v2/meetings/123456789");
  assert.equal(JSON.parse(move.body).start_time, "2027-03-17T15:30:00Z");
  assert.equal(cancellation.url, move.url);
  assert.equal(cancellation.method, "DELETE");
});

test("Zoom failures distinguish rejected requests from uncertain meeting creation and never leak secrets", async t => {
  let failure;
  setup(t, async url => {
    if (url === "https://zoom.us/oauth/token") {
      if (!failure) throw new Error("test-secret");
      return Response.json({ access_token: "test-access" });
    }
    return failure();
  });
  const cases = [
    [undefined, false],
    [() => Response.json({ message: "test-secret" }, { status: 403 }), false],
    [() => { throw new Error("test-secret"); }, true],
    [() => new Response(null, { status: 500 }), true],
    [() => Response.json({ id: 42, join_url: "https://zoom.us.example.org/j/42" }), true],
    [() => new Response("bad data"), true],
  ];
  for (const [reply, uncertain] of cases) {
    failure = reply;
    await assert.rejects(createMeeting(booking.id, booking.slot), error =>
      error instanceof ProviderError && error.uncertain === uncertain && !/test-secret/.test(error.message));
  }
});

test("verification and per-recipient Resend notices isolate management access and update the same calendar entry", async t => {
  const mail = [];
  setup(t, async (_, options) => {
    mail.push({ key: options.headers["Idempotency-Key"], ...JSON.parse(options.body) });
    return Response.json({ id: "sent" });
  });
  await sendCode(lead.email, "003217", "challenge");
  await sendNotice("confirmed", "guest", booking);
  await sendNotice("confirmed", "guest", booking);
  await sendNotice("confirmed", "host", booking);
  await sendNotice("moved", "guest", moved);
  await sendNotice("cancelled", "guest", { ...moved, version: 3 });
  await sendNotice("reminder", "guest", moved);

  const [verification, guest, retry, host, change, cancel, reminder] = mail;
  assert.match(verification.text, /003217/);
  assert.deepEqual(guest, retry);
  assert.deepEqual(host.to, [SITE.email]);
  assert.deepEqual(guest.to, [lead.email]);
  assert.equal(host.reply_to, lead.email);
  assert.ok(guest.html.includes(booking.joinUrl));
  assert.ok(guest.text.includes(`/book-demo/#manage=${booking.token}`));
  assert.ok(!JSON.stringify(host).includes(booking.token));
  assert.doesNotMatch(host.html, /<script>/);
  assert.equal(new Set(mail.map(email => email.key)).size, 6);
  const decode = email => Buffer.from(email.attachments[0].content, "base64").toString().replaceAll("\r\n ", "");
  const originalCalendar = decode(guest);
  assert.match(originalCalendar, /DTSTART:20270316T150000Z\r\nDTEND:20270316T153000Z/);
  assert.ok(originalCalendar.includes(booking.joinUrl));
  assert.doesNotMatch(originalCalendar, /private-link/);
  assert.equal(originalCalendar.match(/UID:.*/)[0], decode(change).match(/UID:.*/)[0]);
  assert.match(decode(change), /SEQUENCE:2/);
  assert.match(decode(change), /DTSTART:20270317T153000Z/);
  assert.match(decode(cancel), /STATUS:CANCELLED/);
  assert.ok(!cancel.text.includes(booking.joinUrl));
  assert.ok(reminder.text.includes(booking.joinUrl));
});

test("a lead and booking can be created independently and booking changes preserve ClickUp notes", async t => {
  const changes = [];
  setup(t, async (url, options) => {
    changes.push({ url, method: options.method, ...JSON.parse(options.body) });
    return Response.json({ id: "task" });
  });
  await syncLead(lead);
  const id = await syncLead(lead, booking);
  await syncLead(lead, moved, id);
  await syncLead(lead, moved, id, true);
  const [contact, created, changed, cancelled] = changes;
  assert.equal(contact.url, "https://api.clickup.com/api/v2/list/1234/task");
  assert.ok(contact.description.includes(lead.email));
  assert.deepEqual(contact.assignees, [56]);
  assert.ok(created.description.includes(booking.id));
  assert.doesNotMatch(JSON.stringify(changes), /private-link|zoom\.us/);
  assert.equal(changed.method, "PUT");
  assert.equal(changed.url, "https://api.clickup.com/api/v2/task/task");
  assert.notEqual(changed.name, created.name);
  assert.equal(changed.description, undefined);
  assert.equal(changed.assignees, undefined);
  assert.match(cancelled.name, /cancelled/i);
});

test("the database address drops what the client cannot send, and always checks the certificate", () => {
  assert.equal(connectionString("postgresql://u:p%40ss@db.example.org/main?sslmode=require&channel_binding=require"),
    "postgresql://u:p%40ss@db.example.org/main?sslmode=verify-full");
  assert.equal(connectionString("postgres:///postgres"), "postgres:///postgres");
});
