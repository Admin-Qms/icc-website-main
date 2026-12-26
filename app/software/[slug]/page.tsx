import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader, CTASection, ModuleCard } from "@/components/ui";
import { Reveal } from "@/components/motion";
import { ArrowRight, Check } from "@/components/Icons";
import { FaqAccordion } from "@/components/FaqAccordion";
import { SolutionTeam } from "@/components/SolutionTeam";
import { QuickAnswer } from "@/components/QuickAnswer";
import { ContactStandard } from "@/components/ContactStandard";
import { MODULES, OG_IMAGE, STANDARDS, SITE, type Module } from "@/lib/site";
import { SOFTWARE_PAGES, getSoftwarePage } from "@/lib/software-pages";
import { faqPlainText, getPost, serializeJsonLd } from "@/lib/blog";
import { getGuide } from "@/lib/guides";
import { ANTHONY_MANNELLA, personId, personPath } from "@/lib/people";
import { softwareApplication } from "@/lib/schema-entities";
import { pageTitle } from "@/lib/seo";

export function generateStaticParams() {
  return SOFTWARE_PAGES.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params: pendingParams }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const params = await pendingParams;
  const p = getSoftwarePage(params.slug);
  if (!p) return {};
  const url = `/software/${p.slug}`;
  return {
    title: pageTitle(p.seoTitle),
    description: p.metaDescription,
    keywords: [p.primaryKeyword],
    alternates: { canonical: url },
    twitter: {
      card: "summary_large_image", title: p.seoTitle, description: p.metaDescription, images: [OG_IMAGE.url],
    },
    openGraph: {
      type: "website", locale: "en_CA", siteName: SITE.name,
      url, title: p.seoTitle, description: p.metaDescription, images: [OG_IMAGE],
    },
  };
}

