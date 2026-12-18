# AI answer visibility kit (AEO / GEO)

Goal: when a manufacturer asks Google AI Mode, AI Overviews, Gemini, ChatGPT or Perplexity who can help with ISO certification, or which software to use, ISO Certification Consultants is named and linked. Google comes first (Owner, 2026-12-11: no software directories). Search Console results are tracked weekly by the scheduled "ICC website: weekly Search Console check"; reports land in `docs/knowledge-base/gsc-weekly/`.

## Phase 1: done on the site (2026-12-11)

- Quick answer box (40-60 word stand-alone answer) under the header of every standard page and software page (`quickAnswer` in `lib/page-copy/services/*` and `lib/software-pages/*`, rendered by `components/QuickAnswer.tsx`).
- New buyer FAQs on the standard pages (how long certification takes, what happens at Stage 1 and Stage 2, who issues the certificate), emitted as FAQPage data.
- Answer pages at `/answers/`: "How long does ISO 9001 certification take in Canada" and "ISO 9001 vs IATF 16949" (`lib/answer-pages/`), with key facts, Article and FAQPage data, listed in the sitemap and `/llms.txt`.
- Site-wide company data (`app/layout.tsx`) describes the complete offer: platform, domain expert, onboarding project manager.
- `/llms.txt` lists the offer, software pages and answer pages.
- The daily blog writer now opens every article with a stand-alone answer (`team/data/writing-rules.md`, "Answer first").
- Software and answer pages credit the company's lead, Anthony Mannella, with his published credential and a link to his profile.

## Phase 2: needs the Owner

### 2a. Google Business Profile and reviews

Anthony confirmed that he manages the existing Google Business Profile. He already asks for reviews and plans to renew that effort while the work is fresh for clients. He can update the BBB description and will check whether he can add the updated site link. The public Google Business Profile URL is still needed.

Text, categories and the review request email are in `docs/marketing/listing-kit.md`. When the profile is verified, send its public URL so it can be added to `SITE.profiles` in `lib/site.ts`; that feeds the `sameAs` link Google uses to connect the profile to the website.

### 2b. Expert profiles

Additional profiles are optional. Their purpose is to show prospective clients who would support their standard or onboarding and to give them a public reference for that person’s qualifications. Anthony’s profile can stand on its own. Only Anthony Mannella has a profile today (`lib/people.ts`). For each domain expert or project manager who should appear, send exactly what their own published bio or certificate says (nothing is added that cannot be checked):

| Field | Example of what to send |
|---|---|
| Full name and job title | As used on LinkedIn or a published bio |
| Photo | Head and shoulders, plain background, permission to publish |
| Certifications | Certifying body, scheme and standard, e.g. "Exemplar Global lead auditor, ISO 9001" |
| Experience | One sentence they agree to, e.g. "20 years in automotive supplier quality" |
| Standards and industries | The standards they manage for clients |
| Public profiles | LinkedIn URL, any author pages |
| Published articles | Title, URL and date of anything carrying their byline |

Once received, each gets a page at `/about/<name>/` with Person data. Setting `standards` on their entry in `lib/people.ts` names them as "Your <standard> expert" on the matching standard pages (Anthony already shows on ISO 9001, ISO 13485, IATF 16949 and AS9100).

## Phase 3: ongoing

### 3a. First-hand audit observations

Anthony reported three recurring themes. The ISO 9001 service page summarizes them as qualitative observations.

| ISO 9001:2015 clauses | Recurring issue | Cause Anthony described |
|---|---|---|
| 7.2 and 7.3, with 7.1.2 relevant to staffing | Training is informal and competence is poorly documented | Turnover and unclear job-specific training needs |
| 8.7 and 10.2 | Nonconformities go undocumented and lessons rarely lead to corrective action | Staff lack training in the reporting process and root-cause analysis |
| 8.4 | Supplier approval prioritizes price and delivery with limited quality assessment | Supplier qualification lacks a defined process and quality criteria |

A findings report still needs a defined audit sample, dates and supporting records for any frequency or verified corrective-action claims. Anthony asked to leave certification-body names blank.

AI engines cite original sources over rewrites. Planned article: "The most common nonconformities found in ISO 9001 and IATF 16949 audits", signed by the lead auditor who supplies the data. It can only be published from real, anonymized audit records. Fill this sheet from the last 12-24 months of audits (no client names):

| Standard | Clause | Finding in plain words (anonymized) | Major or minor | How often seen (count) | Typical root cause | What fixed it |
|---|---|---|---|---|---|---|
| | | | | | | |

The sheet is `docs/marketing/audit-findings-template.csv` (one example row to replace). Load the completed sheet with `node scripts/import-audit-findings.mjs <sheet.csv> --period "January 2025 to December 2026"`; the page `/answers/common-audit-nonconformities/` builds itself from it, names the lead auditor, and stays unpublished until there are 20 rows. Twenty rows across ISO 9001 and IATF 16949 are enough for a first edition. Counts must be real; if none were kept, the article says "frequently seen" without numbers. The same sheet can later produce a checklist and one short post per clause.

### 3b. Monthly AI answer check

First working day of each month, ask each question in Google AI Mode, Gemini, ChatGPT (with search on) and Perplexity, signed out or in a private window, location Ontario. Record results in `docs/marketing/ai-answer-check.csv` (one row per engine and question). Record per answer: mentioned (yes/no), linked (yes/no), which page was cited, and which competitors were named.

1. Who can help a manufacturer get ISO 9001 certified in Ontario?
2. Best ISO 9001 consultant in Toronto
3. How long does ISO 9001 certification take in Canada?
4. What is the best ISO 9001 software for a small manufacturer in Canada?
5. IATF 16949 consultant Ontario
6. ISO 9001 vs IATF 16949: which does an automotive supplier need?
7. QMS software with help moving our documents into it
8. ISO 13485 certification help for a medical device company in Canada
9. ISO 9001 internal audit checklist
10. When should a quality team switch from spreadsheets to QMS software?

| Month | Engine | Q# | Mentioned | Linked | Page cited | Competitors named |
|---|---|---|---|---|---|---|
| 2026-12 | ChatGPT (signed out, search on) | 1 | Yes, 3rd of 5 consultants, with phone and map pin | No | BBB profile, not the website | Quality Professional Consulting Group, Specwise Consulting, TranscendNext Quality Management, LeanCore Strategies; certification bodies BCI CERT, Orion, SGS, BSI |
| 2026-12 | ChatGPT (signed out, search on) | 4 | No | No | – | uniPoint QMS (top pick), Isolocity QMS, QT9 QMS, QualityWeb 360, Intellect QMS, each cited from its own website |
| 2027-01 | | | | | | |

**First check, 2026-12-11 (before the Phase 1 pages went live).** Only questions 1 and 4 could be run: Perplexity and Google AI answers need a signed-in or human-verified browser, and ChatGPT asks for a login after a few signed-out questions, so the rest of the sheet needs the Owner's own browser. What the two answers show:

- For the consultant question the company is already named, but ChatGPT describes it only as "ISO 9001, ISO 14001 and ISO 45001 consulting" and takes that from the BBB profile, not the website. **Owner action:** update the BBB business description and the map listing (category and description) to say compliance management software plus a domain expert and onboarding project manager, with the website link.
- For the software question the company is not named; five software vendors are, each from its own product pages. The new `/software/` and `/answers/` pages are the answer to this, once Google and ChatGPT index them. Re-run question 4 in the January check.

A question where competitors are named and the company is not becomes the next answer page or quick-answer rewrite.
