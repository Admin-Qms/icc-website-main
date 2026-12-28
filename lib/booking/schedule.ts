import { BookingError, db } from "./store.ts";

const interval = 30 * 60_000;
const format = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Toronto", weekday: "short", hour: "2-digit", hourCycle: "h23",
});

// Walk UTC instants, then check local hours so DST never shifts the published hours.
export function times(now = Date.now(), days = 7) {
  const first = Math.ceil((now + 4 * interval) / interval) * interval;
  const slots: string[] = [];
  for (let i = 0; i < days * 48; i++) {
    const date = new Date(first + i * interval);
    const parts = format.formatToParts(date);
    const hour = Number(parts.find(part => part.type === "hour")?.value);
    const day = parts.find(part => part.type === "weekday")?.value;
    if (hour >= 10 && hour < 16 && day !== "Sat" && day !== "Sun") slots.push(date.toISOString());
  }
  return slots;
}

export function checkSlot(slot: unknown): asserts slot is string {
  if (typeof slot !== "string" || !times().includes(slot)) {
    throw new BookingError(409, "This time is no longer available. Choose another time.");
  }
}

export async function schedule(days = 7) {
  const slots = times(Date.now(), days);
  const held = await db()`select slot, booking is null as blocked from icc_demo_slots
    where slot between ${slots[0]} and ${slots[slots.length - 1]}`;
  const states = new Map(held.map(row => [row.slot.toISOString(), row.blocked ? "blocked" : "booked"]));
  return slots.map(slot => ({ slot, state: states.get(slot) ?? "open" }));
}

export async function editBlocks(action: unknown, input: unknown) {
  const available = new Set(times(Date.now(), 28));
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
