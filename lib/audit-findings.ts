// First-hand audit findings supplied by the company's lead auditors, anonymized. This
// is the one page on the site that AI assistants cannot get anywhere else, so every
// row must come from a real audit: no invented findings, counts or client details.
// Fill it from docs/marketing/audit-findings-template.csv. The page
// /answers/common-audit-nonconformities/ is published only once READY_AT rows exist.

export type AuditFinding = {
  /** A STANDARDS code, e.g. "ISO 9001" or "IATF 16949". */
  standard: string;
  /** Clause number as cited in the audit report, e.g. "7.5.3". */
  clause: string;
  /** Plain-words finding, no client names. One sentence. */
  finding: string;
  grade: "major" | "minor" | "both";
  /** How many times it was raised in the period. Leave out if no count was kept. */
  count?: number;
  /** The usual root cause. One sentence. */
  rootCause: string;
  /** What fixed it for good. One sentence. */
  fix: string;
};

export const AUDIT_FINDINGS_SOURCE = {
  /** Slug in lib/people.ts of the lead auditor who supplied and checked the findings. */
  reviewer: "anthony-mannella",
  /** Period the audits cover, e.g. "January 2025 to December 2026". */
  period: "",
  /** Date the findings were entered, YYYY-MM-DD. */
  updated: "",
};

export const AUDIT_FINDINGS: AuditFinding[] = [];

/** Rows needed before the page is published. */
export const READY_AT = 20;
