# Google presence kit

Manufacturers find suppliers through Google, not software directories, so this kit covers Google only (Owner, 2026-12-11: no G2, Capterra or similar directories). The Owner already runs the Google Analytics and Google Ads accounts; this file is copy and steps for the Google Business Profile and Google reviews. Nothing here has been submitted.

The offer is a complete solution (Owner, 2026-12-11): the platform plus a domain expert who manages the client's standards and compliance requirements, and a project manager who runs onboarding and moves or creates every document in the platform. Say this everywhere.

Rules (Owner decisions): call the product "compliance management software" (no product brand name, no app web address), no pricing until the Owner decides to show it, and describe AI only as drafting that a person reviews. Link to `https://isocertificationconsultants.ca/` or a page on it.

## 1. Google Business Profile

### Existing listing observed December 26, 2026

[Google Maps](https://www.google.com/maps/place/ISO+Certification+Consultants+Inc./@43.6415818,-79.3776894,17z/data=!3m1!4b1!4m6!3m5!1s0x882b35988558fe27:0xd00fa1c14d91e484!8m2!3d43.6415818!4d-79.3776894!16s%2Fg%2F11kgp79j78) showed ISO Certification Consultants Inc., Business management consultant, +1 (416) 622-0022, 5.0 from seven reviews. The street and floor matched. Maps showed M5J 2W3 and the ICC site listed M5J 2N8. Ask the partner to confirm the correct postal code for the office before editing either record.

The website button leads to [isocertification.ca](https://isocertification.ca/). The [BBB profile](https://www.bbb.org/ca/on/toronto/profile/compliance-consulting/iso-certification-consultants-inc-0107-1408097) also uses that address. Keep the primary destination intact. The signed-in profile manager listed no businesses. The available API credentials could not access Business Profile Account Management. Have the existing profile manager perform the steps below or invite an authorized manager. Avoid creating a duplicate profile.

### Draft update for the partner

> Can your team trace a revised work instruction from approval to the shop floor? See how compliance management software connects documents, training records and audits for ISO 9001, IATF 16949 and ISO 13485. Compare the records each standard requires before booking a walkthrough.

Use a **Learn more** button linking to the [software overview](https://isocertificationconsultants.ca/software/). For the existing website field, retain the partner's chosen domain. Use a booking link only if the page supports the required booking action.

### Manager checklist

Locate the existing ICC listing in the partner's account. Match the public phone, business name, website and location before editing. Record the Maps URL, verification status, existing fields, review count and previous 28 days of profile performance. Check for duplicates before claiming a listing. Confirm that ICC serves customers in person and performs the advertised work. Online-only and lead-generation-only businesses are ineligible under [Google's eligibility rules](https://support.google.com/business/answer/13762416).

- **Business name:** ISO Certification Consultants Inc. (must match the legal or signage name; do not add keywords).
- Use the closest available category for ICC's primary work, such as Business management consultant. Marketing a partner's software alone does not establish a software company category.
- Compare the published phone +1 (416) 622-0022 and 20 Bay St., 11th Floor, Toronto against the partner's records. Show the address only if the office qualifies, has permanent signage and is staffed to receive customers during listed hours. For on-site visits only, hide the address and enter the actual cities or postal codes served. Follow [Google's service area guidance](https://support.google.com/business/answer/9157481).
- Verify the staffed hours and holiday exceptions. Where supported, use [Book a call](https://isocertificationconsultants.ca/contact/) for appointments. Confirm the partner receives requests.
- Use the software overview as a post destination. Confirm the intended role of each domain before making profile-wide changes.
- **Description (up to 750 characters):**
  ISO Certification Consultants Inc. helps manufacturers and service companies get and stay certified to ISO 9001, IATF 16949, AS9100, ISO 13485 and other standards. Clients get compliance management software built by ISO lead auditors, a domain expert who manages their standards and compliance requirements, and a project manager who runs onboarding and moves every document into the platform. Documents, audits, corrective actions, training, supplier quality and calibration live in one system, so teams stay audit-ready without spreadsheets and binders. Serving companies across Canada and the US from Ontario.
- List only services ICC delivers. Confirm each scope with the partner before publishing.

| Service | Proposed description |
|---|---|
| ISO 9001 consulting | Map manufacturing processes to ISO 9001 requirements and prepare records for an independent certification audit. |
| IATF 16949 consulting | Review automotive quality records, supplier evidence and corrective actions ahead of an audit. |
| ISO 13485 consulting | Organize document control, training and quality records for medical device teams. |
| Internal audit support | Plan an audit, record findings and follow corrective actions through effectiveness review. |
| Quality management software implementation | A project manager coordinates document migration and team onboarding with a specialist in your standard. |
| Supplier quality management | Organize supplier evaluations, requests for corrective action and supporting evidence. |

- **Photos:** the team, the office, and the module images in `public/images/platform/`. No customer names or data.
- **Posts:** share each new checklist article or guide weekly, with its link. Posts keep the profile active.
- Respond to customer questions using verified service details. Keep partner software names, client records and private correspondence out of public replies.

## 2. Google reviews

In the verified profile, select **Read reviews → Get more reviews** and copy the [review link or QR code](https://support.google.com/business/answer/16816815). Verify the destination shows ICC. Apply the same invitation rule to every eligible customer at onboarding completion or a service review. Record invitations privately to avoid duplicates. Give no incentives or instructions on rating, wording or brand names. Customers control what they write. Follow [Google's review policy](https://support.google.com/contributionpolicy/answer/7400114).

**Review request email (send from your own mailbox, one person at a time):**

> Subject: How was your experience with ICC?
>
> Hi {first name},
>
> Thank you for working with ISO Certification Consultants Inc. We would welcome your honest feedback about your experience with our team.
>
> [Leave a Google review]({verified ICC review link})
>
> Thank you,
> {name}

Review feedback weekly and aim to respond within two business days. Take specific account issues to a private channel. Track invitations, reviews received, response time, calls and website visits monthly. Avoid disclosing customer relationships or repeating sensitive details in replies.

## 3. After confirming management access and business identity

- Add a `sameAs` link to the Business Profile in the organization JSON-LD in `app/layout.tsx` (a core file, so it needs the Owner's OK).
- Link Google Ads to the Business Profile so ads can show the location and reviews.
- In Search Console, watch the checklist articles and `/software/` pages for rising impressions; those are the pages worth backing with ads.
