---
name: ship-a-change
description: Ship work in the recipes repo through a PR and the merge queue, in one command (`pnpm pr:open`). Use whenever work is ready to commit, push, open or update a PR, "ship it", "send it", before any `git push` in this repo, and when a change builds on a PR that hasn't merged yet - even when the user just says "commit this" on a feature branch.
---

# Ship a change

`main` only moves through pull requests: branch protection requires the `verify` check on a branch that is up to date
with `main`, and every merge deploys the site (and, once the app ships, goes over the air to phones). One script runs
what Verify will check, so a PR that opens is a PR that merges.

```sh
git switch -c <topic> origin/main          # if still on main; one topic per branch
git add -A && git commit -m "<title>"      # commits are squashed; the PR title is what lands
pnpm pr:draft > /tmp/pr.md                 # then write it: the describe-a-pr skill
pnpm pr:open --title "feat: <headline>" --body-file /tmp/pr.md
```

`pr:open` stops at the first failure and prints what to fix:

1. title and description (instant, so nothing slow runs for a typo)
2. `typecheck`, React Hooks rules and `build` for the web app; the api and mcp tests when this branch touched them;
   the no-smell scan (smells in files this branch added fail, smells in older files it touched are listed)
3. `git push`, then opens the PR, or updates it when it's already open, and turns on auto-merge (squash).
   `--draft` opens a draft without auto-merge.

Rerun the same command after a fix; it updates the PR instead of opening a second one.

**After it opens, merge it yourself as soon as Verify is green, without asking** (owner, 2026-12-06):
`gh pr merge <pr> --squash` (auto-merge from `pr:open` usually does it first). When `main` moves, the merge queue
workflow brings the branch up to date and re-runs Verify. If the queue comments that it hit a conflict, merge
`origin/main` into the branch, fix it, and rerun `pr:open`. A PR isn't done until it's merged.

## Builds on an open PR?

Branch from that PR's branch and pass `--base <its-branch>`. When the lower PR merges, GitHub points yours at `main`;
merge `origin/main` into it and rerun `pr:open`. Keep each layer a PR in its own right: its own title, "For users" and
checks, small enough to read alone.

## The title

`type(scope)!: headline` (Conventional Commits):

| Type | When |
|---|---|
| `feat` | something new people can use |
| `fix` | something broken works again |
| `perf` | faster or lighter, same behaviour |
| `refactor` `docs` `test` `build` `ci` `chore` `revert` | upkeep people don't see |

Scope is optional and kebab-case (`feat(cook):`); `!` before the colon marks a breaking change. The headline says what
changed for the user, at most 60 characters, no full stop.

Never push to `main` or force-push it, and never merge around the checks: no `--admin`, no `--merge`/`--rebase` (main
is squash-only), no API or GraphQL merges. `.claude/hooks/merge-guard.sh` refuses those.
