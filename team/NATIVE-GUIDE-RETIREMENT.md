# Retire an already-published private Guide

After the normal fenced push succeeds and the final locally-published state has been privately saved, while still holding the owned live Guides lease, a serialized lifecycle wrapper may call:

```sh
ICC_CLOUD_ROUTINE=1 ICC_GUIDE_NATIVE_REVIEW=1 node team/scripts/native-guide-private-retire.js <job-id> <actual-pushed-commit-sha>
```

The operation requires the exact checkpointed job, its own topic and slot reservations, a locally-published state, the full expected manifest at the pushed commit and current remote main, and no conflicting published topic, slug or slot. It archives the exact checkpoint, job directory and those two reservations in the owner-only private directory. Reports are retained in place and in the checkpoint. It preserves unrelated jobs and reservations. A `retiring` marker and durable archive allow the same command to resume after interruption; an already-completed retry verifies the archive and remote again.

**Integration requirement:** serialize this operation with *all* Guide lifecycle save, restore, author and publication operations in the same Cloud workspace. The owned remote lease excludes other lease owners but does not serialize two processes sharing the same local lease. If a command stops with `retiring`, run this same operation with the same job and pushed commit under the owned lease; do not start another job until it completes. An absent or changed lease, remote or local evidence stops for reconciliation. This operation does not push, publish or release leases. The scheduled wrapper is intentionally unchanged here.
