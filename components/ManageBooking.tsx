"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check } from "./Icons";
import { SlotPicker } from "./SlotPicker";
import { BOOKING, dateKey, formatFull, offsetMinutes } from "@/lib/booking/rules";

export type Booking = { status: "confirmed" | "cancelled"; slot: string; joinUrl?: string; token?: string; emailed?: boolean };

/** A refusal from the booking service, in words meant for the visitor. */
export class BookingRefusal extends Error {
  readonly taken: boolean;
  constructor(message: string, taken: boolean) {
    super(message);
    this.taken = taken;
  }
}

/** Calls the booking service. Throws a BookingRefusal when it answered no, anything else when the outcome is unknown. */
export async function askBooking<Result>(action: string, fields: Record<string, unknown>): Promise<Result> {
  const response = await fetch("/api/demo-booking/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(60_000),
    body: JSON.stringify({ action, ...fields }),
  });
  const result = await response.json();
  if (!response.ok) throw new BookingRefusal(result.error || "Please try again in a moment.", result.code === "slot_taken");
  return result as Result;
}

/** The times still free, or none when booking is not available. */
export async function freeSlots(signal: AbortSignal): Promise<string[]> {
  const response = await fetch("/api/demo-availability/", { signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]) });
  if (!response.ok) return [];
  const { slots } = await response.json();
  return Array.isArray(slots) ? slots : [];
}

/** Brings an element's top into view when it is above the page or under the fixed menu. */
export function showTop(element: HTMLElement | null) {
  if (element && element.getBoundingClientRect().top < 110) element.scrollIntoView({ block: "start" });
}

const UNSURE = "We could not confirm the change. Check your email for an update before trying again.";
const quiet = "rounded py-2 text-sm font-semibold text-teal-700 underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 disabled:opacity-50";

/**
 * A booked call, with rescheduling and cancelling. Shown after booking, and again when
 * the visitor opens the private link in their email.
 */
