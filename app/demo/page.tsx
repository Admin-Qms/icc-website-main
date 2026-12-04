import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronDown } from "@/components/Icons";
import { Logo } from "@/components/Logo";
import { ANTHONY_MANNELLA } from "@/lib/people";
import { SITE } from "@/lib/site";
import { CampaignVideo } from "./CampaignVideo";
import { ManufacturingWorkflows } from "./ManufacturingWorkflows";
import { MobileQmsShowcase } from "./MobileQmsShowcase";
import "./campaign.css";

const title = "Manufacturing QMS | Explore Shop-Floor Workflows";
const description = "Manufacturing QMS for small and mid-sized teams. See how to capture audit evidence, track training, and manage supplier actions from a phone or tablet.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/demo/" },
  robots: { index: false, follow: true },
  openGraph: {
    title,
    description,
    url: "/demo/",
    images: [{ url: "/media/demo/overview-poster.webp", width: 1440, height: 810 }],
  },
};

const questions = [
  {
    question: "Can we start with one workflow?",
    answer: "Yes. Start with the work your team needs to get under control, such as revision approvals or calibration. ICC can configure fields, checklists, and approvals to match how your shop runs.",
  },
  {
    question: "Can operators use ICC on the shop floor?",
    answer: "Yes. For example, a QR label can open an equipment record on the floor, with PIN access for staff who don’t have a desk login. Inspectors can record readings, attach photos, and sign off from a phone.",
  },
  {
    question: "Can we use it for ISO 9001 or IATF 16949?",
    answer: "ICC supports both. The Standards workspace shows requirements and linked evidence, while the operational modules hold the records your team creates through audits, document approvals, and corrective actions.",
  },
];

export default function DemoCampaignPage() {
  return (
    <div id="icc-demo-campaign" className="bg-[#f4f6f8]">
      <div className="icc-campaign-hero bg-navy-950 text-white">
        <header className="border-b border-white/10">
          <div className="mx-auto flex max-w-[1320px] items-center px-5 py-4 sm:px-8 lg:px-12">
            <Logo variant="light" singleLine tagline={false} />
          </div>
        </header>

        <section
          aria-labelledby="campaign-heading"
          className="mx-auto grid max-w-[1320px] items-center gap-8 px-5 pb-9 pt-9 sm:px-8 sm:pb-12 sm:pt-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-14 lg:px-12 lg:pb-16 lg:pt-14"
        >
          <div>
            <p className="mb-4 flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.16em] text-teal-300">
              <span className="h-px w-5 bg-current" aria-hidden="true" />
              QMS for small and mid-sized manufacturers
            </p>
            <h1
              id="campaign-heading"
              className="max-w-[15ch] text-balance font-heading text-[clamp(2.15rem,9.1vw,3.5rem)] font-semibold leading-[1.03] tracking-[-0.045em] text-white lg:text-[clamp(2.65rem,4.1vw,3.8rem)]"
            >
              When the auditor asks,{" "}
              <span className="text-teal-300">have the record ready.</span>
            </h1>
            <p className="mt-5 max-w-[43ch] text-base leading-relaxed text-slate-300 sm:text-lg">
              Capture quality records on a phone or tablet as the work happens. Pull up the approved instruction, signed inspection, or corrective action when a customer or ISO auditor asks.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2.5 sm:mt-8">
              <a className="icc-campaign-cta inline-flex min-h-12 items-center justify-center gap-3 rounded-lg px-5 py-3 text-sm font-bold" href="#manufacturing-workflows">
                Explore shop-floor workflows
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              </a>
              <a href="#request-demo" className="icc-workflow-link inline-flex min-h-11 items-center gap-1.5 rounded-sm text-sm font-medium text-white underline decoration-white/40 underline-offset-4 hover:decoration-white">
                Book a demo
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          <CampaignVideo />
        </section>
      </div>

      <ManufacturingWorkflows mobileShowcase={<MobileQmsShowcase />}>
        <div className="mt-5 flex items-center gap-3.5">
          <Image
            src={ANTHONY_MANNELLA.photo}
            alt=""
            width={48}
            height={48}
            className="h-12 w-12 shrink-0 rounded-full object-cover"
          />
          <p className="text-sm leading-6 text-slate-600">
            <strong className="block text-navy-900">{ANTHONY_MANNELLA.name}</strong>
            Certified lead auditor with over 30 years in manufacturing
          </p>
        </div>
      </ManufacturingWorkflows>

      <section
        aria-labelledby="campaign-questions"
        className="border-b border-slate-200"
      >
        <div className="mx-auto grid max-w-[1320px] gap-3 px-5 py-9 sm:px-8 sm:py-11 lg:grid-cols-[0.6fr_1.4fr] lg:gap-16 lg:px-12">
          <h2 id="campaign-questions" className="font-heading text-2xl font-semibold text-navy-950">Questions about fit</h2>
          <div>
            <div className="divide-y divide-slate-200">
              {questions.map(({ question, answer }) => (
                <details key={question} className="group">
                  <summary className="icc-campaign-question flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-2.5 text-sm font-bold text-navy-900">
                    {question}
                    <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 group-open:rotate-180" />
                  </summary>
                  <p className="pb-3 text-sm leading-relaxed text-slate-600">{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>

      <footer className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-5 text-sm text-slate-600 sm:px-8 lg:px-12">
        <span>{SITE.name}</span>
        <Link href="/privacy/" className="underline underline-offset-4 hover:text-navy-950">
          Privacy policy
        </Link>
      </footer>
    </div>
  );
}
