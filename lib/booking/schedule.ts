import { isFree, offeredSlots } from "./rules.ts";
import { upcomingMeetings } from "./providers.ts";
import { BookingError, db } from "./store.ts";

// The host can block times up to four weeks ahead, including ones inside the notice period.
const HOST_WINDOW = { daysAhead: 28, noticeHours: 0 };

export function checkSlot(slot: unknown): asserts slot is string {
  if (typeof slot !== "string" || !offeredSlots(Date.now()).includes(slot)) {
    throw new BookingError(409, "That time is no longer available. Please choose another.", "slot_taken");
  }
}

/** Each time with its state. "busy" is a meeting in the Zoom account made outside this site. */
export async function schedule(host = false) {
  const slots = host ? offeredSlots(Date.now(), HOST_WINDOW) : offeredSlots(Date.now());
  if (!slots.length) return [];
  const [held, meetings] = await Promise.all([
    db()`select slot, booking is null as blocked from icc_demo_slots
      where slot between ${slots[0]} and ${slots[slots.length - 1]}`,
    upcomingMeetings(),
  ]);
  const states = new Map(held.map(row => [row.slot.toISOString(), row.blocked ? "blocked" : "booked"]));
  return slots.map(slot => ({ slot, state: states.get(slot) ?? (isFree(slot, meetings) ? "open" : "busy") }));
}

export async function editBlocks(action: unknown, input: unknown) {
  const available = new Set(offeredSlots(Date.now(), HOST_WINDOW));
  if ((action !== "block" && action !== "open") || !Array.isArray(input) || !input.length ||
    input.some(slot => typeof slot !== "string" || !available.has(slot))) {
    throw new BookingError(400, "Choose valid times.");
  }
  const slots: string[] = Array.from(new Set<string>(input)).sort();
  await db().begin(async sql => {
    if (action === "block") {
      await sql`insert into icc_demo_slots (slot)
        select unnest(${slots}::timestamptz[]) on conflict do nothing`;
    }
    const rows = await sql`select booking from icc_demo_slots where slot in ${sql(slots)} order by slot for update`;
    if (rows.some(row => row.booking)) throw new BookingError(409, "A slot has been booked. Refresh and try again.");
    if (action === "open") await sql`delete from icc_demo_slots where slot in ${sql(slots)} and booking is null`;
  });
}
