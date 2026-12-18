import type { Metadata } from "next";
import { withPagePreviews } from "@/lib/social-metadata";
import Link from "next/link";
import { PageHeader, SectionHeading, CTASection } from "@/components/ui";
import { Reveal, Stagger, StaggerItem } from "@/components/motion";
import { Counter } from "@/components/Counter";
import { ArrowRight, Check } from "@/components/Icons";
import { STATS, DIFFERENTIATORS } from "@/lib/site";
import Image from "next/image";
import { ANTHONY_MANNELLA, personPath } from "@/lib/people";

export const metadata: Metadata = withPagePreviews({
  title: "About Us",
  description:
    "ISO Certification Consultants Inc. builds compliance management software and backs it with certified consultants, so Canadian companies stay audit-ready.",
  alternates: { canonical: "/about" },
});

const VALUES = [
  {
    title: "Manufacturing-native",
    detail:
      "We speak the language of your operation — cycle times, PPAP submissions, FOD control, HACCP. Our advice reflects how production actually runs.",
  },
  {
    title: "Documentation people use",
    detail:
      "A binder no one opens is worthless. We build lean systems that live in the software and in daily work, not on a shelf.",
  },
  {
    title: "Honest about scope",
    detail:
      "We are consultants who prepare you for certification — not a certification body. We tell you plainly what it will take and how long.",
  },
  {
    title: "Canadian by focus",
    detail:
      "CFIA, Health Canada, provincial requirements — we know the regulatory landscape our clients operate in, with delivery across the country.",
  },
];

export default function AboutPage() {
  return (
    <>
      <PageHeader
        eyebrow="About us"
        title={
          <>
            Compliance software,{" "}
            <span className="text-teal-700">backed by certified experts</span>
          </>
        }
        intro="ISO Certification Consultants Inc. builds compliance management software and backs it with certified consultants. The software keeps you audit-ready every day, and the experts help when you want them."
      >
        <Link href="/contact" className="btn-primary">
          Book a call <ArrowRight className="h-4 w-4" />
        </Link>
      </PageHeader>

      {/* mission */}
      <section className="bg-white py-16 lg:py-24">
        <div className="container-page grid gap-12 lg:grid-cols-2 lg:items-center">
          <Reveal>
            <span className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-teal-700">
              Our mission
            </span>
            <h2 className="mt-5 font-heading text-3xl font-bold leading-tight text-navy-900">
              Make ISO certification accessible to every Canadian company
            </h2>
            <div className="mt-5 space-y-4 text-slate-600">
              <p>
                For most shops under 50 employees, ISO certification has meant
                expensive consultants, months of confusion and a documentation
                set no one maintains. It should not be that way.
              </p>
              <p>
                The platform does the mechanical work:
                clause tracking, controlled documents, audit records and
                corrective actions. Certified consultants make sure the system
                is right and stand with you through the audit. Broad standard
                coverage, real industry depth, one team.
              </p>
            </div>
          </Reveal>

          <Reveal delay={0.1}>
            <div className="grid grid-cols-2 gap-5">
              {STATS.map((s) => (
                <div
                  key={s.label}
                  className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-[0_20px_60px_-40px_rgba(22,43,77,0.5)]"
                >
                  <p className="font-heading text-3xl font-bold text-navy-900">
                    <Counter value={s.value} suffix={s.suffix} />
                  </p>
                  <p className="mt-2 text-xs text-slate-600">{s.label}</p>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* leadership */}
      <section className="bg-white pb-16 lg:pb-24">
        <div className="container-page">
          <div className="grid gap-8 rounded-3xl border border-slate-200 bg-soft p-7 sm:grid-cols-[auto_1fr] sm:items-center lg:p-10">
            <Image
              src={ANTHONY_MANNELLA.photo}
              alt={ANTHONY_MANNELLA.photoAlt}
              width={160}
              height={160}
              className="h-32 w-32 rounded-2xl object-cover lg:h-40 lg:w-40"
            />
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.12em] text-teal-700">
                Leadership
              </span>
              <h2 className="mt-2 font-heading text-2xl font-bold text-navy-900">
                {ANTHONY_MANNELLA.name}, {ANTHONY_MANNELLA.jobTitle}
              </h2>
              <p className="mt-3 max-w-2xl text-slate-600">
                Anthony leads the company and works on client engagements as a
                consultant. He has more than 30 years in manufacturing
                and is an Exemplar Global certified lead auditor for ISO 9001,
                ISO 13485, IATF 16949 and AS9100. He also writes about ISO 9001,
                metrology and supplier control for{" "}
                {ANTHONY_MANNELLA.publisher?.name}.
              </p>
              <Link
                href={personPath(ANTHONY_MANNELLA)}
                className="mt-4 inline-flex items-center gap-1.5 font-semibold text-teal-700 hover:text-teal-800"
              >
                About Anthony and his articles{" "}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* values */}
      <section className="bg-soft py-16 lg:py-24">
        <div className="container-page">
          <SectionHeading
            eyebrow="What we stand for"
            title="Principles that shape every engagement"
            align="center"
          />
          <Stagger className="mt-14 grid gap-6 sm:grid-cols-2">
            {VALUES.map((v) => (
              <StaggerItem key={v.title}>
                <div className="h-full rounded-2xl border border-slate-200 bg-white p-7 shadow-[0_20px_60px_-40px_rgba(22,43,77,0.5)]">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-100">
                    <Check className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 font-heading text-lg font-bold text-navy-900">
                    {v.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {v.detail}
                  </p>
                </div>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>

      {/* differentiators */}
      <section className="bg-white py-16 lg:py-24">
        <div className="container-page">
          <SectionHeading
            eyebrow="Why us"
            title="What sets ISO Certification Consultants apart"
          />
          <Stagger className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {DIFFERENTIATORS.map((d) => (
              <StaggerItem key={d.title}>
                <div className="h-full rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_20px_60px_-40px_rgba(22,43,77,0.5)]">
                  <h3 className="font-heading text-base font-bold text-navy-900">
                    {d.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600">{d.detail}</p>
                </div>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>

      <CTASection />
    </>
  );
}
