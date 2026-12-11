import type { Industry, Standard } from "./site.ts";

// Certification terms come first, then the full offer: the software plus consultants
// (a domain expert and an onboarding project manager; Owner 2026-12-11). Both
// templates are held to 120-160 characters by tests/positioning-copy.test.mjs.
export function standardMetaDescription(s: Pick<Standard, "code">): string {
  return `${s.code} certification for Canadian companies: compliance management software plus consultants who manage your standard and run onboarding.`;
}

export function industryMetaDescription(i: Pick<Industry, "name">): string {
  return `ISO certification for ${i.name} in Canada: consultants for gap analysis and audits, plus compliance management software for your records.`;
}
