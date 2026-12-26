import type { Metadata } from "next";
import { withPagePreviews } from "@/lib/social-metadata";
import Link from "next/link";
import { PageHeader, CTASection } from "@/components/ui";
import { ArrowRight } from "@/components/Icons";
import { pageTitle } from "@/lib/seo";
import { SoftwareLinks } from "@/components/SoftwareLinks";

export const metadata: Metadata = withPagePreviews({
  title: pageTitle("Quality Management Software for Canadian Manufacturers"),
  description:
    "Compare quality management software for ISO 9001, IATF 16949 and ISO 13485. Explore options for small manufacturers and teams moving from Excel.",
  alternates: { canonical: "/software" },
});

export default function SoftwareHub() {
  return (
    <>
      <PageHeader
        eyebrow="Software"
        title="Quality management software for the standard you are audited against"
        intro="Start from your standard or your situation. Each page shows which requirements generate the most records, how the platform handles them, and what to look for in any system you evaluate."
      >
        <Link href="/contact/" className="btn-primary" data-icc-cta="hero">
          Get a walkthrough <ArrowRight className="h-4 w-4" />
        </Link>
      </PageHeader>
      <section className="bg-white py-14 lg:py-20">
        <div className="container-page">
          <SoftwareLinks />
        </div>
      </section>
      <CTASection />
    </>
  );
}
