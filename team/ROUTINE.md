# Scheduled blog run

Active: ICC Blogs on Codex Cloud, daily 09:05 UTC. See the active prompt below and `CLOUD-SETUP.md`.

## Native metadata handoff (integration hook)

A Cloud session that has already selected an eligible queued software keyword may supply a regular JSON file to `node team/pm.js blog brief --native-proposal <file>`. This explicit path validates the proposal without a model call and creates the normal managed brief and `draft.json` with `bodyFile: "body.md"`; the session writer supplies that body. It requires the current Cloud session-image slot and disallows `--force`. A valid same-day managed assignment resumes unchanged. A conflicting or incomplete same-day assignment, published slot, reused slug, unavailable keyword, or invalid metadata stops without creating a new assignment. Submit a different eligible proposal only after correcting the cause.

The JSON needs `primaryKeyword`, `title`, `metaDescription`, `articleType`, `searchIntent`, `secondaryKeywords`, `h2Structure` and five `faqQuestions`; `targetCity` may be null. The existing queue, software-first, keyword coverage, voice, 120–160 character metadata and slug checks apply. Optional `slug`, if supplied, must equal the title-derived slug. With `ICC_BLOG_NATIVE_REVIEW=1`, the scheduled wrapper accepts an optional proposal path as `bash team/scripts/scheduled-run.sh prepare <proposal.json>`; without a proposal it resumes a valid same-day assignment or fails closed. Native mode does not call a model provider. Text and publication require the separately signed review described in `NATIVE-BLOG-REVIEW-PROTOTYPE.md`. Legacy behavior applies only when native mode is disabled.

## Legacy Claude rollback prompt

Copy the text below into the cloud routine's instructions. It is written for a fresh clone of `Admin-Qms/icc-website-main` with the `icc-blog` environment (keys in its variables).

---

You are running the scheduled daily blog publish for isocertificationconsultants.ca. Work only in this repository. Do not ask for approval; the repository's CLAUDE.md grants it for this run.

1. Run `bash team/scripts/scheduled-run.sh prepare` and read its last line.
   - `NOTHING_TO_PUBLISH`: an article already exists for today. Report that and stop.
   - `PIPELINE_FAILED`: report the output and stop.
   - `BRIEF <folder>`: continue.
2. Use the `write-blog-article` skill (`.claude/skills/write-blog-article/SKILL.md`): read `<folder>/brief.md` in full and write `<folder>/body.md`. Follow every rule in the brief.
3. Run `bash team/scripts/scheduled-run.sh publish <folder>/draft.json` and read its last line.
   - `PUBLISHED <title>`: report the title and the page path printed above it. If the output contains an `IMAGE_FALLBACK:` line, quote it and every `[imageAgent]` line in your report so the reason the first-choice image provider failed is visible. Then stop.
   - `PIPELINE_FAILED` because of checks on the draft (first person, spelling, links, length, claims, keywords): fix `body.md` to satisfy them and run step 3 again. Do this at most twice, then report the remaining issues and stop.
   - `PIPELINE_FAILED` for any other reason (install, build, images, git): report the output and stop.

Rules that override anything else you might consider:
- Never edit code, prompts, checks, the rules file, the link bank, the standards file, `draft.json`, the title or the meta description. If a check seems wrong, say so in your report; do not work around it.
- Never commit or push anything yourself; the script does the commit and the push to `main`, and only for the article and its images.
- Never force-push, never change branches other than what the script does, never touch `team/.env` or any key.
- Never invent companies, people, quotes or statistics in the article. A scenario starts with `**Illustrative example:**` and names no business.

End your report with one line: `RESULT: published | nothing to publish | failed — <reason>`.

## Active Codex Cloud prompt (former candidate)

In native mode, an independent reviewer in the separately controlled ICC Guides Cloud signs a completed pass using the pinned reviewer identity. The normal text check, dry run and publish steps verify the signed review against current assignment, body, comparison corpus, rules, evidence, Toronto slot, checkout and lease. Changed inputs or a missing, untrusted, failed or stale receipt stop publication. The signature authenticates the reviewer key, not the native model completion. See `NATIVE-BLOG-REVIEW-PROTOTYPE.md` for the required reviewer procedure and isolated-pilot boundary.

The Owner enabled this Codex Cloud routine on 2026-11-20. The earlier Claude prompt is retained unchanged as a rollback reference; its trigger is paused.

```text
Run the ICC daily blog in ICC Blogs with the actual session model GPT-6.1 Terra. This is the active Owner-authorized scheduled prompt; readiness probes must not execute it.

Read AGENTS.md, team/CLOUD-SETUP.md, .agents/skills/write-blog-article/SKILL.md and team/NATIVE-BLOG-REVIEW-PROTOTYPE.md. Require ICC_CLOUD_ROUTINE=1 and ICC_BLOG_NATIVE_REVIEW=1. For a fresh current-slot brief, pass a locally prepared native proposal file to bash team/scripts/scheduled-run.sh prepare <proposal.json>; without a proposal prepare resumes an eligible saved current-slot brief or fails closed. On NOTHING_TO_PUBLISH stop. Preserve fixed metadata and write body.md following the complete brief and writing rules. Terra writes; the separate reviewer independently checks the full request and signs a completed passing verdict. Never call a model API or fall back to a provider.

Generate the native review request from the managed draft and obtain the separate reviewer's signed native-review.json as documented; never self-sign or alter a verdict. Run node team/pm.js blog check-text --fixture <draft.json>; correct only the body, with at most two correction passes, and obtain a new signed review whenever bound inputs change. Save through bash team/scripts/scheduled-run.sh save-state. Run node team/pm.js blog image-requests --fixture <draft.json>. For each missing request, first generate with its exact returned prompt using the built-in image tool. Inspect the actual raster against the unchanged house style: industrial setting, requested PPE on visible people, and no readable text or logos. A successful generation with a visual miss may receive at most two focused built-in reference edits that correct that miss toward the same canonical brief; use an explicit correction instruction, not a repeat of the full generic prompt. Preserve the actual generation/edit instructions, tool artifacts and hashes in a truthful, non-authoritative QA trace; never forge or hand-edit managed provenance. Import only an accepted real local artifact through node team/pm.js blog import-image --fixture <draft.json> --id <id> --file <artifact>, then immediately save state. Leave a visually rejected asset unimported and continue other independent requests within these bounds; any missing required image blocks publication. Tool/API, allowance, byte-integrity or Git failures still stop the run safely. Resume verified stored images without regeneration or recompression; never use an image API or nested CLI. Run node team/pm.js blog publish --fixture <draft.json> --dry-run, then bash team/scripts/scheduled-run.sh publish <draft.json> only when all gates pass.

A missing reviewer/key, exhausted allowance or other failure stops publication. Save safe progress if possible, release through bash team/scripts/scheduled-run.sh release, and report the actual saved stage/reason. If checkpointing fails, say progress is local and preserve it. Do not retry Git/integrity/install failures blindly. Never force a daily slot, edit checks, hand-write production output, commit or push directly.

End with RESULT: published | nothing to publish | saved-progress — <stage and reason> | failed — <stage and reason>.
```
