"use client";

import { useId, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, Check } from "./Icons";
import { STANDARDS, SITE } from "@/lib/site";
import { trackLead } from "@/lib/analytics";

type Status = "idle" | "submitting" | "done" | "error";

export function ContactForm({
  compact = false,
  title,
  submitLabel = "Send message",
  variant = "standard",
  campaignTopic,
  onClearCampaignTopic,
}: {
  compact?: boolean;
  title?: string;
  submitLabel?: string;
  variant?: "standard" | "campaign";
  campaignTopic?: string;
  onClearCampaignTopic?: () => void;
}) {
  const campaign = variant === "campaign";
  const [status, setStatus] = useState<Status>("idle");
  const id = useId();
  // The Vercel function keeps email credentials and the recipient on the server.
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status === "submitting") return;
    setStatus("submitting");

    const data = Object.fromEntries(
      new FormData(e.currentTarget).entries(),
    ) as Record<string, string>;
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
      if (sent) {
        trackLead(campaign ? "demo_landing" : compact ? "contact_form_compact" : "contact_form");
      }
      setStatus(sent ? "done" : "error");
    } catch {
      setStatus("error");
    }
  }

  return (
    <div
      className={`relative rounded-2xl border border-slate-200 bg-white shadow-[0_20px_60px_-40px_rgba(22,43,77,0.5)] ${compact ? "p-5 sm:p-6" : "p-7 lg:p-9"}`}
    >
      {title && status !== "done" && (
        <div className="mb-5">
          <h2 className="font-heading text-2xl font-bold text-navy-900">
            {title}
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            {campaign
              ? "Leave your details and we’ll email you to find a time that works for your team."
              : "Tell us your standard and we will set up a short call to show you the platform."}
          </p>
        </div>
      )}
      <AnimatePresence mode="wait">
        {status === "done" ? (
          <motion.div
            key="done"
            role="status"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className={`flex flex-col items-center justify-center text-center ${campaign ? "min-h-[340px]" : "min-h-[420px]"}`}
          >
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 200, delay: 0.1 }}
              className="grid h-16 w-16 place-items-center rounded-full bg-teal-50 text-teal-700 ring-1 ring-teal-100"
            >
              <Check className="h-8 w-8" />
            </motion.span>
            <h3 className="mt-5 font-heading text-2xl font-bold text-navy-900">
              {campaign ? "Demo request received" : "Message received"}
            </h3>
            <p className="mt-3 max-w-sm text-slate-600">
              Thanks, your request is in. We will reply within one
              business day to set up your call.
            </p>
          </motion.div>
        ) : (
          <motion.form
            key="form"
            aria-label={title || "Contact form"}
            onSubmit={onSubmit}
            initial={campaign ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className={compact ? "space-y-4" : "space-y-5"}
          >
            {/* Honeypot: the server discards submissions where this is filled in. */}
            <input
              type="checkbox"
              name="botcheck"
              tabIndex={-1}
              autoComplete="off"
              className="hidden"
              aria-hidden
            />
            {campaign && campaignTopic && (
              <div className="flex items-center justify-between gap-3 rounded-lg bg-teal-50 px-3 py-2">
                <input type="hidden" name="message" value={`Demo focus: ${campaignTopic}`} />
                <p className="text-sm text-teal-900">
                  <span className="mr-2">Demo focus</span>
                  <strong>{campaignTopic}</strong>
                </p>
                <button
                  type="button"
                  onClick={onClearCampaignTopic}
                  className="rounded px-1 text-xs font-semibold text-teal-700 underline underline-offset-2"
                  aria-label="Clear demo focus"
                >
                  Clear
                </button>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Full name"
                name="name"
                autoComplete="name"
                maxLength={100}
                required
                placeholder="Jordan Smith"
              />
              <Field
                label="Work email"
                name="email"
                type="email"
                autoComplete="email"
                maxLength={254}
                required
                placeholder="jordan@company.com"
              />
            </div>
            <div className={campaign ? undefined : "grid gap-4 sm:grid-cols-2"}>
              <Field
                label="Company"
                name="company"
                autoComplete="organization"
                maxLength={160}
                required
                placeholder="Acme Industries Ltd."
              />
              {!campaign && (
                <Field
                  label="Phone number (optional)"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  maxLength={40}
                  placeholder="+1 (416) 555-0123"
                />
              )}
            </div>
            {!campaign && (
              <>
                <div>
                  <Label htmlFor={`${id}-standard`}>Standard of interest</Label>
                  <select
                    id={`${id}-standard`}
                    name="standard"
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-navy-900 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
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
                </div>
                <div>
                  <Label htmlFor={`${id}-message`}>Anything we should know? (optional)</Label>
                  <textarea
                    id={`${id}-message`}
                    name="message"
                    maxLength={5000}
                    rows={compact ? 2 : 4}
                    placeholder="For example: first audit in March, 40 people, documents in shared folders"
                    className="mt-1.5 w-full resize-none rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-navy-900 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                  />
                </div>
              </>
            )}
            {status === "error" && (
              <p
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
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
              disabled={status === "submitting"}
              className={`w-full disabled:cursor-not-allowed disabled:opacity-60 ${campaign ? "btn icc-campaign-cta" : "btn-primary"}`}
            >
              {status === "submitting"
                ? "Sending…"
                : status === "error"
                  ? "Try again"
                  : submitLabel}
              {status !== "submitting" && <ArrowRight className="h-4 w-4" />}
            </button>
            <p className="text-center text-xs text-slate-500">
              {campaign
                ? "Expect a reply within one business day."
                : "We reply within one business day. No spam, ever."}
            </p>
          </motion.form>
        )}
      </AnimatePresence>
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
        className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-navy-900 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
      />
    </div>
  );
}
