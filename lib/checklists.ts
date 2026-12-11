import { getPost, type Post } from "./blog.ts";

// Blog posts that offer a printable checklist in exchange for a work email
// (components/ChecklistOffer.tsx). The printable page, /checklists/<slug>/, is built
// from the post's own sections, so it never says more than the published article.
// Corrective action is included because its six steps work as a CAR checklist.
export const CHECKLIST_SLUGS = [
  "how-to-execute-the-iso-9001-corrective-action-process-in-6-steps",
  "12-point-iso-9001-internal-audit-checklist-for-manufacturing-plants",
  "9-point-iso-surveillance-audit-preparation-checklist-for-manufacturers",
  "9-point-iso-gap-analysis-checklist-for-manufacturers-before-certification",
  "iso-17025-internal-audit-checklist-10-areas-testing-laboratories-should-verify",
  "iso-17025-measurement-uncertainty-11-point-compliance-checklist-for-ontario",
  "iso-13485-internal-audit-checklist-12-critical-items-for-medical-device",
  "10-point-iso-45001-internal-audit-checklist-for-manufacturing-plants",
  "iso-45001-requirements-checklist-for-manufacturing-10-areas-to-verify",
  "9-point-iso-45001-incident-investigation-procedure-checklist-for-manufacturers",
  "10-point-iso-14001-requirements-checklist-for-manufacturing-operations",
  "iso-22000-prerequisite-programs-9-point-implementation-checklist-for-ontario",
];

export type ChecklistItem = { heading: string; checks: string[] };
export type Checklist = { slug: string; title: string; standard: string; items: ChecklistItem[] };

// Sections that explain or summarise rather than ask for a check.
const SKIP = /frequently asked|quick[- ]reference|summary|^understanding|^why |common .*(pitfall|trap|mistake|deficienc)|getting started|next steps|conclusion/i;

// Sentences that ask for a check, or say what an auditor looks for.
const VERIFY = /\b(?:confirm|check|verify|review|ensure|look(?:s)? for|ask|sample|trace|compare|inspect|auditors? (?:expect|look|ask|want|check)|must|should)\b/i;

/** Plain text from a Markdown line: links, emphasis and code marks removed. */
function plain(text: string): string {
  return text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/(\*\*|__|\*|_|`)/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function hasChecklist(slug: string): boolean {
  return CHECKLIST_SLUGS.includes(slug);
}

/** The printable checklist for a post: each H2 becomes an item, its bullets the checks. */
export function buildChecklist(post: Post): Checklist {
  const items: ChecklistItem[] = [];
  for (const section of post.body.split(/^## /m).slice(1)) {
    const [headingLine, ...lines] = section.split("\n");
    const heading = plain(headingLine).replace(/^(?:step|point)?\s*\d+[.:)]\s*/i, "");
    if (SKIP.test(heading)) continue;
    const bullets = lines
      .filter((line) => /^\s*(?:[-*]|\d+\.)\s+/.test(line))
      .map((line) => plain(line.replace(/^\s*(?:[-*]|\d+\.)\s+/, "")))
      .filter(Boolean);
    // Prose sections: keep the sentences that tell the reader what to check.
    const prose = lines
      .filter((line) => line.trim() && !/^\s*(?:[-*|>#]|\d+\.|!\[)/.test(line))
      .flatMap((line) => plain(line).split(/(?<=[.!?])\s+(?=[A-Z])/))
      .filter((sentence) => sentence.length >= 40 && sentence.length <= 260 && VERIFY.test(sentence));
    const checks = [...bullets, ...prose.filter((s) => !bullets.includes(s))].slice(0, 6);
    items.push({ heading, checks });
  }
  return { slug: post.slug, title: post.title, standard: post.category, items };
}

export function getChecklist(slug: string): Checklist | undefined {
  if (!hasChecklist(slug)) return undefined;
  const post = getPost(slug);
  return post ? buildChecklist(post) : undefined;
}