export default async function SoftwareLandingPage({ params: pendingParams }: { params: Promise<{ slug: string }> }) {
  const params = await pendingParams;
  const p = getSoftwarePage(params.slug);
  if (!p) notFound();

  const modules = p.moduleSlugs.map((slug) => MODULES.find((m) => m.slug === slug)).filter((m): m is Module => Boolean(m));
  const standard = p.standardCode ? STANDARDS.find((s) => s.code === p.standardCode) : undefined;
  // Clause-to-module rows come from the module data, so the table only claims what the module pages claim.
  const clauseRows = p.standardCode
    ? MODULES.flatMap((m) =>
        m.clauses
          .filter((c) => c.standard.startsWith(p.standardCode!) || c.standard.replace("/IEC", "").startsWith(p.standardCode!))
          .map((c) => ({ clause: c.clause, label: c.label, module: m })),
      ).sort((a, b) => a.clause.localeCompare(b.clause, "en", { numeric: true }))
    : [];
  const guides = p.relatedGuides.map((slug) => getGuide(slug)).filter(Boolean);
  const posts = p.relatedPosts.map((slug) => getPost(slug)).filter(Boolean);
  const url = `${SITE.url}/software/${p.slug}/`;
  const summary = p.quickAnswer && faqPlainText(p.quickAnswer.answer);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        name: p.seoTitle,
        description: p.metaDescription,
        ...(summary ? { abstract: summary } : {}),
        url,
        inLanguage: "en-CA",
        about: softwareApplication,
        mentions: { "@id": personId(ANTHONY_MANNELLA) },
      },
      { "@type": "FAQPage", mainEntity: p.faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Software", item: `${SITE.url}/software/` },
          { "@type": "ListItem", position: 2, name: p.h1, item: url },
        ],
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      {standard && <ContactStandard code={standard.code} />}
      <PageHeader eyebrow={p.eyebrow} title={p.h1} intro={p.intro}>
        <Link href="/contact/" className="btn-primary" data-icc-cta="hero">
          {p.ctaLabel} <ArrowRight className="h-4 w-4" />
        </Link>
        <Link href="/assessment/" className="btn-ghost">
          Free readiness check
        </Link>
      </PageHeader>
      {p.quickAnswer && <QuickAnswer {...p.quickAnswer} />}

      <section className="bg-white py-14 lg:py-20">
        <div className="container-page grid gap-12 lg:grid-cols-[minmax(0,1fr)_300px]">
          <article className="min-w-0 max-w-3xl">
            <p className="mb-6 text-sm text-slate-500">
              Led by{" "}
              <Link href={personPath(ANTHONY_MANNELLA)} className="font-semibold text-teal-700 hover:underline">{ANTHONY_MANNELLA.name}</Link>,
              Exemplar Global certified lead auditor.
            </p>
            {p.sections.map((section, index) => (
              <Reveal key={section.heading} className={index ? "mt-12" : undefined}>
                <h2 className="font-heading text-2xl font-bold leading-snug text-navy-900 sm:text-[1.7rem]">{section.heading}</h2>
                {section.paragraphs.map((text) => (
                  <p key={text} className="mt-4 leading-relaxed text-slate-700">{text}</p>
                ))}
                {section.bullets && (
                  <ul className="mt-5 space-y-3">
                    {section.bullets.map((b) => (
                      <li key={b} className="flex gap-3 text-slate-700">
                        <span className="mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-teal-50 text-teal-700 ring-1 ring-teal-100">
                          <Check className="h-3 w-3" />
                        </span>
                        <span className="leading-relaxed">{b}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {index === 1 && clauseRows.length > 0 && (
                  <div className="mt-8 overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left text-sm">
                      <caption className="bg-slate-50 px-4 py-3 text-left font-heading font-bold text-navy-900">
                        {p.standardCode} clauses and where they are handled
                      </caption>
                      <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                        <tr><th className="px-4 py-2">Clause</th><th className="px-4 py-2">Requirement</th><th className="px-4 py-2">Module</th></tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {clauseRows.map((r) => (
                          <tr key={`${r.clause}-${r.module.slug}`}>
                            <td className="whitespace-nowrap px-4 py-2.5 font-semibold text-navy-900">{r.clause}</td>
                            <td className="px-4 py-2.5 text-slate-700">{r.label}</td>
                            <td className="px-4 py-2.5"><Link href={`/solutions/${r.module.slug}/`} className="font-semibold text-teal-700 hover:underline">{r.module.name}</Link></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Reveal>
            ))}

            {p.comparison && (
              <Reveal className="mt-12">
                <h2 className="font-heading text-2xl font-bold leading-snug text-navy-900 sm:text-[1.7rem]">{p.comparison.heading}</h2>
                {p.comparison.intro && <p className="mt-4 leading-relaxed text-slate-700">{p.comparison.intro}</p>}
                <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                      <tr><th className="px-4 py-2" scope="col"><span className="sr-only">Topic</span></th><th className="px-4 py-2" scope="col">{p.comparison.columns[0]}</th><th className="px-4 py-2" scope="col">{p.comparison.columns[1]}</th></tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 align-top">
                      {p.comparison.rows.map(([topic, a, b]) => (
                        <tr key={topic}>
                          <th scope="row" className="px-4 py-3 font-semibold text-navy-900">{topic}</th>
                          <td className="px-4 py-3 text-slate-600">{a}</td>
                          <td className="px-4 py-3 text-slate-700">{b}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Reveal>
            )}

            <FaqAccordion
              heading={{ text: "Frequently asked questions", id: "faq" }}
              items={p.faqs.map((f) => ({ question: f.q, answer: f.a }))}
            />

            <div className="mt-12 rounded-xl border border-slate-200 bg-soft p-6">
              <h2 className="font-heading text-xl font-bold text-navy-900">See it with your own records</h2>
              <p className="mt-2 text-slate-600">
                A short walkthrough shows the modules above set up for {p.standardCode ?? "your standard"}. Bring a recent audit finding or a document you are tired of chasing, and see how it would run in the platform.
              </p>
              <Link href="/contact/" className="btn-primary mt-5" data-icc-cta="walkthrough">
                {p.ctaLabel} <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </article>

          <aside className="space-y-6">
            <div className="card sticky top-28 p-6">
              <h2 className="font-heading text-lg font-bold text-navy-900">Further reading</h2>
              <ul className="mt-3 space-y-3 text-sm">
                {standard && (
                  <li><Link href={`/services/${standard.slug}/`} className="text-teal-700 hover:underline">{standard.code}: requirements and certification</Link></li>
                )}
                {guides.map((g) => (
                  <li key={g!.manifest.slug}><Link href={`/guides/${g!.manifest.slug}/`} className="text-slate-700 hover:text-teal-700">{g!.manifest.title}</Link></li>
                ))}
                {posts.map((post) => (
                  <li key={post!.slug}><Link href={`/blog/${post!.slug}/`} className="text-slate-700 hover:text-teal-700">{post!.title}</Link></li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      </section>

      <SolutionTeam standard={p.standardCode} />

      {modules.length > 0 && (
        <section className="bg-soft py-14 lg:py-20">
          <div className="container-page">
            <h2 className="font-heading text-2xl font-bold text-navy-900 sm:text-3xl">The modules that do the work</h2>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {modules.map((m) => <ModuleCard key={m.slug} m={m} />)}
            </div>
          </div>
        </section>
      )}

      <CTASection />
    </>
  );
}
