# Design system

The cookbook is used with flour on your hands: on a phone propped against the backsplash, on a tablet on the counter,
and at a desk while planning the week. Every screen is one React tree that adapts to those three places; nothing is
built twice. Hebrew comes first, so every layout is written for right to left and works mirrored.

Tokens live in `apps/app/src/index.css` (Tailwind 4 `@theme`). Components use only the utilities those tokens generate.
`scripts/check-design-tokens.ts` refuses raw values in files a branch adds and lists them in files it touches
(`pnpm pr:open` and `pnpm smell` run it).

## 1. Principles

1. **Readable from a step away.** Body text is never below `text-sm`; the cook view uses `text-lg` and up. Contrast
   meets WCAG AA in both themes.
2. **Warm, not loud.** One accent (`amber`) marks the next action. Status colours (`herb`, `terra`) only mean status.
3. **Thumb first.** On a phone the main action sits in the lower half of the screen; touch targets are at least 44px
   (`h-11`) and primary buttons `h-14`.
4. **Mirror-safe.** Logical properties only: `ms-`/`me-`/`ps-`/`pe-`, `start-`/`end-`, `text-start`. Icons that mean
   direction (arrows, chevrons) flip with `rtl:-scale-x-100`. Physical sides only for device geometry (safe areas).
5. **One code path.** Phone, tablet and desktop differ in `phone:` / `tablet:` / `roomy:` styles and in "hands" (a
   sheet on touch, a popover with a pointer), never in a second component.

## 2. Colour tokens

Each token is one set of RGB channels per theme (`--bg: 250 248 245` in `:root` for light, in
`[data-theme="dark"]` for dark; `@media print` forces light). `@theme inline` turns them into the `bg-`, `text-`,
`border-` colours. Outside Tailwind (an SVG stroke, a third-party theme), use `rgb(var(--amber))`.
Use opacity modifiers (`text-cream/60`, `bg-amber/15`) for quieter steps instead of new colours.

| Token | Role | Light | Dark |
|---|---|---|---|
| `bg` | App background | `rgb(250 248 245)` | `rgb(17 17 19)` |
| `surface` | Raised areas: sidebar, sheets, chips | `rgb(241 236 230)` | `rgb(26 26 29)` |
| `card` | Cards, inputs, buttons on `bg` | `rgb(255 255 255)` | `rgb(32 32 36)` |
| `cream` | Text and icons (the foreground) | `rgb(28 20 14)` | `rgb(240 240 242)` |
| `amber` | The accent: primary actions, focus, links | `rgb(176 100 8)` | `rgb(251 191 36)` |
| `terra` | Danger, errors, "meat" | `rgb(182 78 58)` | `rgb(248 113 113)` |
| `herb` | Success, done, "parve" | `rgb(44 104 60)` | `rgb(74 222 128)` |
| `tint` | Hairlines and overlays (`border-tint/10`, `bg-tint/5`) | `rgb(0 0 0)` | `rgb(255 255 255)` |

Text steps: `text-cream` (primary), `text-cream/70` (secondary), `text-cream/50` (hints, never for anything you must
read). Borders: `border-tint/10`; on hover `border-tint/20`; focused `border-amber`.

## 3. Type

One family everywhere: **Rubik** (`font-sans`, the only font token), self-hosted from `@fontsource-variable/rubik`.

- **Why Rubik:** the app is Hebrew first, and Rubik was drawn for Hebrew and Latin together, so a Hebrew title and an
  English ingredient sit at the same height and weight in one line. Heebo is a Hebrew Roboto (neutral, reads as a
  default Android screen) and Assistant is light and narrow, thin on a kitchen counter at arm's length. Rubik's
  slightly rounded corners suit a cookbook without a second display face.
- **Variable weight:** one file per script covers 300 to 900, so titles step up in weight instead of switching family.
- **Self-hosted:** the Android app and a slow kitchen connection never wait on a font server.
- **Timers:** `tabular-nums`, so digits don't shift while counting.

Scale (Tailwind's, which is the token set; never `text-[13px]`):

| Step | Use |
|---|---|
| `text-xs` | Badges, counters |
| `text-sm` | Labels, meta, secondary text |
| `text-base` | Body, inputs, buttons |
| `text-lg` | Cook view body, ingredient lists on tablet |
| `text-xl`, `text-2xl` | Section and card titles |
| `text-3xl`, `text-4xl` | Screen titles |
| `text-5xl` and up | The cook view's current step and timers only |

Weights: 400 body, 500 labels and buttons, 600 titles. Line height: `leading-relaxed` for steps and descriptions.

## 4. Space, radius, elevation

- **Space:** Tailwind's 4px scale. Screen padding `px-4` phone, `px-6` tablet, `px-8` roomy. Stack gaps `gap-2`
  (tight), `gap-4` (default), `gap-8` (sections).
- **Safe areas:** `pt-safe-top`, `pb-safe-bottom`, `pl-safe-left`, `pr-safe-right` on screens drawn edge to edge.
- **Radius by size:** `rounded-full` chips and badges, `rounded-xl` small controls, `rounded-2xl` buttons, inputs and
  cards, `rounded-3xl` sheets and dialogs. Bigger things get bigger radii.
- **Elevation:** flat by default (hairline `border-tint/10`). Only floating layers (sheets, popovers, toasts) get
  `shadow-lg`.

## 5. Devices and variants

`apps/app/src/lib/device.ts` sets two attributes on `<html>` from the viewport and the pointer, and keeps them current
on resize and rotation:

| Attribute | Variant | When |
|---|---|---|
| `data-device="phone"` | `phone:` | narrower than 640px |
| `data-device="tablet"` | `tablet:` | 640px and wider with touch, or 640px to 1023px with a pointer |
| `data-device="desktop"` | (base or `roomy:`) | 1024px and wider with a pointer |
| `data-roomy` | `roomy:` | 1024px and wider (desktop, a tablet in landscape) |

Write the phone layout as the base and add `tablet:` / `roomy:` where it changes. Use the variants for layout; use
`sm:`/`md:` breakpoints only inside a component whose own width matters.

## 6. Motion

`motion-safe:` only. Transitions 150 to 200ms for state changes a person caused (open, expand, confirm). One
orchestrated moment per screen at most. No looping animation except a progress indicator.

## 7. Components

`src/components/ui/` holds shadcn components on base-ui, restyled through these tokens and never forked. App pieces
(empty state, sheet-or-popover choice, segmented choice, skeletons, toaster with undo) live in `src/components/`. Each
has an entry in the dev catalogue route.

## 8. Checks

`pnpm check:tokens -- <files>` (also run by `pnpm smell` and `pnpm pr:open`) refuses in `apps/app/src` strings
(except `components/ui/`, shadcn's generated files, which the token variables restyle):

- hex, `rgb()` or `hsl()` colours (`bg-[#fff]`, `text-[rgb(...)]`)
- arbitrary sizes (`text-[13px]`, `w-[317px]`, `p-[7px]`), except safe-area and `calc()` with tokens
- physical direction utilities (`ml-`, `mr-`, `pl-`, `pr-`, `left-`, `right-`, `text-left`, `text-right`,
  `rounded-l-`, `rounded-r-`, `border-l-`, `border-r-`), except the safe-area ones
