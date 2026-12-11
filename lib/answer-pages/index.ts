import type { AnswerPage } from "./types.ts";
import iso9001Timeline from "./iso-9001-certification-timeline-canada.ts";
import iso9001VsIatf from "./iso-9001-vs-iatf-16949.ts";

export type { AnswerPage } from "./types.ts";

export const ANSWER_PAGES: AnswerPage[] = [iso9001Timeline, iso9001VsIatf];

export function getAnswerPage(slug: string): AnswerPage | undefined {
  return ANSWER_PAGES.find((p) => p.slug === slug);
}
