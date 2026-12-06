#!/usr/bin/env bash
# PreToolUse hook (Bash): refuse any command that merges a PR outside the merge queue.
# `main` moves only through `pnpm pr:open` and the merge queue; a merge or auto-merge typed by an agent skips the
# checks pr:open runs first. This catches what the prefix rules in permissions.deny miss: global flags
# before the subcommand (`gh -R x pr merge`), env prefixes, `cd x && gh pr merge`, `gh api` / GraphQL spellings.
# Exit 2 blocks the call and shows stderr to the agent. Any internal problem allows (exit 0).
set -uo pipefail
cmd=$(jq -r '.tool_input.command // empty' 2>/dev/null) || exit 0
[[ -n $cmd ]] || exit 0
flat=$(printf '%s' "$cmd" | tr '\n\t' '  ')

blocked=
# gh pr merge, with any global flags between (gh -R owner/repo pr merge), also `gh pr --repo x merge`
grep -Eiq '(^|[^[:alnum:]_.-])gh([[:space:]]+-[^[:space:]]+([[:space:]]+[^-[:space:]][^[:space:]]*)?)*[[:space:]]+pr([[:space:]]+-[^[:space:]]+([[:space:]]+[^-[:space:]][^[:space:]]*)?)*[[:space:]]+(merge|auto-merge)([[:space:]]|$|[;&|)"'"'"'])' <<<"$flat" && blocked=1
# GraphQL merge mutations and REST merge / auto-merge endpoints, however gh api is spelled
grep -Eiq 'enablePullRequestAutoMerge|disablePullRequestAutoMerge|mergePullRequest|enqueuePullRequest|mergeBranch' <<<"$flat" && blocked=1
grep -Eiq 'pulls/[^[:space:]]*/(merge|auto-merge)|/(merges|merge-queue)([[:space:]/"'"'"']|$)' <<<"$flat" && grep -Eiq '(^|[^[:alnum:]_.-])(gh[[:space:]]+api|curl|http|wget)' <<<"$flat" && blocked=1

if [[ -n $blocked ]]; then
  echo "Blocked: merging a PR (gh pr merge, --auto, gh api / GraphQL merge or auto-merge) is not allowed for agents here." >&2
  echo "Ship with \`pnpm pr:open\`: it runs the checks, opens the PR and turns on auto-merge, so the queue squash-merges it once Verify passes." >&2
  exit 2
fi
exit 0
