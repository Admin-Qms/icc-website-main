import type { AnswerPage } from "./types.ts";
import { AUDIT_FINDINGS, AUDIT_FINDINGS_SOURCE, READY_AT, type AuditFinding } from "../audit-findings.ts";

// Built from lib/audit-findings.ts. Returns null until enough real findings exist, so
// nothing thin or invented is ever published.

const gradeText = (g: AuditFinding["grade"]) => (g === "both" ? "raised as major or minor" : `usually a ${g} nonconformity`);
const seen = (f: AuditFinding) => (f.count ? `Raised ${f.count} times in the period` : "Raised often");

export function buildFindingsPage(findings = AUDIT_FINDINGS, source = AUDIT_FINDINGS_SOURCE): AnswerPage | null {
  if (findings.length < READY_AT || !source.period || !source.updated) return null;
  const standards = [...new Set(findings.map((f) => f.standard))];
  const byClause = [...findings].sort((a, b) => (b.count ?? 0) - (a.count ?? 0) || a.clause.localeCompare(b.clause, "en", { numeric: true }));
  const top = [...new Set(byClause.map((f) => `${f.standard} clause ${f.clause}`))].slice(0, 3);
  const list = standards.join(" and ");

  return {
    slug: "common-audit-nonconformities",
    seoTitle: `Common ${standards[0]} Audit Nonconformities and Fixes`.slice(0, 65),
    metaDescription: `The audit nonconformities raised most often in ${list} audits by a certified lead auditor, each with its usual root cause and the fix that held.`,
    primaryKeyword: "audit nonconformities",
    eyebrow: "From real audits",
    h1: `The most common ${list} audit nonconformities, and what fixed them`,
    intro: `These are the nonconformities raised most often in ${list} audits carried out by ISO Certification Consultants' lead auditors from ${source.period}. Every row comes from a real audit report, with client details removed. Each one lists the clause, how it was usually graded, the root cause found and the fix that stopped it coming back.`,
    quickAnswer: {
      question: `What are the most common ${standards[0]} audit nonconformities?`,
      answer: `In ${list} audits run by ISO Certification Consultants' lead auditors from ${source.period}, the clauses that drew findings most often were ${top.join(", ")}. Each finding comes with the root cause the auditor found and the fix that held at the next audit.`,
    },
    keyFacts: [
      ["Findings listed", String(findings.length)],
      ["Standards", list],
      ["Period", source.period],
      ["Source", "Real audits, anonymized"],
    ],
    updated: source.updated,
    standardCode: standards[0],
    sections: [
      ...standards.map((code) => ({
        heading: `Which ${code} clauses draw the most findings?`,
        paragraphs: [
          `The ${code} findings below are ordered by how often they were raised. Each one names the clause, what the auditor saw, the usual root cause and the fix that held at the next audit.`,
        ],
        bullets: byClause
          .filter((f) => f.standard === code)
          .map((f) => `Clause ${f.clause}: ${f.finding} ${seen(f)}, ${gradeText(f.grade)}. Root cause: ${f.rootCause} Fix: ${f.fix}`),
      })),
      {
        heading: "How should a team use this list before its own audit?",
        paragraphs: [
          "Treat each row as an internal audit question. Pick the clauses that apply to the site, sample real records against them, and record what was found with the same evidence an external auditor would ask for.",
          "Where a finding matches, fix the cause rather than the single record: change the form, the system or the responsibility that let the gap happen, then check at the next internal audit that it held.",
        ],
      },
    ],
    moduleSlugs: ["audits-management-review", "nonconformance-capa", "document-control"],
    faqs: [
      { q: "Where do these findings come from?", a: `From ${list} audits carried out by ISO Certification Consultants' lead auditors from ${source.period}. Client names and details are removed; nothing is added that was not in an audit report.` },
      { q: "What is the difference between a major and a minor nonconformity?", a: "A major nonconformity means a requirement is not met at all or the system cannot be relied on to deliver conforming product; it must be corrected before a certificate is issued. A minor nonconformity is a lapse that does not put the system at risk; a corrective action plan is usually enough at the audit." },
      { q: "How quickly must a nonconformity be answered?", a: "The certification body sets the deadline for ISO 9001. For IATF 16949 the IATF Rules set it: containment, root cause and an action plan for a major within 15 calendar days, and implementation with verified effectiveness within 60." },
      { q: "Can software prevent these findings?", a: "Software does not prevent a finding, but it removes the most common cause: records that were due and never made. Compliance management software flags overdue reviews, calibrations, training and actions before the auditor finds them." },
    ],
    ctaLabel: "Get a walkthrough",
    relatedGuides: [],
    relatedPosts: [],
  };
}
