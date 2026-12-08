# Design system

## 0. Direction

**Who and when.** A family's shared cookbook. Most use is on a phone propped against the backsplash, wet or floury
hands, two arm-lengths away, someone talking in the background. Then a tablet on the counter for a long bake, and a
laptop on Thursday night planning the week and the Friday dinner. Hebrew first; English for half the family.

**What the best apps already solve, and where this one goes further.**

| Job | What good apps do now | What this app does on top |
|---|---|---|
| Browse | Photo grids, editorial rows, saved collections | Opens on *your* kitchen: the cook in progress, this week's plan and what the family cooked lately, before any catalogue |
| Cooking mode | One step per screen, large type, timers found in the text, screen kept on | Each step shows only the ingredients it uses, with amounts already scaled; swipe or tap the lower half to go on; the screen is dark and huge so it reads from across the room; haptics on step and timer |
| Shopping list | Grouped by aisle, merged amounts, shared | Its own tab, not an icon: grouped by aisle in Hebrew and English, check with a thumb swipe, merged amounts, sent to WhatsApp as plain text |
| Sharing | Link with a preview card | A link that opens in the app on Android, and "cook together" to follow one cook session on two phones |

**Identity: the table set for Friday.** The food is the colour. Photos run full-bleed and big; around them the page
is white (a warm charcoal at night) and quiet, like a good cookbook. Titles are set in Frank Ruhl Libre, the Hebrew
book serif, at normal width, so a recipe's name reads like the heading of a printed page; everything else is
Assistant, a calm Hebrew sans drawn for screens. One colour speaks: pomegranate wine marks the next action. Saffron
only means "cooking now". Everything else is ink on white.

### Choosing this direction (2026-12-08)

The enamel-pot direction (cobalt fill, Karantina) shipped in 1.3.0 and the owner rejected it: a flat blue page with a
huge empty middle, a squashed display face, and a form on a sheet; it read as unfinished. Three new directions were
drawn as real Hebrew screens (sign-in, home, recipe, cooking mode) in `docs/design/directions/index.html`
(`?d=a|b|c&s=signin|home|recipe|cook&t=light|dark`) and checked on an Android phone screen.

| Direction | Screens (light) |
|---|---|
| A, Za'atar: herb green on cool paper, IBM Plex Sans Hebrew only, Material 3 bones | <img src="https://raw.githubusercontent.com/IamTugy/recipes/design-shots/22-directions/row-a-light.png" width="560"> |
| **B, Shulchan (chosen):** white page, pomegranate wine, Frank Ruhl Libre over Assistant, full-bleed photos | <img src="https://raw.githubusercontent.com/IamTugy/recipes/design-shots/22-directions/row-b-light.png" width="560"> |
| C, Tile: turquoise and yolk, Fredoka over Rubik, food on rounded tiles | <img src="https://raw.githubusercontent.com/IamTugy/recipes/design-shots/22-directions/row-c-light.png" width="560"> |
| Dark: A, B, C home, then B recipe | <img src="https://raw.githubusercontent.com/IamTugy/recipes/design-shots/22-directions/row-dark.png" width="560"> |

Against the best cooking apps now (NYT Cooking, Samsung Food, Mob, Crouton, Paprika):

- **A** is the most Android-native and very readable, but it looks like any calm Material app (a meditation app, a
  bank). Nothing in it says food, and the photos sit small inside cards.
- **B** is the one that looks made for this cookbook. Big photos lead every screen (a "what's for dinner" photo opens
  Home, the recipe opens on its photo), and the serif title gives the crafted cookbook feel the owner asked for.
  Risks: a serif can look formal, and the full-bleed hero pushes the catalogue lower. Answers: the serif is for
  titles only, at normal width and sizes the eye reads easily; Home shows the next recipes right under the hero.
- **C** is friendly but reads like a delivery or kids' app; the rounded face is too soft for steps you read at a
  distance, and tiles inside tiles add chrome around every photo.

Picked **B**, with two fixes taken from the review: saffron (from A) instead of pomegranate for "cooking now", so a
running timer never looks like an error, and medium radii (14px photos, 20px cards) so it doesn't turn into a flat
broadsheet.

