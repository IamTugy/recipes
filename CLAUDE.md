# Recipes App

pnpm workspace: React/Vite web app in `apps/app/`, NestJS API in `apps/api/`, MCP server in `apps/mcp/`, and
`packages/contract/` (zod schemas for every request and response, shared by all three). MongoDB, Clerk auth. Deploys via GitHub Actions on merge to `main` (see `docs/superpowers/...` for related infra notes and the self-hosted k3d/Cloudflare Tunnel
setup this app runs on).

The app is moving to a new stack in small PRs: **`docs/plans/app-stack.md`** (Tauri 2 for Android phone and tablet,
TanStack Router/Query, shadcn on base-ui, Tailwind tokens, zod, ts-pattern). New code follows the target stack; don't
extend a legacy pattern the plan replaces.

## Rules

- **Ship through `pnpm pr:open`** (the `ship-a-change` skill). `main` is protected: it moves only through PRs that pass
  the `verify` check on an up-to-date branch, and every merge deploys. Never push to `main`.
- **Merge your own PRs as soon as Verify is green, without asking** (owner, 2026-12-06): squash only,
  `gh pr merge <pr> --squash` (or `--auto --squash`). A PR isn't done until it's merged. Never `--admin` (it skips
  the checks); `.claude/hooks/merge-guard.sh` refuses that and any merge that isn't a squash.
- **PR titles are Conventional Commits** (`type(scope)!: headline`, at most 60 characters after the colon), and every
  description follows the `describe-a-pr` skill ("For users" first). `pnpm check:pr-body` checks it.
- **TS work:** invoke the `no-smell` skill and run its scan before saying done. ts-pattern `.exhaustive()` instead of
  `switch`, zod at every boundary (API schemas go in `packages/contract`, validated in the API with `ZodValidationPipe`) (API input and output, AI output, URL search params, `localStorage`), one object
  param, Remeda / date-fns / popular libraries instead of hand-rolled helpers. The repo's `.claude/settings.json` runs
  the scan after each edit.
- **UI work:** invoke the `frontend-design:frontend-design` skill. Use design tokens, never a raw colour or size
  (`#hex`, `text-[13px]`). One code path for phone, tablet and desktop: screens differ only in `phone:` / `tablet:` /
  `roomy:` styles, never a phone copy of logic. shadcn on base-ui is the component baseline: restyle it through tokens,
  don't fork it.
- **Hebrew first, RTL always:** every string goes through i18n in both `he` and `en`, and layout uses logical
  properties (`ms-`/`me-`/`ps-`/`pe-`, `start`/`end`), never `left`/`right`.
- **Tests:** follow the `deterministic-tests` skill (no real sleeps, injected `now`, UTC on CI, fakes for Gemini, S3,
  Clerk and push).
- **Dependencies:** tools are pinned in `mise.toml`; pnpm and Renovate take only versions at least a week old
  (`minimumReleaseAge`). Don't bypass it for a fresh release. One `pnpm-lock.yaml` for the whole workspace; never add
  an npm or yarn lockfile.
- **New credentials need the owner's approval:** a new secret, OAuth client, account provider or scope.
- **Never write the name of the tool that tracks tasks for this repo** in code, docs, commits, branches or PRs. Describe
  the stack by its tools. The `Task: <ref>` line in a PR description is the only link.

## Dev loop

- `mise install` once (node, pnpm, gh, ripgrep, jq), then `pnpm install`.
- `pnpm dev`: the web app. `pnpm --filter @recipes/api start:dev`: the API (needs Mongo and
  Redis, see `apps/api/`).
- `pnpm typecheck`, `pnpm lint:hooks`, `pnpm build` before every commit; `pnpm pr:open` runs them all.
- `pnpm smell`: the no-smell scan of this branch's changes.

## Activity logging

Every new user-facing action that mutates state (create/update/delete, or a distinct "used this feature" moment) should call `ActivityLogService.record(userId, recipeId | undefined, action, metadata?)`. It's used for the trending feed, per-recipe view/cook counts, and the Metabase admin analytics dashboard - a feature with no log entry is invisible to all three.

- Log at the controller layer, right after the mutating service call succeeds (see `favorites.controller.ts`, `ratings.controller.ts`, `recipes.controller.ts` for the pattern).
- `record()` never throws - it swallows its own failures - so it's always safe to call without try/catch.
- Naming: `<noun>_<verb_past_tense>`, e.g. `recipe_cooked`, `collection_created`, `feature_request_denied`. Keep it consistent with existing action names in `apps/api/src/*/*.controller.ts` (search for `activityLog.record` to see the current set).
- Pass `metadata` for anything a future dashboard query might want to group/filter by (a score, a count, a title) - it's a free-form object, cheap to include.
- Skip logging for: read-only endpoints, endpoints with no real userId (`@Public()` crawler routes), and per-keystroke/internal support calls (e.g. the translation endpoint used by autotranslate-on-blur) - those would just add noise.
- When adding a new module with its own controller, wire `ActivityLogModule` into its `imports` the same way `favorites.module.ts` does, so the service can be injected.

Before finishing any feature that adds a new mutating endpoint, check whether it needs an activity log entry - don't wait to be asked.
