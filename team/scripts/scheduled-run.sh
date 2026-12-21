#!/usr/bin/env bash
# The deterministic half of the scheduled blog run. The routine's Claude calls
# `prepare`, writes body.md from the brief, then calls `publish`.
#
#   team/scripts/scheduled-run.sh prepare              -> BRIEF <folder> | NOTHING_TO_PUBLISH
#   team/scripts/scheduled-run.sh publish <draft.json> -> PUBLISHED <title> | PIPELINE_FAILED
#
# The last line of output is the status word a caller should act on.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"

ROUTINE_KIND=blog
export ICC_ROUTINE_KIND=blog
source team/scripts/routine-common.sh

status() { echo; echo "$*"; }

# No unattended operation may acquire a lease until its committed digest-only
# dependency, pinned identities and owner-only workspace pass preflight.
if [ "${ICC_BLOG_UNATTENDED:-0}" = 1 ] && [ "${1:-}" != release ]; then
  node team/scripts/native-blog-private-preflight.js
  umask 077
  private_lock=/workspace/icc-blog-private-state/worker.lock
  [ ! -L "$private_lock" ] || { echo 'Unsafe private worker lock' >&2; exit 1; }
  exec 9>>"$private_lock"
  flock -n 9 || { echo 'PRIVATE_BLOG_BUSY: another callback is active' >&2; exit 1; }
fi