### Principles

1. **Readable from two arm-lengths.** Body text never below `text-sm`; cooking mode starts at `text-3xl`. Contrast
   meets WCAG AA in both themes; cooking mode meets AAA.
2. **One loud thing per screen.** Wine marks the next action. Saffron only means "cooking now" (the live step, a
   running timer, the cook in progress). Tomato only means danger or "meat". Photos carry the rest of the colour.
3. **Under the thumb.** Navigation and the main action sit at the bottom on a phone. Touch targets at least 44px
   (`h-11`), primary buttons `h-14`. Sheets rise from the bottom; nothing important hides behind a top-corner icon.
4. **Mirror-safe.** Logical properties only (`ms-`/`me-`/`ps-`/`pe-`, `start-`/`end-`, `text-start`). Direction icons
   flip with `rtl:-scale-x-100`. Physical sides only for device geometry (safe areas).
5. **One code path.** Phone, tablet and desktop differ in `phone:` / `tablet:` / `roomy:` styles and in "hands" (a
   sheet on touch, a popover with a pointer), never in a second component.
6. **Say what happened, then what to do.** Empty and error states name the situation in one line and offer the one
   action that fixes it. No mascots, no apologies.

## 1. Navigation model

Five places, the same on every device. Two worlds of recipes: what people published for everyone (Discover) and
my own (My recipes). On a phone they are a bottom bar; on a tablet and desktop a side rail.

| Place | Hebrew | What is there |
|---|---|---|
| Discover (`/`) | גלו | Recipes people published for everyone: search, what the family cooks, browse with filters |
| My recipes (`/my-recipes`) | המתכונים שלי | My own recipes and drafts, my published ones apart; submissions and imports |
| Add (center button) | הוספה | A bottom sheet: paste a link, scan a photo, ask AI, write from scratch |
| Shopping (`/shopping`) | קניות | The shopping list grouped by aisle, with the count on the tab |
| Me (`/me`) | אני | Profile and stats, Request a feature first, then cook history, meal plan, people, and settings |

- **Top bar** shows the screen's own title and at most two actions. Notifications and cooking together live in the bar
  of every screen.
- **Back** is the system back (Android gesture or button) and a start-side arrow on pushed screens.
- **Recipe and cooking mode are pushed screens** that cover the bar. Cooking mode is full screen, keeps the screen
  on, and leaves only by its own close button or back.

## 2. Screen list

| Screen | Route | Notes |
|---|---|---|
| Discover | `/` | Title, search, what the family cooks, browse grid with filters. No week plan here (it lives under Me) |
| Recipe | `/recipes/:id` | Full-bleed photo, title in display type, facts row, servings stepper, ingredients and steps; sticky "Start cooking" |
| Cooking mode | dock over any screen | Full screen, one step at a time, step ingredients, timers, swipe |
| Add | `/recipes/new` (sheet on phone) | Four large choices; import, generate and blank form keep their routes |
| Edit | `/recipes/:id/edit`, `/recipes/new/blank` | Sections as cards, sticky save bar |
| My recipes | `/my-recipes` | Segments: recipes, submissions, jobs |
| Collection | `/collections` | Photo rows |
| Shopping | `/shopping` | Aisles, swipe to check, share, clear |
| Meal plan | `/meal-plan` | The week, Friday highlighted |
| Me | `/me` | Profile, stats, links, settings (language, theme, notifications, app version, sign out) |
| People, profile, leaderboard, following | `/people`, `/chef/:id`, `/leaderboard`, `/following` | Reached from Me |
| Cook history | `/cook-history` | Reached from Me |
| Sign-in | signed out | One calm centred column on every screen: language switch, the name, the sign-in. No empty block, no tagline |

## 3. Colour tokens

Each token is one set of RGB channels per theme (`--bg: 245 246 242` in `:root` for light, in
`[data-theme="dark"]` for dark; `@media print` forces light). `@theme inline` turns them into the `bg-`, `text-`,
`border-` colours. Outside Tailwind (an SVG stroke, a third-party theme), use `rgb(var(--wine))`. Use opacity
modifiers (`text-ink/60`, `bg-wine/15`) for quieter steps instead of new colours.

