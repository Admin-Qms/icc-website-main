import { SITE } from "./site.ts";

// Google Analytics 4.
//
// The measurement ID is public (it appears in every page's HTML), so the site's own ID
// is kept here and every build, on Vercel or for the cPanel backup, includes analytics.
// NEXT_PUBLIC_GA_MEASUREMENT_ID overrides it at build time; set it to "off" to build
// without analytics. With no valid ID, no script loads, nothing is tracked, and the
// privacy page says so.

const SITE_GA_MEASUREMENT_ID = "G-PF6WGBM02W";

const raw = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || SITE_GA_MEASUREMENT_ID;

/** The GA4 measurement ID, or "" when analytics is off. */
export const GA_MEASUREMENT_ID = /^G-[A-Z0-9]{4,}$/.test(raw.trim())
  ? raw.trim()
  : "";

/** True when the site uses analytics (the privacy page describes it). */
export const analyticsEnabled = GA_MEASUREMENT_ID !== "";

/**
 * Whether to load the tag in this build: never under `npm run dev`, so local work
 * does not reach the GA property. Production builds load it, and the init script in
 * components/Analytics.tsx only sends data when served from the real domain.
 */
export const loadAnalytics =
  analyticsEnabled && process.env.NODE_ENV === "production";

type Gtag = (
  command: "event",
  name: string,
  params?: Record<string, unknown>,
) => void;

const leadTypes = {
  demo_booking: "demo_confirmed",
  contact_form: "demo_request",
  contact_form_compact: "demo_request",
  checklist_download: "download",
  assessment_breakdown: "assessment",
  chat_follow_up: "chat",
} as const;

export type LeadSource = keyof typeof leadTypes;

// One accepted request produces one event. Qualification and attendance are
// downstream outcomes. Never send form fields or free text to Analytics.
export function trackLead(source: LeadSource) {
  if (!Object.hasOwn(leadTypes, source)) return;
  trackEvent("generate_lead", { lead_source: source, lead_type: leadTypes[source] });
}

/**
 * Records a named GA4 event, such as `assessment_complete` or `roi_calculated`.
 * Clicks on phone, email and contact links are recorded by the init script in
 * components/Analytics.tsx, so components need not track those. Does nothing when
 * analytics is off.
 */
export function trackEvent(name: string, params: Record<string, unknown> = {}) {
  if (!loadAnalytics || typeof window === "undefined") return;
  if (window.location.hostname.replace(/^www\./, "") !== SITE.domain) return;
  try {
    const gtag = (window as unknown as { gtag?: Gtag }).gtag;
    gtag?.("event", name, params);
  } catch {
    // A blocked or unavailable analytics tag must never turn a sent form into an error.
  }
}
