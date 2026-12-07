# Plan: rebuild the recipes web and Android app on a new stack

Status: **approved 2026-12-06**. The owner's decisions are in §7.

Goal: the website (`recipes.tugy.dev`) and the Android app stop breaking. Get there by moving to one stack and one dev
process:

- **App:** Tauri 2 (Android phone and tablet from the same code as the web), React, TanStack Router and Query, shadcn
  on base-ui, Tailwind 4 with design tokens and `phone:` / `tablet:` / `roomy:` variants, zod at every boundary,
  ts-pattern, Remeda and date-fns.
- **Quality bar:** a written design system with a component catalogue, sharp layouts for phone, tablet and desktop,
  and no raw values (a script refuses raw colours and sizes).
- **Process:** CLAUDE.md rules, Claude skills (no-smell, describe-a-pr, ship-a-change, deterministic-tests), pnpm and
  mise pinning, only dependencies at least a week old, `pnpm pr:open` checks, a merge queue with automerge, and OTA
  plus APK releases.

---

## 1. Audit: what exists today and why it breaks

Checked on 2026-12-06 against `main` (4b5160e): the live site, `/api/health`, a local `npm ci` + `pnpm build` and
`eslint .`, and the git history.

### 1.1 Features

| Area | Where | State | Fragile because |
|---|---|---|---|
| Browse, filters, search, tiles view | `Home.tsx` (448 lines), `RecipeFilterBar`, `VirtualRecipeGrid`, `RecipeCard` | Works | Filter state is hand-synced between URL, local state and `localStorage`. Search had several fixes this month (accents, both languages) |
| Recipe page | `RecipeDetail.tsx` (**2305 lines**, 39 `useState`) | Works, with a steady stream of fixes | One component owns scaling, notes, ratings, sharing, PDF, cook start, AI review jump-to, translation. Each change touches everything else |
| Cook session, dock, timers, PiP | `useCookSession.ts` (617), `CookDock.tsx` (553), `useTimers`, `TimerPanel`, `BackgroundCookStatus`, server `cook-sessions` + `timers` | The most fragile area | Cross-device state is merged by hand in effects. Timers live in the browser and on the server. PiP inside a TWA renders black (the native PiP attempt was reverted). About 30 of the last 300 commits are cook or timer fixes |
| Editor, AI review, AI generate, import | `RecipeForm.tsx` (1094), `AiDraftsPanel`, `RecipeImportPage`, `RecipeAiGeneratePage`, api `ai/` (Gemini), `recipes/import`, `jobs` | Works | AI output is parsed loosely: "malformed Gemini JSON", truncated fixes and wrong field names each needed a separate fix. About 22 of the last 300 commits are AI fixes |
| Photos: upload, crop, enhance | `EditableImageField`, `ImageCropModal`, `EnhanceImageModal`, api `uploads` (S3 + sharp) | Works | Upload limits are enforced at nginx (`client_max_body_size`) with no client-side check, so a big photo fails as "Failed to fetch" |
| PDF and print | `@react-pdf/renderer`, `lib/recipePdf.tsx`, `CollectionPrintPage` | Works | Hebrew/RTL font handling in react-pdf. The chunk is about 380 KB |
| Sharing, QR, share target | api `share` (OG image), `App.tsx` share bridge, `public/sw.js`, `nginx.conf /share/` | Works after many fixes | `HashRouter` plus a service worker plus a Web Share Target plus a TWA make four ways to land on a URL. The TWA `shareTarget.action` is `/recipes/import`, but the web manifest says `/` |
| Collections, meal plan, shopping list, cook history, social (follow, people, leaderboard, notifications), feature requests, admin, jobs | 17 `*Page.tsx`, matching api modules | Works | Every hook hand-rolls `fetch` + `useEffect` + loading state (141 `useEffect`). There is no cache, no shared invalidation and no retry policy |
| Auth | Clerk (`@clerk/react`, `@clerk/backend`), plus an API key for MCP | Works on web | The TWA uses the browser's Clerk session. A native shell cannot (see §4.4) |
| AI in the browser | `@heyputer/puter.js` in `package.json` | **Not used**: no import anywhere, all AI runs through Gemini on the API | Dead dependency |
| API | NestJS 10, Mongo (mongoose), Redis, class-validator, 63 jest spec files + e2e | The healthiest part | DTO validation is class-validator, separate from the frontend's `types.ts`, so the two drift silently |
| MCP | `mcp/` (OAuth + PKCE, wraps the REST API) | Works | Has its own copy of the API's types |
| i18n | `i18n.ts` (1060 lines, `he` + `en`, RTL) | Works | Untyped key access and hand-written units. Physical left/right classes break RTL in places |
| Deploy | `.github/workflows/deploy.yaml` → Docker Hub → k3d via the server repo | Works | No checks on PRs at all: tests and a hooks-only lint run **after** merge, on `main`. Node 20 in the web Dockerfile, 22 in CI |
| Android | `recipes-android`: Bubblewrap TWA, `dev.tugy.recipes`, v1.0.1 | Fragile | It is the website in Chrome: no native notifications, no reliable background timers, PiP broken, offline only as good as `sw.js` |

