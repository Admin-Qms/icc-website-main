import type { SoftwarePage } from "./types.ts";

const page: SoftwarePage = {
  slug: "iso-13485-software",
  seoTitle: "ISO 13485 Software for Medical Device Quality Management",
  metaDescription:
    "Evaluate ISO 13485 software for medical device manufacturers. Check how document approvals, supplier controls and corrective actions link to audit evidence.",
  cardDescription:
    "ISO 13485 software for medical device makers: controlled documents and records, corrective action, supplier and purchasing controls, training and calibration.",
  primaryKeyword: "ISO 13485 software",
  eyebrow: "ISO 13485 software",
  h1: "ISO 13485 software for medical device quality records",
  intro:
    "Choosing ISO 13485 software means choosing the system that will hold records a regulator may ask for years from now. ISO 13485:2016 is the current edition, reviewed and confirmed in 2025, and it is written for regulatory purposes: traceable records, controlled documents, verified corrective action and evidence that suppliers and equipment are under control. This page explains where that record-keeping concentrates, how ISO Certification Consultants' compliance management software handles it, and what a medical device company should test before trusting any system with its quality records.",
  quickAnswer: {
    question: "What should ISO 13485 software do?",
    answer:
      "ISO 13485 software should control documents and records so an approved revision cannot change silently, show who did what and when, stop people approving their own work, and connect complaints, corrective actions, supplier files, training and calibration. Under clause 4.1.6 of ISO 13485:2016, the device maker must also validate the software for its intended use.",
  },
  standardCode: "ISO 13485",
  sections: [
    {
      heading: "What medical device buyers need to decide first",
      paragraphs: [
        "A medical device quality system is judged on whether its records can be trusted. A certification body, or an auditing organization recognized under the Medical Device Single Audit Program (MDSAP), will sample complaints, corrective actions, supplier files and training records and expect each one to be complete, approved and retrievable.",
        "That makes control the first thing to evaluate, not convenience. The questions are who can approve a record, whether an approved record can be changed silently, and whether the system can show who did what and when.",
        "The second decision is scope. Some device makers need document and record control first, because that is where their current system is weakest. Others need corrective action, purchasing controls and calibration connected, because their audit findings keep landing there.",
      ],
    },
    {
      heading: "Validate the software for its intended use",
      paragraphs: [
        "ISO 13485:2016 asks for something general quality standards do not: computer software used in the quality management system has to be validated for its intended use before it is first used and, as appropriate, after changes, with an approach proportionate to the risk of using it (clause 4.1.6). Records of that validation are kept.",
        "That obligation sits with the device maker, whichever product you choose. Plan for it during evaluation by writing down what you will use the system for, which records it will hold and which risks matter if it fails.",
        "Ask any vendor, including this one, what information they provide to support your validation and how they notify you of changes. The answer affects how much validation work you will repeat when the software is updated.",
      ],
    },
    {
      heading: "The ISO 13485 requirements that create the most records",
      paragraphs: [
        "These areas, cited from ISO 13485:2016, are among the most sampled on an audit. Each one maps to a module in the platform.",
      ],
      bullets: [
        "Control of documents (clause 4.2.4) is handled in Documents, where every document moves through Draft, In review, Approved, Published and Obsolete, and obsolete revisions are kept and clearly marked.",
        "Control of records (clause 4.2.5) is supported by approved copies that are frozen and hash-verified, so the revision an auditor opens is the one that was approved.",
        "Human resources (clause 6.2) is held in Training, with a competency matrix, quizzes with pass scores, supervisor sign-off and certificates with completion dates.",
        "Purchasing (clause 7.4) is covered by Supplier Quality and Vendors, with onboarding approval gates, evaluations, scorecards and compliance documents with expiry dates.",
        "Control of monitoring and measuring equipment (clause 7.6) is tracked in Assets, with calibration intervals, certificates and inspection records signed by the person who performed and the person who reviewed.",
        "Internal audit (clause 8.2.4) runs in Audits, and corrective action (clause 8.5.2) runs in Improvements, where closure requires an effectiveness verification.",
      ],
    },
    {
      heading: "Records that show who did what, and that nobody approved their own work",
      paragraphs: [
        "ISO 13485:2016 requires records to stay legible, readily identifiable and retrievable, and to be kept for at least the lifetime of the device as defined by the organization, and not less than two years from product release. Changes to records have to remain identifiable.",
        "The platform is built around the same idea. In Documents, an owner cannot approve their own document, approvers are set in sequence or in parallel, and the approval chain shows who approved and when. Versions are compared with the changes marked, so a reviewer can see exactly what moved between revisions.",
        "Inspection records in Assets carry e-signatures for the person who performed and the person who reviewed. Corrective action reports in Improvements are sealed after closure, and the AI Assistant's actions are recorded in the audit trail, marked as AI rather than a person.",
        "Illustrative example: a contract manufacturer of single-use devices receives a complaint about a seal failure. The complaint is recorded in Improvements, containment is logged with the person responsible, a SCAR goes to the film supplier through the portal, and the corrective action closes only after the effectiveness check shows the revised incoming inspection is working.",
      ],
    },
    {
      heading: "What an auditor sees during an ISO 13485 or MDSAP audit",
      paragraphs: [
        "The auditor will follow a thread: a complaint to its corrective action, a purchased component to its supplier file, a test result to the instrument that produced it. The test of the system is how directly each link can be shown.",
      ],
      bullets: [
        "The published revision of each procedure is shown frozen at approval, with its hash and approval chain.",
        "Each corrective action shows containment, the root cause method, the owner and the effectiveness check that closed it.",
        "The approved supplier list shows qualification status, evaluation history and compliance document expiry dates.",
        "Each instrument shows its calibration status, next due date, certificates and maintenance history.",
        "The competency matrix shows who is qualified for a task, with the training record behind it.",
        "The Standards workspace shows each ISO 13485 clause with its status and the evidence linked behind it.",
      ],
    },
    {
      heading: "What to test in any ISO 13485 software before you buy",
      paragraphs: [
        "Bring a real complaint, a real supplier file and a real procedure to each demo. Then ask the same questions of every vendor.",
      ],
      bullets: [
        "Ask whether the author of a document can approve it, and whether any role, including an administrator, can bypass that rule.",
        "Ask what happens to an approved record when someone needs to change it, and how the earlier version is kept.",
        "Ask how long records are retained and whether retention can match the lifetime you define for your devices.",
        "Ask what information the vendor provides to support your software validation under clause 4.1.6, and how updates are communicated.",
        "Ask how suppliers respond to SCARs and document requests, and what internal data they can see.",
        "Ask how AI features are controlled, whether they are off by default, and whether every AI draft is reviewed by a person before it becomes a controlled record.",
        "Ask how design and development records, risk management files and regulatory reports would be held, since these vary most between products.",
      ],
    },
    {
      heading: "Moving off paper, binders and shared drives",
      paragraphs: [
        "Many device makers start with Word procedures, Excel logs and signed paper forms, and that can pass an audit. The risk grows with the record count: a complaint log that no longer matches the corrective action folder, a calibration certificate that expired without anyone noticing, a training record signed against a superseded procedure.",
        "The move into the platform is easiest in stages. Word and Excel documents are edited in the browser, legacy .doc and .xls files are converted to editable copies, documents can be uploaded in bulk, and equipment and vendor lists are loaded from Excel.",
        "Because the move changes how quality records are created, treat it as a change to the quality management system. Validate the software for the uses you are bringing in, keep the previous records retrievable for their full retention period, and record the cut-over date so an auditor can see where each record lives.",
      ],
    },
    {
      heading: "Running ISO 13485 alongside ISO 9001",
      paragraphs: [
        "Many device makers, and many contract manufacturers that also serve other industries, hold both ISO 13485 and ISO 9001. The standards share core elements such as document control, internal audit and corrective action, so those can be run once.",
        "In the Standards workspace, each standard is listed clause by clause, and the same documents and records are linked as evidence to the clauses of each. Regulatory requirements beyond the standard can be added as custom standards, with clauses imported from a workbook and tracked with the same statuses.",
        "Each certificate is still audited against its own standard. Keeping both in one system means the auditor for each sees the same underlying records, rather than two sets of procedures that slowly drift apart.",
      ],
    },
  ],
  moduleSlugs: [
    "document-control",
    "nonconformance-capa",
    "supplier-quality",
    "training-competence",
    "calibration-maintenance",
    "standards",
  ],
  faqs: [
    {
      q: "Does ISO 13485 require validation of quality management software?",
      a: "Yes. Clause 4.1.6 of ISO 13485:2016 requires software used in the quality management system to be validated for its intended use before first use and, as appropriate, after changes, in proportion to the risk. That responsibility sits with the device maker, so plan the validation as part of the purchase.",
    },
    {
      q: "Is the software compliant with FDA 21 CFR Part 11?",
      a: "The published module descriptions do not make a Part 11 claim. The platform provides approval chains, frozen and hash-verified approved documents, and e-signatures on inspection records; ask in a demo how these map to your own Part 11 assessment if it applies to you.",
    },
    {
      q: "Can customer complaints be handled in the platform?",
      a: "Yes. Customer complaints are recorded in Improvements with nonconformities and improvements, contained, worked to root cause and closed after an effectiveness verification. Ask in a demo how your regulatory reporting decisions would be recorded alongside them.",
    },
    {
      q: "Does the software hold design controls and the medical device file?",
      a: "Design and development records and the medical device file can be held as controlled documents in Documents. The published module descriptions do not describe a dedicated design control workflow, so review this area carefully in a demo against your own design procedure.",
    },
    {
      q: "Can suppliers respond without seeing your internal records?",
      a: "Yes. Suppliers sign in to a portal with an email code and answer SCARs, audits, self-assessments and document requests from a task inbox. They never see your internal data.",
    },
    {
      q: "Which edition of ISO 13485 does the software cover?",
      a: "ISO 13485:2016, which is the current edition. It was reviewed and confirmed in 2025, and no newer edition has been published.",
    },
  ],
  ctaLabel: "See it set up for ISO 13485",
  relatedGuides: ["document-control-software", "capa-software", "supplier-quality-software"],
  relatedPosts: [
    "how-to-build-iso-13485-supplier-controls-for-medical-device-purchasing-in-6",
    "iso-13485-internal-audit-checklist-12-critical-items-for-medical-device",
    "how-to-implement-iso-13485-design-controls-requirements-in-6-steps",
    "iso-13485-vs-iso-9001-differences-which-standard-does-your-plant-need",
  ],
};

export default page;
