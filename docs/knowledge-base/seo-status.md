# SEO Status

> Current SEO state for isocertificationconsultants.ca. Update weekly with Google Search Console data.

---

## Overview (as of 2026-03-31)

| Metric | Value |
|--------|-------|
| **Total user-facing pages** | ~1,595 |
| **Static pages in sitemap** | 29 |
| **Dynamic blog posts in sitemap** | ~1,566 (fetched from Sanity at build time) |
| **Sitemap URL** | https://isocertificationconsultants.ca/sitemap.xml |
| **Robots.txt** | Dynamic via `app/robots.ts` |
| **IndexNow** | Active (Bing/Yandex, token file in `public/`) |
| **Google Site Verification** | Via `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` env var |

---

## Search Console baseline before the 2026-12-11 lead changes

Measured with the service account in `SEARCH_CONSOLE_CREDENTIALS_FILE` (property `sc-domain:isocertificationconsultants.ca`) over **45 days, 2026-10-24 to 2026-12-08**. On 2026-12-11 these pages got new search-result titles (`lib/seo-overrides.ts`), checklist offers or the platform-plus-experts copy, and six `/software/` pages went live with no history. **Compare on or after 2027-01-29** using the 45 days 2026-12-15 to 2027-01-28 (Owner, 2026-12-11).

**Whole site:** 77 clicks, 14,497 impressions, 0.53% CTR, average position 17.9.

| Page | Clicks | Impressions | CTR | Avg position |
|---|---|---|---|---|
| `/blog/how-to-execute-the-iso-9001-corrective-action-process-in-6-steps/` | 3 | 909 | 0.3% | 12.5 |
| `/blog/iso-17025-internal-audit-checklist-10-areas-testing-laboratories-should-verify/` | 9 | 808 | 1.1% | 12.9 |
| `/blog/9-point-iso-surveillance-audit-preparation-checklist-for-manufacturers/` | 3 | 598 | 0.5% | 11.8 |
| `/blog/fssc-22000-vs-sqf-comparison-which-food-safety-standard-fits-your-plant/` | 1 | 495 | 0.2% | 6.7 |
| `/blog/iso-17025-vs-iso-9001-for-laboratories-which-standard-does-your-facility-need/` | 2 | 530 | 0.4% | 10.8 |
| `/blog/how-to-implement-iso-13485-design-controls-requirements-in-6-steps/` | 5 | 450 | 1.1% | 20.1 |
| `/blog/iso-certification-audit-stage-1-vs-stage-2-what-each-audit-checks/` | 2 | 253 | 0.8% | 7.1 |
| `/blog/iso-13485-vs-iso-9001-differences-which-standard-does-your-plant-need/` | 0 | 197 | 0.0% | 10.9 |
| `/blog/navigating-iatf-16949-requirements-what-tier-2-suppliers-must-deliver/` | 1 | 131 | 0.8% | 7.3 |
| `/blog/iso-22000-vs-haccp-differences-which-framework-fits-your-food-facility/` | 1 | 139 | 0.7% | 8.0 |
| `/blog/the-medical-device-manufacturer-s-roadmap-to-iso-13485-certification-in-canada/` | 0 | 65 | 0.0% | 7.0 |
| `/blog/how-to-create-an-iso-9001-document-control-procedure-in-6-steps/` | 0 | 114 | 0.0% | 16.6 |
| `/blog/iso-9001-requirements-for-machine-shops-precision-quality-in-contract-machining/` | 5 | 2186 | 0.2% | 18.0 |
| `/guides/supplier-quality-software/migration-planning/` | 0 | 822 | 0.0% | 5.6 |
| `/guides/capa-software/migration-planning/` | 0 | 268 | 0.0% | 5.9 |
| `/guides/supplier-quality-software/supplier-actions/` | 0 | 108 | 0.0% | 14.1 |
| `/services/iso-9001/` | 2 | 483 | 0.4% | 43.9 |
| `/services/iatf-16949/` | 0 | 145 | 0.0% | 16.0 |
| `/services/iso-13485/` | 1 | 150 | 0.7% | 25.8 |
| `/services/` | 1 | 288 | 0.3% | 46.6 |
| `/assessment/` | 0 | 15 | 0.0% | 23.5 |
| `/` | 3 | 1307 | 0.2% | 30.7 |
| `/software/*` (6 new pages) | 0 | 0 | – | – |

**Targets for the comparison window:** CTR above 2% on the retitled pages, and impressions on `/software/` pages for "ISO 9001 software", "IATF 16949 software" and "QMS software" searches. Leads themselves are not in Search Console: count the website lead emails (subjects start "Checklist download", "Assessment", "Chat follow-up" or "Demo").

---

## Indexing Strategy

### Allowed
- All static pages (homepage, about, contact, process, services, industries, blog, assessment, resources)
- All blog posts (`/blog/*`)
- All service pages (`/services/*`)
- All industry pages (`/industries/*`)

### Blocked (in robots.ts)
- `/api/*` — API routes
- `/_next/*` — Next.js internal files
- `/sanity/*` — CMS studio

### Instant Indexing
- **IndexNow** integration for Bing and Yandex — automatic submission after blog publish
- Token file: `public/isocertificationconsultant-indexnow.txt`
- Agent: `team/agents/seo/indexingAgent.js`
- Last submission: 2026-04-01 (15 URLs, status 202 Accepted)