### 1.2 Root causes (why "buggy and often doesn't work")

1. **No gate before `main`.** There are no PR checks, no branch protection and no merge queue. Lint has 370 errors,
   so the full lint is off in CI. There are zero frontend tests. Bugs are found in production, then fixed in production:
   97 of the last 300 commits are `fix:`.
2. **Giant components with hand-rolled state.** `RecipeDetail` (2305 lines), `RecipeForm` (1094) and `useCookSession`
   (617) mix data fetching, cross-device sync and UI. Every fix risks a regression next to it.
3. **No data layer.** `fetch` lives in hooks with no cache or invalidation, so screens disagree after a mutation, and
   cook state races between devices.
4. **No contract.** API DTOs (class-validator), frontend `types.ts` and MCP types are three copies. AI JSON is trusted
   until it breaks.
5. **Web-in-a-wrapper on Android.** Timers, notifications, PiP and share all fight the TWA and the service worker.
6. **No design system.** 35 raw hex colours and 75 raw `[Npx]` values in `src/`, a single shared `ui/` component, and
   Tailwind 3 config with no tokens. Phone, tablet and desktop layouts are patched one by one.
7. **Tooling drift.** Both `package-lock.json` and a stale `pnpm-lock.yaml` (missing 12 deps), ESLint with a backlog,
   unpinned Node, and the template README.

---

## 2. What we copy, and what does not fit

The reference is a production Tauri 2 + React monorepo that ships a Mac app and an Android phone and tablet app from
one codebase. We copy its stack and process, not its product.

### 2.1 Copy

| Piece | What it is there | How recipes takes it |
|---|---|---|
| Monorepo + pinning | pnpm workspace, turbo, `mise.toml` pins Node/pnpm/Rust/Java/Android SDK, `minimum_release_age = "7d"` and pnpm `minimumReleaseAge: 10080`, Renovate with the same rule | Same files, trimmed to Node, pnpm, Rust, Java, Android SDK, NDK and gh |
| App shell | `apps/desktop`: one Vite + React app; `src-tauri` with `tauri.android.conf.json`; `data-device="phone"`, `data-form-factor="tablet"` and `data-roomy` on the root drive `@custom-variant phone / tablet / roomy` | `apps/app`: one React app built three ways: web (nginx, as today), Android phone and Android tablet. Desktop web uses the roomy layout |
| Routing | TanStack Router, file-based, a generated `routeTree.gen.ts` that is committed and checked; thin route files | Same. One tree, browser history (drop `HashRouter`), typed search params with zod (filters live in the URL) |
| Data layer | TanStack Query over a typed client (`@orpc/tanstack-query` against a contract package) | TanStack Query over a typed client generated from `packages/contract` (zod). See decision 1 for oRPC versus a REST client |
| Design system | DESIGN.md §16: token table (light/dark), type scale as tokens, radius hierarchy, principles, a component catalogue; `scripts/check-design-tokens.ts` refuses raw values | `docs/DESIGN.md` for recipes with its own tokens (warm kitchen palette, RTL-first, logical `ms-`/`me-` only), the same checker, and a catalogue route in dev builds |
| Components | shadcn on base-ui in `components/ui/` (never forked, restyled by tokens), app pieces in `components/` (empty state, sheet choice, segmented choice, skeletons, toaster with undo) | Same baseline. Recipes already uses base-ui Drawer/Popover (5bdacc3), so the move is natural |
| Libraries | zod, ts-pattern (exhaustive, never `switch`), Remeda, date-fns, react-error-boundary, sonner, lucide, TanStack Form | Same. Keep `@dnd-kit`, `qrcode`, `react-easy-crop`, `@react-pdf/renderer`, `recharts` (they work). Drop `framer-motion` for `tw-animate-css` plus one motion moment |
| Lint and format | Biome (`biome ci .`), `pnpm smell` (token check + no-smell scan) | Biome replaces ESLint (its 370-error backlog goes away with the rewrite rather than being fixed twice) |
| Tests | vitest, Testing Library, deterministic-tests rules (UTC, no wall clock, no real ports), parity tests between phone and desktop | Vitest for `apps/app` and `packages/*`. The API keeps jest for now (63 specs, they pass). A Playwright smoke run on the web build in PRs |
| CLAUDE.md rules | Short, enforceable rules: UI work goes through the design system, TS work through no-smell, use libraries not hand-rolled helpers, Conventional Commit titles that feed "What's new" | A recipes CLAUDE.md built the same way, keeping the existing activity-log rule |
| `.claude/` | skills (no-smell, describe-a-pr, ship-a-change, deterministic-tests), a PostToolUse no-smell hook, a PreToolUse merge guard, deny rules for pushing to `main` | Copy the four skills and both hooks, with paths and names adapted |
| PR flow | `pnpm pr:open` (typecheck, lint, smell, tests, PR title and body checks, then opens the PR), `pr-evidence` screenshots, `gh stack` for dependent PRs | Same command, a smaller check list |
| Merge | `verify.yml` on PRs, a merge queue (`merge-queue.yml`, `main-gate.yml`), `auto-label.yml`, automerge | Same, once the repo enables auto-merge and protects `main` (decision 7) |
| Releases | `dev-channel.yml`: every push to `main` becomes `dev-<n>`; a **signed OTA web bundle** the phone takes over the air; an **APK** only when `dev-channel/native-version` is bumped (`pnpm check:native` enforces it); signing code in CODEOWNERS-only folders | Same model. Web and OTA ship on every merge, the APK only when native code changes. The k3d deploy stays as it is (it already deploys SHA-tagged images) |

