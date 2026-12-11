// Search-result titles and descriptions for pages that rank on Google's first two
// pages but are rarely clicked (Search Console, Sept–Dec 2026). Each override is
// written for the words people actually searched to reach that page.
//
// Only the <title> and meta description change. The on-page H1, the published
// Markdown and the blog/guide pipelines are untouched, so publishing hashes and the
// frontmatter contract stay as they are. Keys are site paths with a trailing slash.
// Titles stay within 65 characters; descriptions within 120-160
// (tests/seo-overrides.test.mjs).

export type SeoOverride = { title: string; description: string };

export const SEO_OVERRIDES: Record<string, SeoOverride> = {
  "/blog/how-to-execute-the-iso-9001-corrective-action-process-in-6-steps/": {
    title: "ISO 9001 Corrective Action Procedure: 6 Steps Auditors Accept",
    description:
      "A clause 10.2 corrective action procedure in 6 steps: containment, root cause, action plan, effectiveness check and CAR closure, plus pitfalls auditors flag.",
  },
  "/blog/iso-17025-internal-audit-checklist-10-areas-testing-laboratories-should-verify/": {
    title: "ISO 17025 Internal Audit Checklist: 10 Areas Labs Get Cited On",
    description:
      "Why testing labs get ISO/IEC 17025 findings, and the 10 areas to check first: impartiality, competence, traceability, methods, records and reports.",
  },
  "/blog/9-point-iso-surveillance-audit-preparation-checklist-for-manufacturers/": {
    title: "ISO Surveillance Audit Checklist: 9-Point Prep for ISO 9001",
    description:
      "Prepare for an ISO 9001 surveillance audit with 9 checks: prior findings, internal audits, management review, objectives, CAPA logs and the shop floor.",
  },
  "/blog/fssc-22000-vs-sqf-comparison-which-food-safety-standard-fits-your-plant/": {
    title: "FSSC 22000 vs SQF: Side-by-Side Comparison for Food Plants",
    description:
      "FSSC 22000 vs SQF compared: ISO-based structure vs standalone code, GFSI and retailer acceptance, audit scoring, prerequisites and certification cost.",
  },
  "/blog/iso-17025-vs-iso-9001-for-laboratories-which-standard-does-your-facility-need/": {
    title: "ISO 17025 vs ISO 9001: Accreditation vs Certification for Labs",
    description:
      "ISO/IEC 17025 vs ISO 9001 for labs: what each demonstrates, accreditation vs certification, and how to decide which your calibration or test lab needs.",
  },
  "/blog/how-to-implement-iso-13485-design-controls-requirements-in-6-steps/": {
    title: "ISO 13485 Design Controls: How to Implement Them in 6 Steps",
    description:
      "Implement ISO 13485 design controls in 6 steps: planning, inputs, outputs, reviews, verification and validation, and transfer, plus common audit gaps.",
  },
  "/blog/iso-certification-audit-stage-1-vs-stage-2-what-each-audit-checks/": {
    title: "Stage 1 vs Stage 2 Audit: What Each ISO Audit Checks",
    description:
      "Stage 1 vs Stage 2 ISO certification audits: what the auditor checks at each stage, how nonconformities are graded and how to prepare for both.",
  },
  "/blog/iso-13485-vs-iso-9001-differences-which-standard-does-your-plant-need/": {
    title: "ISO 13485 vs ISO 9001: Key Differences, Clause by Clause",
    description:
      "ISO 13485 vs ISO 9001 compared clause by clause: documentation, risk, regulatory reporting and process control, and how plants run both in one quality system.",
  },
  "/blog/navigating-iatf-16949-requirements-what-tier-2-suppliers-must-deliver/": {
    title: "IATF 16949 Requirements for Tier 2 Suppliers: What OEMs Expect",
    description:
      "IATF 16949 for Tier 2 automotive suppliers: MAQMSR vs full certification, core tools, customer-specific requirements, traceability and a practical roadmap.",
  },
  "/blog/iso-22000-vs-haccp-differences-which-framework-fits-your-food-facility/": {
    title: "ISO 22000 vs HACCP: Differences and Which Your Facility Needs",
    description:
      "ISO 22000 vs HACCP: how a full food safety management system differs from a HACCP plan, what each requires and which one fits your food or beverage facility.",
  },
  "/blog/the-medical-device-manufacturer-s-roadmap-to-iso-13485-certification-in-canada/": {
    title: "ISO 13485 Certification in Canada: Roadmap, MDSAP and Audits",
    description:
      "How Canadian medical device manufacturers get ISO 13485 certified: MDSAP and Health Canada requirements, QMS elements, risk management and Stage 1 and 2 audits.",
  },
  "/blog/how-to-create-an-iso-9001-document-control-procedure-in-6-steps/": {
    title: "ISO 9001 Document Control Procedure: 6 Steps to Write Yours",
    description:
      "Write an ISO 9001 document control procedure in 6 steps: scope, owners and approvals, versioning, point-of-use access, obsolete documents and retention.",
  },
  "/blog/iso-9001-requirements-for-machine-shops-precision-quality-in-contract-machining/": {
    title: "ISO 9001 for CNC Machine Shops: What Auditors Check",
    description:
      "ISO 9001 for CNC and contract machine shops: first-piece inspection, gauge calibration, mill test reports, drawing revisions, scrap and rework control.",
  },
  "/guides/supplier-quality-software/migration-planning/": {
    title: "Supplier Quality Software Migration: Setup Plan and Checklist",
    description:
      "Plan a move to supplier quality management software: classify legacy supplier records, clean and link the data, pilot the import, cut over with a fallback.",
  },
  "/guides/capa-software/migration-planning/": {
    title: "CAPA Software Migration: Move Records Without Losing History",
    description:
      "Plan a move to CAPA software: inventory and classify corrective action records, clean and map the data, pilot the import, then plan cutover and recovery.",
  },
  "/guides/supplier-quality-software/supplier-actions/": {
    title: "Supplier Corrective Action (SCAR) Tracking: Software Workflow",
    description:
      "How to manage corrective actions for non-compliant suppliers in software: raise a SCAR, capture root cause and containment, review the fix and verify it worked.",
  },
};

/** The override for a site path, with or without its trailing slash. */
export function seoOverride(path: string): SeoOverride | undefined {
  return SEO_OVERRIDES[path.endsWith("/") ? path : `${path}/`];
}
