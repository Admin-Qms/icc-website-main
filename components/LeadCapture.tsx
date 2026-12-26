"use client";

import { useId, useState } from "react";
import { ArrowRight } from "./Icons";
import { SITE } from "@/lib/site";
import { trackLead, type LeadSource } from "@/lib/analytics";

export type LeadRequest = "download" | "assessment" | "chat";

const INPUT =
  "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-navy-900 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-2 focus:ring-teal-100";

/**
 * A short name / email / company form that sends a lead to the team through
 * /api/contact (the same Resend route as the contact form) and records a GA4
 * `generate_lead` event. Used for checklist downloads, the readiness breakdown and
 * the chat follow-up. `onDone` runs once the enquiry is accepted.
 */
export function LeadCapture({
  request,
  source,
  message,
  submitLabel,
  note = "The team may follow up once about the platform. No newsletter, no sharing.",
  onDone,
  dense = false,
}: {
  request: LeadRequest;
  /** GA4 lead_source, e.g. "checklist_download". */
  source: LeadSource;
  /** The context sent to the team with the lead. Read at submit time. */
  message: string | (() => string);
  submitLabel: string;
  note?: string;
  onDone: () => void;
  dense?: boolean;
}) {
  const id = useId();
  const [status, setStatus] = useState<"idle" | "sending" | "error">("idle");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") return;
    setStatus("sending");
    const data = Object.fromEntries(new FormData(event.currentTarget).entries()) as Record<string, string>;
    const text = typeof message === "function" ? message() : message;
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          name: data.name,
          email: data.email,
          company: data.company,
          request,
          message: text.slice(0, 5000),
          botcheck: data.botcheck,
        }),
        signal: AbortSignal.timeout(20_000),
      });
      const result = (await res.json()) as { success?: boolean };
      if (!res.ok || !result.success) throw new Error("not sent");
      if (!data.botcheck) trackLead(source);
      onDone();
    } catch {
      setStatus("error");
    }
  }

  return (
    <form onSubmit={onSubmit} className={dense ? "space-y-2" : "space-y-3"} aria-label={submitLabel}>
      <input type="checkbox" name="botcheck" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <div className={dense ? "space-y-2" : "grid gap-3 sm:grid-cols-3"}>
        <label className="block">
          <span className="sr-only">Name</span>
          <input id={`${id}-name`} name="name" required maxLength={100} autoComplete="name" placeholder="Name" className={INPUT} />
        </label>
        <label className="block">
          <span className="sr-only">Work email</span>
          <input id={`${id}-email`} name="email" type="email" required maxLength={254} autoComplete="email" placeholder="Work email" className={INPUT} />
        </label>
        <label className="block">
          <span className="sr-only">Company</span>
          <input id={`${id}-company`} name="company" required maxLength={160} autoComplete="organization" placeholder="Company" className={INPUT} />
        </label>
      </div>
      <button type="submit" disabled={status === "sending"} className={`btn-primary ${dense ? "w-full justify-center py-2.5 text-sm" : ""}`}>
        {status === "sending" ? "Sending…" : submitLabel} <ArrowRight className="h-4 w-4" />
      </button>
      {status === "error" && (
        <p role="alert" className="text-xs text-red-700">
          That did not go through. Please try again or email <a className="underline" href={`mailto:${SITE.email}`}>{SITE.email}</a>.
        </p>
      )}
      <p className="text-xs leading-5 text-slate-500">{note}</p>
    </form>
  );
}