### 2.2 Does not fit (leave out)

- **Restate** and durable virtual objects. Recipes is a client of a server API. Its timers belong to the API's existing
  timer sweep and push, not a local durable runtime.
- **Encrypted sync, storage backends, Tailcat, device pairing, Yjs.** The recipes source of truth is the Mongo API, so
  there is no offline-first replica.
- **Node for Android, the on-device daemon, `android-restate`, `android-daemon`.** The recipes phone app is a thin
  client, which makes the Android build much smaller and faster.
- **Plugins and plugin SDK, the CLI, multi-window desktop (menu bar, quick add, banner), the Mac app, Go and Rust
  sidecars, Apple Intelligence.**
- **Its visual identity** (signal colours, lamp shapes, Atkinson Hyperlegible). We copy the *method* (token table,
  scale, principles, checker), not the palette or metaphor.

---

## 3. Target architecture

```
recipes/                       (one pnpm + turbo monorepo; decision 4)
├─ apps/
│  ├─ app/                     React 19 + Vite + TanStack Router/Query, Tailwind 4 tokens
│  │  ├─ src/routes/           file-based routes (thin)
│  │  ├─ src/features/         browse, recipe, cook, editor, import, collections, plan, social, admin
│  │  ├─ src/components/ui/    shadcn on base-ui (restyled by tokens, never forked)
│  │  └─ src-tauri/            Tauri 2, Android phone + tablet (deep links, notifications, share intent, OTA)
│  ├─ api/                     NestJS + Mongo + Redis (kept, decision 1), zod pipes from packages/contract
│  └─ mcp/                     MCP server, types from packages/contract
├─ packages/
│  └─ contract/                zod schemas for every request and response, plus AI output schemas
├─ docs/DESIGN.md              tokens, type scale, layouts per device, component catalogue rules
├─ k8s/, Dockerfiles           unchanged deploy target
└─ .claude/, CLAUDE.md, mise.toml, biome.json, renovate.json
```

```mermaid
flowchart LR
  subgraph Clients
    W[Web: recipes.tugy.dev]
    P[Android phone]
    T[Android tablet]
  end
  W & P & T -->|same React bundle| Q[TanStack Query + typed client]
  Q -->|zod-checked JSON| API[NestJS API]
  API --> M[(Mongo)]
  API --> R[(Redis)]
  API --> G[Gemini]
  API --> S3[(Assets S3)]
  MCP[MCP server] --> API
  CI[merge queue] -->|main| D[k3d deploy: web + api + mcp]
  CI -->|main| O[signed OTA bundle]
  CI -->|native-version bump| A[signed APK]
  O & A --> P & T
```

Key choices:

