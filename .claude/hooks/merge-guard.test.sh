#!/usr/bin/env bash
# Run: bash .claude/hooks/merge-guard.test.sh
here=$(cd "$(dirname "$0")" && pwd)
fail=0
check() { # expected(block|allow) command
  local out code
  out=$(jq -n --arg c "$2" '{tool_input:{command:$c}}' | bash "$here/merge-guard.sh" 2>&1); code=$?
  local got=allow; (( code == 2 )) && got=block
  [[ $got == "$1" ]] || { echo "FAIL expected $1, got $got: $2"; fail=1; }
}
for c in \
  'gh pr merge 759 --squash --admin' \
  'gh pr merge 759 --admin --squash' \
  'gh pr merge 759 --merge' \
  'gh pr merge 759 --rebase --auto' \
  'gh pr merge 759' \
  'gh -R IamTugy/recipes pr merge 759 --admin -s' \
  'cd /tmp && gh pr merge 759 -r' \
  'gh pr view 1; gh pr merge 759 --admin --squash; ls' \
  'echo ok && gh pr merge 759' \
  'gh api graphql -f query="mutation{mergePullRequest(input:{pullRequestId:\"x\"}){clientMutationId}}"' \
  'gh api -X PUT repos/IamTugy/recipes/pulls/759/merge' \
  'curl -X PUT -H "Authorization: Bearer $T" https://api.github.com/repos/IamTugy/recipes/pulls/759/merge' \
  ; do check block "$c"; done
for c in \
  'gh pr merge 759 --squash' \
  'gh pr merge 759 --auto --squash' \
  'gh pr merge 759 --auto --squash; grep -r x .' \
  $'gh pr merge 759 --squash\ngh run list -m 1' \
  'gh pr merge 759 --squash && echo merged' \
  'gh -R IamTugy/recipes pr merge 759 -s --delete-branch' \
  'gh pr view 759' \
  'gh pr create --title x' \
  'gh pr list --search merge' \
  'git merge origin/main' \
  'pnpm pr:open --title "fix: x" --body-file /tmp/pr.md' \
  'gh api repos/IamTugy/recipes/pulls/759' \
  ; do check allow "$c"; done
(( fail == 0 )) && echo "merge-guard: all cases pass"
exit $fail
