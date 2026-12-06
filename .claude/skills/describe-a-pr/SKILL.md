---
name: describe-a-pr
description: Write a recipes PR description that a person with ADHD can skim in 30 seconds - "For users" first, then Why, How (table, lists, Mermaid diagram), How it was tested, Screenshots, Heads-up. Use whenever writing or editing a PR body, `gh pr create`, `pnpm pr:open`, release notes for a change, or when the description check fails.
---

# Describe a PR

Two readers: the owner, who reads **For users** to know what changed on the site and the phone, and a reviewer, who
skims the rest for a minute. Write for a skimmer: answer first, short lines, shapes over paragraphs. The checker
enforces the structure, so write once, check, fix what it prints.

```sh
pnpm pr:draft > /tmp/pr.md                       # the skeleton, with a TODO where only you can write
pnpm check:pr-body --body-file /tmp/pr.md        # the rules pr:open uses
```

## Fill each TODO

| Section | Shape | Limit |
|---|---|---|
| **For users** | 1 to 2 plain sentences: what's different for them. Internal change: `Nothing visible: <why>`. | 400 chars, no code or images |
| **Why** | Three lines: **Problem**, **Who hit it**, **Why this way**. One line each. | 700 |
| **How** | A table (one row per part, a few words each), then a Mermaid diagram when it spans 3+ parts. Add a short list only for what the table can't say. | 900 prose |
| **How it was tested** | Tick commands you ran: `- [x] \`pnpm build\``. One line for what you tried by hand. | 600 |
| **Screenshots** | Only when the look visibly changed: a new screen, a regrouped layout (phone and desktop, before and after). Skip it for refactors and small fixes. | n/a |
| **Heads-up** | One line per risk, follow-up or rollout note; `None.` if none. Must name an API or data migration when there is one. | 500 |

Everywhere: paragraphs of one idea (at most 320 characters), lists of at most 5 items, bold the key word of a line, no
filler ("This PR…", "In order to…").

When the work belongs to a tracked task, keep its `Task: <ref>` line on its own line at the end.

## Diagrams

3 to 7 boxes named the way people say them, arrows for what flows. Pick the type by the question it answers:

- what talks to what: `flowchart LR`
- who does what, in order (phone, web, API): `sequenceDiagram`
- what states something moves through (a cook session): `stateDiagram-v2`

````md
```mermaid
sequenceDiagram
  Phone->>API: start cook session
  API-->>Web: session appears in the dock
  Web->>API: next step
```
````

## Example For users + Why

```md
## For users

The timers bar stays visible while you scroll a long recipe, so you never lose a running timer.

## Why

- **Problem:** a long recipe pushed the timers bar off screen.
- **Who hit it:** the owner, cooking a three-part cake on the tablet.
- **Why this way:** a sticky bar with a fixed height, not a floating button, so nothing covers the steps.
```
