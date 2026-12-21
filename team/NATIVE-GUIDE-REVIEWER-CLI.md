# Separate Cloud Guide reviewer prototype

The reviewer runs in the pinned Blog Cloud, independently from the Guide author. The authenticated packet supplies private drafted pages and context; the Guide publisher must reconstruct exact managed inputs before accepting the receipt. The reviewer independently checks live main, digest-only Guide lease, current Toronto week, published Guide collisions, approved topic, source rules and research against the checked-out source bank and capability register. The `open` file includes the authenticated request and the published Guide corpus for the independent reviewer. A transport identity or signed receipt does not attest a model completion or approve publication by itself.

This remains a candidate: the Guide publisher's `ready()` deliberately stops until its separate integration and trust provisioning are reviewed. Confirm the Guides Cloud's actual runtime identity through its own runtime status before deployment. Release and validate the same source on canonical main before running: this loader requires a clean checkout at exact live main. Independently provision the pinned public cert and owner-only Blog keys. The CLI creates owner-only `/workspace/icc-guide-review-private` and `/workspace/icc-guide-review-checkpoints` if absent. It never calls a model provider.

```sh
ICC_CLOUD_ROUTINE=1 ICC_ENV_FILE=/dev/null node team/scripts/native-guide-reviewer.js open /workspace/icc-guide-review-private/request.json
# Independently review the full request and comparisons; write the actual verdict as
# owner-only /workspace/icc-guide-review-private/verdict.json, then:
ICC_CLOUD_ROUTINE=1 ICC_ENV_FILE=/dev/null node team/scripts/native-guide-reviewer.js respond /workspace/icc-guide-review-private/request.json /workspace/icc-guide-review-private/verdict.json
```

Opening creates an exclusive review claim. The response validates the supplied actual verdict, signs and saves the exact receipt before sending encrypted Guide-channel bytes. Reopen into a new filename to recover a saved receipt without another review. A lost claim or an uncertain send needs reconciliation, not an invented verdict or an unbounded retry. A changed request, source or lease fails closed. The Guide publisher still owns all normal deterministic, editorial, image and publication gates.
