import type { Metadata } from "next";
import { withPagePreviews } from "@/lib/social-metadata";
import Link from "next/link";
import { PageHeader, CTASection } from "@/components/ui";
import { ArrowRight } from "@/components/Icons";
import { pageTitle } from "@/lib/seo";
import { ANSWER_PAGES } from "@/lib/answer-pages";

export const metadata: Metadata = withPagePreviews({
  title: pageTitle("ISO Certification Questions, Answered"),
  description:
    "Straight answers to the questions manufacturers ask about ISO certification: how long ISO 9001 takes, and when a supplier needs IATF 16949 instead.",
  alternates: { canonical: "/answers" },
});

export default function AnswersHub() {
  return (
    <>
      <PageHeader
        eyebrow="Answers"
        title="ISO certification questions, answered"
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
