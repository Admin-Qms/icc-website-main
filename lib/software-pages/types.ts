// Landing pages for people searching for software by standard or by situation
// ("ISO 9001 software", "QMS software for small manufacturers"). Rendered by
// app/software/[slug]/page.tsx. Product facts must come from MODULES/STANDARDS in
// lib/site.ts; standards facts from team/data/standards-facts.json.

export type SoftwarePageSection = {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
};

export type SoftwarePage = {
  slug: string;
  /** Search-result title, at most 65 characters. */
  seoTitle: string;
  /** 120-160 characters. */
  metaDescription: string;
  /** Published card copy stays independent of search snippets. */
  cardDescription: string;
  /** The main search phrase this page is written for. */
  primaryKeyword: string;
  eyebrow: string;
  /** The on-page H1. */
  h1: string;
  intro: string;
  /** Buyer question and a 40-60 word stand-alone answer, shown under the header. */
  quickAnswer?: { question: string; answer: string };
  /** When set, the page shows the clause-to-module table for this STANDARDS code. */
  standardCode?: string;
  sections: SoftwarePageSection[];
  /** MODULES slugs featured as cards, in order. */
  moduleSlugs: string[];
  comparison?: { heading: string; intro?: string; columns: [string, string]; rows: [string, string, string][] };
  faqs: { q: string; a: string }[];
  /** Primary button label, e.g. "See it set up for ISO 9001". Links to /contact/. */
  ctaLabel: string;
  /** Guide slugs under content/guides/ to link as further reading. */
  relatedGuides: string[];
  /** Blog slugs under content/blog/ to link as further reading. */
  relatedPosts: string[];
};
