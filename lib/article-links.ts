// Only link reviewed passages. Keep source Markdown, FAQs and publishing hashes intact.
export type ArticleLink = { section: "main" | "outro"; text: string; href: string };

const software = (slug: string, section: ArticleLink["section"] = "outro"): ArticleLink => ({
  section,
  text: "compliance management software",
  href: slug ? `/software/${slug}/` : "/software/",
});

export const articleLinks: Partial<Record<string, ArticleLink>> = {
  "iso-9001-requirements-for-machine-shops-precision-quality-in-contract-machining": {
    section: "main", text: "quality management system", href: "/software/iso-9001-software/",
  },
  "5-myths-about-major-and-minor-iso-nonconformances-in-manufacturing": software("qms-software-for-small-manufacturers"),
  "audit-evidence-management-software-for-manufacturers-7-checks-before-a-demo": software(""),
  "building-an-integrated-management-system-iso-9001-14001-and-45001-under-one": software(""),
  "iso-9001-gap-analysis-checklist-11-critical-items-for-ontario-manufacturers": software("iso-9001-software", "main"),
  "how-to-create-an-iso-9001-document-control-procedure-in-6-steps": software("iso-9001-software"),
  "how-to-build-an-iso-9001-management-review-meeting-agenda-in-6-steps": software("iso-9001-software"),
  "building-competent-internal-auditors-iatf-16949-requirements-for-automotive": software("iatf-16949-software"),
  "the-manufacturing-process-audit-playbook-iatf-16949-requirements-for-ontario": software("iatf-16949-software"),
  "qms-automation-for-automotive-suppliers-track-apqp-packages-before-launch": software("iatf-16949-software"),
  "iso-13485-and-mdsap-canada-requirements-what-medical-device-firms-need-to-know": software("iso-13485-software"),
  "iso-13485-internal-audit-checklist-12-critical-items-for-medical-device": software("iso-13485-software", "main"),
  "how-to-build-iso-13485-supplier-controls-for-medical-device-purchasing-in-6": software("iso-13485-software", "main"),
  "iso-9001-certification-timeline-for-small-manufacturers-stages-delays": software("qms-software-for-small-manufacturers"),
  "nonconformance-tracking-software-for-machine-shops-stop-losing-defects": software("qms-software-for-small-manufacturers"),
  "manufacturing-qms-software-vs-spreadsheets-where-your-team-loses-hours-every": {
    section: "main", text: "Manufacturing QMS software and spreadsheets", href: "/software/qms-software-vs-spreadsheets/",
  },
  "what-iatf-16949-control-plan-requirements-mean-for-automotive-suppliers": {
    section: "outro", text: "spreadsheets and shared folders", href: "/software/qms-software-vs-spreadsheets/",
  },
  "iso-9001-certification-cost-in-ontario-budgeting-breakdown-for-manufacturers": {
    section: "outro", text: "ISO Certification Consultants", href: "/services/iso-9001/",
  },
};

// Both chapters discuss the role of controlled documents in their workflow.
const documentControl: ArticleLink = {
  section: "main", text: "document control", href: "/solutions/document-control/",
};
export const guideLinks: Partial<Record<string, ArticleLink>> = {
  "capa-software/evaluating-software": documentControl,
  "incident-and-near-miss-reporting-software/severity-triage": documentControl,
};
