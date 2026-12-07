---
name: deterministic-tests
description: Write recipes tests that give the same result alone, in a parallel run and on a slow Linux CI runner (UTC, no git config). Use when writing or editing any *.test.ts or *.spec.ts, when a test is slow, flaky or passes locally but fails in CI, or when a test touches time, timers, timezones, ports, files or the network.
---

# Deterministic tests

PRs merge when Verify is green, so one flaky test blocks every merge. CI is a small Linux runner in UTC with no global
git config, running suites in parallel: a test that only passes on your Mac is broken. Cook sessions and timers are
the most time-sensitive code here, so they get the most care.

| Instead of | Do | Why |
|---|---|---|
| `await sleep(ms)`, a `setTimeout` to wait | await the condition (a promise, an event, `vi.waitFor` / `waitFor` on state), or fake timers and advance them | real time stretches under load |
| `new Date()` / `Date.now()` in the code under test | take `now` as a parameter; tests pass a fixed date | the result changes by the minute |
| the machine's timezone or locale | pass the timezone and locale in, or set them in the test (`he` and `en` both) | CI is UTC and English, the owner isn't |
| a fixed port | port `0`, then read the one the OS picked | parallel runs collide |
| a shared Mongo or Redis | `mongodb-memory-server` / `ioredis-mock` per suite, as the api tests already do | runs share nothing |
| writing under the repo or `$HOME` | `mkdtemp(join(tmpdir(), "recipes-…"))`, removed in `afterEach` | runs share the disk |
| state shared between tests | build it per test in a small factory | order and parallelism change it |
| Gemini, S3, Clerk, push | inject a fake; tests pass a canned response | slow, costly and outside the test's control |
| a bigger timeout, `retry` | find what's slow or racing and remove it | it hides the bug until it's worse |

A raised timeout is fine only for bounded, inherently slow work: a named constant with a comment saying why.

## Prove it the way CI runs it

```sh
TZ=UTC GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1 pnpm --filter @recipes/api test
TZ=UTC pnpm test        # the web app, once it has tests
```

Twice, and once with another suite running at the same time.
