#!/usr/bin/env bash
# PreToolUse hook (Bash): agents merge their own PRs here, the moment Verify is green (owner, 2026-12-06), but only one
# way: `gh pr merge <pr> --squash` (or `--auto --squash` while checks run). Branch protection then refuses a PR whose
# checks haven't passed. This refuses what would get around that or around the history rules:
#   --admin (an admin merge skips branch protection), --merge / --rebase (main is squash-only),
#   and raw API or GraphQL merges, which skip gh's own mergeability check.
# Exit 2 blocks the call and shows stderr to the agent. Any internal problem allows (exit 0).
set -uo pipefail
cmd=$(jq -r '.tool_input.command // empty' 2>/dev/null) || exit 0
[[ -n $cmd ]] || exit 0
flat=$(printf '%s' "$cmd" | tr '\n\t' '  ')

block() {
  echo "Blocked: $1" >&2
  echo "Merge with \`gh pr merge <pr> --squash\` (or \`--auto --squash\` while checks run); branch protection waits for Verify." >&2
  exit 2
}

# gh pr merge, with any global flags between (gh -R owner/repo pr merge), also `gh pr --repo x merge`. Each command of a
# compound line (split on ; & | and newlines) is judged on its own flags, so `... --squash; grep -r x` is fine.
GH_PR_MERGE='(^|[^[:alnum:]_.-])gh([[:space:]]+-[^[:space:]]+([[:space:]]+[^-[:space:]][^[:space:]]*)?)*[[:space:]]+pr([[:space:]]+-[^[:space:]]+([[:space:]]+[^-[:space:]][^[:space:]]*)?)*[[:space:]]+merge([[:space:]]|$|[)"'"'"'])'
while IFS= read -r part || [[ -n $part ]]; do
  grep -Eiq "$GH_PR_MERGE" <<<"$part" || continue
  grep -Eq '(^|[[:space:]])--admin([[:space:]=]|$)' <<<"$part" && block "--admin skips branch protection and Verify."
  grep -Eq '(^|[[:space:]])(--merge|--rebase|-m|-r)([[:space:]]|$)' <<<"$part" && block "main is squash-only."
  grep -Eq '(^|[[:space:]])(--squash|-s)([[:space:]]|$)' <<<"$part" || block "pass --squash explicitly."
done < <(printf '%s' "$cmd" | tr ';&|' '\n\n\n')
# GraphQL merge mutations and REST merge endpoints, however gh api is spelled
grep -Eiq 'mergePullRequest|enqueuePullRequest|mergeBranch' <<<"$flat" && block "merge through gh pr merge, not GraphQL."
grep -Eiq 'pulls/[^[:space:]]*/merge|/merges([[:space:]/"'"'"']|$)' <<<"$flat" &&
  grep -Eiq '(^|[^[:alnum:]_.-])(gh[[:space:]]+api|curl|http|wget)' <<<"$flat" && block "merge through gh pr merge, not the REST API."
exit 0
