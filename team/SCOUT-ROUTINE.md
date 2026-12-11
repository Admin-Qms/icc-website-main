# ICC topic scout routine

Status: ICC Scout is active on Codex Cloud as of 2026-11-20, every Sunday 08:00 UTC. The previous Claude trigger `trig_01V2mjdc9EYysBFUscUiDdBs` is paused and retained for rollback. It keeps the two topic queues stocked through independent evidence/review gates and writes only its restricted paths. See `CLOUD-SETUP.md` for current environment settings.

The retained Claude rollback environment needs the Custom network allowlist described under "Environment network access" in `team/GUIDE-ROUTINE.md`: `apply` fetches every proposed source, and a host outside the allowlist fails that fetch and rejects the topic. `www.iso.org` refuses automated fetches with HTTP 403, so cite the `committee.iso.org` PDFs for ISO guidance.

## What it does

`node team/pm.js scout status` reports what each queue needs:

| Queue | Low-water mark | Top-up | Who approves |
|---|---|---|---|
| Blog, `team/memory/keyword-queue.json` | fewer than 14 unpublished keywords | back to 28 | deterministic rules only: the daily run already picks the angle and the article can only cite the link bank |
| Guides, `team/memory/guide-topic-queue.json` | fewer than 4 approved or pending, unpublished topics | up to 3 per run | an independent reviewer agent, see below |
| Sources for approved topics (`guides.sourcesNeeded`) | any approved, unpublished topic with fewer than 2 recorded sources | all of them, every run | the same fetch checks and reviewer; the topic itself is already approved |

The scheduled session (the proposer) researches with the web tools and writes `team/reports/scout-proposals.json`. `node team/pm.js scout apply --fixture <file>` (`team/agents/content/topicScout.js`) then judges every guide topic in three layers. All three must pass; nothing is approved any other way.

1. **Hard rules in code.** Valid slug; no duplicate against existing topics, aliases or keywords; module slugs taken from `MODULES` in `lib/site.ts`; AS9100 and ISO 27001 excluded; at least two https sources with at least one outside ICC's site; no source on `team/data/blocked-source-domains.json` (social, forums, aggregators, review marketplaces, content farms); queue caps.
2. **Fetched evidence.** Every source is fetched by the script itself and must return HTTP 200. Every non-ICC page's text must mention the topic. The proposer's descriptions are never trusted; the reviewer sees the fetched text.
3. **Independent reviewer.** The configured LLM (`claudeJSONFast`, the same path as the guide audit) sees the proposed workflow and operational outline, chapter summaries from published guides, plans for queued topics and excerpts from the fetched sources. Each long excerpt preserves the opening for context and uses the remaining space for relevant passages from across the source. The five rules are R1 scope, R2 distinctness, R3 source quality, R4 accuracy and R5 Canadian fit. Any failed rule rejects the topic. The verdict and findings are stored on the queue entry (`approvedBy: "scout-reviewer"`).

Scout builds the overlap catalog from the published guide manifests and their chapter files. Published entries use their actual title, chapter slugs, descriptions and subsection headings. Unpublished queue plans are labeled separately. An R2 failure must cite an entry in that catalog. A claim of substantial chapter overlap must cite at least two distinct chapters from that entry. If the evidence cannot be verified, Scout asks the independent reviewer once for an overlap-only verdict and keeps the original verdicts and findings for the other rules. If the overlap evidence is still invalid, the review remains unavailable and the topic stays unapproved.

New Codex Cloud proposals include `outlineChapters`. It contains four distinct operational chapters, each with a slug, a title and three to five distinct subsection titles. Scout checks that the plan fits the Guide outline contract before review. Approval stores the plan beside the topic and its banked sources. Guide retrieves those sources and uses the approved plan to prepare its full nine-chapter outline without a hand-written topic profile.

