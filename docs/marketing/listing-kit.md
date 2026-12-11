# Google presence kit

Manufacturers find suppliers through Google, not software directories, so this kit covers Google only (Owner, 2026-12-11: no G2, Capterra or similar directories). The Owner already runs the Google Analytics and Google Ads accounts; this file is copy and steps for the Google Business Profile and Google reviews. Nothing here has been submitted.

The offer is a complete solution (Owner, 2026-12-11): the platform plus a domain expert who manages the client's standards and compliance requirements, and a project manager who runs onboarding and moves or creates every document in the platform. Say this everywhere.

Rules (Owner decisions): call the product "compliance management software" (no product brand name, no app web address), no pricing until the Owner decides to show it, and describe AI only as drafting that a person reviews. Link to `https://isocertificationconsultants.ca/` or a page on it.

## 1. Google Business Profile

Shows the company in Google Maps and local results for searches like "ISO 9001 consultant Ontario", and feeds Google's AI Overviews and Gemini. Create or claim it at business.google.com and verify by postcard, phone or video.

- **Business name:** ISO Certification Consultants Inc. (must match the legal or signage name; do not add keywords).
- **Primary category:** Business management consultant. **Additional:** Software company.
- **Address and phone:** as in `SITE` in `lib/site.ts`. Hide the address if visitors are not received there, and set the service area to Ontario and Canada.
- **Website:** `https://isocertificationconsultants.ca/`
- **Description (up to 750 characters):**
  ISO Certification Consultants Inc. helps manufacturers and service companies get and stay certified to ISO 9001, IATF 16949, AS9100, ISO 13485 and other standards. Clients get compliance management software built by ISO lead auditors, a domain expert who manages their standards and compliance requirements, and a project manager who runs onboarding and moves every document into the platform. Documents, audits, corrective actions, training, supplier quality and calibration live in one system, so teams stay audit-ready without spreadsheets and binders. Serving companies across Canada and the US from Ontario.
- **Services:** one per standard (ISO 9001, IATF 16949, AS9100, ISO 13485, ISO 14001, ISO 45001), each linking to its `/services/...` page.
- **Products:** one per module (Standards, Documents, Audits, Improvements, Training, Supplier Quality), each linking to its `/solutions/...` page.
- **Photos:** the team, the office, and the module images in `public/images/platform/`. No customer names or data.
- **Posts:** share each new checklist article or guide weekly, with its link. Posts keep the profile active.
- **Questions and answers:** add and answer the common ones yourself: "Do you help with onboarding?", "Which standards do you cover?", "Do you work with companies outside Ontario?"

## 2. Google reviews (the part that moves local rankings)

Ask only real clients. Google forbids paying for reviews, offering anything in return, or writing them on a client's behalf.

**Review request email (send from your own mailbox, one person at a time):**

> Subject: Two minutes to help other manufacturers?
>
> Hi {first name},
>
> When a quality manager is looking for help with {standard}, the first thing they read is the Google reviews. An honest review from someone who has been through onboarding and audits with us helps them more than anything we can write.
>
> Here is the link: {Google review link from the Business Profile "Ask for reviews" button}. It takes about two minutes, and anything you think could be better is welcome too.
>
> Thank you,
> {name}

Target: 10 reviews in the first two months. Reply to every review, including critical ones.

## 3. After the profile is live

- Add a `sameAs` link to the Business Profile in the organization JSON-LD in `app/layout.tsx` (a core file, so it needs the Owner's OK).
- Link Google Ads to the Business Profile so ads can show the location and reviews.
- In Search Console, watch the checklist articles and `/software/` pages for rising impressions; those are the pages worth backing with ads.