export function ManageBooking({ initial, zone }: { initial: Booking; zone: string }) {
  const [booking, setBooking] = useState(initial);
  const [view, setView] = useState<"call" | "move" | "cancel">("call");
  const [timeZone, setTimeZone] = useState(zone);
  const [slots, setSlots] = useState<string[] | null>(null);
  const [slot, setSlot] = useState("");
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [moved, setMoved] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const token = initial.token;

  useEffect(() => {
    showTop(heading.current);
    heading.current?.focus({ preventScroll: true });
  }, [view, booking.status]);

  useEffect(() => {
    if (view !== "move") return;
    const stop = new AbortController();
    setSlots(null);
    freeSlots(stop.signal).then(setSlots, () => {
      if (!stop.signal.aborted) setSlots([]);
    });
    return () => stop.abort();
  }, [view]);

  function open(next: typeof view) {
    setError("");
    setSlot("");
    setDate("");
    setView(next);
  }

  async function change(action: "move" | "cancel") {
    setBusy(true);
    setError("");
    try {
      const result = await askBooking<Booking>(action, { token, previousSlot: booking.slot, ...(action === "move" ? { slot, timeZone, offset: offsetMinutes(slot, timeZone) } : {}) });
      setBooking(result);
      setMoved(action === "move");
      open("call");
    } catch (reason) {
      setError(reason instanceof BookingRefusal ? reason.message : UNSURE);
      if (reason instanceof BookingRefusal && reason.taken) {
        const left = (slots ?? []).filter((item) => item !== slot);
        setSlots(left);
        setSlot("");
        if (!left.some((item) => dateKey(item, timeZone) === date)) setDate("");
      }
    } finally {
      setBusy(false);
    }
  }

  const alert = error && (
    <p role="alert" className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{error}</p>
  );
  const title = "scroll-mt-40 font-heading text-2xl font-bold text-navy-900 outline-none";

  if (booking.status === "cancelled") {
    return (
      <div className="booking-step flex min-h-[320px] flex-col items-center justify-center text-center">
        <h2 ref={heading} tabIndex={-1} className={title}>Your call is cancelled</h2>
        <p className="mt-2 text-slate-600">{formatFull(booking.slot, timeZone)}</p>
        <a href="/contact/" className="btn-outline mt-6">Book another call</a>
      </div>
    );
  }

  if (view === "cancel") {
    return (
      <div className="booking-step">
        <h2 ref={heading} tabIndex={-1} className={title}>Cancel your call?</h2>
        <p className="mt-3 font-semibold text-navy-900">{formatFull(booking.slot, timeZone)}</p>
        <p className="mt-1 text-sm text-slate-600">We will email you to confirm that it is cancelled.</p>
        {alert}
        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
          <button type="button" className="btn-navy disabled:opacity-60" disabled={busy} onClick={() => change("cancel")}>
            {busy ? "Cancelling…" : "Cancel call"}
          </button>
          <button type="button" className={quiet} disabled={busy} onClick={() => open("call")}>Keep my call</button>
        </div>
      </div>
    );
  }

  if (view === "move") {
    return (
      <div className="booking-step">
        <button type="button" disabled={busy} onClick={() => open("call")} className={`${quiet} -ml-1 inline-flex items-center gap-1.5 px-1`}>
          <ArrowRight className="h-4 w-4 rotate-180" />
          Keep my current time
        </button>
        <h2 ref={heading} tabIndex={-1} className={`${title} mt-1`}>Pick a new time</h2>
        <p className="mt-2 text-sm text-slate-600">Currently {formatFull(booking.slot, timeZone)}</p>
        {alert}
        {slots === null && <CalendarLoading />}
        {slots?.length === 0 && (
          <p role="status" className="mt-5 text-sm leading-6 text-slate-600">
            No other times can be shown right now. Reply to your booking email and we will arrange one.
          </p>
        )}
        {Boolean(slots?.length) && slots && (
          <div className="mt-3">
            <SlotPicker
              slots={slots}
              timeZone={timeZone}
              onTimeZone={(next) => {
                setTimeZone(next);
                if (slot) setDate(dateKey(slot, next));
                else if (!slots.some((item) => dateKey(item, next) === date)) setDate("");
              }}
              date={date}
              onDate={setDate}
              value={slot}
              onChange={setSlot}
            />
            {slot && (
              <p aria-live="polite" className="mt-5 rounded-lg bg-teal-600/10 px-4 py-3 text-sm font-semibold text-navy-900">{formatFull(slot, timeZone)}</p>
            )}
            <button type="button" className="btn-primary mt-4 w-full disabled:cursor-not-allowed disabled:opacity-60" disabled={busy || !slot} onClick={() => change("move")}>
              {busy ? "Moving…" : "Move my call"}
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="booking-step flex min-h-[420px] flex-col items-center justify-center text-center">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-teal-700 text-white">
        <Check className="h-6 w-6" strokeWidth={2.4} />
      </span>
      <h2 ref={heading} tabIndex={-1} className={`${title} mt-5`}>{moved ? "Your call has moved" : "Your call is booked"}</h2>
      <p className="mt-2 text-slate-600">
        {booking.emailed === false
          ? "Your confirmation email is delayed, so please save this Zoom link."
          : "We have emailed you the Zoom link and a calendar invite."}
      </p>
      <div className="mt-7 w-full rounded-lg border border-slate-200 p-5 text-left sm:p-6">
        <p className="font-heading text-lg font-bold text-navy-900">Demo call</p>
        <ul className="mt-3 space-y-3 text-sm text-slate-600">
          <Detail icon="calendar"><span className="font-semibold text-navy-900">{formatFull(booking.slot, timeZone)}</span></Detail>
          <Detail icon="clock">{BOOKING.minutes} minutes</Detail>
          {booking.joinUrl && (
            <Detail icon="video">
              <a href={booking.joinUrl} rel="noreferrer" className="break-all font-semibold text-teal-700 underline underline-offset-2 hover:text-navy-900">
                {booking.emailed === false ? booking.joinUrl : "Join the Zoom call"}
              </a>
            </Detail>
          )}
        </ul>
      </div>
      <div className="mt-4 flex flex-wrap justify-center gap-x-6">
        <button type="button" className={quiet} onClick={() => open("move")}>Reschedule</button>
        <button type="button" className={quiet} onClick={() => open("cancel")}>Cancel call</button>
      </div>
    </div>
  );
}

/** Opens a booking from the private link in the confirmation email. */
export function BookingFromLink() {
  const [booking, setBooking] = useState<Booking | null>(null);
  const [error, setError] = useState("");
  const [zone, setZone] = useState<string>(BOOKING.timeZone);
  const token = useRef("");

  async function load() {
    setError("");
    try {
      setBooking({ ...(await askBooking<Booking>("view", { token: token.current })), token: token.current });
    } catch (reason) {
      setError(reason instanceof BookingRefusal ? reason.message : "We could not load your booking. Check your connection and try again.");
    }
  }

  useEffect(() => {
    setZone(Intl.DateTimeFormat().resolvedOptions().timeZone || BOOKING.timeZone);
    // The link is private: take it out of the address bar so it is not shared or recorded.
    // The ref keeps it when Strict Mode runs this effect twice.
    const link = new URLSearchParams(window.location.hash.slice(1)).get("manage");
    if (link) {
      token.current = link;
      window.history.replaceState(window.history.state, "", window.location.pathname);
    }
    if (token.current) void load();
    else setError("Open the full link from your booking email to see your call.");
  }, []);

  if (booking) return <ManageBooking initial={booking} zone={zone} />;
  if (!error) return <p role="status" className="text-slate-600">Loading your booking…</p>;
  return (
    <div>
      <h2 className="font-heading text-2xl font-bold text-navy-900">We could not open your booking</h2>
      <p role="alert" className="mt-3 text-slate-600">{error}</p>
      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
        {token.current && <button type="button" className="btn-navy" onClick={load}>Try again</button>}
        <Link href="/contact/" className={quiet}>Book a call</Link>
      </div>
    </div>
  );
}

export function CalendarLoading() {
  return (
    <div role="status" className="mt-4">
      <span className="text-sm text-slate-500">Loading call times…</span>
      <div className="mt-5 grid animate-pulse grid-cols-7 gap-1.5" aria-hidden>
        {Array.from({ length: 35 }, (_, index) => (
          <span key={index} className="mx-auto aspect-square w-full max-w-11 rounded-full bg-slate-100" />
        ))}
      </div>
    </div>
  );
}

const DETAIL_ICONS = {
  clock: "M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z",
  video: "M4 7h9a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1ZM15 11l6-3v8l-6-3",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
};

function Detail({ icon, children }: { icon: keyof typeof DETAIL_ICONS; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 shrink-0 text-slate-500">
        <path d={DETAIL_ICONS[icon]} />
      </svg>
      <span className="min-w-0">{children}</span>
    </li>
  );
}