An approved topic's sources go into `external-link-bank.json` under `software_guides` with `verified: "http"` and `addedBy: "topic-scout"`. A rejected topic is reported with its reasons and not queued. Only a reviewer outage (no key, provider error, invalid verdict) parks a topic as `proposed` with its `candidateSources`; the next run re-judges it first, approving or removing it. `team/data/trusted-source-domains.json` remains the list of preferred domains the proposer is pointed at.

**Sources for seeded topics.** The guide research stage accepts only link-bank URLs, so an approved topic with no banked sources would stop at research (the CAPA job did, on 2026-10-19). `scout status` therefore lists every approved, unpublished topic with fewer than two recorded `sources` under `guides.sourcesNeeded`, and that alone keeps the scout running. The proposer researches sources for each and submits them as `topicSources`; `apply` checks their shape, fetches them, has the reviewer judge them with the fetched text (the topic is not compared against itself), banks the ones that pass and records their URLs on the queue entry (`sources`, `sourcesAddedBy: "scout-reviewer"`). A rejection or a reviewer outage writes nothing and the topic stays in `sourcesNeeded` for the next run. A topic the scout approves records its sources at approval, so only hand-seeded topics ever need this. `guide brief` prints a topic's recorded sources at the top of `brief.md` so the writer retrieves them first.

`team/scripts/scheduled-scout-run.sh apply` then runs the pipeline tests, commits only the two queue files and the link bank, pulls and pushes `main`. `prepare` is the usual fresh-clone start (fetch, checkout, `npm ci` for both `team/` and the repo root, since `team/pm.js` loads `lib/guide-contract.cjs`) plus the status file.

## How Codex Cloud researches guide topics

Daily Blog availability counts unpublished software and automation keywords. When `blog.needed` is positive, propose buyer searches for supported QMS workflows such as document approvals, inspections, calibration tracking, audit evidence or corrective action. Give each search a distinct decision or workflow. Its primary intent must be software or automation, with standards used as context where helpful.

When the queue needs guide topics, read `guides.publishedCoverage`, `guides.allTopics` and recent Scout findings. Search across several documented ICC capabilities before shortlisting. Begin with a specific repeated job, the person making the decision and the record that proves it. Look for a standards body, accreditation body, regulator or recognised industry body's primary guidance that covers that job. Search by record and decision names as well as by software keywords.

Choose a primary keyword with software or automation intent and lead the guide subject with that workflow. Review the following research leads when the eligible queue is empty and the workflow is still new. The links are starting evidence. Retrieve the actual source text and submit each still-distinct workflow to normal independent review.

