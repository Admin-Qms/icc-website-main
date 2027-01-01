import type { Metadata } from "next";
import { withPagePreviews } from "@/lib/social-metadata";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader, CTASection } from "@/components/ui";
import { HeaderPhoto } from "@/components/HeaderPhoto";
import { STANDARD_PHOTOS, PHOTO_ALT } from "@/lib/header-images";
import { Reveal, Stagger, StaggerItem } from "@/components/motion";
import { ArrowRight, Check, Icon } from "@/components/Icons";
import {
  STANDARDS,
  INDUSTRIES,
  PROCESS,
  MODULES,
  type Module,
} from "@/lib/site";
import { getServiceCopy, getPostsAbout } from "@/lib/page-copy";
import { CopyOverview, CopyArticle } from "@/components/PageCopy";
import { pageTitle } from "@/lib/seo";
import { FurtherReading } from "@/components/FurtherReading";
import { nextInList } from "@/lib/nextInList";
import { standardMetaDescription, standardSearchTitle } from "@/lib/seo-copy";
import { SOFTWARE_PAGES } from "@/lib/software-pages";
import { SolutionTeam } from "@/components/SolutionTeam";
import { QuickAnswer } from "@/components/QuickAnswer";
import { StandardExperts } from "@/components/StandardExperts";
import { ConsultingExample, consultingOffers } from "./ConsultingExample";
import { ContactStandard } from "@/components/ContactStandard";
import { expertsFor, personId } from "@/lib/people";
import { faqPlainText, serializeJsonLd } from "@/lib/blog";
import { sectionSchema } from "@/lib/section-schema";
import { organization } from "@/lib/schema-entities";

const relatedAnswers: Partial<Record<string, { href: string; label: string }>> = {
  "iso-9001": {
    href: "/answers/iso-9001-certification-timeline-canada/",
    label: "How long does ISO 9001 certification take in Canada?",
  },
  "iatf-16949": {
    href: "/answers/iso-9001-vs-iatf-16949/",
    label: "Compare ISO 9001 and IATF 16949",
  },
};

export function generateStaticParams() {
  return STANDARDS.map((s) => ({ standard: s.slug }));
}

export async function generateMetadata({
  params: pendingParams,
}: {
  params: Promise<{ standard: string }>;
}): Promise<Metadata> {
  const params = await pendingParams;
  const s = STANDARDS.find((x) => x.slug === params.standard);
  if (!s) return {};
  // Use the lab's existing accreditation wording in previews only.
  const labPreview = s.slug === "iso-17025"
    ? { title: `${s.code} — ${s.name}`, description: s.summary }
    : undefined;
  return withPagePreviews(
    {
      title: pageTitle(standardSearchTitle(s)),
      description: standardMetaDescription(s),
      alternates: { canonical: `/services/${s.slug}` },
    },
    labPreview,
  );
}

