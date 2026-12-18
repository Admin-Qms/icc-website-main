# Native Blog signed-review branch

This branch is **disabled by default**: `agents/content/nativeBlogReviewKeys.js` contains no trusted keys. A separately controlled operator must pin a reviewed Ed25519 public key and reviewer ID in that source registry before any real use. Never accept a key supplied by the draft, receipt, CLI or environment. The signer key must remain exclusively in the separate reviewer-controlled workspace. No signer identity or model completion has been independently verified by this branch's fixture tests.

The mode is selected with `ICC_BLOG_NATIVE_REVIEW=1` and requires `ICC_CLOUD_ROUTINE=1`. The normal Blog wrapper `prepare` restores and resumes an eligible existing current Toronto-slot brief without an API provider; if no eligible saved brief exists, it fails closed. Fresh brief generation is not implemented. In this mode, unsupported Blog commands and model-provider calls fail instead of falling back. Keep the normal Blog lease until the workflow stops; use the normal `release` command when stopping.

For a current managed draft under an owned lease, the author runs:

```sh
ICC_BLOG_NATIVE_REVIEW=1 node team/pm.js blog native-review-request --fixture <managed-draft.json> > review-request.json
```

The request contains the exact managed assignment and brief, current slot, checkout and lease-token digest, full raw and normalized body, current last 15 comparison articles, writing rules, review logic, link bank, standards facts and capability register. It contains no lease token. The separate reviewer must independently inspect the full request and native Codex review trace, including originality and claims screening/adjudication and product assertions. The reviewer constructs a verdict matching `nativeReviewEnvelope.js`. The following is a deliberately failing shape, not an approval; replace every field with the actual review outcome and include every screening finding, indexed adjudication decision, and supported product-claim assessment. Originality finding evidence uses `article:paragraph:N` IDs from the request body. Claims text must occur verbatim in the title, description or raw body; product evidence must occur verbatim in the capability register.

```json
{"completion":"pending","trace":{"reviewer":"<pinned-reviewer-id>","nativeEvidence":"<review-trace-reference>"},"originality":{"pass":false,"score":0,"flaggedSentences":[],"selfPlagiarismFlags":[],"aiClicheCount":0,"genericParagraphCount":0,"overallAssessment":"<actual review>","rewriteInstructions":null},"claims":{"screening":{"findings":[]},"adjudication":{"decisions":[]}},"productClaims":{"reviewed":false,"pass":false,"assessments":[]}}
```

The `trace` is the reviewer's signed assertion, not a platform attestation. A signature authenticates possession of the independently controlled key; it does not prove which model ran or that the review's substantive judgments are correct.

In the reviewer-only workspace, after verifying the exact request and verdict, open file descriptor 9 on the private Ed25519 key through the reviewer's protected store, then pass that descriptor to the signing script:

```sh
node team/scripts/native-blog-sign.js review-request.json verdict.json 3<&9 > native-review.json
```

The private key must never be copied to the author workspace, source tree, logs, managed state or shared files. The signing script rejects malformed, incomplete or failing verdicts. Transfer only the signed `native-review.json` to the managed draft directory. The normal `blog check-text` and `blog publish --dry-run` verify it against current inputs and the pinned source key, then run existing deterministic QA and image checks. The restricted `scheduled-run.sh publish` runs the same check, build and link checks, verifies the signed input again before committing, and stops if a subsequent pull changes HEAD. Its existing lease, scope and fenced-push protections remain in force. A different slot, checkout, owned lease, assignment, content, comparison corpus, rules or evidence invalidates the receipt.

The current design assumes deployed publisher source and the source key registry are controlled by the trusted operator, as do existing routine checks. It does not defend against an actor who can change deployed publisher code or repository administration. The key must be provisioned and independently verified in an isolated two-workspace pilot before release; this branch does not claim that pilot has passed.
