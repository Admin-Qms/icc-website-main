"use client";

import { useEffect, useState } from "react";

const timeZone = "America/Toronto";
const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone, weekday: "long", month: "long", day: "numeric", year: "numeric",
});
const weekday = new Intl.DateTimeFormat("en-CA", { timeZone, weekday: "short" });
const monthDay = new Intl.DateTimeFormat("en-CA", { timeZone, month: "short", day: "numeric" });
const timeFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone, hour: "numeric", minute: "2-digit",
});

export function SlotTime({ slot }: { slot: string }) {
  const start = new Date(slot);
  return (
    <time className="block font-semibold text-navy-900" dateTime={slot}>
      {dayFormat.format(start)}
      <br />
      {timeFormat.format(start)} – {timeFormat.format(start.getTime() + 30 * 60_000)} ET
    </time>
  );
}

type Availability = "loading" | "unavailable" | string[];

export function SlotPicker({ onSelect }: { onSelect: (slot: string) => void }) {
  const [availability, setAvailability] = useState<Availability>("loading");
  const [attempt, setAttempt] = useState(0);
  const [selectedDay, setSelectedDay] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function checkAvailability() {
      try {
        const response = await fetch("/api/demo-availability/", {
          cache: "no-store",
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]),
        });
        if (!response.ok) throw new Error("Availability unavailable");
        const { slots } = await response.json() as { slots?: unknown };
        if (!Array.isArray(slots) || slots.some((slot) => typeof slot !== "string" || !Number.isFinite(Date.parse(slot)))) {
          throw new Error("Invalid availability");
        }
        if (!controller.signal.aborted) setAvailability(slots);
      } catch {
        if (!controller.signal.aborted) setAvailability("unavailable");
      }
    }

    void checkAvailability();
    return () => controller.abort();
  }, [attempt]);

  if (availability === "loading") return <p role="status">Checking available times…</p>;
  if (availability === "unavailable" || !availability.length) {
    return (
      <div role="status">
        <p>{availability === "unavailable" ? "We couldn’t load the schedule. Try again or request a call below." : "There are no open demo times right now."}</p>
        <button type="button" className="btn-outline mt-4" onClick={() => {
          setAvailability("loading");
          setAttempt((value) => value + 1);
        }}>Check again</button>
      </div>
    );
  }

  const days = new Map<string, string[]>();
  for (const slot of availability) {
    const day = dayFormat.format(new Date(slot));
    const times = days.get(day) ?? [];
    times.push(slot);
    days.set(day, times);
  }
  const active = days.has(selectedDay) ? selectedDay : dayFormat.format(new Date(availability[0]));

  return (
    <>
      <p className="text-sm text-slate-600">All times are Eastern time (Toronto).</p>
      <fieldset className="mt-4 grid min-w-0 grid-cols-3 gap-2 sm:grid-cols-5">
        <legend className="sr-only">Choose a date</legend>
        {Array.from(days, ([day, times]) => {
          const date = new Date(times[0]);
          return (
            <label key={day} className="cursor-pointer">
              <input
                type="radio" className="peer sr-only" name="day" checked={day === active}
                onChange={() => setSelectedDay(day)} aria-label={day}
              />
              <span className="flex min-h-16 flex-col items-center justify-center rounded-xl border border-slate-200 px-1 py-2 text-navy-900 hover:border-teal-600 peer-checked:border-navy-900 peer-checked:bg-navy-900 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-teal-600 peer-focus-visible:ring-offset-2">
                <span className="text-xs font-medium">{weekday.format(date)}</span>
                <span className="text-sm font-bold">{monthDay.format(date)}</span>
              </span>
            </label>
          );
        })}
      </fieldset>
      <h3 aria-live="polite" className="mb-3 mt-6 border-t border-slate-200 pt-5 font-heading text-lg font-semibold">{active}</h3>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {days.get(active)?.map((slot) => (
          <button
            key={slot}
            type="button"
            className="min-h-12 rounded-lg border border-teal-200 bg-teal-50 px-2 py-2 text-sm font-semibold text-teal-700 transition-colors hover:border-teal-700 hover:bg-teal-700 hover:text-white focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
            onClick={() => onSelect(slot)}
          >
            <time dateTime={slot}>{timeFormat.format(new Date(slot))}</time>
          </button>
        ))}
      </div>
    </>
  );
}