export default async function StandardPage({
  params: pendingParams,
}: {
  params: Promise<{ standard: string }>;
}) {
  const params = await pendingParams;
  const s = STANDARDS.find((x) => x.slug === params.standard);
  if (!s) notFound();

  const related = INDUSTRIES.filter((i) => i.standards.includes(s.code)).slice(
    0,
    3,
  );
  // The next three standards in catalogue order, wrapping round, so every service
  // page is linked from its neighbours rather than all pointing at the first three.
  const others = nextInList(STANDARDS, s, 3);
  const copy = getServiceCopy(s.slug);
  const offer = consultingOffers[s.slug];
  const softwarePage = SOFTWARE_PAGES.find((p) => p.standardCode === s.code);
  const answer = relatedAnswers[s.slug];
  const posts = getPostsAbout([s.code]);
  const modules = s.platformSupport.moduleSlugs
    .map((slug) => MODULES.find((m) => m.slug === slug))
    .filter((m): m is Module => Boolean(m));

  const { url, breadcrumbs } = sectionSchema("services", s.slug, s.code);
  const summary = copy?.quickAnswer && faqPlainText(copy.quickAnswer.answer);
  const service = {
    "@type": "Service",
    url,
    mainEntityOfPage: {
      "@type": "WebPage",
      url,
      ...(summary ? { abstract: summary } : {}),
    },
    serviceType: s.slug === "iso-17025"
      ? `${s.code} accreditation consulting`
      : `${s.code} certification consulting`,
    name: `${s.code} — ${s.name}`,
    description: s.summary,
    provider: {
      ...organization,
      employee: expertsFor(s.code).map((p) => ({ "@id": personId(p) })),
    },
    areaServed: { "@type": "Country", name: "Canada" },
  };
  const jsonLd = { "@context": "https://schema.org", "@graph": [service, breadcrumbs] };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <ContactStandard code={s.code} />
      <PageHeader
        eyebrow={`${s.name} · ${s.clauses}`}
        title={offer ? (
          <>
            {offer.heading} <span className="text-teal-700">{offer.audience}</span>
          </>
        ) : (
          <>
            Meet {s.code} with <span className="text-teal-700">less paperwork</span>
          </>
        )}
        intro={offer?.intro ?? s.summary}
        visual={
          STANDARD_PHOTOS[s.slug] ? (
            <HeaderPhoto src={STANDARD_PHOTOS[s.slug]} alt={PHOTO_ALT[STANDARD_PHOTOS[s.slug]]} />
          ) : undefined
        }
      >
        <Link href="/contact" className="btn-primary" data-icc-cta="hero">
          {offer?.booking ?? `See it set up for ${s.code}`} <ArrowRight className="h-4 w-4" />
        </Link>
        <Link href="/assessment" className="btn-ghost">
          Free readiness check
        </Link>
      </PageHeader>

      {offer && <ConsultingExample offer={offer} />}
      {copy?.quickAnswer && <QuickAnswer {...copy.quickAnswer} />}
      <StandardExperts code={s.code} />
      {copy && <CopyOverview copy={copy} />}

      <section className="bg-white py-16 lg:py-24">
        <div className="container-page grid gap-14 lg:grid-cols-[1.4fr_0.9fr]">
          {/* main */}
          <div>
            <Reveal>
              <h2 className="font-heading text-2xl font-bold text-navy-900">
                What the platform covers for {s.code}
              </h2>
              <p className="mt-4 text-slate-600">
                You get more than software. The platform holds and tracks the
                whole {s.code} system, a {s.code} domain expert manages your
                standard and compliance requirements with you, and a project
                manager runs onboarding so every existing document is moved
                into the platform, or created there if it is missing. The core
                elements:
              </p>
              {softwarePage && (
                <p className="mt-3">
                  <Link href={`/software/${softwarePage.slug}/`} className="link-arrow">
                    {softwarePage.h1} <ArrowRight className="h-4 w-4" />
                  </Link>
                </p>
              )}
              {answer && (
                <p className="mt-3">
                  <Link href={answer.href} className="link-arrow">
                    {answer.label} <ArrowRight className="h-4 w-4" />
                  </Link>
                </p>
              )}
            </Reveal>

            <Stagger className="mt-8 grid gap-4 sm:grid-cols-2">
              {s.tools.map((t) => (
                <StaggerItem key={t}>
                  <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                    <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-teal-50 text-teal-700 ring-1 ring-teal-100">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                    <div>
                      <p className="font-heading text-sm font-semibold text-navy-900">
                        {t}
                      </p>
                    </div>
                  </div>
                </StaggerItem>
              ))}
            </Stagger>

            {/* software support */}
            <Reveal className="mt-12">
              <h2 className="font-heading text-2xl font-bold text-navy-900">
                How the software supports {s.code}
              </h2>
              <p className="mt-4 text-slate-600">{s.platformSupport.summary}</p>
              <p className="mt-3 text-sm text-slate-600">
                {s.platformSupport.inCatalogue
                  ? `Every ${s.code} clause sits in the Standards workspace with a status (Compliant, Partial, Review overdue or No evidence), coverage against a target, linked evidence, and a statement of applicability export.`
                  : `Once imported, every ${s.code} clause sits in the Standards workspace with a status (Compliant, Partial, Review overdue or No evidence), coverage against a target, linked evidence, and a statement of applicability export.`}
              </p>
            </Reveal>
            <Stagger className="mt-6 grid gap-4 sm:grid-cols-2">
              {modules.map((m) => (
                <StaggerItem key={m.slug}>
                  <Link
                    href={`/solutions/${m.slug}`}
                    className="group flex h-full items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-teal-300 hover:shadow-md"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-teal-50 text-teal-700 ring-1 ring-teal-100">
                      <Icon name={m.icon} className="h-5 w-5" />
                    </span>
                    <span>
                      <span className="block font-heading text-sm font-semibold text-navy-900">
                        {m.name}
                      </span>
                      <span className="block text-xs text-slate-500">
                        {m.tagline}
                      </span>
                    </span>
                  </Link>
                </StaggerItem>
              ))}
            </Stagger>

            <Reveal className="mt-12">
              <h2 className="font-heading text-2xl font-bold text-navy-900">
                Your path to certification
              </h2>
            </Reveal>
            <div className="mt-6 space-y-4">
              {PROCESS.map((p, idx) => (
                <Reveal key={p.n} delay={idx * 0.04}>
                  <div className="card flex gap-4 p-5">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-teal-50 font-heading text-sm font-bold text-teal-700 ring-1 ring-teal-100">
                      {p.n}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-x-3">
                        <h3 className="font-heading font-bold text-navy-900">
                          {p.title}
                        </h3>
                        <span className="text-[11px] font-medium text-teal-700">
                          {p.duration}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-slate-600">{p.detail}</p>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>

          {/* sidebar */}
          <aside className="space-y-6">
            <Reveal>
              <div className="card p-6">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-100">
                  <Icon name="assessment" className="h-6 w-6" />
                </span>
                <h3 className="mt-4 font-heading text-lg font-bold text-navy-900">
                  At a glance
                </h3>
                <dl className="mt-4 space-y-3 text-sm">
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-600">Standard</dt>
                    <dd className="font-semibold text-navy-900">{s.code}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-600">Focus</dt>
                    <dd className="font-semibold text-navy-900">
                      {s.category}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-600">Structure</dt>
                    <dd className="text-right font-semibold text-navy-900">
                      {s.clauses}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-600">In the software</dt>
                    <dd className="text-right font-semibold text-navy-900">
                      {s.platformSupport.inCatalogue
                        ? "Catalogue standard"
                        : "Custom standard"}
                    </dd>
                  </div>
                </dl>
                <Link href="/contact" className="btn-primary mt-6 w-full" data-icc-cta="standard_sidebar">
                  {offer?.booking ?? `See it set up for ${s.code}`}
                </Link>
              </div>
            </Reveal>

            {related.length > 0 && (
              <Reveal delay={0.05}>
                <div className="card p-6">
                  <h3 className="font-heading text-sm font-bold uppercase tracking-wide text-slate-700">
                    Common in
                  </h3>
                  <ul className="mt-3 space-y-2">
                    {related.map((i) => (
                      <li key={i.slug}>
                        <Link
                          href={`/industries/${i.slug}`}
                          className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 hover:text-teal-800"
                        >
                          <ArrowRight className="h-3.5 w-3.5" /> {i.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </Reveal>
            )}
          </aside>
        </div>
      </section>

      {copy && <CopyArticle copy={copy} topic={s.code} posts={posts} />}

      <FurtherReading path={`/services/${s.slug}/`} />

      {/* other standards */}
      <section className="bg-soft py-16">
        <div className="container-page">
          <h2 className="font-heading text-xl font-bold text-navy-900">
            Explore other standards
          </h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {others.map((o) => (
              <Link
                key={o.slug}
                href={`/services/${o.slug}`}
                className="group flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-teal-300 hover:shadow-md"
              >
                <span className="font-heading text-sm font-semibold text-navy-900">
                  {o.code} · {o.name}
                </span>
                <ArrowRight className="h-4 w-4 text-teal-700 transition-transform group-hover:translate-x-1" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      <SolutionTeam standard={s.code} tone="soft" />

      <CTASection title={`Ready to meet ${s.code}? See it set up for your team`} />
    </>
  );
}
