import { randomInt, randomUUID } from "node:crypto";
import { BookingError, db, equal, limit, managementToken, sign, type Entry } from "./store.ts";
import { checkSlot } from "./schedule.ts";
import { BOOKING, isFree, isTimeZone, visitorZone } from "./rules.ts";
import { STANDARDS } from "../site.ts";
import { cancelMeeting, createMeeting, moveMeeting, ProviderError, sendCode, upcomingMeetings } from "./providers.ts";
import { deliver } from "./delivery.ts";

type Input = Record<string, unknown>;
// A verified address could otherwise fill the calendar, or keep moving a call and send
// the team an email each time.
const MAX_UPCOMING = 2;
const MAX_CHANGES = 10;
const idPattern = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const conflict = () => new BookingError(409, "That time has just been taken. Please choose another.", "slot_taken");
const changing = () => new BookingError(409, "We’re checking this booking with Zoom. Please check your email or contact ICC before booking again.");
const invalidCode = () => new BookingError(400, "Invalid or expired code. Check your email or request a new code.");

function field(data: Input, name: string, max: number, optional = false) {
  const value = data[name] ?? "";
  if (typeof value !== "string" || (!optional && !value.trim()) || value.length > max ||
    (name !== "message" && Array.from(value).some(c => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127)) || value.includes("\0")) {
    throw new BookingError(400, "Check your contact details.");
  }
  return value.trim();
}

export async function challenge(data: Input, ip: string) {
  const { slot } = data;
  checkSlot(slot);
  const lead = {
    name: field(data, "name", 100), email: field(data, "email", 254).toLowerCase(),
    company: field(data, "company", 160), phone: field(data, "phone", 40, true),
    message: field(data, "message", 5000, true), request: "demo", standard: field(data, "standard", 80, true),
    timeZone: field(data, "timeZone", 60, true) || BOOKING.timeZone,
  };
  if (!/^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(lead.email)) throw new BookingError(400, "Check your email.");
  if (!isTimeZone(lead.timeZone)) throw new BookingError(400, "Check your time zone.");
  lead.timeZone = visitorZone(slot, lead.timeZone, data.offset);
  if (lead.standard === "not-sure") lead.standard = "Not sure yet";
  else if (lead.standard && !STANDARDS.some(standard => standard.code === lead.standard)) throw new BookingError(400, "Choose a standard from the list.");
  const id = randomUUID();
  if (data.botcheck) return { challenge: id };
  await limit("ip:" + ip, 10);
  await limit("email:" + lead.email, 3);
  const sql = db();
  const [held] = await sql`select 1 from icc_demo_slots where slot=${slot}`;
  if (held) throw conflict();
  const code = randomInt(1_000_000).toString().padStart(6, "0");
  await sql`insert into icc_demo_codes (id,booking_id,slot,lead,digest)
    values (${id},${randomUUID()},${slot},${sql.json(lead)},${sign(id + ":" + code)})`;
  await sendCode(lead.email, code, id);
  return { challenge: id };
}

function current(row: Entry) {
  if (row.state === "cancelled") return { status: "cancelled", slot: row.slot.toISOString() };
  if (row.state !== "confirmed") throw changing();
  return { status: "confirmed", slot: row.slot.toISOString(), joinUrl: row.join_url, token: managementToken(row.id), emailed: !row.guest_pending };
}

export async function book(data: Input) {
  const { challenge: proofId, code } = data;
  if (typeof proofId !== "string" || !idPattern.test(proofId) || typeof code !== "string" || !/^\d{6}$/.test(code)) throw invalidCode();
  const claim = await db().begin(async sql => {
    const [proof] = await sql`select * from icc_demo_codes where id=${proofId}
      and created_at > now() - interval '10 minutes' and attempts < 5 for update`;
    if (!proof) throw invalidCode();
    if (!equal(proof.digest, sign(proofId + ":" + code))) {
      await sql`update icc_demo_codes set attempts=attempts+1 where id=${proofId}`;
      return null; // Commit the failed attempt before rejecting the request.
    }
    const id = proof.booking_id as string;
    const [prior] = await sql<Entry[]>`select * from icc_leads where id=${id}`;
    if (prior) return { prior };
    const slot = proof.slot.toISOString() as string;
    checkSlot(slot);
    // Bookings for one address take turns, so two at once cannot both pass the count.
    await sql`select pg_advisory_xact_lock(hashtext(${proof.lead.email}))`;
    const [{ upcoming }] = await sql`select count(*)::int as upcoming from icc_leads
      where lead->>'email'=${proof.lead.email} and state in ('creating','confirmed','moving') and slot > now()`;
    if (upcoming >= MAX_UPCOMING) throw new BookingError(409, "You already have two calls booked. Use the link in your booking email to move or cancel one.");
    await sql`insert into icc_leads (id,lead,slot,state)
      values (${id},${sql.json(proof.lead)},${slot},'creating')`;
    const held = await sql`insert into icc_demo_slots values (${slot},${id}) on conflict do nothing`;
    if (!held.count) throw conflict();
    return { id, slot };
  });
  if (!claim) throw invalidCode();
  if (claim.prior) return current(claim.prior);
  return finish(claim.id, "creating", claim.slot);
}

