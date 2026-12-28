import assert from "node:assert/strict";
import test from "node:test";
import { formatTime, isFree, offeredSlots, offsetMinutes, visitorZone } from "../lib/booking/rules.ts";

// Monday 4 January 2027, 09:00 in Toronto.
const NOW = Date.parse("2027-01-04T14:00:00Z");

test("slots are weekday half hours from 10 to 4 in Toronto, a day ahead, without holidays", () => {
  const slots = offeredSlots(NOW);
  assert.equal(slots[0], "2027-01-05T15:00:00.000Z");
  assert.equal(slots.length, 10 * 12);
  assert.equal(formatTime(slots[11], "America/Toronto"), "3:30 PM");
  assert.ok(slots.every((slot) => ![0, 6].includes(new Date(slot).getUTCDay())));
  // From 29 December the next days are the 30th and 31st, then 4 January: New Year's Day is out.
  const days = new Set(offeredSlots(Date.parse("2026-12-29T14:00:00Z")).map((slot) => slot.slice(0, 10)));
  assert.deepEqual([...days].slice(0, 3), ["2026-12-30", "2026-12-31", "2027-01-04"]);
  assert.ok(!offeredSlots(Date.parse("2027-03-22T14:00:00Z")).some((slot) => slot.startsWith("2027-03-26")), "Good Friday");
});

test("slots keep Toronto hours across the clock change", () => {
  const slots = offeredSlots(Date.parse("2027-03-11T14:00:00Z"));
  assert.ok(slots.includes("2027-03-12T15:00:00.000Z"));
  assert.ok(slots.includes("2027-03-15T14:00:00.000Z"));
  assert.ok(!slots.includes("2027-03-15T20:00:00.000Z"));
});

test("a meeting blocks every slot it overlaps and none it only touches", () => {
  const busy = [{ start: Date.parse("2027-01-06T15:45:00Z"), end: Date.parse("2027-01-06T16:30:00Z") }];
  assert.equal(isFree("2027-01-06T15:00:00.000Z", busy), true);
  assert.equal(isFree("2027-01-06T15:30:00.000Z", busy), false);
  assert.equal(isFree("2027-01-06T16:00:00.000Z", busy), false);
  assert.equal(isFree("2027-01-06T16:30:00.000Z", busy), true);
});

test("when the browser and server disagree on a zone's clock, the browser's offset is written", () => {
  const slot = "2027-01-05T16:00:00.000Z";
  assert.equal(offsetMinutes(slot, "America/Toronto"), -300);
  assert.equal(offsetMinutes(slot, "Asia/Kolkata"), 330);
  assert.equal(visitorZone(slot, "America/Toronto", -300), "America/Toronto");
  assert.equal(visitorZone(slot, "America/Toronto", -420), "-07:00");
  assert.equal(formatTime(slot, "-07:00"), "9:00 AM");
  assert.equal(visitorZone(slot, "Asia/Kolkata", 345), "+05:45");
  for (const bad of [undefined, "x", 1.5, 9999]) assert.equal(visitorZone(slot, "America/Toronto", bad), "America/Toronto");
});
