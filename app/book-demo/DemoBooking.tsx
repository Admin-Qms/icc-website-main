"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check } from "@/components/Icons";
import { SlotPicker, SlotTime } from "./SlotPicker";

type Booking = { slot: string; status: "confirmed" | "cancelled"; joinUrl?: string };
type Action = "code" | "book" | "view" | "move" | "cancel";
const titles = {
  loading: "Finding your demo",
  failed: "We couldn’t open your booking",
  choose: "Choose a date and time",
  details: "Tell us about your team",
  verify: "Check your email",
  confirmed: "Your demo is confirmed",
  reschedule: "Choose a new time",
  move: "Confirm your new time",
  cancel: "Cancel your demo?",
  cancelled: "Your demo is cancelled",
};
type Step = keyof typeof titles;

const textButton = "min-h-11 text-sm font-semibold text-teal-700 underline underline-offset-4 hover:text-navy-900";
const input = "mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base font-normal text-navy-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100";
const fields = [
  { name: "name", label: "Full name", type: "text", autoComplete: "name", maxLength: 100 },
  { name: "email", label: "Work email", type: "email", autoComplete: "email", maxLength: 254 },
  { name: "company", label: "Company", type: "text", autoComplete: "organization", maxLength: 160 },
  { name: "phone", label: "Phone (optional)", type: "tel", autoComplete: "tel", maxLength: 40 },
];

function zoomLink(value?: string) {
  if (!value) return;
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && /(^|\.)zoom\.(us|com)$/.test(url.hostname)) return url.href;
  } catch {
    return;
  }
}