case "${1:-}" in
  init-private)
    [ "${ICC_BLOG_UNATTENDED:-0}" = 1 ] || { echo 'Unattended mode required' >&2; exit 1; }
    git fetch origin main
    [ "$(git rev-parse HEAD)" = "$(git rev-parse FETCH_HEAD)" ] || { echo 'PRIVATE_BLOG_STALE_SOURCE' >&2; exit 1; }
    npm ci --prefix team --no-audit --no-fund
    npm ci --no-audit --no-fund
    node team/scripts/native-blog-output.js prepare-check
    acquired="$(routine_state acquire)"
    [ "$acquired" = LOCK_ACQUIRED ] || { echo 'PRIVATE_BLOG_BUSY: an owned lease already exists' >&2; exit 1; }
    trap 'release_routine || true' EXIT
    node team/scripts/native-blog-digest-lease.js
    node team/scripts/native-blog-private-state.js init
    release_routine
    trap - EXIT
    status 'PRIVATE_BLOG_INITIALIZED'
    ;;

  prepare)
    if [ "${ICC_BLOG_UNATTENDED:-0}" = 1 ]; then
      git fetch origin main
      [ "$(git rev-parse HEAD)" = "$(git rev-parse FETCH_HEAD)" ] || { echo 'PRIVATE_BLOG_STALE_SOURCE' >&2; exit 1; }
      npm ci --prefix team --no-audit --no-fund
      npm ci --no-audit --no-fund
      node team/scripts/native-blog-output.js prepare-check
      if node -e 'const s=require("./team/agents/shared/contentStore");const p=s.listPosts().filter(x=>x.date===s.todayLocal());process.exit(p.length===0?0:p.length===1?10:11)'; then :; else
        code=$?; if [ "$code" = 10 ]; then status 'NOTHING_TO_PUBLISH'; exit 0; fi
        echo 'PRIVATE_BLOG_AMBIGUOUS_SLOT' >&2; exit 1
      fi
      claim_routine
      node team/scripts/native-blog-digest-lease.js
      node team/scripts/native-blog-private-state.js resume
    else
      claim_routine
      git fetch origin main
      git checkout -q -B main origin/main
      npm ci --prefix team --no-audit --no-fund
      npm ci --no-audit --no-fund
      if [ "${ICC_BLOG_NATIVE_REVIEW:-0}" = 1 ]; then
        if ! node team/scripts/native-blog-output.js prepare-check; then release_routine; exit 1; fi
      fi
      if cloud_run; then routine_state restore; fi
    fi
    node team/scripts/provider-status.js >&2
    brief_args=(blog brief)
    if [ "${ICC_BLOG_NATIVE_REVIEW:-0}" = 1 ]; then
      if [ "$#" -gt 2 ]; then echo 'usage: scheduled-run.sh prepare [native-proposal.json]' >&2; release_routine; exit 1; fi
      if [ "$#" -eq 2 ]; then brief_args+=(--native-proposal "$2"); fi
    elif [ "$#" -gt 1 ]; then echo 'Native proposal requires native Blog mode' >&2; release_routine; exit 1; fi
    out="$(node team/pm.js "${brief_args[@]}" 2>&1 | tee /dev/stderr | tail -n 20)" || true
    folder="$(printf '%s\n' "$out" | sed -n 's/^BRIEF //p' | tail -n 1)"
    if [ -n "$folder" ]; then
      if [ "${ICC_BLOG_UNATTENDED:-0}" = 1 ]; then
        node team/scripts/native-blog-private-state.js checkpoint "$folder/draft.json"
        node team/scripts/native-blog-private-state.js claim
      elif cloud_run; then routine_state save >/dev/null; fi
      status "BRIEF $folder"
    elif printf '%s\n' "$out" | grep -q '^NOTHING_TO_PUBLISH'; then
      release_routine
      status "NOTHING_TO_PUBLISH"
    else
      if [ "${ICC_BLOG_NATIVE_REVIEW:-0}" = 1 ] && cloud_run; then release_routine; fi
      status "PIPELINE_FAILED"
      exit 1
    fi
    ;;

  save-state)
    assert_routine
    if [ "${ICC_BLOG_UNATTENDED:-0}" = 1 ]; then node team/scripts/native-blog-private-state.js checkpoint "${2:-}"; else routine_state save; fi
    ;;

  release)
    release_routine
    ;;

  publish)
    if [ "${ICC_BLOG_UNATTENDED:-0}" = 1 ]; then
      node team/scripts/native-blog-digest-lease.js
      node team/scripts/native-blog-private-state.js checkpoint "${2:?managed draft required}"
    fi
    publication_clean_index
    if [ "${ICC_BLOG_NATIVE_REVIEW:-0}" = 1 ]; then git diff --quiet || { echo 'Tracked worktree changed' >&2; exit 1; }; fi
    claim_publication
    git pull --no-rebase -q origin main
    draft="${2:?usage: scheduled-run.sh publish <draft.json>}"
    if [ "${ICC_BLOG_NATIVE_REVIEW:-0}" = 1 ]; then
      node team/scripts/native-blog-output.js preflight "$draft"
      native_tmp="$(mktemp -d)"
      native_base="$(git rev-parse HEAD)"
      native_commit_started=0
      native_finish() {
        local result=$?
        if [ "$result" -ne 0 ] && [ "$native_commit_started" = 0 ] && [ -f "$native_tmp/materialized.json" ]; then
          node team/scripts/native-blog-output.js cleanup "$draft" "$native_tmp/materialized.json" "$native_base" || echo 'NATIVE_OUTPUT_PRESERVED: cleanup could not establish ownership' >&2
        fi
        if [ "$result" -eq 0 ]; then
          rm -rf "$native_tmp"
        else
          echo "NATIVE_OUTPUT_EVIDENCE: $native_tmp" >&2
        fi
        release_publication
        return "$result"
      }
      trap native_finish EXIT
      if ! node team/pm.js blog publish --fixture "$draft" --native-output-receipt "$native_tmp/materialized.json"; then
        status "PIPELINE_FAILED"
        exit 1
      fi
      node team/scripts/native-blog-output.js verify "$draft" "$native_tmp/materialized.json"
    elif ! node team/pm.js blog publish --fixture "$draft"; then
      status "PIPELINE_FAILED"
      exit 1
    fi
    if [ -z "$(git status --porcelain content/blog public/images/blog)" ]; then
      release_routine
      status "NOTHING_TO_PUBLISH"
      exit 0
    fi
    title="$(node -e "const d=require(require('path').resolve('$draft'));process.stdout.write(d.title)")"
    verify() { npm run build && node team/scripts/check-links.js; }
    verify
    if [ "${ICC_BLOG_NATIVE_REVIEW:-0}" = 1 ]; then
      node team/pm.js blog verify-native --fixture "$draft"
    fi
    # Only the article and its images are committed, never code or drafts.
    slug="$(node -e 'const d=require(require("path").resolve(process.argv[1]));if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(d.slug||""))throw new Error("Managed blog slug required");process.stdout.write(d.slug)' "$draft")"
    FILES=("content/blog/$slug.md" "public/images/blog/$slug")
    publication_clean_index
    if [ "${ICC_BLOG_NATIVE_REVIEW:-0}" = 1 ]; then node team/scripts/native-blog-output.js verify "$draft" "$native_tmp/materialized.json"; fi
    git add -- "${FILES[@]}"
    if [ "${ICC_BLOG_NATIVE_REVIEW:-0}" = 1 ]; then node team/scripts/native-blog-output.js verify-staged "$draft" "$native_tmp/materialized.json"; fi
    if [ "${ICC_BLOG_NATIVE_REVIEW:-0}" = 1 ]; then native_commit_started=1; fi
    git -c user.name="${GIT_AUTHOR_NAME:-ICC blog pipeline}" -c user.email="${GIT_AUTHOR_EMAIL:-blog@isocertificationconsultants.ca}" \
      commit -q -m "Publish blog: $title"
    before="$(git rev-parse HEAD)"
    git pull --no-rebase -q origin main
    if [ "$(git rev-parse HEAD)" != "$before" ]; then
      if [ "${ICC_BLOG_NATIVE_REVIEW:-0}" = 1 ]; then
        echo 'NATIVE_REVIEW_STALE: main changed after review; refusing publication' >&2
        exit 1
      fi
      verify
    fi
    assert_routine
    if cloud_run; then
      node team/scripts/routine-state.js assert-lock --kind publish
      node -e 'const s=require("./team/agents/shared/contentStore"); const day=s.todayLocal(); if(s.listPosts().filter(p=>p.date===day).length!==1) throw new Error("Daily slot changed during publication; refusing duplicate")'
    fi
    if [ "${ICC_BLOG_NATIVE_REVIEW:-0}" = 1 ]; then node team/scripts/native-blog-output.js verify-commit "$draft" "$native_tmp/materialized.json" "$native_base"; fi
    push_publication "${FILES[@]}"
    if [ "${ICC_BLOG_UNATTENDED:-0}" = 1 ]; then
      node team/scripts/native-blog-private-state.js checkpoint "$draft"
      node team/scripts/native-blog-private-state.js published "$draft"
    elif cloud_run; then routine_state save >/dev/null; fi
    release_routine
    status "PUBLISHED $title"
    ;;

  *)
    echo "usage: $0 prepare | save-state | release | publish <draft.json>" >&2
    exit 2
    ;;
esac
