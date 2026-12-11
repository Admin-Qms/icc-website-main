import type { AnswerPage } from "./types.ts";
import iso9001Timeline from "./iso-9001-certification-timeline-canada.ts";
import iso9001VsIatf from "./iso-9001-vs-iatf-16949.ts";
import { buildFindingsPage } from "./common-audit-nonconformities.ts";

export type { AnswerPage } from "./types.ts";

// The findings page joins the list only once real audit findings are entered.
const findings = buildFindingsPage();

export const ANSWER_PAGES: AnswerPage[] = [iso9001Timeline, iso9001VsIatf, ...(findings ? [findings] : [])];

export function getAnswerPage(slug: string): AnswerPage | undefined {
  return ANSWER_PAGES.find((p) => p.slug === slug);
}