- **One bundle, three layouts.** The root sets `data-device` / `data-form-factor` / `data-roomy` from the viewport and
  the Tauri platform. Screens differ only in `phone:` / `tablet:` / `roomy:` styles and in "hands" (sheet on touch,
  popover with a pointer). There is never a phone copy of logic.
- **Cook session as a state machine.** One reducer, ts-pattern matched, with the server as the source of truth through
  TanStack Query. Mutations are optimistic with rollback. On Android, an ongoing notification with the active step and
  timers replaces PiP. On the web, PiP stays an optional extra.
- **Zod at every edge:** API input (zod pipe), API output parsed in the client, AI output parsed with one retry, route
  search params, `localStorage` reads.
- **Errors are visible:** an error boundary per route, a toaster for mutations, and no silent `catch`.

---

## 4. Keep or rewrite, per area

| Area | Decision | Notes |
|---|---|---|
| API (NestJS, Mongo, Redis, Gemini, S3, push, timers) | **Keep** | Move to `apps/api`, replace class-validator DTOs with zod schemas from `packages/contract` endpoint by endpoint, keep jest. Activity-log rule unchanged |
| MCP | **Keep** | Move to `apps/mcp`, import contract types |
| Frontend shell, routing, data hooks | **Rewrite** | TanStack Router + Query replaces `react-router-dom` (hash), contexts and hand-rolled hooks |
| Screens | **Rewrite, one area per PR**, reusing pure logic | Keep and test pure helpers (`shoppingListAggregation`, `filterDefinitions`, `recipeNutrition`, units, scaling). Split `RecipeDetail`, `RecipeForm`, `useCookSession` into features |
| PDF | **Keep** react-pdf | Move into `features/recipe/pdf`, lazy-loaded, fonts as assets |
| i18n | **Keep content, retype** | Same he/en strings, typed keys, `Intl` for units/plurals, logical CSS only |
| Service worker | **Shrink** | Web only: image cache + push. No navigation interception (the cause of the `/share` bugs). The Tauri app needs none |
| Deploy (k3d, Cloudflare Tunnel, server repo) | **Keep** | Dockerfiles move with the apps. Add PR checks before merge |
| Android TWA | **Replace** with Tauri | §4.4 |
| puter.js | **Remove** | Unused (decision 3) |

### 4.4 How the Tauri Android app replaces the TWA

1. **Same identity.** Use package `dev.tugy.recipes` and the existing upload key (`android.keystore`). The new app then
   installs as an update over the TWA on phones and in Play, with no uninstall and no new listing. `versionCode`
   continues from 2.
