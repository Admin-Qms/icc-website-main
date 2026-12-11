# Software directory and Google Business Profile kit

Copy-ready text for listing the platform where software buyers and AI assistants look. Software buyers compare on G2, Capterra, Software Advice and GetApp, and those sites are often cited in AI answers. The Owner creates each account, accepts the terms and handles verification codes. Nothing here has been submitted.

The offer is a complete solution (Owner, 2026-12-11): the platform plus a domain expert who manages the client's standards and compliance requirements, and a project manager who runs onboarding and moves or creates every document in the platform. Say this in every listing.

Rules for every listing (Owner decisions): call the product "compliance management software" (no product brand name, no app web address), no pricing until the Owner decides to show it, and describe AI only as drafting that a person reviews. Link every listing to `https://isocertificationconsultants.ca/` or a page on it.

## 1. Which listings, in order

| Listing | Why | Cost to list | Owner steps |
|---|---|---|---|
| Google Business Profile | Shows in Google Maps and local results; feeds Gemini and AI Overviews | Free | Create or claim at business.google.com, verify by postcard, phone or video |
| G2 | Where most B2B software buyers check reviews; widely cited by AI answers | Free basic profile | Claim a seller profile at sell.g2.com, then invite reviewers |
| Capterra, Software Advice, GetApp | One Gartner Digital Markets vendor account lists on all three | Free listing; paid clicks optional | Sign up at digitalmarkets.gartner.com, then add the product |
| Clutch / GoodFirms | Already in the 2026-03 AI-visibility plan; lower priority for software than for services | Free | Profile plus reviews |

## 2. Product listing text (G2, Capterra and the rest)

**Product category:** Quality Management (QMS) software. Secondary: Compliance Management, Audit Management, Document Control, CAPA.

**Tagline (up to 80 characters):**
Compliance software plus a domain expert and onboarding project manager.

**Short description (about 250 characters):**
Compliance management software for ISO 9001, IATF 16949, AS9100 and ISO 13485. Documents, audits, corrective actions, training, suppliers and assets in one place, configured to how your plant runs and built by ISO lead auditors.

**Long description:**
Quality and operations teams at manufacturers use the platform to stay audit-ready without spreadsheets and binders. Every clause of your standard sits in a Standards workspace with its status, coverage and linked evidence. Documents carry approvals and revisions, and the current version is the one people see on the floor. Internal audits run from a schedule, with findings recorded against the clause. Findings become nonconformances with containment, root cause analysis (8D, 5 Whys, Fishbone, Fault tree) and an effectiveness check before closure. Training records, competency, supplier approvals, SCARs, PPAP and calibration due dates live in the same system, so an auditor can follow one record from finding to fix.

It comes with people, not just a login. A domain expert in your standard manages your standards and compliance requirements with you, and an onboarding project manager plans the rollout, moves your existing documents and records into the platform or creates the ones you are missing, and trains your team.

ISO 9001, IATF 16949, AS9100, ISO 13485, ISO 14001, ISO 45001, ISO 27001, ISO 22000 and ISO/IEC 17025 are in the catalog. ISO 22301, customer-specific requirements and internal standards are imported as custom standards. An optional AI Assistant answers questions about your system and can draft documents, and a person always reviews and signs off.

**Key features (pick from this list where the form asks):**
- Clause-by-clause standards tracking with linked evidence
- Document control with approvals, revisions and periodic review
- Internal audit scheduling, checklists and findings
- Nonconformance, corrective action and effectiveness verification
- Supplier quality: approval, SCAR, PPAP and FAI
- Training, competency matrix and renewal dates
- Calibration and maintenance scheduling
- Process mapping with owners
- Safety incidents and near misses
- Management review with tracked decisions
- AI Assistant with person-reviewed drafting

**Who it is for:** manufacturers and service companies in Canada and the US, from about 20 to several hundred people, preparing for or maintaining ISO certification.

**Deployment:** cloud, web browser. (Add phone and tablet apps here only once the site describes them.)

**Pricing field:** "Contact vendor" until the Owner decides otherwise.

**Screenshots:** reuse the module images already on the site (`public/images/platform/`), one per module. No customer names or data in them.

## 3. Google Business Profile

- **Business name:** ISO Certification Consultants Inc. (must match the legal or signage name; do not add keywords).
- **Primary category:** Software company. **Additional:** Business management consultant.
- **Address and phone:** as in `SITE` in `lib/site.ts`. Hide the address if visitors are not received there, and set the service area to Ontario and Canada.
- **Website:** `https://isocertificationconsultants.ca/`
- **Description (up to 750 characters):**
  ISO Certification Consultants Inc. builds compliance management software for manufacturers and service companies working to ISO 9001, IATF 16949, AS9100, ISO 13485 and other standards. Built by ISO lead auditors, the platform keeps documents, audits, corrective actions, training, supplier quality and calibration in one system, so teams stay audit-ready without spreadsheets and binders. Every client also gets a domain expert for their standard and a project manager who runs onboarding. Serving companies across Canada and the US from Ontario.
- **Products:** add one product per module (Standards, Documents, Audits, Improvements, Training, Supplier Quality), each linking to its `/solutions/...` page.
- **Posts:** share each new guide or checklist article weekly. Posts keep the profile active.

## 4. Getting reviews (the part that moves rankings)

Ask only real users and clients. G2 and Capterra both forbid paying for reviews or writing them on a customer's behalf. Small gift cards are allowed only through the platform's own review-incentive programs.

**Review request email (send from your own mailbox, one person at a time):**

> Subject: Two minutes to help other quality teams?
>
> Hi {first name},
>
> You have been using the platform for {time} now. Other quality managers comparing systems read reviews on {G2 / Capterra} before they talk to anyone, and an honest review from someone running audits day to day helps them more than anything we can write.
>
> Here is the link: {review link}. It takes about two minutes, and anything you think could be better is welcome too.
>
> Thank you,
> {name}

Target: 10 reviews on one directory before spreading to the next. Reply to every review, including critical ones.

## 5. After the listings go live

- Add the G2 or Capterra review badge to the site footer only once there are real reviews to show.
- Add `sameAs` links for each profile to the organization JSON-LD in `app/layout.tsx` (a core file, so it needs the Owner's OK).
- Track referrals from each directory in GA4 under Acquisition, then decide whether paid Capterra clicks are worth testing.