| Token | Role | Light | Dark |
|---|---|---|---|
| `bg` | App background, the page | `rgb(255 255 255)` | `rgb(20 18 16)` |
| `surface` | Quiet areas: chips, segmented controls, the continue-cooking card | `rgb(241 239 235)` | `rgb(33 30 27)` |
| `card` | Cards, sheets, inputs, menus: a step off the page | `rgb(248 246 243)` | `rgb(38 35 31)` |
| `ink` | Text and icons | `rgb(31 27 24)` | `rgb(242 238 233)` |
| `wine` | The accent as text and icons: links, focus, the active tab | `rgb(142 28 54)` | `rgb(229 138 158)` |
| `wine-fill` | The accent under text: primary buttons, the add button, badges (`bg-wine-fill`, shadcn `primary`) | `rgb(142 28 54)` | `rgb(168 44 76)` |
| `saffron` | Cooking now: live step, running timers, the cook in progress | `rgb(224 162 30)` | `rgb(242 184 62)` |
| `tomato` | Danger, errors, "meat" | `rgb(196 52 30)` | `rgb(255 128 104)` |
| `herb` | Success, done, "parve" | `rgb(36 118 72)` | `rgb(110 205 150)` |
| `tint` | Hairlines and overlays (`border-tint/10`, `bg-tint/5`) | `rgb(31 27 24)` | `rgb(255 255 255)` |

`on-wine` (on `wine-fill`) and `on-saffron` are the text colours on those fills. At night `wine` is light enough to
read as text on the charcoal, and `wine-fill` is deeper so a big button doesn't turn candy pink.

Text steps: `text-ink` (primary), `text-ink/70` (secondary), `text-ink/50` (hints, never for anything you must read).
Saffron is a fill, not a text colour: put `text-ink` on it in light and dark (`text-on-saffron`). Cooking mode uses the
dark set whatever the theme, for glare and distance.

## 4. Type

Two families, self-hosted (the Android app and a slow kitchen connection never wait on a font server):

- **Frank Ruhl Libre** (`font-display`), 500, 700 and 900: screen titles, recipe titles, the Home hero, cooking-mode
  steps. The classic Hebrew book serif, at normal width: it reads like a cookbook heading, never squashed. Only at
  `text-2xl` and up; never for buttons, labels or lists.
- **Assistant** (`font-sans`), variable 200 to 800: everything else. A calm Hebrew sans drawn for screens, with Latin
  at the same height, so a Hebrew title and an English ingredient sit together in one line. `tabular-nums` for
  timers and amounts.