2. **Sign-in.** Google blocks OAuth inside embedded webviews, and Clerk has no Tauri SDK. The app opens Clerk sign-in
   in a Custom Tab over the app (`AuthTabPlugin.kt`, in the app's own task) at
   `recipes.tugy.dev/app-sign-in?challenge=…&app=<package>`. That page mints a short-lived Clerk sign-in token through
   the API and returns with an Android intent link aimed at that package, read by the Tauri deep-link plugin as
   `dev.tugy.recipes://auth?ticket=…`; Android brings the app's singleTask activity back and closes the tab. The app
   signs in with Clerk's `ticket` strategy and shows home. The API also parks the ticket for two minutes under the
   app's PKCE challenge (RFC 7636, S256), so if a browser refuses to open the app, the app claims it with its verifier
   (`POST /auth/app-ticket/claim`) as soon as it is back in front (decision 2).
3. **Native parts** (all official Tauri plugins): deep links (shared recipe URLs open in the app via Android App
   Links, reusing `assetlinks.json`), the share intent (replaces Web Share Target), notifications plus an ongoing cook
   notification (replaces PiP), keep-awake during cooking, haptics, and the camera through the file picker for photos.
4. **Releases.** The app loads `https://recipes.tugy.dev` (Clerk's production keys only accept that domain, PR 18), so
   the web layer ships over the air on every merge through the normal deploy, authenticated by TLS; there is no bundle
   to swap. The APK is built and signed in CI only when `apps/app/src-tauri/native-version.json` changes
   (`android-release.yml`, GitHub release with APK and AAB). The web build knows that version: an installed app older
   than it shows an update banner and skips the native parts it lacks. Distribution is Play Store or sideload
   (decision 5).
5. **Cutover.** Run beta APKs side by side (a debug package id) until parity. Then publish under `dev.tugy.recipes`
   and archive `recipes-android`.

---

## 5. Migration order (small PRs, each shippable, the site stays live)

Each PR is independently mergeable, keeps `recipes.tugy.dev` working, and passes the new checks from PR 1 onward.

| # | PR | Ships |
|---|---|---|
| 0 | This plan | `docs/plans/app-stack.md` |
| 1 | **Tooling and gate** | `mise.toml`, pnpm only (delete `package-lock.json`, refresh `pnpm-lock.yaml`), week-old deps, Renovate, Biome (scoped to new code), `verify.yml` on PRs (typecheck, lint, api tests, build), CLAUDE.md rules, `.claude/` skills + hooks + merge guard, remove puter.js |
| 2 | **Monorepo move** | `apps/app`, `apps/api`, `apps/mcp`, `packages/contract`; Dockerfiles and deploy workflow updated. No behaviour change |
| 3 | **Merge queue + automerge + `pr:open`** | Merge queue workflows, auto-label, `pnpm pr:open`, PR title/body checks (needs decision 7) |
| 4 | **Design system** | Tailwind 4, `docs/DESIGN.md` tokens + scale + layouts, `phone:`/`tablet:`/`roomy:` variants, token checker in `pnpm smell` |
| 5 | **Component catalogue** | shadcn on base-ui baseline + app pieces (empty state, sheet/popover choice, skeletons, toaster), dev catalogue route, tests |
| 6 | **Contract** | zod schemas for recipes, users and cook sessions first; API zod pipe; typed client; MCP uses it |
| 7 | **New shell** | TanStack Router (browser history, with redirects from old `#/` links) + Query + error boundaries; every legacy page mounted as a route so nothing is lost |
| 8 | Browse + search + tiles | Filters in typed URL search params, virtualised grid, all three layouts |
| 9 | Recipe page | `RecipeDetail` split into sections; scaling, notes, ratings |
| 10 | Cook session + timers | State machine + server truth + optimistic updates; deterministic timer tests |
| 11 | Editor + AI review | TanStack Form + zod; AI output parsed by contract schemas |
| 12 | Import + AI generate + jobs | |
| 13 | Photos, crop, enhance | Client-side size check before upload |
| 14 | PDF, print, share, QR | Shrunk service worker |
| 15 | Collections, meal plan, shopping list, cook history | |
| 16 | Social, notifications, feature requests, admin | Last legacy route removed; `react-router-dom`, `framer-motion` and old contexts deleted |
| 17 | **Tauri shell** | `src-tauri`, Android phone + tablet build in CI (debug package id), data attributes per device |
| 18 | **Android auth spike → real** | System-browser sign-in + deep link + Clerk ticket |
| 19 | Native features | Share intent, App Links, cook notification, keep-awake, notifications |
| 20 | **Release channel** | Signed OTA bundle + `native-version` APK job + signing in CODEOWNERS-only paths |
| 21 | **Cutover** | Publish under `dev.tugy.recipes` with the existing key; archive `recipes-android` |

PRs 8 to 16 can run in parallel once 7 lands. 17 to 20 can start after 7 as well, since the shell is the same bundle.

## 6. Risks

- **Clerk on Android** is the one real unknown (PR 18 is a spike first). The fallback is email-code sign-in inside the
  app, with no OAuth.
- **Play signing:** if the Play listing uses Play App Signing, the upload key is enough. If not, the APK must be signed
  with the exact TWA key or it cannot update in place.
- **Old links:** `#/recipes/<id>` links already shared in chats must keep working. A redirect in the new shell maps
  hash routes to real paths.
- **Two-stage deploy:** a green CI on this repo does not mean the cluster runs it. The deploy check verifies the pod's
  image tag after the server-repo workflow.

## 7. Decisions (owner, 2026-12-06)

1. **Backend:** keep NestJS + Mongo and add the zod contract (`packages/contract`).
2. **Auth:** keep Clerk. Android signs in through a Custom Tab and a deep link, with a PKCE claim as fallback (PR 18).
3. **puter.js:** remove it (PR 1).
4. **Repos:** one monorepo in `recipes`. Archive `recipes-android` once the new app replaces it (PR 21).
5. **Android distribution:** Play Store under the existing `dev.tugy.recipes` listing, signed with the same key so it
   updates in place, with over-the-air web updates on top.
6. **iOS:** later. Keep the code ready for it (no Android-only plugin without an iOS path), but don't build it now.
7. **GitHub:** turn on auto-merge, protect `main`, add a merge queue and PR checks.
8. **Release channel:** every merge to `main` goes over the air (dev channel). There is no hand-promoted stable channel.
