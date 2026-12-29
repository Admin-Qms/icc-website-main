"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, Check, ChevronDown } from "./Icons";
import { STANDARDS, SITE } from "@/lib/site";
import { trackLead } from "@/lib/analytics";
import { takeContactStandard } from "./ContactStandard";
import { SlotPicker } from "./SlotPicker";
import { ManageBooking, BookingRefusal, showTop, CalendarLoading, askBooking, freeSlots, type Booking } from "./ManageBooking";
import { BOOKING, dateKey, formatFull, offsetMinutes } from "@/lib/booking/rules";

type Status = "idle" | "submitting" | "done" | "error";

/**
 * The booking card: the visitor's details, a calendar, then the code we email them, all
 * in the same card.
 * Without call times it is a plain request form.
 */
export function ContactForm() {
  const [status, setStatus] = useState<Status>("idle");
  // Free call times. Null while loading; empty when none can be offered, and the form
  // then sends a plain request for the team to answer.
  const [slots, setSlots] = useState<string[] | null>(null);
  const [slot, setSlot] = useState("");
  const [date, setDate] = useState("");
  // Until the page is interactive the browser itself would send the form, putting what was
  // typed into the address bar.
  const [ready, setReady] = useState(false);
  const [step, setStep] = useState<"details" | "time" | "code">("details");
  const [missingTime, setMissingTime] = useState(false);
  const [otherTime, setOtherTime] = useState(false);
  const [timeZone, setTimeZone] = useState<string>(BOOKING.timeZone);
  const [taken, setTaken] = useState("");
  const [challenge, setChallenge] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [failure, setFailure] = useState("");
  const [booking, setBooking] = useState<Booking | null>(null);
  const canPick = Boolean(slots?.length);
  const picking = canPick && !otherTime;
  const card = useRef<HTMLDivElement>(null);
  // The calendar step, which also covers waiting for the times to load.
  const choosing = step === "time" && (slots === null || canPick);
  const confirming = step === "code" && picking;
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const doneHeading = useRef<HTMLHeadingElement>(null);
  const id = useId();
  const standardSelect = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    const select = standardSelect.current;
    const code = takeContactStandard();
    if (select && !select.value && code && STANDARDS.some((s) => s.code === code)) {
      select.value = code;
    }
  }, []);

  useEffect(() => {
    setReady(true);
    setTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone || BOOKING.timeZone);
    const stop = new AbortController();
    freeSlots(stop.signal).then(setSlots, () => {
      if (!stop.signal.aborted) setSlots([]);
    });
    return () => stop.abort();
  }, []);

  // Each step replaces the last in the card, so show its top and move focus to its heading.
  function open(next: typeof step) {
    setStep(next);
    requestAnimationFrame(() => {
      showTop(card.current);
      stepHeading.current?.focus({ preventScroll: true });
    });
  }

  /** Emails the visitor a code for the chosen time or, with that code, books it. */
  async function bookSlot(data: Record<string, string>, sendCode: boolean) {
    try {
      if (sendCode) {
        const { name, email, phone, company, standard = "", message, botcheck } = data;
        const result = await askBooking<{ challenge: string }>("code", { name, email, phone, company, standard, message, botcheck, slot, timeZone, offset: offsetMinutes(slot, timeZone) });
        setChallenge(result.challenge);
        setSentTo(email);
        setStatus("idle");
        open("code");
        return;
      }
      const booked = await askBooking<Booking>("book", { challenge, code: data.code });
      if (booked.status === "confirmed") trackLead("demo_booking");
      setBooking(booked);
      setStatus("done");
      requestAnimationFrame(() => {
        showTop(card.current);
      });
    } catch (reason) {
      setStatus("idle");
      if (reason instanceof BookingRefusal && reason.taken) {
        const left = (slots ?? []).filter((item) => item !== slot);
        setSlots(left);
        setSlot("");
        if (!left.some((item) => dateKey(item, timeZone) === date)) setDate("");
        setTaken(reason.message);
        open("time");
        return;
      }
      setFailure(reason instanceof BookingRefusal
        ? reason.message
        : sendCode ? "We could not send your code. Check your connection and try again." : "We could not confirm your booking. Check your email before trying again.");
    }
  }

  // The Vercel function keeps email credentials and the recipient on the server.
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const again = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "again";
    if (status === "submitting") return;
    if (step === "details" && (slots === null || canPick)) {
      open("time");
      return;
    }
    if (picking && !slot) {
      setMissingTime(true);
      return;
    }
    setStatus("submitting");
    setTaken("");
    setFailure("");

    const data = Object.fromEntries(
      new FormData(e.currentTarget).entries(),
    ) as Record<string, string>;
    if (picking) {
      await bookSlot(data, step !== "code" || again);
      return;
    }
    const payload = {
      name: data.name,
      email: data.email,
      phone: data.phone,
      company: data.company,
      standard: data.standard,
      request: "demo",
      message: data.message,
      botcheck: data.botcheck,
    };

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(20_000),
      });
      const result = (await res.json()) as { success?: boolean };
      const sent = res.ok && Boolean(result.success);
      if (sent && !data.botcheck) trackLead("contact_form");
      setStatus(sent ? "done" : "error");
      if (sent) {
        requestAnimationFrame(() => {
          showTop(card.current);
          doneHeading.current?.focus({ preventScroll: true });
        });
      }
    } catch {
      setStatus("error");
    }
  }

  return (
    <div
      ref={card}
      data-keep-clear
      className="relative scroll-mt-28 rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_20px_60px_-40px_rgba(22,43,77,0.5)] sm:p-7 lg:p-9"
    >
      {booking ? (
        <ManageBooking initial={booking} zone={timeZone} />
      ) : status === "done" ? (
        <div role="status" className="booking-step flex min-h-[420px] flex-col items-center justify-center text-center">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-teal-700 text-white">
            <Check className="h-6 w-6" strokeWidth={2.4} />
          </span>
          <h2 ref={doneHeading} tabIndex={-1} className="mt-5 font-heading text-2xl font-bold text-navy-900 outline-none">
            Message received
          </h2>
          <p className="mt-2 text-slate-600">
            Thanks, your request is in. We will reply within one business day to set up your call.
          </p>
        </div>
      ) : (
        <form aria-label="Book a call" onSubmit={onSubmit}>
          {/* Kept in the page while hidden, so going back loses nothing typed. */}
          <div className={choosing || confirming ? "hidden" : "booking-step space-y-5"}>
            <div>
              <h2 ref={choosing || confirming ? undefined : stepHeading} tabIndex={-1} className="font-heading text-2xl font-bold text-navy-900 outline-none">
                Book a call
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                {slots?.length === 0
                  ? "Tell us your standard and which days suit you, and we will set up a short call to show you the platform."
                  : "Tell us about your company, then pick a time for a short Zoom call."}
              </p>
            </div>
            {/* Honeypot: the server discards submissions where this is filled in. */}
            <input
              type="checkbox"
              name="botcheck"
              tabIndex={-1}
              autoComplete="off"
              className="hidden"
              aria-hidden
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Full name"
                name="name"
                maxLength={100}
                required
                placeholder="Jordan Smith"
              />
              <Field
                label="Work email"
                name="email"
                type="email"
                maxLength={254}
                required
                placeholder="jordan@company.com"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Company"
                name="company"
                maxLength={160}
                required
                placeholder="Acme Industries Ltd."
              />
              <Field
                label="Phone number (optional)"
                name="phone"
                type="tel"
                autoComplete="tel"
                maxLength={40}
                placeholder="+1 (416) 555-0123"
              />
            </div>
            <div>
              <Label htmlFor={`${id}-standard`}>Standard of interest</Label>
              <div className="relative mt-1.5">
              <select
                ref={standardSelect}
                id={`${id}-standard`}
                name="standard"
                className="w-full appearance-none rounded-lg border border-slate-300 bg-white py-3 pl-4 pr-10 text-sm text-navy-900 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                defaultValue=""
              >
                <option value="" disabled>
                  Select a standard
                </option>
                {STANDARDS.map((s) => (
                  <option key={s.slug} value={s.code}>
                    {s.code} — {s.name}
                  </option>
                ))}
                <option value="not-sure">Not sure yet</option>
              </select>
                <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              </div>
            </div>
            <div>
              <Label htmlFor={`${id}-message`}>Anything we should know? (optional)</Label>
              <textarea
                id={`${id}-message`}
                name="message"
                maxLength={5000}
                rows={3}
                placeholder="For example: first audit in March, 40 people, documents in shared folders"
                className="mt-1.5 w-full resize-none rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-navy-900 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
              />
            </div>
          </div>
          {choosing && (
            <div className="booking-step">
              <button
                type="button"
                disabled={status === "submitting"}
                onClick={() => {
                  setStatus("idle");
                  setTaken("");
                  setMissingTime(false);
                  setFailure("");
                  open("details");
                }}
                className="-ml-1 inline-flex items-center gap-1.5 rounded px-1 py-2 text-sm font-semibold text-teal-700 underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 disabled:opacity-50"
              >
                <ArrowRight className="h-4 w-4 rotate-180" />
                Your details
              </button>
              <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-4">
                <h2 ref={stepHeading} tabIndex={-1} className="font-heading text-2xl font-bold text-navy-900 outline-none">
                  {otherTime ? "We will find a time with you" : "Pick a time"}
                </h2>
                {!otherTime && <p className="text-sm text-slate-600">{BOOKING.minutes} minutes on Zoom</p>}
              </div>
            </div>
          )}
            {taken && (
              <p role="alert" className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                {taken}
              </p>
            )}
            {choosing && slots === null && <CalendarLoading />}
            {choosing && picking && slots && (
              <SlotPicker
                slots={slots}
                timeZone={timeZone}
                onTimeZone={(zone) => {
                  setTimeZone(zone);
                  // The same time can fall on another date in the new time zone.
                  if (slot) setDate(dateKey(slot, zone));
                  else if (!slots.some((item) => dateKey(item, zone) === date)) setDate("");
                }}
                date={date}
                onDate={(next) => {
                  setDate(next);
                  setTaken("");
                }}
                value={slot}
                onChange={(next) => {
                  setSlot(next);
                  if (next) setMissingTime(false);
                }}
                onOther={() => {
                  setOtherTime(true);
                  setSlot("");
                  setTaken("");
                  setMissingTime(false);
                }}
              />
            )}
            {choosing && otherTime && (
              <div className="booking-step">
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Send your request without a time. We reply within one business day to arrange one.
                </p>
                <button
                  type="button"
                  onClick={() => setOtherTime(false)}
                  className="mt-2 rounded py-2 text-sm font-semibold text-teal-700 underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                >
                  Pick a time instead
                </button>
              </div>
            )}
            {confirming && (
              <div className="booking-step">
                <button
                  type="button"
                  disabled={status === "submitting"}
                  onClick={() => {
                    setFailure("");
                    open("time");
                  }}
                  className="-ml-1 inline-flex items-center gap-1.5 rounded px-1 py-2 text-sm font-semibold text-teal-700 underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 disabled:opacity-50"
                >
                  <ArrowRight className="h-4 w-4 rotate-180" />
                  Pick a time
                </button>
                <h2 ref={stepHeading} tabIndex={-1} className="mt-1 font-heading text-2xl font-bold text-navy-900 outline-none">
                  Check your email
                </h2>
                <p className="mt-2 break-words text-sm leading-6 text-slate-600">
                  Enter the 6-digit code we sent to <span className="font-semibold text-navy-900">{sentTo}</span>. It works for 10 minutes, and your time is not held until you confirm.
                </p>
                <div className="mt-5">
                  <Label htmlFor={`${id}-code`}>Code</Label>
                  <input
                    key={challenge}
                    id={`${id}-code`}
                    name="code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    title="The 6 digits from the email"
                    maxLength={6}
                    required
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-center text-xl font-semibold tracking-[0.4em] text-navy-900 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                  />
                </div>
              </div>
            )}
            <div className="mt-5 space-y-4">
            {missingTime && (
              <p role="alert" className="text-sm font-medium text-red-700">
                {date ? "Choose a time to book your call." : "Choose a day and a time to book your call."}
              </p>
            )}
            {(choosing || confirming) && picking && slot && (
              <p aria-live="polite" className="rounded-lg bg-teal-600/10 px-4 py-3 text-sm font-semibold text-navy-900">
                {formatFull(slot, timeZone)}
              </p>
            )}
            {failure && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {failure}
              </p>
            )}
            {status === "error" && (
              <p
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                The message could not be sent. Please try again, or email{" "}
                <a
                  href={`mailto:${SITE.email}`}
                  className="font-semibold underline"
                >
                  {SITE.email}
                </a>
                .
              </p>
            )}
            <button
              type="submit"
              disabled={!ready || status === "submitting" || (choosing && slots === null)}
              className="btn-primary w-full disabled:cursor-not-allowed disabled:opacity-60"
            >
              {status === "submitting"
                ? confirming ? "Booking…" : picking ? "Sending your code…" : "Sending…"
                : status === "error"
                  ? "Try again"
                  : confirming ? "Confirm my call"
                  : !choosing && slots?.length !== 0
                    ? "Choose a time"
                    : choosing && !otherTime ? "Book my call" : "Request a call"}
              {status !== "submitting" && <ArrowRight className="h-4 w-4" />}
            </button>
            {confirming && (
              <button
                type="submit"
                value="again"
                formNoValidate
                disabled={status === "submitting"}
                className="mx-auto block rounded py-2 text-sm font-semibold text-teal-700 underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 disabled:opacity-50"
              >
                Send a new code
              </button>
            )}
            <p className="text-center text-xs text-slate-500">
              {confirming
                ? "Can't find it? Check your spam folder."
                : choosing && !otherTime
                  ? "We will email you a code to confirm."
                  : slots?.length === 0 || choosing
                    ? "We reply within one business day. No spam, ever."
                    : "Next: pick a day and time."}
            </p>
            </div>
        </form>
      )}
    </div>
  );
}

function Label({
  children,
  htmlFor,
}: {
  children: React.ReactNode;
  htmlFor: string;
}) {
  return (
    <label htmlFor={htmlFor} className="text-sm font-medium text-slate-700">
      {children}
    </label>
  );
}

function Field({
  label,
  name,
  type = "text",
  required,
  placeholder,
  maxLength,
  autoComplete,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  placeholder?: string;
  maxLength: number;
  autoComplete?: string;
}) {
  const id = useId();
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <input
        id={id}
        maxLength={maxLength}
        type={type}
        autoComplete={autoComplete}
        name={name}
        required={required}
        placeholder={placeholder}
        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-navy-900 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
      />
    </div>
  );
}