export async function manage(data: Input) {
  const { action, token, previousSlot, slot } = data;
  const id = typeof token === "string" ? token.split(".")[0] : "";
  const denied = new BookingError(404, "This booking link is invalid or expired.");
  if (typeof token !== "string" || !idPattern.test(id) || !equal(token, managementToken(id))) throw denied;
  if (action === "move") await limit("move:" + id, 5);
  const row = await db().begin(async sql => {
    const [entry] = await sql<Entry[]>`select * from icc_leads where id=${id} and state <> 'enquiry' for update`;
    if (!entry || entry.slot.getTime() <= Date.now()) throw denied;
    if (action === "view" || entry.state === "cancelled") return entry;
    if (entry.state !== "confirmed") throw changing();
    if (entry.slot.toISOString() !== previousSlot) throw new BookingError(409, "Booking changed. Reopen the latest confirmation.");
    if (action === "move") {
      if (entry.version >= MAX_CHANGES) throw new BookingError(409, "This call has been moved too many times. Reply to your booking email and we will arrange a time.");
      checkSlot(slot);
      const held = await sql`insert into icc_demo_slots values (${slot},${id}) on conflict do nothing`;
      if (!held.count) throw conflict();
      const zone = field(data, "timeZone", 60, true);
      if (zone && isTimeZone(zone)) {
        await sql`update icc_leads set lead=lead || ${sql.json({ timeZone: visitorZone(slot, zone, data.offset) })} where id=${id}`;
      }
    }
    await sql`update icc_leads set state=${action === "move" ? "moving" : "cancelling"},updated_at=now() where id=${id}`;
    return entry;
  });
  if (action === "view" || row.state === "cancelled") return current(row);
  return action === "move"
    ? finish(id, "moving", slot as string, row)
    : finish(id, "cancelling", row.slot.toISOString(), row);
}

// Never hold a DB transaction open while provisioning Zoom. The durable pending
// state and both reservations survive process death or a lost provider response.
async function finish(id: string, op: "creating" | "moving" | "cancelling", slot: string, prior?: Entry) {
  let meetingId = prior?.meeting_id;
  let joinUrl = prior?.join_url;
  let taken = false;
  try {
    // The database knows this site's bookings. Zoom also knows meetings made elsewhere.
    if (op !== "cancelling") {
      const others = (await upcomingMeetings()).filter(meeting => meeting.id !== prior?.meeting_id);
      taken = !isFree(slot, others);
      if (taken) throw new ProviderError("Zoom time busy");
    }
    if (op === "creating") ({ meetingId, joinUrl } = await createMeeting(id, slot));
    else if (op === "moving") await moveMeeting(prior!.meeting_id, slot);
    else await cancelMeeting(prior!.meeting_id);
  } catch (error) {
    if (!(error instanceof ProviderError) || error.uncertain) {
      console.warn("icc_zoom_review", id, op);
      throw changing();
    }
    await db().begin(async sql => {
      if (op !== "cancelling") await sql`delete from icc_demo_slots where booking=${id} and slot=${slot}`;
      if (op === "creating") await sql`delete from icc_leads where id=${id}`;
      else await sql`update icc_leads set state='confirmed',updated_at=${prior!.updated_at} where id=${id}`;
    });
    if (taken) throw conflict();
    throw new BookingError(503, "Zoom couldn’t complete this request. Please try again or contact ICC.");
  }
  const cancelled = op === "cancelling";
  const result = await db().begin(async sql => {
    if (prior) await sql`delete from icc_demo_slots where booking=${id} and slot=${prior.slot}`;
    const [entry] = await sql<Entry[]>`update icc_leads set
      state=${cancelled ? "cancelled" : "confirmed"}, slot=${slot}, meeting_id=${meetingId!}, join_url=${joinUrl!},
      version=version+1, updated_at=now(), crm_pending=true, host_pending=true, guest_pending=true, remind=${!cancelled}
      where id=${id} and state=${op} returning *`;
    if (!entry) throw changing();
    return entry;
  });
  await deliver(id);
  const [sent] = await db()<Entry[]>`select * from icc_leads where id=${id}`;
  return current(sent ?? result);
}
