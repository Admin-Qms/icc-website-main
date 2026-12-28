"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown } from "./Icons";
import { dateKey, formatDate, formatTime } from "@/lib/booking/rules";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const monthOf = (date: string) => date.slice(0, 7);

function moveMonth(month: string, by: number) {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number - 1 + by, 1)).toISOString().slice(0, 7);
}

function monthName(month: string) {
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(`${month}-01T00:00:00Z`));
}

/** Whole weeks, Sunday first. Null pads the days outside the month. */
function weeksOf(month: string) {
  const [year, number] = month.split("-").map(Number);
  const cells: (string | null)[] = Array(new Date(Date.UTC(year, number - 1, 1)).getUTCDay()).fill(null);
  const length = new Date(Date.UTC(year, number, 0)).getUTCDate();
  for (let day = 1; day <= length; day++) cells.push(`${month}-${String(day).padStart(2, "0")}`);
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7));
}

/**
 * A month calendar, then the free times on the chosen day. Dates and times follow
 * `timeZone`. `date` is held by the parent, which clears it when its last time is taken.
 */
export function SlotPicker({
  slots,
  timeZone,
  onTimeZone,
  date,
  onDate,
  value,
  onChange,
  onOther,
}: {
  slots: string[];
  timeZone: string;
  onTimeZone: (timeZone: string) => void;
  date: string;
  onDate: (date: string) => void;
  value: string;
  onChange: (slot: string) => void;
  /** Offers a way on for visitors whom no time suits. */
  onOther?: () => void;
}) {
  const days = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const slot of slots) {
      const key = dateKey(slot, timeZone);
      map.set(key, [...(map.get(key) ?? []), slot]);
    }
    return map;
  }, [slots, timeZone]);
  const dates = [...days.keys()].sort();
  const first = monthOf(dates[0]);
  const last = monthOf(dates[dates.length - 1]);
  const [wanted, setWanted] = useState(date ? monthOf(date) : first);
  const month = wanted < first ? first : wanted > last ? last : wanted;
  const times = days.get(date) ?? [];

  const zones = useMemo(() => {
    const all = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
    return [...new Set([...all, timeZone])].sort();
  }, [timeZone]);

  // The times open below the calendar, so bring them into view if they are off screen.
  const timesRef = useRef<HTMLDivElement>(null);
  const [tapped, setTapped] = useState(0);
  useEffect(() => {
    if (tapped) timesRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [tapped]);

  const arrow = "grid h-11 w-11 place-items-center rounded-full transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 enabled:bg-teal-600/10 enabled:text-teal-700 enabled:hover:bg-teal-600/20 disabled:text-slate-300";

  return (
    <div>
          <div className="mt-3 flex items-center justify-between">
            <button type="button" aria-label="Previous month" disabled={month === first} onClick={() => setWanted(moveMonth(month, -1))} className={arrow}>
              <ChevronDown className="h-5 w-5 rotate-90" />
            </button>
            <p aria-live="polite" className="text-base font-medium text-navy-900">{monthName(month)}</p>
            <button type="button" aria-label="Next month" disabled={month === last} onClick={() => setWanted(moveMonth(month, 1))} className={arrow}>
              <ChevronDown className="h-5 w-5 -rotate-90" />
            </button>
          </div>
          <table key={month} className="booking-step mt-3 w-full table-fixed border-collapse">
            <caption className="sr-only">Days with free times in {monthName(month)}</caption>
            <thead>
              <tr>
                {WEEKDAYS.map((day) => (
                  <th key={day} scope="col" className="pb-2 text-xs font-medium text-slate-500">{day}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {weeksOf(month).map((week, row) => (
                <tr key={row}>
                  {week.map((cell, column) => {
                    const free = cell ? days.get(cell)?.length ?? 0 : 0;
                    return (
                      <td key={column} className="p-0.5 text-center">
                        {cell && free > 0 ? (
                          <button
                            type="button"
                            aria-pressed={cell === date}
                            aria-label={`${formatDate(cell)}, ${free} ${free === 1 ? "time" : "times"} free`}
                            onClick={() => {
                              if (cell !== date) onChange("");
                              onDate(cell);
                              setTapped((count) => count + 1);
                            }}
                            className={`mx-auto grid aspect-square w-full max-w-11 place-items-center rounded-full text-base font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 ${
                              cell === date ? "bg-teal-700 text-white" : "bg-teal-600/10 text-teal-700 hover:bg-teal-600/20"
                            }`}
                          >
                            {Number(cell.slice(8))}
                          </button>
                        ) : (
                          <span className="mx-auto grid aspect-square w-full max-w-11 place-items-center text-base text-slate-500">
                            {cell && Number(cell.slice(8))}
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          {times.length > 0 && (
            <div ref={timesRef} key={date} className="booking-step mt-4 scroll-mb-28 scroll-mt-28">
              <p id="booking-times" className="text-sm font-semibold text-navy-900">{formatDate(date)}</p>
              <ul aria-labelledby="booking-times" className="mt-2.5 grid grid-cols-3 gap-2 sm:grid-cols-4">
                {times.map((slot) => (
                  <li key={slot}>
                    <button
                      type="button"
                      aria-pressed={slot === value}
                      onClick={() => onChange(slot)}
                      className={`h-11 w-full whitespace-nowrap rounded-lg border text-sm font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-1 ${
                        slot === value
                          ? "border-teal-700 bg-teal-700 text-white"
                          : "border-teal-600/50 bg-white text-teal-700 hover:border-teal-700 hover:shadow-[inset_0_0_0_1px_#155e75]"
                      }`}
                    >
                      {formatTime(slot, timeZone)}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="mt-4">
            <label htmlFor="booking-time-zone" className="text-sm font-semibold text-navy-900">Time zone</label>
            <div className="relative mt-1">
              <select
                id="booking-time-zone"
                value={timeZone}
                onChange={(event) => onTimeZone(event.target.value)}
                className="w-full cursor-pointer appearance-none truncate rounded-lg bg-transparent py-2 pr-8 text-sm text-slate-600 outline-none transition hover:text-navy-900 focus-visible:ring-2 focus-visible:ring-teal-500"
              >
                {zones.map((zone) => (
                  <option key={zone} value={zone}>{zone.replace(/_/g, " ")}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            </div>
          </div>
          {onOther && <button type="button" onClick={onOther} className="mt-1 rounded py-2 text-left text-sm font-semibold text-teal-700 underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500">
            None of these times work for me
          </button>}
    </div>
  );
}