Scale (Tailwind's, which is the token set; never `text-[13px]`):

| Step | Family | Use |
|---|---|---|
| `text-xs` | Assistant 600 | Badges, counters |
| `text-sm` | Assistant 400/600 | Labels, meta, secondary text, tab labels |
| `text-base` | Assistant 400 | Body, inputs, buttons (600) |
| `text-lg` | Assistant 400 | Ingredient and step lists |
| `text-xl` | Assistant 700 | Section titles, card titles |
| `text-2xl`, `text-3xl` | Frank Ruhl Libre 700 | Screen titles (`text-3xl`), the Home hero recipe |
| `text-4xl` | Frank Ruhl Libre 900 | Recipe title (`text-4xl` phone, `text-5xl` tablet) |
| `text-3xl` | Frank Ruhl Libre 500 | Cooking mode: the current step |
| `text-5xl` and up | Assistant 600 | Cooking mode timers |

Line height: `leading-relaxed` for steps and descriptions, `leading-tight` for display titles.

## 5. Space, radius, elevation, motion

- **Space:** Tailwind's 4px scale. Screen padding `px-5` phone, `px-8` tablet and roomy. Stack gaps `gap-2` (tight),
  `gap-4` (default), `gap-10` (sections). Sections breathe; cards do not nest in cards.
- **Safe areas:** edge-to-edge on Android. `pt-safe-top` under the status bar, `pb-safe-bottom` above the gesture bar,
  `pl-safe-left` / `pr-safe-right` in landscape.
- **Radius by size:** `rounded-full` chips, badges, buttons and round buttons; `rounded-xl` inputs; `rounded-2xl`
  photos (14 to 16px); `rounded-3xl` cards; `rounded-t-3xl` sheets. Full-bleed photos (Home hero, recipe) have none.
- **Elevation:** flat. Photos carry the colour; lists are rows on `bg` with hairlines, quiet blocks are `bg-surface`. Only floating layers
  (sheets, the bottom bar, toasts) get `shadow-lg`.
- **Motion:** `motion-safe:` only. 150 to 200ms for state a person caused (open, check, next step). Sheets slide up;
  pushed screens slide in from the end side. The one orchestrated moment is entering cooking mode. No looping
  animation except a running timer's ring.
- **Haptics (Android app):** a light tick on check and step change, a strong buzz when a timer ends.

## 6. Devices and variants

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

## 7. Empty, loading and error states

- **Empty:** one line saying what will be here, one button that fills it ("No saved recipes yet" + "Browse recipes").
- **Loading:** skeletons in the shape of the content; never a centred spinner on a whole screen.
- **Error:** what failed and the fix ("Couldn't load recipes. Check the connection" + "Try again"). Offline keeps the
  last data on screen with a quiet banner.

## 8. Components

`src/components/ui/` holds shadcn components on base-ui, restyled through these tokens and never forked. App pieces
(empty state, sheet-or-popover choice, segmented choice, skeletons, toaster with undo) live in `src/components/`. Each
has an entry in the dev catalogue route.

## 9. Checks

`pnpm check:tokens -- <files>` (also run by `pnpm smell` and `pnpm pr:open`) refuses in `apps/app/src` strings
(except `components/ui/`, shadcn's generated files, which the token variables restyle):

- hex, `rgb()` or `hsl()` colours (`bg-[#fff]`, `text-[rgb(...)]`)
- arbitrary sizes (`text-[13px]`, `w-[317px]`, `p-[7px]`), except safe-area and `calc()` with tokens
- physical direction utilities (`ml-`, `mr-`, `pl-`, `pr-`, `left-`, `right-`, `text-left`, `text-right`,
  `rounded-l-`, `rounded-r-`, `border-l-`, `border-r-`), except the safe-area ones


## 10. Android updates and signing

**Decision (2026-12-08): two update channels, never mixed.** Each install updates only through the channel it came
from, and the app never offers an update that Android would refuse.

Android replaces an app only with an APK signed by the same key. The app ships two ways, signed by two keys:

| Channel | Signed by | Installed by | Updates through |
|---|---|---|---|
| **Google Play** (AAB) | Google's Play App Signing key (`F0:52:B7:51…`), held by Google | `com.android.vending` | Play: the Update button opens Play's in-app update screen |
| **Release APK** (GitHub release) | the upload key (`8F:FD:AB:5C…`), held in CI | the package installer, adb, or the app itself | the next release APK, installed in place by the app |

Why not one key for both: Play re-signs every build with a key Google keeps, so a sideloaded APK can only match it
if Play builds that APK too (a universal APK through the Play Developer API, which needs a new Play service-account
credential in CI) or if Play App Signing used our own key (only possible for a new listing). Two channels need no new
credential and no Play console change.

How the app holds to it (`src/lib/appUpdateChannel.ts`, `AppUpdatePlugin.kt`):

- **Detect.** `source` reports the installer package and the SHA-256 of the installed signing certificate. Installed
  by Play: channel `play`. Signed with the upload key: channel `release-apk`. Anything else (a debug build, a
  Play-signed copy moved by hand): `none`, and no update is offered.
- **Play installs** ask Play (`playUpdateInfo`) whether it has a newer version, and Update starts Play's immediate
  update. They never see the GitHub APK.
- **Release-APK installs** compare with the latest GitHub release. Before asking Android to install, the app checks
  the downloaded APK is the same package signed by the same key as the installed app, and stops with
  `signature-mismatch` otherwise.
- **Apps from before the check** (1.2.0 and older) were only published as the release APK, so they stay on that
  channel.

Moving between channels is a reinstall: uninstall, then install from the other one (the app's data lives on the
server, so nothing is lost but the sign-in). Recipe links open in the app from both channels when
`public/.well-known/assetlinks.json` lists both certificates.
