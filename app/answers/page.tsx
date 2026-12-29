import type { Metadata } from "next";
import { withPagePreviews } from "@/lib/social-metadata";
import Link from "next/link";
import { PageHeader, CTASection } from "@/components/ui";
import { ArrowRight } from "@/components/Icons";
import { pageTitle } from "@/lib/seo";
import { ANSWER_PAGES } from "@/lib/answer-pages";
import { SITE } from "@/lib/site";
import { organization } from "@/lib/schema-entities";
import { serializeJsonLd } from "@/lib/blog";

const heading = "ISO certification questions, answered";

export const metadata: Metadata = withPagePreviews({
  title: pageTitle("ISO Certification Questions, Answered"),
  description:
    "How long does ISO 9001 certification take in Canada? See the steps and typical timelines, and learn when automotive suppliers need IATF 16949.",
  alternates: { canonical: "/answers" },
});

export default function AnswersHub() {
  const collection = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    url: `${SITE.url}/answers/`,
    name: heading,
    inLanguage: "en-CA",
    publisher: organization,
    mainEntity: {
      "@type": "ItemList",
      itemListElement: ANSWER_PAGES.map((page, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: page.quickAnswer.question,
        url: `${SITE.url}/answers/${page.slug}/`,
      })),
    },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(collection) }} />
      <PageHeader
        eyebrow="Answers"
        title={heading}
        intro="Each page starts with a short answer, then explains the steps, the rules behind them and what changes the result for your company."
      >
        <Link href="/contact/" className="btn-primary">
          Get a walkthrough <ArrowRight className="h-4 w-4" />
        </Link>
      </PageHeader>
      <section className="bg-white py-14 lg:py-20">
        <div className="container-page">
          <ul className="grid gap-5 sm:grid-cols-2">
            {ANSWER_PAGES.map((p) => (
              <li key={p.slug}>
                <Link href={`/answers/${p.slug}/`} className="card group block h-full p-6 transition hover:border-teal-300">
                  <span className="text-xs font-semibold uppercase tracking-wider text-teal-700">{p.eyebrow}</span>
                  <span className="mt-2 block font-heading text-lg font-bold text-navy-900">{p.quickAnswer.question}</span>
                  <span className="mt-2 block text-sm text-slate-600">{p.metaDescription}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <CTASection />
    </>
  );
}