export function DemoBooking() {
  const [step, setStep] = useState<Step>("loading");
  const [booking, setBooking] = useState<Booking>();
  const [slot, setSlot] = useState("");
  const [details, setDetails] = useState<Record<string, string>>({});
  const [challenge, setChallenge] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const token = useRef("");
  const heading = useRef<HTMLHeadingElement>(null);
  const pending = useRef<AbortController | null>(null);

  function show(next: Step) {
    setError("");
    setStep(next);
  }

  async function submit(action: Action, fields: Record<string, string> = {}) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/demo-booking/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(60_000)]),
        body: JSON.stringify({ action, ...fields }),
      });
      const result = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok) {
        if (action === "view") setStep("failed");
        if (response.status === 409 && (action === "code" || action === "book")) setStep("choose");
        if (response.status === 409 && (action === "move" || action === "cancel")) setStep("failed");
        setError(typeof result.error === "string" ? result.error : "Please try again in a moment.");
        return;
      }
      if (action === "code") {
        if (!result.challenge) throw new Error();
        setChallenge(result.challenge);
        setStep("verify");
        return;
      }
      if (!Number.isFinite(Date.parse(result.slot)) || !["confirmed", "cancelled"].includes(result.status)) throw new Error();
      if (result.token) token.current = result.token;
      setBooking({ status: result.status, slot: result.slot, joinUrl: zoomLink(result.joinUrl) });
      setStep(result.status);
      setDetails({});
      setChallenge("");
    } catch {
      if (controller.signal.aborted) return;
      if (action === "view") setStep("failed");
      setError(action === "book" || action === "move" || action === "cancel"
        ? "We couldn’t verify the change. Check your inbox for an update before trying again."
        : "We couldn’t connect. Try again or contact us below.");
    } finally {
      if (!controller.signal.aborted) {
        pending.current = null;
        setBusy(false);
      }
    }
  }

  useEffect(() => {
    // Keep the private management link out of subsequent navigation and analytics.
    // The ref survives Strict Mode's second effect setup after the fragment is gone.
    const link = new URLSearchParams(window.location.hash.slice(1));
    if (link.has("manage")) {
      token.current = link.get("manage") || "";
      window.history.replaceState(window.history.state, "", window.location.pathname);
      if (!token.current) {
        setStep("failed");
        setError("Reopen the full link from your confirmation email.");
        return;
      }
    }
    if (token.current) void submit("view", { token: token.current });
    else setStep("choose");
    return () => {
      pending.current?.abort();
      pending.current = null;
    };
  }, []);

  useEffect(() => {
    if (step !== "loading" && (step !== "choose" || error)) heading.current?.focus();
  }, [step, error]);

  function changeTime(value: string) {
    setSlot(value);
    show(booking ? "move" : "details");
  }

  const choosing = step === "choose" || step === "reschedule";

  return (
    <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_24px_65px_-45px_rgba(22,43,77,0.55)] sm:p-8">
      <h2 ref={heading} tabIndex={-1} className="mb-3 scroll-mt-32 font-heading text-2xl font-semibold tracking-tight text-navy-950 outline-none sm:text-3xl">
        {step === "confirmed" && <Check aria-hidden className="mr-2 inline h-7 w-7 text-teal-700" />}
        {titles[step]}
      </h2>
      {error && <p role="alert" className="my-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      <fieldset className="min-w-0 space-y-5 disabled:[&_button]:cursor-wait disabled:[&_button]:opacity-60" disabled={busy} aria-busy={busy}>
        {step === "failed" && (
          <button className="btn-outline" type="button" onClick={() => submit("view", { token: token.current })}>
            {busy ? "Checking…" : "Check booking again"}
          </button>
        )}
        {booking && step !== "failed" && (
          <div className="rounded-xl bg-slate-50 px-4 py-3">
            {step === "move" && <p className="mb-1 text-sm">Current time</p>}
            <SlotTime slot={booking.slot} />
          </div>
        )}
        {choosing && <SlotPicker onSelect={changeTime} />}
        {step === "reschedule" && <button type="button" className={textButton} onClick={() => show("confirmed")}>Keep current time</button>}

        {["details", "verify", "move"].includes(step) && (
          <div className="flex flex-wrap items-center justify-between gap-x-3 rounded-xl bg-teal-50 px-4 py-3">
            <div>
              {step === "move" && <p className="mb-1 text-sm">New time</p>}
              <SlotTime slot={slot} />
            </div>
            <button type="button" className={textButton} onClick={() => show(booking ? "reschedule" : "choose")}>Change time</button>
          </div>
        )}

        {step === "details" && (
          <form className="space-y-4" aria-label="Demo details" onSubmit={(event) => {
            event.preventDefault();
            const values = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
            setDetails(values);
            void submit("code", { slot, ...values });
          }}>
            <input type="checkbox" name="botcheck" tabIndex={-1} autoComplete="off" hidden />
            <div className="grid gap-4 sm:grid-cols-2">
              {fields.map(({ label, ...field }) => (
                <label className="text-sm font-semibold text-navy-900" key={field.name}>
                  {label}
                  <input {...field} value={details[field.name] || ""} onChange={(event) => setDetails({ ...details, [field.name]: event.target.value })} required={field.name !== "phone"} className={input} />
                </label>
              ))}
            </div>
            <label className="block text-sm font-semibold text-navy-900">
              What should we cover? (optional)
              <textarea name="message" rows={2} className={input} maxLength={1000} value={details.message || ""} onChange={(event) => setDetails({ ...details, message: event.target.value })} />
            </label>
            <p className="text-sm text-slate-600">We’ll email you a code to confirm your booking. Times stay open until you confirm. <a href="/privacy/" className="underline">Privacy policy</a></p>
            <button type="submit" className="btn-primary w-full">{busy ? "Sending code…" : "Email me a code"} <ArrowRight aria-hidden className="h-4 w-4" /></button>
          </form>
        )}

        {step === "verify" && (
          <form className="space-y-4" aria-label="Confirm booking" onSubmit={(event) => {
            event.preventDefault();
            void submit("book", { challenge, code: String(new FormData(event.currentTarget).get("code")) });
          }}>
            <p className="break-words">Enter the six-digit code sent to <strong>{details.email}</strong>. The code expires in 10 minutes.</p>
            <label className="block text-sm font-semibold text-navy-900">
              Verification code
              <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required className={input + " text-center font-mono text-xl tracking-[0.4em]"} />
            </label>
            <button type="submit" className="btn-primary w-full">{busy ? "Confirming…" : "Confirm Zoom demo"}</button>
            <button className={textButton} type="button" onClick={() => show("details")}>Edit details or request another code</button>
          </form>
        )}

        {step === "confirmed" && booking && (
          <>
            <p>Check your email for your Zoom invitation and a link to manage this booking.</p>
            {booking.joinUrl && (
              <button className="btn-primary w-full" type="button" onClick={() => window.open(booking.joinUrl, "_blank", "noopener,noreferrer")}>
                Join Zoom meeting <ArrowRight aria-hidden className="h-4 w-4" />
              </button>
            )}
            <div className="flex flex-wrap gap-x-6">
              <button className={textButton} type="button" onClick={() => show("reschedule")}>Reschedule</button>
              <button className={textButton} type="button" onClick={() => show("cancel")}>Cancel demo</button>
            </div>
          </>
        )}

        {(step === "move" || step === "cancel") && booking && (
          <>
            {step === "cancel" && <p>This releases your time for someone else to book.</p>}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <button type="button" className="btn-navy" onClick={() => submit(step, {
                token: token.current, previousSlot: booking.slot, ...(step === "move" ? { slot } : {}),
              })}>
                {busy ? "Updating…" : step === "move" ? "Confirm new time" : "Yes, cancel demo"}
              </button>
              <button type="button" className={textButton} onClick={() => show("confirmed")}>Keep current booking</button>
            </div>
          </>
        )}
        {step === "cancelled" && <a className="btn-outline" href="/book-demo/">Book a new demo</a>}
      </fieldset>

      <p className="mt-6 border-t border-slate-200 pt-4 text-sm text-slate-600">
        Need help or a different time? <a className="font-semibold text-teal-700 underline underline-offset-4" href="/contact/">Contact us</a>
      </p>
    </div>
  );
}
