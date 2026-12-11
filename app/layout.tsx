import type { Metadata } from "next";
import { Outfit, DM_Sans } from "next/font/google";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { ChatWidget } from "@/components/ChatWidget";
import { Analytics } from "@/components/Analytics";
import { DevComments } from "@/components/DevComments";
import { PEOPLE, personId, personPath } from "@/lib/people";
import { SITE, OG_IMAGE } from "@/lib/site";
import { serializeJsonLd } from "@/lib/blog";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: "Compliance Management Software | ISO 9001, IATF 16949",
    template: `%s | ${SITE.name}`,
  },
  description:
    "AI-powered compliance management software that unifies quality, documents, audits, training and suppliers. Stay audit-ready for ISO 9001, IATF 16949 and AS9100.",
  keywords: [
    "compliance management software",
    "AI compliance software",
    "ISO 9001 software",
    "IATF 16949 software",
    "ISO management systems",
    "ISO certification consultant Canada",
    "document control software",
    "compliance management system software",
    "any ISO standard onboarding",
    "IATF 16949",
    "ISO consulting Ontario",
  ],
  openGraph: {
    type: "website",
    locale: "en_CA",
    url: SITE.url,
    siteName: SITE.name,
    title:
      "AI Compliance Management Software for ISO 9001 & IATF 16949",
    description:
      "AI-powered compliance management software that unifies quality, documents, audits, training and suppliers. Stay audit-ready for ISO 9001, IATF 16949 and AS9100.",
    images: [OG_IMAGE],
  },
  twitter: { card: "summary_large_image", images: [OG_IMAGE.url] },
};

const orgJsonLd = {
  "@context": "https://schema.org",
  "@type": "ProfessionalService",
  name: SITE.name,
  legalName: SITE.legalName,
  url: SITE.url,
  logo: `${SITE.url}${SITE.logo}`,
  image: `${SITE.url}${SITE.logo}`,
  email: SITE.email,
  telephone: SITE.phone,
  address: {
    "@type": "PostalAddress",
    streetAddress: SITE.address.street,
    addressLocality: SITE.address.locality,
    addressRegion: SITE.address.region,
    postalCode: SITE.address.postalCode,
    addressCountry: SITE.address.country,
  },
  sameAs: [SITE.bbb.profileUrl, ...SITE.profiles],
  employee: PEOPLE.map((p) => ({
    "@type": "Person",
    "@id": personId(p),
    name: p.name,
    jobTitle: p.jobTitle,
    url: `${SITE.url}${personPath(p)}`,
  })),
  description:
    "Compliance management software for ISO 9001, IATF 16949 and more, with a domain expert and an onboarding project manager for every client.",
  slogan: "A complete compliance solution, not just a platform",
  // The offer as three parts (Owner, 2026-12-11). Keep in step with SOLUTION_TEAM in lib/site.ts.
  hasOfferCatalog: {
    "@type": "OfferCatalog",
    name: "Compliance solution",
    itemListElement: [
      { "@type": "Offer", itemOffered: { "@type": "SoftwareApplication", name: "Compliance management software", applicationCategory: "BusinessApplication", operatingSystem: "Web" } },
      { "@type": "Offer", itemOffered: { "@type": "Service", name: "Domain expert for your standard", description: "A specialist in the client's standard manages its standards and compliance requirements with the team and prepares it for every audit." } },
      { "@type": "Offer", itemOffered: { "@type": "Service", name: "Onboarding project management", description: "A project manager plans the rollout and moves existing documents and records into the platform, or creates the ones that are missing." } },
    ],
  },
  areaServed: [
    { "@type": "Country", name: "Canada" },
    { "@type": "Country", name: "United States" },
  ],
  knowsAbout: [
    "ISO management systems",
    "Document control",
    "Internal audits",
    "Training and competence",
    "Supplier quality (APQP, PPAP, SCAR)",
    "Corrective and preventive action (CAPA)",
    "Supplier quality management",
    "ISO 9001",
    "IATF 16949",
    "AS9100",
    "ISO 13485",
    "ISO 14001",
    "ISO 45001",
    "ISO/IEC 27001",
    "ISO 22000",
    "ISO/IEC 17025",
    "ISO certification in Canada",
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${outfit.variable} ${dmSans.variable}`}>
      <body className="bg-white text-slate-700 antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(orgJsonLd) }}
        />
        <Navbar />
        <main>{children}</main>
        <Footer />
        <ChatWidget />
        <Analytics />
        {/* Local review comments; dropped from production builds. */}
        {process.env.NODE_ENV === "development" && <DevComments />}
      </body>
    </html>
  );
}
