"use client";

import { useState } from "react";
import Image from "next/image";
import { ContactForm } from "@/components/ContactForm";
import { ArrowRight, Icon } from "@/components/Icons";

const workflows = [
  {
    label: "Audit evidence",
    icon: "audit",
    title: "A customer asks for the final inspection record.",
    check: "Pick a shipment from last week. Can your team find the sign-off and show who handled any missing evidence?",
    outcome: "Keep the audit checklist, attached evidence, and findings together. See who owns each open finding and pull the report when the audit closes.",
    image: "/videos/modules/audits-management-review.webp",
    alt: "Sample audit checklist showing a missing final inspection sign-off",
  },
  {
    label: "Revision control",
    icon: "document",
    title: "An operator has two copies of the same instruction.",
    check: "Check the instruction at a workstation against the last approved revision. Can the operator tell which one is current?",
    outcome: "Publish the approved revision, mark superseded copies as obsolete, and keep the approval history for the next customer audit.",
    image: "/videos/modules/document-control.webp",
    alt: "Example of a controlled manufacturing document in the Documents workspace",
  },
  {
    label: "Repeat defects",
    icon: "capa",
    title: "The same defect shows up on a second shift.",
    check: "Open a corrective action your team closed recently. What evidence shows the fix worked after it was put in place?",
    outcome: "Record containment, assign an owner for the root-cause investigation and corrective action, and capture the effectiveness check before closure.",
    image: "/videos/modules/nonconformance-capa.webp",
    alt: "Example of a nonconformance record in the Improvements workspace",
  },
  {
    label: "Calibration",
    icon: "calibration",
    title: "An inspector needs to know if a gauge is in date.",
    check: "Pick a gauge used at final inspection. Can someone on the floor find its next due date and calibration certificate?",
    outcome: "Open the equipment record from a QR label, check the calibration status and due date, and find the certificate against that instrument.",
    image: "/media/demo/calibration-example.webp",
    alt: "Sample equipment register with calibration and next due dates for gauges",
  },
  {
    label: "Supplier approvals",
    icon: "supplier",
    title: "A supplier’s part approval is still pending.",
    check: "Choose a part awaiting PPAP approval. Can your team see who owes the next item and which documents are outstanding?",
    outcome: "Track part approvals by supplier and part, see the package status, and give suppliers one place to respond to requests.",
    image: "/videos/modules/supplier-quality.webp",
    alt: "Example of a part approval in the Supplier Quality workspace",
  },
];

export function ManufacturingWorkflows({
  children,
  mobileShowcase,
}: {
  children: React.ReactNode;
  mobileShowcase: React.ReactNode;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [demoTopic, setDemoTopic] = useState<string>();
  const workflow = workflows[activeIndex];

  return (
    <>
      <section
        id="manufacturing-workflows"
        tabIndex={-1}
        aria-labelledby="workflow-heading"
        className="icc-campaign-anchor mx-auto max-w-[1320px] px-5 py-10 sm:px-8 sm:py-14 lg:px-12 lg:py-16"
      >
        <h2 id="workflow-heading" className="font-heading text-3xl font-semibold tracking-tight text-navy-950 sm:text-4xl">
          What slows your quality team down?
        </h2>
        <p className="mt-2 max-w-[60ch] leading-relaxed text-slate-600">
          Pick a situation from your plant. Get a quick check you can run today and see what the workflow looks like in ICC.
        </p>
        <div className="mt-6 grid items-start gap-4 lg:mt-8 lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-6">
          <div role="group" aria-label="Manufacturing quality workflows" className="grid grid-cols-2 gap-2 min-[680px]:grid-cols-3 lg:grid-cols-1">
            {workflows.map((item, index) => (
              <button
                key={item.label}
                type="button"
                aria-pressed={index === activeIndex}
                aria-controls="workflow-example"
                onClick={() => setActiveIndex(index)}
                className="icc-workflow-choice flex min-h-12 items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-left text-sm font-semibold leading-tight text-navy-900 lg:min-h-[56px] lg:px-4"
              >
                <Icon name={item.icon} aria-hidden="true" className="h-[18px] w-[18px] shrink-0" />
                {item.label}
              </button>
            ))}
          </div>
          <article
            id="workflow-example"
            aria-labelledby="workflow-example-heading"
            className="grid items-start gap-x-6 gap-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 min-[780px]:grid-cols-2"
          >
            <div aria-live="polite" aria-atomic="true">
              <h3 id="workflow-example-heading" className="font-heading text-2xl font-semibold leading-tight tracking-tight text-navy-950">
                {workflow.title}
              </h3>
              <div className="mt-4 rounded-lg border-l-2 border-teal-700 bg-[#eef6f7] px-3.5 py-3">
                <p className="text-sm font-bold text-teal-700">Try it on your floor</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-700">{workflow.check}</p>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-slate-700">{workflow.outcome}</p>
            </div>
            <figure className="min-w-0 min-[780px]:col-start-2 min-[780px]:row-span-2 min-[780px]:row-start-1">
              <Image
                src={workflow.image}
                alt={workflow.alt}
                width={960}
                height={540}
                sizes="(max-width: 779px) 94vw, (max-width: 1023px) 46vw, 490px"
                className="aspect-video w-full rounded-lg border border-slate-200 bg-navy-900 object-contain"
              />
              <figcaption className="mt-2 text-xs text-slate-500">Platform example with sample data</figcaption>
            </figure>
            <a
              className="icc-workflow-link inline-flex min-h-11 items-center gap-2 justify-self-start rounded-sm text-sm font-bold text-teal-700 underline-offset-4 hover:underline"
              href="#request-demo"
              onClick={() => setDemoTopic(workflow.label)}
            >
              See this in a demo
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </a>
          </article>
        </div>
      </section>

      {mobileShowcase}

      <section className="border-y border-slate-200 bg-white" aria-labelledby="demo-heading">
        <div className="mx-auto grid max-w-[1320px] items-center gap-7 px-5 py-10 sm:px-8 sm:py-14 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16 lg:px-12">
          <div>
            <h2 id="demo-heading" className="font-heading text-3xl font-semibold tracking-tight text-navy-950 sm:text-4xl">
              Bring a real problem to the demo.
            </h2>
            <p className="mt-3 max-w-[56ch] leading-relaxed text-slate-600">
              Bring a workflow that eats up time. We’ll walk through how your team could run it in ICC and show the record you’d have ready for a customer or auditor.
            </p>
            {children}
          </div>
          <div id="request-demo" tabIndex={-1} className="icc-campaign-anchor rounded-2xl">
            <ContactForm
              compact
              title="Book a demo"
              submitLabel="Request my demo"
              variant="campaign"
              campaignTopic={demoTopic}
              onClearCampaignTopic={() => setDemoTopic(undefined)}
            />
          </div>
        </div>
      </section>
    </>
  );
}
