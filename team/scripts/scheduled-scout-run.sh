#!/usr/bin/env bash
# The deterministic half of the weekly topic-scout run. The routine's Claude calls
# `prepare`, researches, writes a proposals file, then calls `apply`.
#
#   scheduled-scout-run.sh prepare                  -> SCOUT_NEEDED <status.json> | NOTHING_TO_SCOUT | SCOUT_FAILED
#   scheduled-scout-run.sh apply <proposals.json>   -> SCOUT_PUSHED <summary> | SCOUT_NOTHING_ACCEPTED | SCOUT_FAILED
#
# The last line of output is the status word a caller should act on. `apply` commits
# only the two queue files and the link bank, then pushes to main.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"
GIT_ID=(-c "user.name=${GIT_AUTHOR_NAME:-ICC topic scout}" -c "user.email=${GIT_AUTHOR_EMAIL:-scout@isocertificationconsultants.ca}")
FILES=(team/memory/keyword-queue.json team/memory/guide-topic-queue.json team/data/external-link-bank.json)

ROUTINE_KIND=scout
source team/scripts/routine-common.sh

status() { echo; echo "$*"; }
fail() { status "SCOUT_FAILED"; exit 1; }
native_failure_cleanup() {
  local rc=$?
  trap - EXIT
  if [ "$rc" -ne 0 ]; then release_routine || true; fi
  exit "$rc"
}
native_publication_cleanup() {
  local rc=$?
  trap - EXIT
  release_publication || true
  if [ "$rc" -ne 0 ]; then release_routine || true; fi
  exit "$rc"
}
native_content_tests() (
  unset ICC_CLOUD_ROUTINE IMAGE_PROVIDERS LLM_PROVIDERS LLM_PROVIDER
  unset CLAUDE_API_KEY ANTHROPIC_API_KEY OPENAI_API_KEY GEMINI_API_KEY PEXELS_API_KEY
  export ICC_ENV_FILE=/dev/null
  cd team
  node --test --test-concurrency=1 "tests/*.test.js"
)

