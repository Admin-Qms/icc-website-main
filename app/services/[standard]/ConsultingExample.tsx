import Link from "next/link";
import { ArrowRight } from "@/components/Icons";

type ConsultingOffer = {
  heading: string;
  audience: string;
  intro: string;
  booking: string;
  prompt: string;
  topic: string;
  steps: [string, string][];
  record: string;
  fields: [string, string][];
  resources: [string, string][];
};

export const consultingOffers: Partial<Record<string, ConsultingOffer>> = {
  "iso-9001": {
    heading: "ISO 9001 consultants for",
    audience: "Ontario manufacturers",
    intro: "Preparing for your first certification audit or responding to a finding? An ICC specialist reviews your processes with you, identifies gaps and helps your team prepare evidence for an independent audit.",
    booking: "Book an ISO 9001 walkthrough",
    prompt: "Bring a question about your next audit or a record your team struggles to find.",
    topic: "What you’ll work on with your ISO 9001 consultant",
    steps: [
      ["Gap assessment", "Compare a recent order with your procedures and prioritize missing controls or records."],
      ["Implementation", "Agree on responsibilities and put current instructions where operators use them."],
      ["Internal audit", "Sample completed work and assign each finding an owner and a due date."],
      ["Management review", "Record decisions, resources and follow-up actions with management."],
      ["Audit preparation", "Check the evidence for open items before the certification body visits."],
    ],
    record: "Machine shop gap assessment",
    fields: [
      ["Finding", "The setup sheet for job 482 lists drawing revision B. The approved drawing is revision C."],
      ["Owner", "Production supervisor"],
      ["Due", "Before the next setup on March 12"],
      ["Action", "Hold the job, assess affected parts and replace the obsolete sheet."],
      ["Closure evidence", "Quality verifies the disposition of affected parts and checks revision C on the next signed setup record."],
    ],
    resources: [
      ["Estimate certification costs", "iso-9001-certification-cost-in-ontario-budgeting-breakdown-for-manufacturers"],
      ["Plan your timeline", "iso-9001-certification-timeline-for-small-manufacturers-stages-delays"],
      ["Use the internal audit checklist", "12-point-iso-9001-internal-audit-checklist-for-manufacturing-plants"],
    ],
  },
  "iso-22000": {
    heading: "ISO 22000 consultants for",
    audience: "Canadian food manufacturers and processors",
    intro: "When a supplier changes an ingredient, which products need review? ICC helps your food safety team connect supplier approvals, hazard assessments, traceability records and corrective actions.",
    booking: "Book a food safety walkthrough",
    prompt: "Bring a supplier approval or traceability question from your plant.",
    topic: "Follow an ingredient change from notice to approval",
    steps: [
      ["Check the specification", "Compare the supplier’s revised specification with the approved version. Identify the first lot affected by the change."],
      ["Review the hazard", "Trace the ingredient through recipes, shared equipment and rework. Check whether controls and labels need to change."],
      ["Document the decision", "Record who reviewed the change, which lots are affected and what evidence the team needs before release."],
    ],
    record: "Seasoning supplier change",
    fields: [
      ["Supplier notice", "The revised seasoning contains a milk ingredient. The first affected lot is S42."],
      ["Affected products", "Two soup recipes use the seasoning on a shared line."],
      ["Decision", "Hold lot S42 pending review by the food safety lead."],
      ["Before release", "Verify updated specifications, allergen controls and labels for both recipes. Record the approval against the lot."],
    ],
    resources: [
      ["Work through a hazard analysis", "how-to-work-through-iso-22000-hazard-analysis-in-6-steps"],
      ["Plan a food plant internal audit", "how-to-conduct-your-first-iso-22000-internal-audit-at-a-food-plant-in-7-steps"],
    ],
  },
  "iso-14001": {
    heading: "ISO 14001 consultants for",
    audience: "Ontario manufacturers",
    intro: "Which environmental controls need checking, who owns them and where is the evidence? ICC helps your team identify significant environmental aspects, track applicable obligations and prepare for certification audits.",
    booking: "Book an environmental walkthrough",
    prompt: "Choose one environmental obligation and see how to track the inspection and follow-up.",
    topic: "Connect environmental obligations to work on the plant floor",
    steps: [
      ["Identify the impact", "Walk the site with the people doing the work. Record where a spill could reach soil, a drain or a watercourse."],
      ["Confirm what applies", "Review the site’s approvals, applicable requirements and commitments. Distinguish a legal obligation from a check the plant sets for itself."],
      ["Verify the control", "Assign an owner, record the inspection and check that any corrective action worked."],
    ],
    record: "Waste oil register entry",
    fields: [
      ["Activity", "Transfer used oil from a stamping press to a storage drum."],
      ["Potential impact", "A leak could contaminate soil or water near the loading bay."],
      ["Site commitment", "Inspect the containment tray before each transfer under the plant’s spill prevention procedure."],
      ["Owner", "Maintenance lead"],
      ["Inspection record", "A cracked tray was taken out of use. The lead checked the replacement and signed the log before transfer."],
    ],
    resources: [
      ["Build an aspects and impacts register", "how-to-build-an-iso-14001-environmental-aspects-and-impacts-register-in-6-steps"],
      ["Review the manufacturing checklist", "10-point-iso-14001-requirements-checklist-for-manufacturing-operations"],
    ],
  },
};

export function ConsultingExample({ offer }: { offer: ConsultingOffer }) {
  return (
    <section className="bg-soft border-y border-slate-200 py-12 lg:py-16">
      <div className="container-page grid items-start gap-10 lg:grid-cols-2 lg:gap-16">
        <div>
          <h2 className="font-heading text-3xl font-bold text-navy-900">{offer.topic}</h2>
          <ol className="mt-6 space-y-4">
            {offer.steps.map(([name, detail], index) => (
              <li key={name} className="flex gap-4">
                <span aria-hidden className="font-heading font-bold tabular-nums text-teal-700">0{index + 1}</span>
                <p className="text-slate-600"><strong className="text-navy-900">{name}.</strong> {detail}</p>
              </li>
            ))}
          </ol>
          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2">
            {offer.resources.map(([label, slug]) => (
              <li key={slug}>
                <Link href={`/blog/${slug}/`} className="link-arrow">
                  {label} <ArrowRight className="h-4 w-4 shrink-0" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="card overflow-hidden">
          <div className="bg-navy-900 px-6 py-5">
            <p className="text-xs font-bold uppercase tracking-widest text-teal-200">Illustrative example</p>
            <h3 className="mt-1 font-heading text-xl font-bold text-white">{offer.record}</h3>
          </div>
          <dl className="divide-y divide-slate-200 px-6">
            {offer.fields.map(([label, value]) => (
              <div key={label} className="grid gap-1 py-4 text-sm sm:grid-cols-[8rem_1fr] sm:gap-4">
                <dt className="font-semibold text-navy-900">{label}</dt>
                <dd className="leading-relaxed text-slate-600">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="border-t border-slate-200 bg-teal-50 px-6 py-5">
            <p className="mb-3 text-sm text-navy-900">{offer.prompt}</p>
            <Link href="/contact/" className="link-arrow" data-icc-cta="walkthrough">
              {offer.booking} <ArrowRight className="h-4 w-4 shrink-0" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
