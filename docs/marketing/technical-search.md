# ICC technical search monitoring

## Before a release

Use Node 22.18 or later. Run `npm run build` and then `npm run test:seo` on the
same checkout. The tests read the local export in `out/` or a specified
`SEO_EXPORT_DIR`. They do not visit production or send analytics. The read-only
GitHub workflow in `.github/workflows/seo-checks.yml` runs these checks on pull
requests and pushes to main. It does not control Vercel deployment.

The suite checks the sitemap, public crawl rules, canonical and preview metadata,
headings, structured data, guide dates and visible guide questions. It also
exercises the analytics script emitted by Next.js with a simulated browser.
Use `npm run test:site` for site checks and `npm run test:chat` for chat tests.
Keep the separate pre-deployment checks in AGENTS.md.

## After an approved deployment

1. Confirm the deployed commit, then check the apex domain, www certificate and
   redirect, robots.txt, sitemap.xml and a sample page of each type. Compare the
   sitemap URLs with the local export. Keep robots, HTML and the sitemap fresh.
   The one-hour browser cache applies only to the module video directory.
2. In [Search Console](https://search.google.com/search-console/index?resource_id=sc-domain%3Aisocertificationconsultants.ca),
   filter Page indexing to the submitted sitemap. Use the same report date
   for numerator and denominator. Divide indexed submitted URLs by all submitted
   URLs in that report. Inspect examples of both discovered and crawled exclusions.
   Check the selected canonical, last crawl and response before diagnosing a cause.
   Keep old redirects, retired WordPress paths and current pages separate.
3. Compare 28 complete days before and after release, split by blog, guide,
   standards, software and answers. Record clicks, impressions, CTR and average
   position. Separate pre-existing pages from new ones. Track whether impressions
   for buyer queries lead to organic sessions and enquiries. Annotate publishing
   and analytics changes. Do not attribute differences to markup alone.
4. In GA4 confirm production page views and the existing phone_click, email_click,
   contact_cta_click and generate_lead events. Count lead submissions separately
   from clicks. Compare organic sessions and leads only across periods with
   working measurement. Use session source and landing page for AI referrals.
   A missing referrer is not evidence that a page was never cited.
5. Use [Bing AI Performance](https://www.bing.com/webmasters/) to track citations
   and cited URLs where available. Repeat the fixed questions from
   [the visibility kit](ai-visibility-kit.md) and record the date, engine,
   question, mention, direct site link and cited URL in the existing
   [tracker](ai-answer-check.csv). Report the sample size and keep separate
   counts for mentions, citations and visits.
6. Check mobile and desktop field data in Search Console Core Web Vitals.
   Local screenshot tests and bundle sizes do not measure real-user performance.
   Review again at 60 and 90 days.

## Optional IndexNow notifications

The default is offline. Preview candidate URLs with
`node scripts/indexnow.mjs out/sitemap.xml previous/sitemap.xml`. With no
previous snapshot the script treats the current export as a baseline.

After separate approval, use the [IndexNow ownership procedure](https://www.indexnow.org/documentation)
to host a UTF-8 key file at the root of the production origin. Confirm it serves
the intended key directly. Configure the matching GitHub Actions secret
`INDEXNOW_KEY` and repository variable `INDEXNOW_VERCEL_PROJECT_ID` for ICC.
Confirm the [Vercel GitHub integration](https://vercel.com/docs/git/vercel-for-github)
sends production deployment success events for main. Set `INDEXNOW_ENABLED` to
`true` last. Set it back to `false` to stop notifications.

The first successful run or a cache miss saves the live sitemap without submitting
URLs. Later runs send only new URLs and those with a later recorded modification
time. Same-date changes, removals and edits to undated URLs are not inferred.
Check the workflow result and Bing's report. Acknowledgement does not guarantee
indexing. Google discovery still relies on its own crawling and sitemap processing.
