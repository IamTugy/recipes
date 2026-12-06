#!/usr/bin/env bash
# Run: bash .claude/hooks/block-merge.test.sh
here=$(cd "$(dirname "$0")" && pwd)
fail=0
check() { # expected(block|allow) command
  local out code
  out=$(jq -n --arg c "$2" '{tool_input:{command:$c}}' | bash "$here/block-merge.sh" 2>&1); code=$?
  local got=allow; (( code == 2 )) && got=block
  [[ $got == "$1" ]] || { echo "FAIL expected $1, got $got: $2"; fail=1; }
}
for c in \
  'gh pr merge 759 --auto --squash' \
  'gh pr merge --squash' \
  'gh -R IamTugy/recipes pr merge 759 --auto' \
  'gh --repo IamTugy/recipes pr merge 759' \
  'gh pr --repo IamTugy/recipes merge 759' \
  'GH_REPO=IamTugy/recipes gh pr merge 759 --auto' \
  'cd /tmp && gh pr merge 759 --auto' \
  'echo hi; gh pr merge 1' \
  'bash -c "gh pr merge 1 --auto"' \
  $'gh pr view 1\ngh pr merge 1' \
  'gh api graphql -f query="mutation{enablePullRequestAutoMerge(input:{pullRequestId:\"x\"}){clientMutationId}}"' \
  'gh api graphql -f query=@merge.graphql # mergePullRequest' \
  'gh api -X PUT repos/IamTugy/recipes/pulls/759/merge' \
  'gh api --method PUT /repos/IamTugy/recipes/pulls/759/merge -f merge_method=squash' \
  'gh api repos/IamTugy/recipes/pulls/759/auto-merge -X PUT' \
  'curl -X PUT -H "Authorization: Bearer $T" https://api.github.com/repos/IamTugy/recipes/pulls/759/merge' \
  ; do check block "$c"; done
for c in \
  'gh pr view 759' \
  'gh pr create --title x' \
  'gh pr checks 759' \
  'gh pr list --search merge' \
  'git merge origin/main' \
  'pnpm pr:open --title "fix: x" --body-file /tmp/pr.md' \
  'gh api repos/IamTugy/recipes/pulls/759' \
  'ls' \
  ; do check allow "$c"; done
(( fail == 0 )) && echo "block-merge: all cases pass"
exit $fail
