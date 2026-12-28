import type { Metadata } from "next";
import { Check } from "@/components/Icons";
import { DemoBooking } from "./DemoBooking";

export const metadata: Metadata = {
  title: "Book an ICC Platform Demo",
  description:
    "Choose a time for a short demo of the ISO Certification Consultants QMS platform and see how its workflows fit your quality team.",
  robots: { index: false, follow: false },
};

export default function BookDemoPage() {
  return (
    <section className="bg-blueprint pb-16 pt-28 sm:pb-24 sm:pt-32">
      <div className="container-page grid max-w-6xl items-start gap-4 lg:grid-cols-[0.78fr_1.22fr] lg:gap-6">
        <div className="overflow-hidden rounded-2xl bg-navy-950 bg-[radial-gradient(ellipse_at_bottom_right,_#1d5263,_transparent_62%)] p-6 text-white sm:p-9 lg:p-10">
          <p className="text-sm font-semibold text-teal-300">30 minutes on Zoom · Eastern time</p>
          <h1 className="mt-3 text-balance font-heading text-4xl font-semibold leading-tight tracking-tight text-white lg:text-5xl">
            Your ICC demo
          </h1>
          <p className="mt-4 max-w-sm leading-relaxed text-slate-200">
            Bring one quality problem from your plant. See how your team could handle it in the platform.
          </p>
          <ul className="mt-7 hidden space-y-3 lg:block border-t border-white/15 pt-6 text-sm text-slate-200">
            {[
              "Find the evidence behind an ISO requirement.",
              "Walk through an audit, revision, or corrective action.",
              "See what setup would look like for your team.",
            ].map((item) => (
              <li key={item} className="flex items-start gap-3">
                <Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-teal-300" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
        <DemoBooking />
      </div>
    </section>
  );
}