case "${1:-}" in
  "native-prepare")
    [ "${ICC_CLOUD_ROUTINE:-0}" = 1 ] || fail
    claim_routine
    trap native_failure_cleanup EXIT
    git fetch origin main
    git checkout -q -B main origin/main
    npm ci --prefix team --no-audit --no-fund
    npm ci --no-audit --no-fund
    out="$(mktemp)"
    node team/pm.js scout status | tee "$out"
    if grep -q '^NOTHING_TO_SCOUT' "$out"; then release_routine; fi
    trap - EXIT
    ;;

  "native-request")
    [ "${ICC_CLOUD_ROUTINE:-0}" = 1 ] || fail
    assert_routine
    proposals="${2:?usage: native-request <proposals.json> <temporary-request>}"
    request="${3:?usage: native-request <proposals.json> <temporary-request>}"
    node team/pm.js scout native-request --proposal "$proposals" --out "$request"
    ;;

  "native-apply")
    [ "${ICC_CLOUD_ROUTINE:-0}" = 1 ] || fail
    publication_clean_index
    trap native_failure_cleanup EXIT
    claim_publication
    trap native_publication_cleanup EXIT
    git pull --no-rebase -q origin main
    proposals="${2:?usage: native-apply <proposals.json> <receipt.json> <reviewer-id>}"
    receipt="${3:?usage: native-apply <proposals.json> <receipt.json> <reviewer-id>}"
    reviewer="${4:?usage: native-apply <proposals.json> <receipt.json> <reviewer-id>}"
    out="$(mktemp)"
    node team/pm.js scout native-apply --proposal "$proposals" --receipt "$receipt" --reviewer "$reviewer" 2>&1 | tee "$out" >&2 || fail
    if grep -q '^SCOUT_NOTHING_ACCEPTED' "$out"; then
      release_routine; status 'SCOUT_NOTHING_ACCEPTED'; exit 0
    fi
    grep -q '^SCOUT_APPLIED' "$out" || fail
    [ -n "$(git status --porcelain -- "${FILES[@]}")" ] || fail
    receipt_id="$(sed -n 's/^NATIVE_SCOUT_RECEIPT //p' "$out" | tail -n 1)"
    [[ "$receipt_id" =~ ^[a-f0-9]{64}$ ]] || fail
    native_snapshot="$(mktemp)"
    node team/agents/content/nativeScoutOutput.js snapshot "$proposals" > "$native_snapshot" || fail
    native_content_tests || fail
    summary="$(sed -n 's/^SCOUT_SUMMARY //p' "$out" | tail -n 1)"
    [ -n "$summary" ] || fail
    publication_clean_index
    git add -- "${FILES[@]}"
    git "${GIT_ID[@]}" commit -q -m "Topic scout: $summary"
    native_commit="$(git rev-parse HEAD)"
    git pull --no-rebase -q origin main
    [ "$(git rev-parse HEAD)" = "$native_commit" ] || fail
    node team/agents/content/nativeScoutOutput.js verify "$native_snapshot" || fail
    assert_routine
    node team/scripts/routine-state.js assert-lock --kind publish
    node team/scripts/publication-scope.js check "${FILES[@]}"
    node team/scripts/routine-state.js push --kind scout --native-receipt-id "$receipt_id"
    release_routine
    status "SCOUT_PUSHED $summary"
    ;;

  prepare)
    claim_routine
    git fetch origin main
    git checkout -q -B main origin/main
    npm ci --prefix team --no-audit --no-fund
    npm ci --no-audit --no-fund
    node team/scripts/provider-status.js >&2
    out="$(mktemp)"
    node team/pm.js scout status 2>&1 | tee "$out" >&2 || true
    if grep -q '^NOTHING_TO_SCOUT' "$out"; then
      release_routine
      status "NOTHING_TO_SCOUT"
    elif grep -q '^SCOUT_NEEDED' "$out"; then
      file="team/reports/scout-status.json"; mkdir -p team/reports
      sed -n '/^{/,$p' "$out" > "$file"
      status "SCOUT_NEEDED $file"
    else
      fail
    fi
    ;;

  release)
    release_routine
    ;;

  apply)
    publication_clean_index
    claim_publication
    git pull --no-rebase -q origin main
    proposals="${2:?usage: scheduled-scout-run.sh apply <proposals.json>}"
    [ -f "$proposals" ] || fail
    out="$(mktemp)"
    node team/pm.js scout apply --fixture "$proposals" 2>&1 | tee "$out" >&2 || fail
    if grep -q '^SCOUT_NOTHING_ACCEPTED' "$out"; then
      release_routine; status "SCOUT_NOTHING_ACCEPTED"; exit 0
    fi
    grep -q '^SCOUT_APPLIED' "$out" || fail
    if [ -z "$(git status --porcelain -- "${FILES[@]}")" ]; then
      release_routine; status "SCOUT_NOTHING_ACCEPTED"; exit 0
    fi
    run_content_tests || fail
    summary="$(sed -n 's/^SCOUT_SUMMARY //p' "$out" | tail -n 1)"
    [ -n "$summary" ] || fail
    # Only the queues and the link bank are committed, never code.
    publication_clean_index
    git add -- "${FILES[@]}"
    git "${GIT_ID[@]}" commit -q -m "Topic scout: $summary"
    git pull --no-rebase -q origin main
    assert_routine
    if cloud_run; then node team/scripts/routine-state.js assert-lock --kind publish; fi
    push_publication "${FILES[@]}"
    release_routine
    status "SCOUT_PUSHED $summary"
    ;;

  *)
    echo 'usage: scheduled-scout-run.sh prepare | release | apply <proposals.json>' >&2
    exit 2
    ;;
esac
