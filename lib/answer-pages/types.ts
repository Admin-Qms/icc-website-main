// Pages that answer one buyer question fully ("How long does ISO 9001 certification
// take in Canada?"), written so Google and AI assistants can quote them. Rendered by
// app/answers/[slug]/page.tsx. Same shape as the software landing pages, plus a
// required quick answer. Standards facts come from team/data/standards-facts.json;
// no pricing, no first person, no invented statistics or client stories.

import type { SoftwarePage } from "../software-pages/types.ts";

export type AnswerPage = Omit<SoftwarePage, "quickAnswer" | "cardDescription"> & {
  /** The question in the buyer's words and a 40-60 word stand-alone answer. */
  quickAnswer: { question: string; answer: string };
  /** Short label/value facts shown beside the answer, e.g. ["Typical timeline", "4-12 months"]. */
  keyFacts: [string, string][];
  /** Date the facts were last checked, YYYY-MM-DD. */
  updated: string;
};
