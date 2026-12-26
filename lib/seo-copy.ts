import type { Industry, Standard } from "./site.ts";

// Keep searches for consulting support distinct from software evaluation.
const consulting: Partial<Record<string, { title: string; description: string }>> = {
  "ISO 9001": {
    title: "ISO 9001 Consultants in Ontario | Certification Support",
    description: "ISO 9001 certification consultants in Ontario help manufacturers close gaps, document processes and prepare for audits with compliance management software.",
  },
  "IATF 16949": {
    title: "IATF 16949 Consultants for Automotive Suppliers in Canada",
    description: "IATF 16949 certification consultants help Canadian automotive suppliers prepare APQP, PPAP and audit records with compliance management software.",
  },
  "ISO 13485": {
    title: "ISO 13485 Consultants for Medical Device Companies in Canada",
    description: "ISO 13485 certification consultants help Canadian medical device teams organize supplier controls and audit records in compliance management software.",
  },
  "ISO 14001": {
    title: "ISO 14001 Consultants in Ontario | Environmental Management",
    description: "ISO 14001 certification consultants help Ontario plants identify environmental aspects, track obligations and prepare audits in compliance management software.",
  },
  "ISO 22000": {
    title: "ISO 22000 Certification Consultants in Canada | Food Safety",
    description: "ISO 22000 certification consultants help Canadian food businesses document hazard controls and prepare for audits with compliance management software.",
  },
  "ISO 45001": {
    title: "ISO 45001 Consultants in Canada | Workplace Safety Audits",
    description: "ISO 45001 certification consultants support Canadian employers with hazard assessment, worker participation and audits using compliance management software.",
  },
};

export function standardSearchTitle(s: Pick<Standard, "code">): string {
  return consulting[s.code]?.title ?? `${s.code} Certification Software & Consultants`;
}

// Certification terms come first, then the full offer: the software plus consultants
// (a domain expert and an onboarding project manager; Owner 2026-12-11). Both
// templates are held to 120-160 characters by tests/positioning-copy.test.mjs.
export function standardMetaDescription(s: Pick<Standard, "code">): string {
  const specific = consulting[s.code];
  if (specific) return specific.description;
  return `${s.code} certification for Canadian companies: compliance management software plus consultants who manage your standard and run onboarding.`;
}

export function industryMetaDescription(i: Pick<Industry, "name">): string {
  if (i.name === "Manufacturing") {
    return "ISO certification for Canadian manufacturers with consultants and compliance management software for shop floor audits, training and corrective actions.";
  }
  return `ISO certification for ${i.name} in Canada: consultants for gap analysis and audits, plus compliance management software for your records.`;
}
