import type { PageCopy } from "../types";

const copy: PageCopy = {
  slug: "iso-9001",
  updated: "2026-12-11",
  quickAnswer: {
    question: "How do you get ISO 9001 certified in Canada?",
    answer:
      "To get ISO 9001 certified in Canada, a company builds a quality management system that meets the standard, runs it long enough to produce records, completes an internal audit and a management review, then passes Stage 1 and Stage 2 audits by an accredited certification body. A single-site company with some existing controls typically takes four to six months.",
  },
  overview: [
    "ISO 9001 is the international standard for quality management systems, published by the International Organization for Standardization (ISO). It sets out what an organization of any size or sector must do to deliver products and services that consistently meet customer and regulatory requirements, and to keep improving how it does so.",
    "The current edition is ISO 9001:2026, published in September 2026. Many certified organizations still hold ISO 9001:2015 certificates, which remain valid through a transition that ends in September 2029, so a company starting now should confirm with its certification body which edition its certification audit will use.",
    "For a Canadian manufacturer or service company, ISO 9001 certification is often the price of entry rather than a bonus. Larger customers write it into supplier approval forms and requests for proposal, and a certificate from an accredited certification body gives a buyer outside Canada a reason to trust a supplier they have never visited. ISO itself does not certify anyone: certification bodies do, and in Canada the Standards Council of Canada (SCC) accredits them.",
  ],
  sections: [
    {
      heading: "What does ISO 9001 actually require?",
      paragraphs: [
        "ISO 9001 does not tell you how to run your plant. It asks you to show that you understand your business, control the work that affects quality, and fix problems at their cause. The requirements below are cited from ISO 9001:2015, the edition many certified organizations are still audited against.",
        "You start by defining your context, the needs of interested parties such as customers and regulators, and the scope of the system (clauses 4.1 to 4.3). Top management sets a quality policy and measurable objectives, and the organization identifies the risks and opportunities that could affect conformity (clause 6.1).",
        "On the operational side, you control documented information (clause 7.5), make sure people are competent for the work they do (clause 7.2), keep measuring equipment calibrated and traceable (clause 7.1.5), and control externally provided processes, products and services (clause 8.4). Outputs that do not conform are identified and kept from unintended use (clause 8.7).",
        "Finally, the system has to check itself. That means planned internal audits (clause 9.2), a management review in which leadership looks at the evidence and makes decisions (clause 9.3), and corrective action that removes the cause of a nonconformity so it does not recur (clause 10.2).",
      ],
    },
    {
      heading: "Who needs ISO 9001 certification in Canada?",
      paragraphs: [
        "No Canadian law requires ISO 9001 certification for most businesses. The pressure comes from customers, and it tends to arrive in a supplier questionnaire, a tender document or a purchase order. These are common situations where the request comes up.",
      ],
      points: [
        {
          title: "Suppliers to automotive companies",
          detail:
            "Clause 8.4.2.3 of IATF 16949:2016 makes an ISO 9001-certified quality management system the initial minimum for suppliers of automotive products and services, unless the customer authorizes otherwise.",
        },
        {
          title: "Contract manufacturers and job shops",
          detail:
            "Machine shops, fabricators, molders and assemblers that build to customer prints are often asked for a certificate before they are added to an approved supplier list.",
        },
        {
          title: "Bidders on larger contracts",
          detail:
            "When a tender or prequalification form asks for a certified quality management system, a company without one can be screened out before price is considered.",
        },
        {
          title: "Exporters",
          detail:
            "A certificate from an accredited body is recognized by buyers in other countries, which shortens supplier qualification abroad.",
        },
        {
          title: "Companies heading for a sector standard",
          detail:
            "ISO 9001 is the base for [IATF 16949 for automotive suppliers](/services/iatf-16949/) and AS9100 for aerospace, so a working ISO 9001 system makes either step shorter.",
        },
      ],
    },
    {
      heading:
        "How long does ISO 9001 certification take in Canada, and what drives the cost?",
      paragraphs: [
        "For a single-site plant with some existing controls, certification typically takes four to six months from gap analysis to the certification audit. A company starting with almost nothing written down, or one with several sites, should plan for longer.",
        "The timeline is driven less by writing procedures than by generating evidence. The certification body wants to see the system running: records from production, at least one round of internal audits, a management review and corrective actions taken through to closure. The [six-stage certification process](/process/) shows how that work is sequenced.",
        "Cost depends on a few factors you can estimate early. Headcount and the number of sites set how many audit days the certification body quotes. The scope matters, especially whether design is included. So does the state of your current controls, how much of the work your own team can carry, and which accredited certification body you choose.",
        "Certification runs on a three-year cycle. A Stage 1 audit checks readiness and documentation, a Stage 2 audit checks implementation, surveillance audits follow at least once a year, and a recertification audit takes place before the certificate expires.",
      ],
    },
    {
      heading: "Common reasons ISO 9001 audits find nonconformities",
      paragraphs: [
        "A missing document is seldom the real problem. Findings often come from a gap between what the system says and what happens on the floor. These areas draw findings again and again.",
      ],
      points: [
        {
          title: "Procedures that no longer match the work",
          detail:
            "An operator follows a method that changed months ago, while the controlled work instruction still shows the old one.",
        },
        {
          title: "Corrective action that stops at containment",
          detail:
            "The bad parts were sorted, but no one identified why they were made, so the same problem returns.",
        },
        {
          title: "Internal audits that skip processes",
          detail:
            "The audit program leaves out shipping, purchasing or maintenance, or auditors are assigned to audit their own work.",
        },
        {
          title: "Management review held as a formality",
          detail:
            "The meeting happens, but the record does not show the required inputs or any decisions about resources and improvement.",
        },
        {
          title: "Gaps in calibration and competence records",
          detail:
            "A gauge used for final inspection is past its calibration date, or training records do not cover the job a person actually does.",
        },
      ],
    },
  ],
  faqs: [
    {
      question: "What ISO 9001 audit problems should manufacturers check first?",
      answer:
        "Anthony Mannella, an Exemplar Global certified lead auditor, frequently sees three issues in manufacturers: gaps in job-specific training and competence records, nonconforming outputs that go undocumented or never lead to corrective action, and suppliers approved on price and delivery without assessing quality. In ISO 9001:2015 these relate to clauses 7.2 and 7.3, 8.7 and 10.2, and 8.4 respectively. Start by defining training and competence checks for each role, showing staff how to record defects and investigate their causes, and including quality criteria in supplier approval.",
    },
    {
      question: "Is ISO 9001 certification mandatory in Canada?",
      answer:
        "No. For most businesses, no Canadian law requires ISO 9001 certification. It becomes a requirement through contracts: a customer, prime contractor or tender may make it a condition of doing business. Once a customer writes it into a supplier agreement, it is effectively mandatory for that relationship, so many companies pursue it when a key account asks rather than waiting to lose the work.",
    },
    {
      question: "Should a company certify to ISO 9001:2015 or ISO 9001:2026?",
      answer:
        "Ask the certification body which edition it will audit against at the time of your Stage 2 audit, and build to that. ISO 9001:2026 was published in September 2026, and ISO 9001:2015 certificates remain valid through a transition ending in September 2029. Certification bodies set their own dates for offering audits against the new edition, so the answer depends on your timeline and your registrar.",
    },
    {
      question:
        "What is the difference between accredited and unaccredited ISO 9001 certification?",
      answer:
        "An accredited certification body has been assessed by an accreditation body, such as the Standards Council of Canada, as competent to audit and certify against ISO 9001. Unaccredited certificates exist, and some customers reject them. Before signing with a certification body, check that its accreditation covers ISO 9001 and the industry scope your business falls under.",
    },
    {
      question: "How long is an ISO 9001 certificate valid?",
      answer:
        "An ISO 9001 certificate is issued for three years. During that time the certification body returns for surveillance audits at least once a year to confirm the system is still being followed and improved. Before the three years end, a recertification audit renews the certificate for another cycle. Missing a surveillance audit or leaving major findings open can lead to suspension.",
    },
    {
      question:
        "Can a company with fewer than 20 employees get ISO 9001 certified?",
      answer:
        "Yes. ISO 9001 applies to organizations of any size, and a small shop can meet it with a lean system: fewer documents, one person holding several roles and records kept where the work happens. A free [readiness check](/assessment/) shows how far your current practices already go toward the standard before you commit to a project.",
    },
    {
      question: "How long does ISO 9001 certification take?",
      answer:
        "For a single-site company with some existing controls, ISO 9001 certification typically takes four to six months from gap analysis to the certification audit. A company starting with almost nothing written down, or one with several sites, should plan for longer. The pace is set by evidence rather than paperwork: certification bodies typically want the system running, with at least one round of internal audits and a management review completed, before the Stage 2 audit. ISO Certification Consultants pair the compliance management software with a domain expert who manages the standard's requirements and an onboarding project manager who moves existing documents into the platform, so your team's time goes into running the system.",
    },
    {
      question: "What happens at the Stage 1 and Stage 2 certification audits?",
      answer:
        "Stage 1 is a readiness review. The auditor checks the scope, the quality policy and objectives, the documented information and whether internal audits and a management review have taken place, then reports any concerns that could become nonconformities at Stage 2. Stage 2 is the implementation audit: the auditor interviews people, follows records from the floor and samples each process against the requirements. Major nonconformities must be corrected before the certificate is issued, and minor ones need a corrective action plan the certification body accepts.",
    },
  ],
};

export default copy;