---

## Structured Data

| Schema Type | Pages | Details |
|-------------|-------|---------|
| `ProfessionalService` | Homepage (`layout.tsx`) | 10 serviceTypes, aggregateRating, areaServed (CA provinces + US states) |
| `FAQPage` | Homepage (HomeFAQ), service pages, industry pages | 5-6 Q&As per page |
| `WebSite` | Homepage | Site-level schema |
| `BlogPosting` | Blog posts | Title, author, date, description |
| `HowTo` | Process page | 6-stage certification process |

---

## hreflang Configuration

| Tag | Value | Location |
|-----|-------|----------|
| `en-CA` | `https://isocertificationconsultants.ca` | `app/layout.tsx` |
| `en-US` | `https://isocertificationconsultants.ca` | `app/layout.tsx` |
| `x-default` | `https://isocertificationconsultants.ca` | `app/layout.tsx` |

---

## Target Markets

| Market | Priority | Focus |
|--------|----------|-------|
| **Canada** | Primary | Ontario (SW Ontario + Golden Horseshoe focus), all provinces |
| **United States** | Secondary | Manufacturing states |

### City-Level Targeting (Blog Content)
- **SW Ontario:** London, Windsor, Kitchener, Guelph, Chatham-Kent, Stratford, Woodstock, Sarnia, St. Thomas
- **Golden Horseshoe:** Hamilton, Mississauga, Toronto, Oshawa, Brampton, Markham, St. Catharines, Barrie, Niagara Falls

---

## Keyword Targets (Primary)

| Keyword | Target Page | Current Position |
|---------|-------------|-----------------|
| iso consultant canada | `/` | Not tracked yet |
| iso 9001 certification canada | `/services/iso-9001` | Not tracked yet |
| iso certification consultant | `/services` | Not tracked yet |
| iso 9001 consultant toronto | `/` | Not tracked yet |
| iso 14001 certification canada | `/services/iso-14001` | Not tracked yet |
| iso 45001 certification canada | `/services/iso-45001` | Not tracked yet |
| iso 13485 consulting canada | `/services/iso-13485` | Not tracked yet |

> Full keyword list: `team/memory/seo-targets.json` (1.2 KB)
> Keyword queue: `team/memory/keyword-queue.json` (157 pending keywords)

---

## Rankings Tracker Status

- Framework initialized in `team/memory/rankings-tracker.json`
- **All SERP positions currently NULL** — needs integration with SERP tracking tool
- 2 keywords tracked: "iso 9001 certification cost canada", "iso consultant toronto"

---

## AI Search Visibility

Last assessed: 2026-03-27 (via `team/agents/seo/aiSearchAgent.js`); setup reviewed 2026-12-11

| AI Engine | Citation Likelihood | Notes |
|-----------|-------------------|-------|
| ChatGPT | Low | Needs third-party mentions, strong backlinks |
| Perplexity | Medium | Active web crawl; page 1-2 Google rank + schema helps |
| Gemini | Low | Heavy Google Business Profile bias |

### State on 2026-12-11

Already in place: AI crawlers (GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, Google-Extended) are allowed and get 200s; `/llms.txt` is generated at build and now lists the `/software/` pages and the platform + domain expert + onboarding project manager offer; pages carry Organization/ProfessionalService, BlogPosting, FAQPage, BreadcrumbList and SoftwareApplication schema. Organization `sameAs` lists only the BBB profile.

### Improvement Actions (Google-first, Owner 2026-12-11: no software directories)

Working plan, Owner inputs and the monthly AI-answer check sheet: `docs/marketing/ai-visibility-kit.md`.
1. Google Business Profile with real reviews (kit in `docs/marketing/listing-kit.md`): the main source Gemini and AI Overviews use for local "ISO consultant Ontario" answers. Then add its URL to Organization `sameAs` in `app/layout.tsx` (core file, needs Owner OK).
2. Answer-first openings: the first 40-60 words under each H1 and each FAQ should answer the question on their own, with the standard, clause and a number where true. AI answers lift these passages.
3. Original, citable facts: publish the team's own audit experience as checklists and short data points (for example the most common nonconformities seen per clause), dated and attributed to a named lead auditor's person page. AI engines cite first-hand sources over rewrites.
4. Named experts: link every article and software page to an author or reviewer person page with credentials (`lib/people.ts`), so answers can attribute expertise.
5. Measure monthly: ask ChatGPT, Gemini, Perplexity and Google AI Mode the same 10 buyer questions ("best ISO 9001 software for small manufacturers in Canada", "ISO 9001 consultant Ontario", "IATF 16949 software") and record whether the company is mentioned or cited.

---

## Google Search Console Issues

> **TODO:** Populate this section weekly with GSC data.

| Issue | Pages Affected | Status | Date Found |
|-------|---------------|--------|------------|
| *(none logged yet)* | — | — | — |

---

## Competitor Landscape

Top competitors identified by AI visibility tracker:
- bsigroup.com
- bureauveritas.com
- clutch.co
- isocertification.ca
- qmscanada.com
- nsf.org

---

## Weekly Update Log

| Date | Updated By | Changes |
|------|-----------|---------|
| 2026-03-31 | Initial | Knowledge base created, baseline established |

---

*Last updated: 2026-03-31*
