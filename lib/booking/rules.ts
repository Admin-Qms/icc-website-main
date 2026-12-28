// Demo call slots: when calls can be booked, which are still free, and how a booked
// time is written. Shared by the contact form and the server, so nothing here may read
// a secret.

export const BOOKING = {
  timeZone: "America/Toronto",
  startHour: 10,
  endHour: 16,
  minutes: 30,
  noticeHours: 24,
  daysAhead: 14,
} as const;

export type BusyMeeting = { start: number; end: number };

const HOUR = 3_600_000;
const SLOT_MS = BOOKING.minutes * 60_000;

/** The instant at which clocks in the booking time zone show this date and minute. */
function zonedToUtc(year: number, month: number, day: number, minuteOfDay: number) {
  const wall = Date.UTC(year, month, day, 0, minuteOfDay);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: BOOKING.timeZone, hourCycle: "h23",
      year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric",
    }).formatToParts(wall).map((part) => [part.type, Number(part.value)]),
  );
  const shown = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
  return wall - (shown - wall);
}

function easterSunday(year: number) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const n = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114;
  return Date.UTC(year, Math.floor(n / 31) - 1, (n % 31) + 1);
}

/** Ontario public holidays, by calendar date (a UTC midnight stands for the date). */
function isHoliday(date: Date) {
  const month = date.getUTCMonth() + 1, day = date.getUTCDate(), monday = date.getUTCDay() === 1;
  if (["1-1", "7-1", "12-25", "12-26"].includes(`${month}-${day}`)) return true;
  if (monday && month === 2 && day >= 15 && day <= 21) return true; // Family Day
  if (monday && month === 5 && day >= 18 && day <= 24) return true; // Victoria Day
  if (monday && month === 9 && day <= 7) return true; // Labour Day
  if (monday && month === 10 && day >= 8 && day <= 14) return true; // Thanksgiving
  return date.getTime() === easterSunday(date.getUTCFullYear()) - 48 * HOUR; // Good Friday
}

/** Every slot offered from `now`, as ISO times, before booked and busy times are removed. */
export function offeredSlots(now: number, window: { daysAhead: number; noticeHours: number } = BOOKING): string[] {
  const [year, month, day] = new Intl.DateTimeFormat("en-CA", {
    timeZone: BOOKING.timeZone, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(now).split("-").map(Number);
  const slots: string[] = [];
  for (let ahead = 0; ahead <= window.daysAhead; ahead++) {
    const date = new Date(Date.UTC(year, month - 1, day + ahead));
    if (date.getUTCDay() === 0 || date.getUTCDay() === 6 || isHoliday(date)) continue;
    for (let minute = BOOKING.startHour * 60; minute + BOOKING.minutes <= BOOKING.endHour * 60; minute += BOOKING.minutes) {
      const start = zonedToUtc(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), minute);
      if (start >= now + window.noticeHours * HOUR) slots.push(new Date(start).toISOString());
    }
  }
  return slots;
}

export function isFree(slot: string, busy: BusyMeeting[]) {
  const start = Date.parse(slot);
  return busy.every((meeting) => meeting.end <= start || meeting.start >= start + SLOT_MS);
}

export function isTimeZone(value: string) {
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** How far a time zone is ahead of UTC at a given time, in minutes. */
export function offsetMinutes(slot: string, timeZone: string) {
  const at = Math.floor(Date.parse(slot) / 60_000) * 60_000;
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone, hourCycle: "h23",
      year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric",
    }).formatToParts(at).map((part) => [part.type, Number(part.value)]),
  );
  return (Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute) - at) / 60_000;
}

/**
 * The zone to write a visitor's time in. Clock rules change (British Columbia stopped
 * changing its clocks in 2026) and a server can hold older rules than the visitor's
 * browser, so when the two disagree the browser's offset is used, as "-07:00".
 */
export function visitorZone(slot: string, timeZone: string, offset: unknown) {
  if (typeof offset !== "number" || !Number.isInteger(offset) || Math.abs(offset) > 14 * 60) return timeZone;
  if (offsetMinutes(slot, timeZone) === offset) return timeZone;
  const minutes = Math.abs(offset);
  return `${offset < 0 ? "-" : "+"}${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/** The calendar date of a slot in a time zone, as "2027-01-05". */
export function dateKey(slot: string, timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(slot));
}

/** A calendar date in words, for example "Tuesday, January 5". */
export function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric" }).format(new Date(`${date}T00:00:00Z`));
}

export function formatTime(slot: string, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit" }).format(new Date(slot));
}

/** For example "Tuesday, January 5, 2027 at 10:00 AM EST". */
export function formatFull(slot: string, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone, weekday: "long", year: "numeric", month: "long", day: "numeric",
    hour: "numeric", minute: "2-digit", timeZoneName: "short",
  }).format(new Date(slot));
}