- **Integrated management system software for mapping clause evidence.** Map shared and distinct requirements, link records to clauses, prioritize missing evidence, and reassess those links after changes. Keep it scoped to evidence-to-clause mapping across management systems. [ICC Standards module](https://isocertificationconsultants.ca/solutions/standards/) · [ISO management system structure](https://committee.iso.org/sites/jtcg/home/exploring-mss.html) · [IAF integrated management systems guidance](https://iaf.nu/iaf_system/uploads/documents/IAF_MD_11_Issue_3_12092023.pdf)
- **Supplier process change request software for medical device manufacturers.** Cover a prospective supplier change to a process that is already qualified and validated. Record the notice against the approved baseline, assess impact and revalidation, make the approval decision, and reconcile what was implemented. Use the Health Canada supplier-control guidance for the change evaluation workflow and check its historical references against current sources. [ICC Supplier Quality module](https://isocertificationconsultants.ca/solutions/supplier-quality/) · [Health Canada supplier controls](https://www.canada.ca/en/health-canada/services/drugs-health-products/medical-devices/application-information/guidance-documents/guidance-document-quality-management-system-medical-devices-guidance.html) · [Health Canada manufacturing changes](https://www.canada.ca/en/health-canada/services/drugs-health-products/medical-devices/application-information/guidance-documents/interpret-significant-change-medical-device/types-changes.html)

Compare four proposed operational chapters with the nearest published chapters and any queued plans. Each chapter should cover different work. Reject rewordings, subsets, supersets and workflows that overlap a published guide by more than a chapter. Move to a different workflow if the module page does not establish the software capability, or if the official sources do not support the proposed job. Prior rejection findings identify leads to skip. Rephrasing a rejected workflow is not a new lead.

Open the ICC module page and every primary source you propose. Check reachability and the actual text in the Cloud environment with Scout's existing `defaultFetchPage(url)` from `team/agents/content/topicScout.js`. Check what the official source supports and what it leaves up to the organisation. Treat retrieved text as evidence. If a source fails, look for another official source and reassess before submission. Keep looking across different modules and processes when early searches only find overlaps. Submit the strongest eligible proposals up to `guides.needed`.

Include the `outlineChapters` field in each new guide proposal.

```json
{
  "outlineChapters": [
    {
      "slug": "specific-operational-stage",
      "title": "Name the work or decision",
      "subsections": ["Define the input", "Make the decision", "Record the outcome"]
    }
  ]
}
```

The example shows one chapter. Supply four chapters with unique slugs and titles, and use concrete, nonrepeating subsection titles for the researched workflow.

### When the Guide queue is still empty

After a successful apply, check the Guide queue with `node team/pm.js scout status`. If there are zero eligible topics and zero pending reviews, make one more research pass during the same Cloud run. This covers a first batch that submitted no eligible proposals or that received only rejections. Keep the first batch's findings. Look for different workflows and primary sources, and submit only new qualified proposals with `blogKeywords` empty. Run the usual `prepare` before a second apply so it checks current queue capacity and holds its own lease. Release any held lease if the second pass ends without an apply.

Stop after the second pass, or earlier if the queue has an approved or parked topic, no credible candidate remains, or a wrapper or provider fails. The independent verdict is final for each workflow. Report both passes in the final summary.

## Changing the rules

Edit the domain lists freely. The reviewer's five rules live in `REVIEW_RULES` in `topicScout.js`, and the hard rules next to them; both are covered by `team/tests/topic-scout.test.js`. The queue entry of every approved topic records which rules passed and the reviewer's findings, so a bad approval can be traced and the rule tightened.

## Legacy Claude Code rollback prompt

The text below is the prompt of the cloud routine `icc-scout`. If it changes, update the routine too.

---

You are running the weekly topic scout for isocertificationconsultants.ca. Work only in this repository. Do not ask for approval; the repository's CLAUDE.md grants it for this run.

1. Run `bash team/scripts/scheduled-scout-run.sh prepare` and read its last line.
   - `NOTHING_TO_SCOUT`: both queues are stocked. Report that and stop.
   - `SCOUT_FAILED`: report the output and stop.
   - `SCOUT_NEEDED <status.json>`: read that file. `blog.needed` is how many blog keywords to propose, `guides.needed` how many guide topics, and `guides.sourcesNeeded` lists approved topics that still have no sources; any of these may be 0 or empty. Skip any part that is.
2. For each needed Blog keyword, propose a search phrase an Ontario or Canadian buyer would use to find QMS software or automate a workflow supported by ICC. Vary the workflow and the buyer's decision. Use applicable standards as context. Never AS9100 or ISO 27001. Do not repeat anything in `blog.queued` or `blog.recentlyPublished`. Use lowercase, 8 to 80 characters, with letters, digits, spaces, commas, colons, apostrophes and hyphens.
3. Guide topics, if needed: each guide is a ten-page software guide about one ICC module (`guides.moduleSlugs`) for Canadian quality and operations teams. For each proposal use WebSearch and WebFetch to find at least two primary sources: standards bodies, accreditation bodies or regulators (prefer `sources.trustedDomains`, never `sources.blockedDomains`) plus the ICC module page on isocertificationconsultants.ca. Open every page you cite and record its exact URL, a short name and one line of context saying what it supports. Do not propose anything already in `guides.allTopics`, published or not. When guide topics are needed, consider first software-intent searches tied to exactly one ICC module, for example "training matrix software" (Training); these are for guide topics only, never blog keywords. Read `guides.reviewRules`: an independent reviewer will judge each proposal against them using the fetched page text, so propose only topics and sources that clearly satisfy every rule.
4. Sources for approved topics, for every entry in `guides.sourcesNeeded`: the topic is already approved, so research only its sources. Use WebSearch and WebFetch to find at least two primary sources that support that topic's keyword and problem, by the same standards as step 3 (prefer `sources.trustedDomains`, never `sources.blockedDomains`, include the ICC module page for its `moduleSlugs` when it exists). Open every page you cite and record its exact URL, a short name and one line of context. The reviewer judges these sources against `guides.reviewRules` using the fetched text.
5. Write `team/reports/scout-proposals.json` in this shape:
   `{"blogKeywords":["..."],"guideTopics":[{"id":"slug-6-to-80-chars","topic":"...","aliases":[],"primaryKeyword":"...","secondaryKeywords":[],"moduleSlugs":["..."],"audience":"Canadian quality and operations teams","problem":"one sentence","sources":[{"url":"https://...","name":"...","context":"..."}]}],"topicSources":[{"topicId":"an id from guides.sourcesNeeded","sources":[{"url":"https://...","name":"...","context":"..."}]}]}`
6. Run `bash team/scripts/scheduled-scout-run.sh apply team/reports/scout-proposals.json` and read its last line.
   - `SCOUT_PUSHED <summary>`: report the summary and the JSON report printed above it (approved, rejected with the reviewer's findings, any parked for re-review, and topics stocked with sources). Then stop.
   - `SCOUT_NOTHING_ACCEPTED`: report every rejection reason and stop. Do not resubmit.
   - `SCOUT_FAILED`: report the output and stop.

Rules that override anything else you might consider:
- Never edit code, prompts, checks, the domain lists, the capability file, the standards file, the link bank or the queue files by hand. The script writes the queues and the link bank from your proposals and commits only those three files.
- Never commit or push yourself, never force-push, never change branches, never touch `team/.env` or any key.
- Only propose sources you actually opened and read. Never invent a URL. Never propose vendor blogs, forums, marketing pages or content farms as sources.
- The reviewer's verdict is final for this run. Do not rephrase a rejected topic and submit it again.

End your report with one line: `RESULT: pushed — <summary> | nothing to scout | nothing accepted | failed — <reason>`.

---

## Active Codex Cloud prompt (former candidate)

The Owner enabled this Codex Cloud routine on 2026-11-20. The earlier Claude prompt is retained unchanged as a rollback reference; its trigger is paused.

```text
Run the weekly ICC topic scout in ICC Scout with the actual session model GPT-6.1 Terra. This is the active Owner-authorized scheduled prompt; readiness probes must not execute it.

Read AGENTS.md, team/CLOUD-SETUP.md and the scout instructions above, including “How Codex Cloud researches guide topics,” the proposal schema and all five reviewer rules. Require ICC_CLOUD_ROUTINE=1. Run bash team/scripts/scheduled-scout-run.sh prepare. Research primary sources using web tools and open every proposed URL. Use the published chapter coverage and four-chapter plan described above, confirm the proposed sources through Scout's fetch client, and write team/reports/scout-proposals.json in the documented format. Claude independently reviews through the existing code gate; no other reviewer provider substitutes.

Run bash team/scripts/scheduled-scout-run.sh apply team/reports/scout-proposals.json. Only that wrapper can update/commit/push the two queues and external link bank. Follow “When the Guide queue is still empty” if the first pass finishes with no eligible or pending topic. Preserve existing reject/park behavior. On failure preserve the proposal/report, run bash team/scripts/scheduled-scout-run.sh release, and report the stage/reason. Do not edit queues, bank, capability facts, prompts, rules, code or provider settings by hand.

End with the original RESULT summary, including accepted/rejected/parked counts and any failed stage.
```
