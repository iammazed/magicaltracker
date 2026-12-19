# MagicalTracker — working agreements

## Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v57.0.0/ before writing any code.

SDK 57 / React Native 0.86 / React 19.2. Do not write Expo API code from memory — check the
versioned page for the specific module first.

---

## Design tokens

All color lives in `src/constants/theme.ts`. Nothing else defines a color.

**Read colors through `useTheme()`. Never write a color literal in a component.**

```tsx
// Yes
const theme = useTheme();
<View style={{ backgroundColor: theme.backgroundElement }} />
<ThemedText themeColor="textSecondary">…</ThemedText>

// No — invisible in one scheme, and invisible to the token screen
<View style={{ backgroundColor: '#FFFFFF' }} />
```

A literal that looks fine in light mode is the classic unreadable-in-dark-mode bug. It is also
invisible to `/theme`, so nobody catches it until a user does.

### Rules

1. **`Colors.light` and `Colors.dark` must have identical keys.** `ThemeColor` is the
   intersection of both — a key present in only one silently vanishes from the type and from
   autocomplete, with no error.
2. **Every new token gets added to `GROUPS` in `src/app/theme.tsx`.** Ungrouped tokens render in
   a warning block on that screen, so this is enforced visually rather than by convention alone.
3. **Never add a token without both values.** Dark is not an afterthought and not an inversion —
   pick a value that actually works on a dark ground.
4. **Check both schemes before calling UI done.** Open `/theme` (dev link on the home screen) and
   flip the phone via Control Center.
5. **`src/constants/theme.ts` is the source of truth; `web/app/globals.css` mirrors it.** Change
   a colour in both, then run `npm run check:tokens` — it fails on any mismatch. They have
   drifted once already, by a few percent lightness on two surfaces: invisible in isolation,
   annoying to reconcile later.

### What each group is for

| Group | Use for | Do not use for |
|---|---|---|
| `text` / `textSecondary` / `textFaint` | Copy hierarchy | Decoration |
| `background` / `backgroundElement` / `backgroundSelected` | Screen ground, cards, pressed rows | Text |
| `border` / `borderSoft` | Container edges / internal rules | Anything filled |
| `accent` / `accentPressed` / `onAccent` | Primary action FILLS, borders, icons | Text |
| `accentText` | Any teal that is a WORD | Fills, borders, icons |
| `gold` / `goldSurface` / `onGold` / `goldText` | **Achievement unlocks, premium, and the wordmark** | General emphasis |
| `success` / `warning` / `danger` | State and outcomes | Branding |
| `brandTeal` … `brandViolet` | Sequential/categorical things | Body text, semantic state |

**Text on a gold fill uses `onGold`, never `onAccent` and never a literal.**
Light-mode gold is dark (`#B07818`) and dark-mode gold is light (`#E5B45F`), so the ink has to
invert with the scheme. Three places had `#23133A` hardcoded, which was correct on dark-mode gold
and roughly 2.3:1 — unreadable — on light-mode gold. That is exactly the bug the no-literals rule
exists to prevent, and it shipped anyway because nobody opened those screens in light mode.

**`gold` is a fill, `goldText` is ink, and they are not interchangeable.**
Light-mode `gold` (`#B07818`) is 3.79:1 on white — fine behind a 9px uppercase badge or under a
button label, below the 4.5:1 that 14px body text needs. `goldText` is the darkened, saturated
variant for gold *text on a background*; in dark mode both are `#E5B45F`, which is already
8.06:1, so the distinction only bites in light mode and is therefore easy to miss. Visited dining
rows and stayed-at resort rows name themselves in `goldText`.

`goldText` has now been darkened **twice** (`#9A6A0F` → `#865B0D`), and the second time is the
instructive one. The first value was picked against a bare card and cleared 4.5:1 there. It is
never on a bare card: a visited row's name sits on that row's area wash, which took it to 3.9:1.
**Check a colour against the surface it actually lands on, not the surface the token is named
after.** It now holds 4.81:1 over the heaviest wash.

**`accent` is a fill and `accentText` is ink, for exactly the same reason.** This pair is newer
and covers the much more common case: 41 sites were setting type in `accent`. White on an
`accent` fill is 4.78:1 and was left alone; `accent` AS type is 3.94:1 on the ground, so every
one of those 41 now reads `accentText`. `accent` stays the ramp's first stop, so a primary
button, a row stripe and an EPCOT chip remain the same teal — the deeper one appears only where
the teal has to be read as a word. A lowercase `color:` is the giveaway; `tintColor`,
`borderColor` and `backgroundColor` all want the fill and all need 3:1, not 4.5:1.

**`gold` is load-bearing.** It marks reward. If it starts appearing as a general highlight, an
unlocked achievement stops feeling like anything. Guard it.

The wordmark is the one sanctioned exception: `Magical` is gold everywhere it appears. That is a
brand use, not a reward use, and it is a fixed lockup rather than something applied case by case
— so it does not erode the signal the way an ad-hoc gold highlight would.

**The brand ramp is ordered.** `BrandRamp` is exported as an ordered array — index into it for
anything sequential (park chips, achievement tiers, trip phases). Don't pick ramp colors ad hoc;
the order carries meaning.

**Semantic colors are deliberately outside the ramp.** A destructive confirm must never read as
the same violet as a premium badge.

**Text on a ramp fill uses `onAccent`, and the reason is measured.** The rule here used to say
"white only on the ramp", which is true of the LIGHT ramp and backwards for the dark one — the
dark values are lightened ~18%, so white on them lands at 2.5–3.9:1 and fails everywhere:

| | on white | on `#052322` |
|---|---|---|
| Light ramp | **4.8 – 13.3** | 1.2 – 3.5 |
| Dark ramp | 2.5 – 3.9 | **4.2 – 6.6** |

`onAccent` is white in light mode and `#052322` in dark, which is exactly the column that passes
in each — so use it for any text sitting on a ramp colour, never a white literal. `brandIndigo`
in dark mode is the thinnest at 4.21:1, so avoid long body copy on a ramp fill in either scheme.

On the SkyCard gradient the opposite holds: it is dark in *both* schemes, so white and gold
literals are correct there and `onAccent` would invert and vanish.

---

**Gold means finished, and it has to win the card it is on.** A completed challenge in the
passport was reported as "on dark mode it just changes to a different shade of blue/teal and can
be missed", which was accurate. The two loudest elements never moved on completion: the 5px spine
kept the area's brand colour, and the medal went to Platinum's own `#8FD6D2` — a pale teal. The
only things that did change were the fill, `#18272E` to `#2A2313` (two near-blacks), and a
hairline border. So `ChallengeCard` now overrides the stripe and the medal to `gold`, takes the
border to 2px, and swaps the tier tag for a filled COMPLETE pill.

Use `onGold` for ink on any gold fill, never the `#1B1205` the tier colours use. Light-mode gold
is itself dark (`#B07818`), so that ink lands around 2:1 and the mark all but disappears — the
reason `onGold` exists as a token in the first place.

**`textFaint` is for asides, not for content, and a tappable card must look tappable.** Both
halves of this come from one report — "when you click on the monorail bar crawl it still does not
show which bars" — about a screen that was already showing all ten of them.

The `ChallengeCard` printed every remaining name joined with commas: 221 characters for that
challenge, in `textFaint`. The information was complete and it read as a grey paragraph, so it
was not read at all. It now stops at three names and a count (`namePreview`) at
`textSecondary`, with the full checklist one tap away where there is room for it.

And the tap had no affordance — no chevron, no label, nothing separating a card that opens a
checklist from the static progress readouts stacked around it. Every card had been tappable since
the detail screen shipped and nothing said so, so the feature was reported missing twice by
people looking straight at the control that opens it. There is now a `See all 10 ›` row on the
card. When a feature is reported missing and the code is demonstrably correct, suspect the
affordance before suspecting delivery.

### Light mode is tinted paper, and the numbers were the argument

Reported as "it looks good, however it needs a lot more color, it has a lot of white", which was
measurable rather than a matter of taste. The old light scheme was a ground of `#F4F7F7` under
cards of pure `#FFFFFF`:

| | ground → card separation | ground chroma |
|---|---|---|
| light, before | **3.0 L\*** | **1.0** |
| dark | 8.8 L\* | 7.7 (card) |
| light, now | 6.1 L\* | 6.5 |

Two separate faults, and the first one explains the complaint better than the second. At 3.0 L\*
of separation **the cards did not read as cards** — ground and card were one white field with
hairlines on it, so "a lot of white" was the accurate description of a surface system that had
collapsed into a single surface. And at 1.0 chroma not one surface in the scheme carried any hue
at all, while dark mode's card is a visibly teal-navy `#18272E`. Only one of the two schemes ever
looked like this app, and it was not the one anybody had been checking.

**The fix was anchored to dark mode's numbers rather than to "warmer".** The ground is now
`#DBEDEA` — teal paper at hue 185, matching the brand rather than a grey that happens to be
green — and cards are `#F6FCFB`, a 98.5 L\* near-white, which keeps the contrast of white without
being white. `backgroundSelected` went deeper too (5.8 L\* below the ground): a pressed state on
tinted paper has to travel further than one on white before a thumb notices it.

**A surface change silently breaks colours that never moved.** Re-anchoring the ground put
`success` at 4.37:1 and `warning` at 4.27:1 — both had cleared 4.5:1 on the old ground, and
neither value had been touched. The paper under them moved. `borderSoft` landed at 1.03:1 on the
new ground, which is a hairline nobody can see, and the collapsed filter bar draws one straight
onto it. All three were adjusted. `textFaint` went the other way and ended up BETTER than before
(3.83:1 on a card against 3.32:1 on white), because it was re-anchored deliberately instead of
inherited.

So: **after changing any surface token, re-measure every ink token against it.** There is a
contrast harness in the scratchpad notes of the commit that did this; the cheap version is the
`/theme` screen in both schemes, which catches collapse but not a 4.37.

Two gaps are known and were left alone:

- **`onGold` on a `gold` fill is 3.82:1 in light mode and cannot be fixed from the ink side.**
  White is 3.82:1 and dark mode's violet ink is 4.23:1 on the same gold, because light-mode gold
  sits mid-range. The way out is to move `gold`, which is a brand colour, mirrored to the
  website, carrying "earned". Not something to change while fixing something else. The affected
  text is a tick and two 9pt badges. The comment in `theme.ts` claimed 4.75:1 for years; it was
  wrong, and it is now corrected in place.
- **Dark `borderSoft` is 1.07:1 on the dark card.** Pre-existing, in the scheme nobody has
  complained about.

### Colour has to be there before the user has done anything

The second half of the same report, and the more interesting half. Almost every colour in the app
was gated on state: the area wash appeared on *visited* rows, gold appeared on *earned* stamps,
the ramp appeared in *progress* fills. A new user has no state, so a new user saw grey.

**Washes are no longer gated.** Every dining row and every resort row carries its park or tier
colour at `opacity: 0.05`, with `0.10` for a visited one — so a list reads as EPCOT-teal and
Magic-Kingdom-blue from the first launch, and the visited rows keep the same margin over their
neighbours they had over a bare card. The comment this replaced said 366 tinted rows would be a
wall; what gating it actually produced was a wall of white, and a long list of restaurants is
most of what the app shows anybody on day one. `venue-row.tsx` and `resorts.tsx` must stay in
step on this — they diverged once before and it took a while to notice.

**Section headings are teal.** `Section` is on nearly every screen, two or three times, so one
token there puts the brand on Stats, a trip, Settings, a venue and a resort at once. A heading is
also the right thing to colour: the colour then says "heading" alongside the capitals and the
tracking rather than instead of them.

**A detail screen echoes the row that opened it.** `venue/[id]` and `resort/[id]` now head their
title block with the same 5pt stripe and 10% wash the list row had. The list was the only place
in the app that said in COLOUR which park a restaurant belongs to, so tapping one dropped that
colour and landed on a white page of facts.

A filled chip in the area's tone was the first attempt at that and was dropped: a fill needs
`onAccent` ink, which is 4.21:1 on dark-mode indigo. **A wash takes no ink of its own**, so the
heading keeps the 13:1 it already had, in both schemes. Prefer a wash to a fill when the thing
being coloured already contains type.

## Brand

The wordmark is a three-part lockup:

| Part | Face | Size |
|---|---|---|
| `M` | Berkshire Swash | 1.6x |
| `agical` | Pacifico | 1.111x |
| `Tracker` | Figtree semibold | base |

It is defined once in `web/components/wordmark.tsx` and used everywhere it
appears — never hand-roll it, or the header and footer drift apart.

The **1.111 is measured, not eyeballed**. At an equal font-size Pacifico's
lowercase `a` and `c` render 95 units tall against Figtree's 106 and 105, so
matching font-sizes leaves the script visibly short. Scaling by 1.111 lines the
bowls up to within a pixel. The `l` and the ascenders still overshoot, which is
correct for a script.

If either face is ever swapped, **re-measure** rather than reusing the number.
Sizes are written in `em` off the wrapper so the ratios stay readable.

The lockup exists twice — `web/components/wordmark.tsx` and
`src/components/wordmark.tsx` — because React Native has no `em` unit, so the
ratios are multiplied against a base size instead of inherited. **They are the
same mark: change a ratio in one and you must change it in the other.**

The app loads all three faces at runtime with `useFonts`, not through the
`expo-font` config plugin. The plugin needs a prebuild, so plugin-bundled fonts
are simply absent in Expo Go and the wordmark silently falls back to the system
face. **Figtree is bundled into the app for `Tracker` alone** — the 1.111 is
measured against Figtree's letterforms, so substituting SF Pro there breaks the
alignment the number exists to fix.

The **app icon, favicon and splash are the Berkshire Swash `M` alone**, in gold
on the twilight gradient — the same initial that opens the wordmark, so the
browser tab, the home screen and the logo are visibly one mark. Regenerate them
with `scripts/` tooling rather than editing the PNGs by hand.

Pacifico and Berkshire Swash are for the wordmark only. Neither is a UI font,
and neither may appear in body copy, headings, or buttons.

**Never use a face that reads as the Disney script.** Waltograph and its
lookalikes are off the table entirely, and so is anything spiky, angular and
signature-like with a looping capital. Pacifico was chosen partly because its
roundness is the clearest possible signal of distance from that mark. The same
rule covers artwork: no Mickey silhouettes, no castle shapes, no character art,
no Disney logos — in the app, on the site, or in App Store screenshots.

The non-affiliation disclaimer appears in the app's About screen, the App Store
description, and the site footer. It is not optional.

### The splash is two splashes, and the second one was Expo's for a year

iOS draws the `expo-splash-screen` image from `app.json` — the gold `M` on `#00807E` — before a
line of JavaScript runs, and keeps drawing it until something calls `SplashScreen.hideAsync()`.
`AnimatedSplashOverlay` in `src/components/animated-icon.tsx` is what takes over at that moment.

**That file was the Expo starter's, untouched from the initial commit until 2026-11-17.** It
painted the whole screen Expo blue, `#208AEF`, with `expo-logo.png` in the middle, on top of our
own teal splash, on every single launch. Nobody reads a 600ms flash as a bug — it looks like the
app blinking — which is exactly why it survived six builds and a round of TestFlight. If you are
ever auditing what the app looks like in its first second, open the file rather than the config:
the config was always right.

It now draws **the same gradient with the mark at the same share of the screen**, so the handover
from native to JS changes nothing on screen, and then fades the tagline up underneath it:

> Every meal, every stay, every memory

No full stop, for the same reason a caption under a heading takes none. It is set in the system
face, never a brand face — Pacifico and Berkshire Swash are for the wordmark, and the brand faces
are loaded at runtime by `BrandFontsProvider`, so at splash time they may not exist yet and the
line would silently render in a substitute at the wrong width.

**The gradient is in the native image, and getting there took two goes.** Reported on 2026-11-25:
the splash was flat teal where the icon it continues is the gold `M` on the twilight gradient. The
first attempt faded `SkyGradient` up over the teal once JS took over, because `app.json` can
express one flat colour and that was all an over-the-air update could reach. It was reported again
three days later as the app changing colour a second after launch — which is precisely what it
was. **A compromise that reads as a bug is not a compromise.** The gradient now lives in the
native launch image and there is nothing left to fade.

`assets/images/splash-ios.png` is generated by **`scripts/build-ios-splash.py`**, stdlib Python,
no Pillow and no sharp. It reads the mark and parses `SkyGradient` out of `theme.ts` rather than
carrying its own copy of the stops, so the launch image cannot drift from the theme. Regenerate it
by running the script; do not edit the PNG.

**Three facts about its geometry, and all three are load-bearing.**

1. **The canvas is square and the ramp is VERTICAL**, where `SkyCard`'s is diagonal. The app is
   `portrait` with `supportsTablet: false`, so `scaleAspectFill` always scales a square canvas to
   match the screen's HEIGHT and crops the sides. A vertical ramp survives horizontal cropping
   untouched and maps 1:1 onto the screen, so `expo-linear-gradient` can reproduce it exactly from
   the same stops. A diagonal ramp would be squeezed by however much got cropped, differently on
   every device, and the overlay would land a visibly different gradient on top of the native one.
   **If this app ever allows landscape or tablets, that reasoning inverts** — aspect fill would
   match width instead and crop the ramp itself — and the splash has to be reworked, not tweaked.
2. **The mark is pasted at its source 512px, unresampled**, in the middle of a 2868px canvas.
   2868 is the pixel height of the tallest iPhone screen as of writing, so nothing is upscaled.
3. **`MARK_FRACTION` is a ratio, not a size.** Under height-matched aspect fill the mark's share
   of the canvas height is also its share of the SCREEN height, on every device and at every pixel
   density, so the overlay sizes the mark as `useWindowDimensions().height * 512 / 2868` and lands
   on the same number the native image did. This replaced `imageWidth: 160`, which was a fixed
   point size: the mark is now about 166pt on a 16 Pro Max and 119pt on an SE, where it used to be
   160pt on both. Proportional is the better behaviour and it is also the only one that can be
   matched from JS.

**What must agree, and nothing checks any of it.** `BASE` against `ios.backgroundColor`;
`MARK_FRACTION` against the script's `MARK` and `CANVAS` (run the script — it prints the pair);
the overlay's `require` against the ROOT `image`, which is still the bare mark because the overlay
composites its own; and the stops, which agree by construction because the script parses them.

**Android is now the odd one out and has no build.** The root `backgroundColor` stays `#00807E`
and the root `image` stays the centred mark, which is what Android still gets — the `ios` block
overrides both. When the Android build happens, give it a full-bleed drawable of its own
(`android.image` plus the `mdpi`…`xxxhdpi` keys) rather than branching the overlay component on
`Platform`: the end state is both platforms gradient, and the component is already written for
that.

White text stays white on it, which is `SkyGradient`'s own rule and is also the measurement: 4.78:1
on the old teal, with nothing to spare, against 7.78:1 and 17.13:1 at the two ends of the gradient.

**This change moved the fingerprint, from `b5bdd34b697f…` to `6e9bd462380c…`,** because it touches
`app.json` and adds an `expoConfigExternalFile`. **Build 9 carries it** — see the ledger under
Builds — so the gradient reaches a tester when they install that binary and not before. Build 8
and everything earlier are frozen on the JS they have; see the orphaning section below, which is
not a theoretical warning in this repo.

The migration gate that normally applies to a build did not bite here: `challenge_marks` and
`0010` were both already live in Postgres, confirmed with `npm run db:check` and a read of
`information_schema` before building rather than assumed from the journal file.

The flat colours are literals, which is sanctioned here for the same reason as the share card and
the map pins: this surface is fixed in both schemes, because the PNG it continues cannot know the
scheme, and a scheme-dependent token would invert and leave a gold mark on white. `SkyGradient` is
not an exception to that — it is a shared constant rather than a resolved token, and `theme.ts`
pins it as dark in both themes on purpose. Anything else here stays a literal.

**Both render passes are load-bearing.** `hideAsync` is called from `onLayout`, after this view
has actually been laid out, because calling it earlier leaves a frame between the native splash
going and this one arriving — and that frame is a white flash. The first pass draws the mark and
hides the native splash; the second replays it as an animation. The tagline is rendered only in
the second, so it fades rather than pops.

`pointerEvents="none"` is not decoration. The overlay is `absoluteFill` at `zIndex: 1000` and
outlives its own fade by a few hundred milliseconds, so without it the first tap of the session
lands on nothing. The starter had this bug too.

`DURATION` is the only dial worth turning, and the percentages in `splashKeyframe` scale with it.
What matters is not the total but the gap between the tagline finishing its own 450ms fade-in and
the overlay starting to clear, because that gap is the only stretch where the line can be read. At
the first numbers — 1100ms with the hold at 64% — it was 254ms, reported on 2026-11-24 as going
away too quickly. It is 2000ms and 80% now: the line stands still for a little over a second and
the clear still takes 400ms. Shorten `DURATION` again and move the hold percentage with it, or the
readable window is the thing that goes.

### A caption under a heading takes no full stop

The `caption` prop on `Section` and `PassportPage` is a label, not prose — one line sitting
directly under a title, read as part of the heading rather than as a sentence. All four of them
ended in a full stop and it was reported as unnecessary, which it is: the mark is there to
separate sentences and there is no second sentence coming.

This does NOT extend to `Challenge.blurb`, which is body copy on the challenge screen and is
often two sentences. "Be at Walt Disney World in every month of the year. Not in one year —
ever" without the final stop reads as truncated rather than as a caption. The dividing line is
whether the text is a label or a paragraph, not where it appears.

### Do not spend a UI string explaining the reasoning behind the UI

Eight copy fixes on 2026-11-16, and seven of them were the same fault: a string that had been
written to justify a decision rather than to tell somebody what to do. The worst was the manual
challenge footer, forty words of why the app cannot observe a firework display, printed above a
list of rows that each already carried a tappable circle. It is now `manualHint()` in
`challenge/[id].tsx` — "Tap a row to mark it done; tap it again to undo."

**The reasoning belongs in a comment, and most of it was already in one.** `use-passport.ts`
carries several hundred words on exactly why these six challenges cannot be derived from the log;
none of that needed to reach the screen, and putting it there pushed the checkboxes it was
describing below the fold. Same shape in three blurbs — "Tick off whatever you have ridden",
"Tick off the ones you have walked" — which repeated the instruction that sits two lines beneath
them, and in the Stats partner-hotel note, which spent a line on the distinction between a hotel
being *tracked* and *counted* under a bar already labelled "Disney-owned resorts stayed at".

**A hint keyed by id beats one string for six screens.** `MANUAL_HINT` overrides the default for
All Year Round alone, because a month is not a row you went to — "tap a row" omits the only fact
that makes the tick mean anything. One override, not six.

### A count reads verb-first

`SkyHeader`'s progress bar said "48 of 392 eaten at", which is the right words in an order
nobody speaks. It takes `prefix` and `label` now: `prefix` leads the count and `label` trails
it. The distinction is not stylistic — "Eaten at 48 of 392" and "Stayed at 12 of 35" are verbs
and lead naturally, while "on this trip" is a qualifier and cannot move without becoming worse
than what it replaced. Both at once is the filtered case, "Eaten at 12 of 48 shown"; what cannot
happen is a qualifier leading.

The whole sentence is held to `numberOfLines={1}`. The identity block's height is measured ONCE,
so a label that wrapped would be clipped by the collapse animation for the rest of the session —
and the label is now a sentence the filters can lengthen. Truncation is the safe failure.

`progressText` is shared because the collapsed and expanded headers phrased the same number two
different ways once. The headers themselves are no longer two copies: the block is built into one
`identity` element and rendered inside whichever wrapper is in play, since only one of them is
ever mounted. `CatalogMap` no longer prints a count at all.

---

## Spacing and radius

Use the `Spacing` and `Radius` scales from `src/constants/theme.ts`. No magic numbers.

Sibling groups get laid out with flex `gap`, not per-element margins.

---

## Project layout

| Path | Holds |
|---|---|
| `src/app/` | Routes (Expo Router, file-based). `typedRoutes` is on — hrefs are typechecked. |
| `src/components/` | Shared components. `.web.tsx` siblings override for web. |
| `src/constants/` | Design tokens and app-wide constants |
| `src/hooks/` | Shared hooks |
| `data/` | Source-of-truth CSVs for the venue/resort catalog |
| `docs/` | Planning docs |

### Expo CLI reaches into web/

Running `npx expo install` or similar from the repo root can rewrite
`web/tsconfig.json` — it finds the file, assumes it belongs to an Expo project, adds
`"extends": "expo/tsconfig.base"`, and reformats the JSON.

**That change is always wrong.** `web/` is Next.js and must not inherit Expo's compiler
settings. It does not break the build, which is exactly why it is easy to commit by accident.

If `git status` shows `web/tsconfig.json` modified after an expo command you did not aim at the
website, just `git checkout -- web/tsconfig.json`.

### Routing

```
src/app/
├── _layout.tsx        root Stack — declare anything that opens OVER the tabs here
├── (tabs)/
│   ├── _layout.tsx    renders <AppTabs />
│   ├── index.tsx      → /index
│   └── explore.tsx    → /explore
└── theme.tsx          → /theme  (modal, dev tool)
```

**`NativeTabs` cannot push screens.** It is a tab bar, not a stack. A route that is not a
declared `NativeTabs.Trigger` and not on the root Stack is unreachable — `<Link>` to it silently
does nothing, with no error. This cost an afternoon once already.

So: **tab destinations** go in `(tabs)/` with a matching trigger in
`src/components/app-tabs.tsx`. **Everything else** — venue detail, log-visit sheet, paywall,
`/theme` — is a sibling in `src/app/` AND a `<Stack.Screen>` in the root `_layout.tsx`. Both,
not either.

`typedRoutes` is on, so hrefs are typechecked against `.expo/types/router.d.ts`.

**That file is generated by `expo start`, and the home route's canonical path has changed more
than once** — it was `/index` while `(tabs)` was the only group, and is `/` now that sibling
routes exist. Never guess it. When a valid-looking href fails to typecheck, read the union in
the generated file.

Deleting `.expo/types` makes `tsc` pass by removing enforcement entirely, so a green typecheck
right after a clean means nothing until the dev server has run once.

Prefer the object form for anything with params — `router.push({ pathname: '/venue/[id]',
params: { id } })` — which survives these regenerations and avoids hand-encoding query strings.

### Pushing to a tab route mounts a SECOND copy of the tab navigator

`router.push({ pathname: '/dining', params: { addToTrip } })` from a screen stacked over the
tabs does not switch the existing tab. Traced through `getNavigationAction.js`:
`findDivergentState` compares the target against the root stack's *focused* route, which is the
pushed screen, so divergence is detected at the root; `navigationState.type === 'stack'` leaves
the action as `PUSH`; and `singular` comes from `options.dangerouslySingular`, which `push` never
sets. So the root stack becomes `[(tabs), trip/[id], (tabs)]` — a whole second tab navigator,
with all five screens remounted.

It is contained rather than harmful: the original tab keeps its own params and `back()` destroys
the copy. But a route param outlives a tab change, so inside that copy you can leave Dining, come
back, and still be in add-to-trip mode with no explanation and no back button — tab screens run
under `headerShown: false`.

**A mode held in a route param must be abandoned in REACT STATE, never by clearing the param.**
`router.setParams` mutates the navigation state, mutating navigation state emits a `state`
event, and the handler for that event was the thing calling `setParams` — an infinite loop that
surfaced as "Maximum update depth exceeded" pointing at `app-tabs.tsx`, which is only where the
re-render storm landed. Recording it in component state cannot emit a navigation event, so the
handler cannot re-enter itself, and once the flag is set the effect tears its own listener down.

The listener still has to watch the TAB NAVIGATOR's focused route, not the screen's own focus. Pushing the filter
sheet blurs the screen without changing which tab is selected, so a focus-based check would drop
you out of the task every time you opened filters. Compare against `useRoute().name` rather than a
hardcoded route name, and do not capture it at mount — a tab navigator can mount a screen while a
different tab is focused.

The real fix is for a task not to live in a tab at all. See the note in the add-to-trip flow.

**Leaving the task navigates to an explicit destination, never `back()`.** A tester reported
"once you add a restaurant it takes you back to the main screen — I'd rather it take me back to
my trip itinerary, so I can keep adding restaurants." The end of this task is the trip it was
adding to, and that has to be stated rather than inferred from a stack a tab push left untidy.
`router.dismissTo({ pathname: '/trip/[id]', params: { id } })` pops back to the trip when it is
still in the stack and replaces the current screen with it when it is not, so it lands there
either way.

**The abandonment listener must not arm before the screen has been focused once.** While that
second tab navigator settles, its focused route can briefly be the group's default tab — which
the listener reads as "walked away", cancelling the task before the screen has ever been seen
and leaving the user on the main screen with no sign of the trip they just asked to add places
to. Gate it on `useIsFocused` having been true at least once. Keep that flag in a SINGLE effect
depending on both the focus and the trip id: split into "true when focused" and "false for a new
task", the two race in declaration order, and on mount the reset lands second and leaves the
flag false on a screen that is already focused.

### The back button needs `headerBackButtonDisplayMode: 'minimal'`

iOS labels the back button with the PREVIOUS screen's title. The previous screen is always the
tab group, which has no title, so navigation fell back to the route name and every detail screen
showed **"‹ (tabs)"**. Giving `(tabs)` a title does not fix it either: one title has to serve
five tabs, so opening a restaurant from Dining would read "‹ Home". A bare chevron is correct and
is what Apple itself falls back to when a label will not fit. It is set once in the root Stack's
`screenOptions`.

### Re-tapping a tab scrolls it to the top, and it is wired in JS

`src/hooks/use-scroll-to-top.ts`, used by Home.

`NativeTabs` already passes `scrollToTop: !disableScrollToTop` to UIKit and that prop defaults to
true, so in principle this is free. **In practice the native side has to FIND the scroll view**,
and it does that by looking for the first one inside the screen — the same heuristic
`disableAutomaticContentInsets` exists to work around two sections up, where it was picking the
horizontal filter strip on Dining and Resorts instead of the list underneath. A screen with a
nested horizontal `ScrollView` is exactly the shape it gets wrong, and Home has one.

So the behaviour hangs off a ref the screen names explicitly. If the native side is already doing
it the two agree — both scroll to offset zero — and if it is not, this is what makes it work. The
outcome ruled out is the one before it, where whether it happened depended on the order of scroll
views in a tree nobody was thinking about.

**`navigation.isFocused()` inside the listener is the whole trick.** `tabPress` fires on the
target tab's own navigation object whenever its button is tapped, INCLUDING when arriving from
another tab, and focus has not moved yet at that point. So true means the tab was already in
front of you and the tap was a second one. Without the guard, switching from Dining to Home would
scroll Home to the top and throw away where somebody had been reading.

`'tabPress'` is cast to `never` because the native tabs navigator emits it but it is absent from
the base navigation prop's event union. Cast the event NAME and the listener, never `navigation`
itself — casting the object would drop the typing on every other method on it.

**This is unverified on a device.** It typechecks and the logic is the standard React Navigation
recipe, but whether `tabPress` reaches JS on a re-tap of the ALREADY-selected native tab is a
UIKit behaviour that cannot be tested from Windows. If it turns out not to fire, the native
`scrollToTop` is still in play and the JS is simply inert — the feature degrades to what it was,
not to broken.

### The tab bar sizes itself unless told not to

`minimizeBehavior` defaults to `automatic`, which on iOS 26 shrinks the tab bar to a pill on
scroll-down and expands it on scroll-up. **Scroll position is per-tab**, so switching from a
scrolled list to an unscrolled screen lands you on a tab bar of a different height — which reads
as the tabs being inconsistently sized rather than as a scroll effect. `minimizeBehavior="never"`
pins it.

Give `labelStyle` an explicit `fontSize` and `fontWeight` for **both** `default` and `selected`,
differing only in colour. Leave them unset and the platform may pick a different face for the
selected item, so that label — and anything drawn around it — measures differently from its
neighbours.

**Bottom spacing comes from `useBottomInset()`, never a constant.** A hardcoded
`BottomTabInset = 50` lived in `theme.ts` and was wrong: on iOS the tab bar occupies its own
~49pt PLUS the bottom safe area, which is 34pt on a notched iPhone, 0 on an SE, and different
again on Android. Scroll padding survived the error by accident because it added `Spacing.five`
on top and landed near the right number; the fixed "Done" footer on the add-to-trip screen had no
such slack and sat **two thirds behind the tab bar**, where it could not be scrolled into view
because a fixed footer does not scroll. Anything positioned against the bottom of a tab screen —
a footer, an absolutely-positioned card, scroll padding — reads the hook.

**A screen in a temporary mode needs two ways out.** The tab screens run under
`headerShown: false`, so there is no navigation bar and no back button; when the add-to-trip
footer was unreachable, there was no other exit at all. `SkyHeader` takes an optional top-right
`action` for exactly this.

**`disableAutomaticContentInsets` belongs on every Trigger.** iOS applies its automatic inset and
its scroll-edge appearance to the FIRST scroll view in each screen — and on Dining and Resorts
that is the horizontal filter-chip strip, not the list under it. So the bar tracked a strip that
never scrolls vertically on two tabs and the real content on the other two, which is why it moved
differently depending on which tab you landed on. Every screen pads its own bottom by
`useBottomInset()` already, so taking the automatic behaviour away costs nothing. It is a
per-Trigger prop; setting it on `NativeTabs` does not typecheck.

Several NativeTabs props are silently inert on the platform you are probably testing:
`indicatorColor`, `rippleColor`, `disableIndicator` and `labelVisibilityMode` are **Android/web
only**, and on iOS `backgroundColor`, `blurEffect` and `shadowColor` apply to **iOS 18 and
earlier only** — iOS 26 draws liquid glass and ignores them. Check `@platform` in
`node_modules/expo-router/build/native-tabs/types.d.ts` before assuming a prop does anything.

Not every SF Symbol has a `.fill` twin. `fork.knife` and `rosette` do not, so a tab using one
cannot thicken on selection while its neighbours do. Prefer a glyph that fills — `medal` /
`medal.fill` over `rosette` — unless the non-filling one is clearly the better symbol.

---

## App data layer

**Every read of catalog data goes through a hook in `src/hooks/`.** `src/lib/supabase.ts` has
exactly one importer — `use-catalog.tsx` — and nothing else may import it.

That indirection paid for itself: `useVenues()` fetched from Supabase, and swapping it to a read
from on-device SQLite touched one file instead of every screen.

**The catalog is local-first, in three layers.** `src/data/catalog.json` ships inside the JS
bundle, `onInit` seeds SQLite from it before the first render, and a background fetch from
Supabase overwrites those rows at most once a day. So a cold install in a dead zone has all 394
venues, and a venue that closes between App Store releases can still be corrected without
shipping a build.

The bundle version is a **content hash of the CSVs**, which is the floor. A new app release
carries a new bundle, re-seeds, and discards whatever the last remote fetch left — correct,
because the bundle is generated from the same CSVs the database is imported from. Regenerate it
with `npm run data:bundle`; `prestart` and `eas-build-post-install` both run it, so a CSV edit
cannot reach a build unseen.

**Every catalog read is scoped to `ACTIVE_DESTINATION`.** `destination_id` has been on these
rows since the first migration precisely so Disneyland can land inside this app, and the
on-device catalog dropped it for a while — meaning both coasts would have shown in one list and
the passport would have demanded you eat at Blue Bayou to finish Walt Disney World. It now runs
the whole path: CSV, bundle, SQLite, the remote refresh columns, and the filters in `useVenues`,
`useResorts` and `useAreas`. Adding a destination is a data import plus a picker, not a change
to every screen.

**The catalog tables are NOT on the migration ladder, and putting them there is what broke
them.** Adding `destination_id` shipped green — typecheck, the seed test, `expo export`, all
fine — and then killed `onInit` on every device that already had the app:

```
SQLiteErrorException: table catalog_venues has no column named destination_id
```

Two mistakes compounded. `CATALOG_DDL` ran in a single `version < 4` ladder step, so a device
already at 5 never looked at it again; and `CREATE TABLE IF NOT EXISTS` is **a no-op on a table
that already exists**, including one whose DDL has since grown a column — so even re-running it
would have changed nothing. A fresh install got the new column, everybody else got a black screen
before the first render.

`syncCatalogSchema` owns them instead. It compares a **fingerprint of the DDL text**, and when it
differs it drops all five `catalog_` tables and rebuilds them. Dropping is safe here and nowhere
else: they are a disposable replica of data that ships in the app bundle, and losing them costs
one re-seed, which fires automatically because `bundle_version` lives in the dropped
`catalog_meta`. Visits, stays and trips are different tables and are never touched.

A fingerprint rather than a version number precisely because the bug *was* somebody changing the
schema and not bumping anything. A number you must remember to bump is a number you will forget.

**Only `catalog_meta` is created before the fingerprint is read — never the full DDL.** Running
`CATALOG_DDL` against a stale database throws, because `CREATE INDEX … ON catalog_venues
(destination_id)` is not a no-op when the table lacks that column. The one statement that looks
like a safe way to ensure the tables exist is the one that fails first, on exactly the devices
being repaired. That was a real bug in the first version of the fix, caught by the test below
rather than by a device.

**`npm run check:catalog` is the guard, and it tests the UPGRADE path.** The seed test built a
fresh in-memory database, where `IF NOT EXISTS` always yields the current schema — which is why
it passed throughout. A fresh install and an upgrade are different code paths, and the one your
users run is not the one that is easy to test. The check starts from the old schema, asserts the
reported crash reproduces, upgrades, and then asserts the user's visits survived.

**A failed background refresh is not a load error.** In a local-first app those are different
conditions, and conflating them is what put a full-page "Could not load resorts" over 35 resorts
the app was already holding — and, through `useResort`, over every resort detail screen too. The
hooks now surface `refreshError` only when `data.length === 0`, so a screen that forgets the
check cannot reintroduce it: there is no error to hand it. Screens report "nothing to show";
`useCatalog()` reports staleness, and Settings is where that belongs.

**A successful refresh that returns zero rows is treated as an error, not as an instruction.**
An empty result means something broke upstream — an RLS policy, a bad filter — and wiping every
restaurant off someone's device in response to it would turn a server mistake into a dead app.

`process.env.EXPO_PUBLIC_*` must be written as **static dot notation**. Metro substitutes these
at build time by matching the literal text, so `process.env['EXPO_PUBLIC_…']` or destructuring
silently yields `undefined`. Editing `.env` also needs a full app reload, not just a refresh.

**Visits live in on-device SQLite first** (`src/lib/local-db.ts`), and sync to Supabase once
accounts exist. Guest mode is not a shortcut: forcing signup before anyone can log anything is
the biggest install-to-active killer, and a write that needs the network fails in exactly the
dead zones where people want to log a meal. Every row carries `synced_at`, null until it reaches
the server, so sync is "send everything where synced_at is null" rather than a guess.

**`useVisits` is a provider, not a plain hook.** Each `useState` call creates its own state, so a
per-screen hook means the log-visit modal saves, refreshes its private copy, and every screen
behind it keeps showing stale data. One store, every screen subscribed.

**Never render a stored value directly.** The catalog stores lowercase, kebab-case,
pipe-separated values because filters and the achievement engine need them that way — `mexico`,
`american|seafood`, `galaxys-edge`. Everything display-facing goes through `src/lib/labels.ts`
(`titleCase`, `formatCuisine`, `formatList`, `formatSubArea`), so a fix lands once instead of in
every screen that happens to show the field. Pipes become commas; pipes are storage, not UI.

**Every name search folds both sides through `src/lib/search.ts`, and a raw `includes` is a
bug.** Each of the four searches in the app was
`haystack.toLowerCase().includes(query.toLowerCase())`, so one punctuation mark in a name made
that name unfindable by anybody typing it the obvious way. Typing `gastons` did not find
**Gaston's Tavern**. `disneys grand floridian` found nothing at all, because **31 of the 35 resort
names begin with "Disney's"** — and that search is the trip planner's resort picker, which is how
a trip gets a hotel. Sixty-three venue names carry an apostrophe.

An accent is worse, because it fails from the first character and cannot be typed around:
`Cítricos` was reachable only through its keywords, never by typing its name on a US keyboard.

`foldForSearch` lowercases, folds Latin-1 accents to their base letter, and drops everything that
is not a letter or a digit — **spaces included**. Dropping spaces too is the part worth
understanding: keeping them fixes the apostrophe and breaks the hyphen, since `All-Star` has to
fold to either `allstar` or `all star` and whichever is chosen, somebody typing the other gets
nothing. Removing both makes the two spellings the same string. The cost is that a query can match
across a word boundary it never spanned, which is how `royal table` finds Cinderella's Royal
Table. Across 429 names that trade is obviously worth taking: a false positive in a list is
recoverable and a venue nobody can find is not.

It uses a fold TABLE rather than `normalize('NFD')` plus `\p{M}`, because that one-liner needs
full `String.prototype.normalize` and Unicode property escapes, neither of which Hermes
guarantees across the versions this app runs on. An unmapped character survives as itself and is
then dropped by the alphanumeric filter, so a surprise degrades to "ignored" rather than throwing.

Verified headlessly against the built catalog with `npx tsx`: **all 429 names are findable when
typed plainly**, plus thirteen hand cases including `allstar`, `royal table`, `citricos` and a
punctuation-only query folding to the empty string. Pure and in `lib/` for `calendar.ts`'s reason
— importing it must not pull React Native in.

### The apostrophe pass, 2026-12-01

Thirty-five names were missing an apostrophe and `Cítricos` was missing its accent. All of them
were read off **disneyworld.com**, per the rule above this one: the page heading where the fetch
returned it, the browser title where the body came back truncated. Every one of the 35 is now
spelled as Disney spells it.

**Two were checked and deliberately not changed** — Disney prints `Siestas Cantina` and
`Stargazers Bar` with no apostrophe, and both were on the candidate list. That is the whole
argument for reading the page: a model's instinct adds an apostrophe to anything ending in s, and
would have introduced two errors while fixing thirty-five.

**The apostrophe is the straight one, U+0027.** All 63 names in the column that carry one use it
and none uses U+2019; a mixed column sorts and searches two ways. Disney's own pages are
inconsistent about it, so this is the catalog's convention rather than theirs.

**The detector had a hole worth remembering: it skipped any name that already contained an
apostrophe.** `Chef's Table at Victoria and Alberts` has one apostrophe and needs two, and the
first scan could not see it. A rule written as "find the names with none" cannot find the names
with some.

Those conventions were deferred for a decision of their own and then settled as one sweep — see
the full audit below, which is the entry to read before touching a name again.

### The name audit, and why it had to read raw bytes

Every name Disney publishes a page for was checked on 2026-12-01: **300 of the 394 rows, and 86
disagreed.** The fixes are in `4385ac6`. What is worth preserving is the method, because the
first method was not good enough and it would have introduced errors.

**A fetch tool renders a page through a model, so it cannot audit a glyph.** Three separate
WebFetch runs each volunteered the same caveat: they could not vouch for straight versus curly
apostrophes, precomposed versus combining accents, en dash versus hyphen, or `®`. Those
characters ARE the audit. And the tool was demonstrably wrong at least once — it reported an en
dash in `Topolino's Terrace – Flavors of the Riviera` where the raw `<h1>` has a plain hyphen, so
trusting it would have "fixed" a row that was already right.

So the audit is `curl --compressed`, a regex over the `<h1>`, and a comparison of code points.
`scripts/` holds no copy of it because it is a one-off, but the shape is worth repeating: raw
bytes, Disney's own heading, 0.35s between requests, resumable TSV. **When the thing being
checked IS the encoding, no renderer can stand between you and the bytes.**

**Disney has no global rule for the ampersand and this catalog was wrong in both directions.**
`Ale & Compass`, `Beaches & Cream`, `Hollywood & Vine`, `Block & Hans`, `Kusafiri Coffee Shop &
Bakery`, `Yak & Yeti` — and `Three Bridges Bar and Grill`, `The Turf Club Bar and Grill`, `Cape
Town Lounge and Wine Bar`, `Pecos Bill Tall Tale Inn and Cafe`. It is per venue. Do not "tidy"
one of these toward the other; read its page.

**Five things are deliberately NOT copied from Disney's heading**, each settled by their own
`<title>` rather than by taste:

- `®`, `™` and `©` are stripped. Seventeen rows would otherwise carry a symbol in a phone list,
  and Disney's own titles drop them about half the time.
- Four rows keep the catalog's name because the heading is worse: it shouts `EARL OF SANDWICH`
  and `STARBUCKS` where the titles are title-cased, and gives `T-REX` without the `Restaurant`
  its own title carries.
- Marketing and status suffixes go: `— New!`, `— Now Open!`, `- Temporarily Unavailable`. The
  last one especially, because **status is a COLUMN here** and the same fact in two places
  starts disagreeing the day it changes.
- Curly apostrophes fold to straight, the convention on all 63 rows that carry one.
- Three rows are skipped rather than renamed because their menu URL points at the venue that
  HOSTS them, so the heading is somebody else's name. A row's URL is not proof of its identity.

**A clever rule lost to four hand-checked exceptions.** "Re-case any shouted word the `<title>`
spells in title case" produced `Earl OF Sandwich`, because `OF` is two letters and fell through
the length guard, and it lowercased the deliberate `POP` in `Everything POP Shopping & Dining`.
The exception list is three lines and cannot do either.

**Edit the CSV through `csv.writer`, not string replacement, once a value can contain a comma.**
`Paradiso 37, Taste of the Americas` spliced textually adds a field. Check first that the file
round-trips `csv.reader` -> `csv.writer` byte-identically — `data/venues.csv` does, with
`QUOTE_MINIMAL` — and then only the rows actually changed will move in the diff.

Typos the audit found, as a reminder that a hand-typed catalog drifts in ways no convention
covers: `Paradiso 37 Taste ofd America`, `Swirsl on the Water`, `Ghiradelli`, `Disnet Springs`,
`Chip 'n' Dal's`, `Jock Lindsay's` (Disney spells it Lindsey's), `Cookies of Dublin` (Cookes),
`Wetzel's PretzelsKiosk`, `Carousel Cafe` (Carousel Coffee), and a row whose id is
`chip-n-dale-deli` that was named Cafe.

### The reservations audit, 2026-12-11

Reported from use: somebody filtered the Dining list by **No reservations needed** and **The Beak
and Barrel** came back, which requires them. All 401 rows were then checked against Disney's own
page. **Five were wrong, all in the same direction** — tagged walk-up when Disney says to book:
`beak-and-barrel`, `olivias-cafe`, `the-turf-club-bar-and-grill`, `booatwrights-dining-hall`,
`boma-flavors-of-africa`. Nothing was wrong in the other direction.

**What the column means is fixed by the filter copy, not by the column name.** `filters.tsx`
offers "No reservations needed" and the comment beside it says the question is "where can I just
turn up". So `FALSE` is a promise that walk-ups work, and the test is Disney's own wording:
**required or recommended → `TRUE`; merely bookable → `FALSE`.**

That distinction is most of the audit. **`acceptsReservations: true` in Disney's JSON-LD is NOT
the signal** — it says a table can be booked, not that one is needed, and 18 rows carry it with
no recommendation anywhere on the page. Geyser Point, The Fountain, Three Bridges and Nomad
Lounge are all bookable and none is a venue Disney tells you to book; they stay `FALSE`. Use the
prose.

**Raw bytes and a regex, for the name audit's reason and one more.** The claim being checked is
Disney's own sentence, and a fetch tool that renders a page through a model cannot be quoted on a
sentence. The pages are also Angular, so the wording sits in markup no summary preserves.

**Two detector faults, and both reported the OPPOSITE of the page.** Keep them in mind for any
future pass, because each one produced a confident, wrong, quotable result:

1. **Negation.** `reservations are required` matches inside Sanaa's "**No** reservations are
   required to begin the day's adventure". The catalog was right and the detector called it a
   bug. Every match now has to survive a look at the dozen characters in front of it.
2. **Boilerplate that ends in the phrase being searched for.** Every in-park table-service page
   carries "To dine at an in-park table-service restaurant, a confirmed dining reservation for
   the total number of Guests—regardless of age—**is highly recommended**." Cutting the opening
   clause left the tail behind, which then matched — inflating the positives by ten and naming
   Nomad Lounge as a venue Disney recommends booking. **Cut the whole sentence, not the clause
   you recognised.**

Both were caught by reading the quoted sentence for every hit rather than trusting the verdict
column. A detector that reports a verdict without the words it rested on cannot be checked.

**`check-catalog-sync.mjs` is what makes a catalog edit finished.** Five flipped booleans in the
CSV are not live: devices read Supabase, so `npm run db:import` has to follow, and until it does
a refresh *undoes* the fix on any device that got it from the app bundle. The check named exactly
the five fields and nothing else, which is also how you confirm an import is bounded before
running it.

Three things the crawl turned up that are NOT about reservations and are not fixed here:

- **67 rows carry `/en_CA/` menu URLs** (105 URLs in all), so those rows open Disney's Canadian
  locale page. Harmless to the audit — the wording is the same and the fetch normalises it away —
  and wrong for a US user tapping a menu link.
- **`scat-cats-club-cafe` now redirects to `beignet-cafe`.** Both Scat Cat's rows are already
  `temporarily-closed`; the redirect suggests it reopened renamed, which is a name-and-status
  question rather than this one. `diamond-horseshoe` has simply moved slug, to
  `diamond-horseshoe-lounge`.
- **Five rows have no page to check** and stay as they are: `lava-lounge-rainforest-cafe`,
  `macguffins`, `lagoon-games-lanes-and-eats`, `food-by-swedish-chef`, `lets-go-slurpin`. All are
  lounges or quick service, so `FALSE` is the safe value. The other 22 page-less rows are
  ticketed events, already `TRUE`, and correctly so.

## Auth

**Guest mode is the default and stays first-class.** Everything works with no account. Signing in
buys exactly one thing — the record surviving a reinstall or reaching a second device — and the
screen says so rather than overselling it. `session === null` is a normal state, never a gate.

**Signing out does not touch local SQLite.** It is not "delete my trips": the rows stay on the
device exactly as a guest's would, and sync picks them up on the next sign-in.

**Apple hands over the user's name on the FIRST authorization only.** Every later sign-in returns
null for it, and there is no way to ask again short of the user revoking the app in their Apple
ID settings. It is persisted to user metadata inside `signInWithApple` or it is gone forever.

**The redirect allow list is glob-matched, and a bare scheme does not match a path.**
`magicaltracker://` does NOT match `magicaltracker://auth`, which is what the app actually sends
— separators are `.` and `/`, so the entry needs a wildcard: **`magicaltracker://**`**. An
unlisted `redirectTo` silently falls back to the Site URL, so the symptom is a magic link that
opens the website instead of the app and hands the session tokens to a page that cannot use
them. It looks like a deep-link bug and is a dashboard typo.

**"Confirm email" must be off on the Email provider.** With it on, a new address gets the
*Confirm signup* template rather than *Magic Link* — the giveaway is an email headed "Confirm
email address". A magic link is inherently confirming; requiring both means two round trips to
sign in once.

**A deep link's path is a ROUTE, so one has to exist for it.** `magicaltracker://auth` was
matched against the route tree, found nothing, and rendered "Unmatched Route" — on top of a
session that `use-auth` had already set successfully. The session worked; the user was stranded.
`src/app/auth.tsx` is that route: it handles no tokens itself, it waits for the provider's result
and redirects. It also needs its `<Stack.Screen>` in the root layout like any other non-tab
screen.

**The magic link's tokens arrive in the URL fragment, after `#`.** `Linking.parse` only reads the
query string, so the fragment is split by hand — reading `queryParams` returns nothing and looks
exactly like a broken link. Both entry points matter: `getInitialURL` for a link that launched
the app cold, and the `url` listener for one that arrived while it was open. Handling only the
second is the bug where tapping the email from a closed app does nothing.

A *failed* link comes back as a fragment too, carrying `error_description` instead of tokens.
Without a branch for it the app does nothing at all, which from the user's side is
indistinguishable from the link being broken — so expired and already-used links are surfaced.

**Sessions persist through AsyncStorage, not `expo-secure-store`.** SecureStore caps a value at
2048 bytes and a Supabase session routinely exceeds that, so using it means a chunking adapter
whose failure mode is a silent logout. The cost is the refresh token living in the app sandbox
rather than the Keychain — acceptable for a trip log, worth revisiting if this ever holds
anything more sensitive.

**Auto-refresh is tied to `AppState`.** Supabase's timer otherwise keeps running while
backgrounded, firing refreshes against a dead network as iOS suspends the process.

**Native Sign in with Apple needs no Services ID or secret key** — only the bundle ID in
Supabase's Apple provider Client IDs, plus `ios.usesAppleSignIn`. The OAuth settings are for web
flows this app does not use.

---

## Account deletion

**Required by App Store review since 2022** for any app that creates accounts, and a guaranteed
rejection without it. It lives on the account screen behind two confirmations.

`public.delete_own_account()` is SECURITY DEFINER because removing a row from `auth.users` needs
privileges `authenticated` does not have. Four things make that safe, and all four matter:

- `set search_path = ''`, so a caller who can create objects cannot shadow an unqualified name
  and have it run as `postgres`. Every relation in the body is schema-qualified.
- The ownership check is **in the body**, not in a policy — a definer function bypasses RLS, so
  `auth.uid()` is the only id it can ever delete, and a null caller raises instead.
- `revoke` from `public` and `anon`, `grant` to `authenticated` only.
- Every user table cascades from `auth.users`, so one statement takes all of it.

Verified over the wire: an anonymous call gets `401 permission denied for function`, refused at
the privilege layer before the body runs.

**Deleting the account does not touch local SQLite.** "Delete my account" and "erase this phone"
are different requests, and silently doing the second would destroy the only copy of a log
someone may have spent years building. The confirmation says so explicitly.

---

## Sync

**On**, as of the end-to-end run on a real device — guest adoption, reinstall recovery, and two
accounts on one phone staying separate in both directions. The `__DEV__` toggle in Settings
remains for turning it back off while debugging. It is the one feature whose bug destroys data rather than
displaying something wrong, which is why it shipped behind a flag and stayed there until a real
device had exercised every account transition.

**Device-generated ids are what make it safe.** Both sides key on the same UUID, so every write
is an upsert and the whole cycle is idempotent. There is no id mapping to get wrong and no "did
my last request land?" to answer — a lost response just means the next push re-sends the same
rows to the same keys.

**Push order is a foreign key constraint in disguise.** `trip_plans` references `trips`, each
table is its own request, and nothing but the order of calls in `push()` enforces that.

**`synced_at` is marked only after the server confirms.** A crash between the upsert and the
UPDATE re-sends those rows next time, which is a no-op. The reverse order would lose them
silently.

**Pull is insert-only and never overwrites.** The device is currently the only writer, so taking
the server's copy of a row that already exists locally would discard an edit made offline —
exactly the failure this feature exists to prevent. Real two-way reconciliation needs per-field
timestamps and a conflict rule, and only earns that complexity once a second device can write.

**Adding a table to sync means SEVEN places, not one.** `challenge_marks` needed: `USER_TABLES`
(the wipe list), a row type, a `pushTable` call in `push()`, an entry in `pull()`'s table list, a
branch in `insertPulled`, the `synced > 0` foreign-device test, and `pendingCount`. Miss the last
two and the backup card lies in both directions — it reports everything uploaded while a row
waits, and a device that has only ever synced that one table reads as a fresh guest, so another
account's rows survive a sign-in. The provider also has to be mounted ABOVE `SyncProvider` in
`_layout.tsx` and refreshed in the pull branch, or pulled rows land in SQLite and stay invisible
until the next launch.

**`challenge_marks` is the one table whose unique constraint can reject a pulled row**, and
`INSERT OR IGNORE` is load-bearing for that rather than just defensive. Locally the constraint is
`UNIQUE (challenge_id, step_id)`; two devices that tick the same step before either syncs mint two
rows with two different ids, both upsert server-side, and the second one to arrive collides on a
constraint that is not its primary key. Both rows are the same claim, so keeping whichever landed
first is correct and the loser simply never inserts.

**The day planner is structured, and capped on purpose.** `trip_days` holds one choice per day
of a trip plus an optional note, and nothing else. A free-text itinerary was the obvious cheaper
option — `trips.note` and `trip_plans.note` both already exist and neither is exposed in any
screen — and it was rejected because prose cannot be read back. "You are at EPCOT tomorrow,
here are twelve places you have not eaten at" needs a park id; it is the reason the feature
exists, and a notes blob cannot drive it, cannot drive a notification, and cannot feed the
passport.

**A non-park day is a `kind` column, not a row in `areas`.** Not every day is a park day, so a
day is either an `area_id` or one of `DAY_KINDS` — `rest` or `resort` — and two CHECK
constraints enforce both the value and that the two are never set at once. A sentinel area
(`area: 'rest-day'`) was the cheaper option and is the wrong one: `area_id` is a real foreign key
into the catalog, and a non-place in that table would surface in every area filter, every map and
every venue count in the app. The column is nullable with two values rather than an enum
including `park`, which means every row written before it existed is already correct — no
backfill, and no window where a day means one thing on one device and another on the next.

**`resort` is a kind because it reads back; `rest` is one because nothing else can say it.** A
resort day drives the same suggestion a park day does — "you are at the resort tomorrow, you
have never been to Trader Sam's" — which is why it is a stored choice rather than the absence of
one. It deliberately does not name WHICH resort: the trip's stays already cover the dates, and a
second copy here would be one more thing to keep in step with a changed booking. `rest` means
there is nothing to suggest, which is itself worth knowing before sending a notification.

**`setDay` clears the other side rather than trusting the caller.** Setting `areaId` nulls
`kind` and vice versa, because the server CHECK will reject a row claiming both — and a rejected
push is invisible: the edit looks saved and silently never leaves the device. The guard belongs
at the write, where it fails in front of the person who caused it.

**Each day carries its meals, and `trip_plans.planned_on` is how.** The dining list was one
flat block at the bottom of the trip screen: it told you five restaurants were on the trip and
nothing about when, which is the question the screen is open to answer. A meal with a day shows
under that day; a meal without one stays in the block, which is now explicitly the pool of things
still to place and says so when it is empty rather than rendering a blank box.

`planned_on` is a plain date, NOT a reference to `trip_days`. Day rows are written lazily, so the
day a meal sits on may well have no row, and creating one to hang a meal off would undo the
laziness that keeps a trip's dates editable. Nothing constrains it to the trip's range either —
it cannot, from a single row — and both the day cards and the pool read a date outside the range
as unplaced. So moving a trip's dates returns a stranded meal to the pool instead of leaving it
attached to a day nobody can reach.

**There is no TIME on a meal, so a day's meals are in the order you added them.** Inventing a 7pm
would be inventing data the user never gave, and sorting alphabetically would be an order that
means nothing. This is the same cap as the rest of the planner: reservation times are the next
thing someone will ask for and the first thing that turns this into an itinerary app.

**One destructive action per scope.** The ✕ on a meal under a day takes it off THAT DAY and back
to the pool; the ✕ in the pool takes it off the trip. So deleting a scheduled meal is two steps,
deliberately: the ✕ on the crowded row is the recoverable one. `PlaceOnDay` is the other
direction, and it is exported from `trip-days.tsx` rather than written on the trip screen because
it needs the derived date list and `weekday` — a second copy of either is a second place to get
the UTC date handling wrong.

**`addPlan` is an upsert, and `planDay` is why.** Adding a restaurant from a specific day has to
place one that is already on the trip but unplaced, and the `INSERT OR IGNORE` it used to be
would silently do nothing — which reads as a tap that failed. Without a `planDay` it still does
nothing on conflict, because re-adding a venue must not clear a day somebody already gave it. On
the Dining screen, `planDay` also changes what tapping an already-planned venue means: it MOVES
it onto that day rather than removing it from the trip, since the day is the thing being edited
and removing from there would be a trap.

**A day with a park on it opens the dining list filtered to that park.** On an EPCOT day the
answer to "where am I eating" is one of about sixty-five places and the list was opening on all
394, so every trip began with the same two taps on a filter the app already knew the answer to.

Three things make this safe to do automatically rather than annoying:

- **It goes through the normal shared filter state**, so the chip row shows EPCOT selected and
  "All" is one tap away. A filter the user can neither see nor undo is the bug this is modelled
  on avoiding — `CollapsibleChips` exists to keep the active filter on screen for that reason.
- **It is scoped to the task.** The filter state is app-wide and sticky, so leaving it set would
  mean opening the Dining tab days later still filtered to a park with nothing on screen to
  explain why. The effect's cleanup restores whatever was there before, and it runs on all three
  exits: Done, walking away to another tab, and unmount.
- **It does not apply to an area with nothing to eat in it.** Two areas have zero venues today
  (`boardwalk` and `typhoon-lagoon` — the BoardWalk rows are a known catalog gap), and defaulting
  to one would open an empty list, which reads as a broken screen rather than as a filter doing
  its job. If those rows land later the default starts applying there on its own.

The day's `area_id` is read from the trip store rather than passed as a route param. The call
site already navigates with the date, and a second param carrying the area could disagree with
the row it was copied from.

`dayArea` is null for the first render or two while the trip store and the catalog hydrate, so
the effect no-ops rather than saving a value — it captures the previous area at the moment it
actually applies one. Saving on mount would record a filter state that had not loaded yet.

**Day rows are written lazily and the day LIST is derived**, never stored. An untouched trip
holds zero rows rather than one per night, and moving a trip's dates cannot strand a row outside
the range it now covers. `datesBetween` builds the list from the trip's own start and end with
`Date.UTC`, like all date arithmetic here.

**The day picker offers parks and districts, never the five `resort_area` areas.** They are a
grouping for the dining list, not an answer to "what are we doing today", and offering them put
five near-identical options next to a "Resort day" that means exactly that — with "EPCOT" two
rows above "EPCOT Resort Area". The name lookup still covers every area, so a day stored against
one before they were withdrawn renders with its name rather than its id.

**The day sheet's dim is a Pressable, and it is a SIBLING painted behind the sheet.** It was a
plain View, so the only way out of the sheet was Save — and the thing people reach for first is
the back chevron, which sits under the backdrop, because a Modal renders above the navigation
header. That tap landed on the backdrop and did nothing. Wrapping the sheet in the Pressable
instead would put a press responder above the ScrollView and the note field and have them
negotiate every touch.

**A bottom-pinned sheet with a text field in it needs `KeyboardAvoidingView`, and the symptom
reads as a rendering bug.** Reported on 2026-12-17 against the trip rename sheet: "you cant see
what you are typing or anything. If you type it does pick up the changes, but you just dont know
what you are typing." Nothing was wrong with the ink — the field already set `color: theme.text`
— and nothing was wrong with the state. `backdrop` is `flex: 1, justifyContent: 'flex-end'`, so
the sheet sits on the bottom edge, and `autoFocus` brings the keyboard up over it. The field, the
hint beneath it and the Save button were all behind the keyboard. **Typing worked, which is what
made it read as a drawing fault rather than a position one** — a field you can type into but not
see looks like a colour bug, and the colour is the first thing anybody checks.

`behavior` is `'padding'` on iOS, which adds the keyboard's height as bottom padding and lifts a
`flex-end` child by exactly that much. **No `keyboardVerticalOffset`**: a `Modal` covers the whole
screen including the navigation header, so the avoiding view's top IS the screen's top and there
is nothing above it to subtract. An offset is what a view mounted BELOW a header needs, and adding
one here pushes the sheet up by a header's height for no reason.

The sheet needs a `maxHeight` for this to be safe. The day sheet has `85%` and the rename sheet's
content is four fixed rows; a tall sheet with no ceiling would be pushed off the top of the screen
instead of shrinking.

**`KeyboardAvoidingView` appeared nowhere in this app before that fix**, so the whole class was
worth a sweep rather than the one reported instance. Three sheets contain a text field:
`trip/[id].tsx` (reported), `trip-days.tsx`'s day sheet (the same bottom-pinned shape, and
**unreported only because the note is behind `dayNotes` and premium is false for everyone** — a
trap set for whoever first subscribes), and `trip-stay.tsx`, which is **deliberately left alone**:
its backdrop is `justifyContent: 'center'` with `maxHeight: '75%'`, so the field sits in the upper
half and the keyboard does not reach it on any current phone. Changing a screen nobody has
complained about, on a platform that cannot be rendered from this machine, is how the widget took
three goes.

**Choosing what the day is stays free; the day note is premium — under `dayNotes`, not `notes`.**
They share an implementation and nothing else: a visit note is written afterwards about a meal
you ate, so "write down what the meal was actually like" on a day you have not had yet reads as a
bug rather than an upgrade. The split follows the existing rule
rather than inventing one: notes are already premium on a visit, so a free day note would be the
inconsistency. And the day's choice is data entry, which is never paywalled — it is also exactly
the data that makes the recommendation layer possible later, so charging for it would starve the
thing that eventually justifies the subscription.

**The cap is the point, not a first pass.** A day planner is the feature most likely to grow
into a full itinerary app — ride plans, reservation times, transport, travel party. One choice
and one note, until somebody actually uses it.

### Deleting a trip crashed, and the comment next to the bug said it could not

Reported from testing on 2026-12-18: deleting a trip threw a full stack trace. **Two separate
faults in one tap**, and the first is the kind this file exists to stop happening twice.

**`trip/[id].tsx` ran ten hooks with a trip and eight without one.** Two `useState` calls — the
rename sheet's `renaming` and `draft` — sat BELOW the `if (!trip)` guard. Deleting a trip is
precisely the transition that flips that guard under a screen that is still mounted:
`deleteTrip` refreshes the store, the store drops the row, the component re-renders, the guard
is now true, and React throws **"Rendered more hooks than during the previous render"** before
`router.back()` gets a turn. The delete itself worked — the rows were gone — which is why it
read as a crash *after* a successful action rather than as a failed one.

**The comment on `spend`, eighty lines below, describes this exact fault and claims the layout
avoids it:** "everything above the early return for a missing trip is a hook and everything below
it is not". That was true of every line except the two that were already breaking it. A prose
assertion about a file's structure is not a check, and this one was false the day it was written.
The rule is worth stating positively — **nothing below that early return may be a hook** — rather
than as a caution against adding one, because the violation was already in place.

The cheap scan, which is worth running after any guard is added to a screen, and which found this
file and no other:

    for f in $(find src/app -name '*.tsx'); do n=$(awk '/^  if \(![a-z]/{print NR; exit}' "$f");
      [ -n "$n" ] && awk -v n="$n" 'NR>n && /use(State|Memo|Effect|Callback|Ref)\(/{c++}
      END{if (c) print FILENAME": "c" hooks below the guard"}' "$f"; done

**And `deleteTrip` left every `trip_days` row behind.** It deleted `trip_plans` and `trips` and
nothing else, so the day rows for a deleted trip stayed in the table forever — invisible, because
every reader scopes by `trip_id` and no trip has that id any more. **Local SQLite declares no
foreign keys at all and sets no `PRAGMA foreign_keys`, so a child row is orphaned silently rather
than refused.** That is the trap worth keeping: the schema that WOULD have caught this is the
server's, which the app never talks to directly. **Any table added that references `trips` has to
be added to `deleteTrip` by hand**, and nothing will tell you that you forgot.

Checked against real SQLite with `node:sqlite` rather than by reading the statements — ten cases,
including one that runs the OLD pair of deletes and asserts the orphan reproduces, so the test is
known to be able to fail. The useful half is static and does not mirror the implementation: it
parses `local-db.ts` for every table whose DDL carries a `trip_id` and asserts `deleteTrip`
clears each one, so a new child table fails it. Not committed, and no `check:` script added — the
standing rule is that `package.json` scripts only grow when a build is already going out, and
this is a JS-only fix.

**The screen now navigates BEFORE it deletes.** Hoisting the hooks makes the re-render survivable,
but it still happens, and what it renders is "Trip not found" — so the last thing you would see of
a trip you just deleted is an error-ish message about it. Leaving first means the guard is never
rendered at all. The id is already captured, the store is a provider at the root rather than state
on the screen, so the delete does not need the screen to outlive it. The promise is caught rather
than left floating: having navigated away there is nothing to show a failure on, and a trip that
is still there while the user believes it is gone is the one outcome worth a second alert.

### Every delete in the app undid itself, and tombstones are the fix

Built 2026-12-19, before open beta, because open beta is when signed-in users stop being
hypothetical. **`pull()` is a FULL table fetch** — `.select(columns).eq('user_id', userId)`, no
cursor and no watermark — compared against the local ids, inserting anything missing. A deleted
row is by definition exactly that. Sync runs on every foreground and `SYNC_ENABLED` is `true`,
so for a signed-in user every delete reversed itself within seconds:

| Delete | Came back |
|---|---|
| a trip | yes, with its days and plans |
| a restaurant off a trip (`removePlan`) | yes |
| a logged visit | yes |
| a stay | yes |
| an un-ticked quest step | yes, re-ticked |

All six synced tables have a delete path and all six resurrected. **And `insertPulled` stamps
`synced_at` on the way in**, so the resurrected row looked healthy and was never pushed again —
it simply sat there, and deleting it again repeated the whole cycle. The un-tick is the cruellest
of the five: a step you un-ticked came back TICKED, which reads as the app disagreeing with you
about what you have done rather than as a sync fault.

**Guests were unaffected, which is exactly why a whole round of testing missed it.** `pull()`
needs a `userId`. Every tester is a guest, so for them a delete really did stick — the trip-delete
crash above was reported from the same tap and this was invisible underneath it. **A bug that
only touches signed-in users is a bug nobody in this project's testing pool can find.**

`deletions` (local schema 14) holds `table_name` + `row_id`, written by every delete path **in
the same transaction as the DELETE** — a tombstone written after a commit that then fails is a
delete the server hears about and the device still shows. `pushDeletions` sends one `in` per
table and runs **before any upsert and before `pull()`**, which is the whole fix; and because
`sync()` awaits `push()` before `pull()` inside one `try`, a delete that FAILS to reach the
server aborts the cycle rather than being followed by the pull that would undo it.

Four decisions worth keeping:

- **Nothing is recorded for a row the server never saw.** An unsynced row cannot exist remotely
  — push order makes that true even for children, since a `trip_plans` row cannot reach the
  server ahead of its trip without failing a foreign key — so a tombstone for one would be a
  no-op DELETE retried on every sync. It also keeps the table empty for guests, who are every
  user today. **Read the row before deleting it**, because afterwards there is nothing to read.
- **A tombstone is removed once delivered, not marked.** Everywhere else here `synced_at` is
  stamped after the server confirms, because the row is still the app's data. A tombstone has no
  reader once delivered, and keeping it grows a table forever. The crash safety is identical: an
  interruption re-sends it, and deleting an already-deleted row is a no-op.
- **One tombstone per trip, because Postgres cascades.** `trip_plans` and `trip_days` both
  declare `ON DELETE cascade` against `trips` server-side. Local SQLite is the exact opposite
  and declares no foreign keys at all, which is why `deleteTrip` still runs three statements by
  hand and only one of them earns a tombstone.
- **A pending delete is pending work.** `pendingCount` counts tombstones, or the backup card
  says everything is uploaded while a delete waits — and then the row it names reappears, which
  is the worst possible moment to have claimed to be in sync.

**It needed no build and no server migration, which is worth checking before assuming the
opposite.** Every RLS policy is `FOR ALL`, so a user could already delete their own rows; the
cascades were already there; and a local table is a `SCHEMA_VERSION` bump, which is pure JS and
ships over the air. The fingerprint did not move.

**`trip_days` was missing from `pendingCount` AND from the foreign-device probe** — found while
adding `deletions` to both, and it is precisely the fault the `challenge_marks` note predicts:
"miss the last two and the backup card lies in both directions". A device that had only ever
synced day rows read as a fresh guest, so another account's rows would survive a sign-in instead
of being wiped. **When a note in this file names a trap, check the tables added since it was
written rather than trusting that it was heeded.**

Checked with 31 cases against real SQLite — a device and a server, each an in-memory database
with the server's cascade switched on — including one that runs WITHOUT a tombstone and asserts
the resurrection reproduces, so the suite is known to be able to fail. Not committed, and no
`check:` script added: this is a JS-only fix and `package.json` scripts only grow when a build is
already going out.

**What is still not fixed, deliberately: a SECOND device never learns of the delete.** Pull is
insert-only and has no way to remove anything, so a device already holding the row keeps it, and
pushes nothing because its copy is already stamped synced. Fixing that needs server-side
tombstones other devices read, which is the same call this file already makes about two-way
reconciliation: worth the complexity only once a second device can actually write.

**`activeTrip` is ONE trip, so something else has to list the rest.** It returns the current
trip, else the earliest upcoming — and for a while nothing in the app listed trips at all, so
planning a second one that started later than the first appeared to do nothing. The home screen's
"Your trips" section is the only place they exist; upcoming in date order, then past
most-recent-first, because a finished trip is a record and an upcoming one is a plan.

**Sync runs on sign-in and on returning to the foreground.** Not on a timer — a trip log changes
a few times a day and a background poll spends battery in a park where signal is already bad.
Foreground is the honest trigger: log a meal, pocket the phone, and it uploads when you next pick
it up. This block's comment claimed foreground syncing for a while before it did it, which meant
"Everything on this phone is backed up" became false the moment anything was logged and stayed
false until the next launch.

**Push before pull.** On a fresh sign-in everything predates the account, so pulling first is a
round trip that returns nothing — and if the push then failed, the user would be looking at an
account that claims to be backed up and holds nothing.

**"Has this device ever synced?" is what separates a guest from somebody else's phone**, and
keying on the stored owner id alone was not enough — a device that synced before that id existed
looked exactly like a fresh guest, so the previous account's rows stayed in SQLite and showed as
the new user's. That failed in real testing, not in theory.

The rule: if anything on the device has a non-null `synced_at` and the account signing in is not
the recorded owner, **every** local user row is cleared. The wipe deliberately includes unsynced
rows — losing a row the previous user never uploaded beats handing it to whoever signs in next,
and `signOut` flushing first (warning when it cannot) is what makes that acceptable. A device
where nothing has ever synced is a true guest device and gets adopted whole.

**The device records which account owns its rows** (`sync_owner_id` in `app_settings`), and that
is what makes two accounts on one phone safe. Local tables carry no user column, so without it
the previous account's rows simply stay in SQLite and start appearing as the new user's — and
the moment one is edited, `synced_at` clears and it is pushed into the wrong account. On a user
switch the local user tables are wiped, which is safe only because those rows are already on the
server under their real owner.

Which is why **signing out flushes first.** Anything still pending is pushed before the session
ends, and if that fails the user is told rather than quietly losing it when the next person
signs in. Deleting an account calls `releaseOwnership()`, so the rows become genuinely ownerless
again and the next sign-in adopts rather than wipes them.

**There is no separate "claim" step.** An unsynced row has no owner, and the push stamps it with
whoever is signed in — so guest-to-account is just the first sync. `claimed` is counted before
the push only so the UI can say how many were adopted.

**Photos do not sync, and the UI says so.** They are `file:///var/mobile/...` URIs that mean
nothing on another device. Pushing the paths would give a second device broken images while
claiming they were backed up, which is worse than openly not having them.

---

## Premium

**Everything gated reads `isPremium` from `src/hooks/use-premium.tsx`, and nothing reads a store
SDK.** When RevenueCat is wired up, only `resolveEntitlement` in that file changes — every gate,
trigger and badge stays as written. Until then the entitlement is false for everyone, with a
`__DEV__`-only override stored in `app_settings`; `setSimulated` refuses to act in a release
build, because shipping a switch that unlocks premium is the business model behind a tap.

**Never paywall data entry.** Unlimited check-offs, unlimited ratings, the whole catalog, search,
the map and **the whole passport — all 33 stamps, not just the coverage percentages** — are free,
permanently. Every rating a free user logs is what makes a Top 10, trending and recommendations
possible later, so charging for logging would starve the thing that eventually makes premium worth
buying. Premium sells depth and convenience: notes, dishes, photos, trips past the first, near-me,
export.

**The passport is free, and that settles a conflict between two documents.** `docs/build-plan.html`
lists "full passport" in v1 premium; the rule above says the passport is free permanently. The
marketing site was following the build plan and promised "The complete challenge set" under Premium,
which no code ever implemented — `PremiumFeature` has never had a challenges value. Resolved in
favour of free (decided 2026-11-05), for three reasons: the share card is the only organic
acquisition channel and a stamp is the thing worth sharing, so gating stamps feeds that channel only
from people who already paid; a stamp is a readout of data entry, which the rule protects; and
premium already sells six things that are all depth and convenience, which is a coherent pitch in a
way "also your trophies" is not. **The build-plan line is superseded. Do not add a challenges
gate.**

**Gate with `PremiumGate`, which shows what is behind the gate rather than hiding it.** A feature
nobody can see is a feature nobody buys, and a field that silently vanishes reads as a bug while a
labelled locked one reads as an upgrade. The paywall is always triggered contextually and opens
naming the feature that sent you there — never as a launch interstitial.

**Gate and guard.** The screens gate the UI, and the save path checks `isPremium` again before
writing a premium column. If a gate ever regressed, a free user still could not write the field.

**Premium content already written stays readable after a lapse.** The venue screen renders notes,
dishes and photos whenever they exist rather than behind a second check — taking away something
someone wrote is a different act from declining to let them write more.

Three things on the paywall are not optional and Apple rejects for each: a visible **Restore
Purchases** button, **price and renewal terms** at the purchase point rather than behind a link,
and reachable **terms and privacy** links. In-app **account deletion** becomes mandatory the
moment accounts exist.

### RevenueCat

**Wired and verified end to end** — a real StoreKit sandbox purchase on a `preview` build: Apple's
sheet, Face ID, Apple's own "[Environment: Sandbox]" confirmation, the entitlement granted, and
the gates opening without a relaunch. That run is what proves the parts no script can reach: the
`appl_` key resolving in a build where `__DEV__` is false, Apple actually serving the products,
and the In-App Purchase Key being accepted.

`npm run check:iap` validates RevenueCat's configuration and **nothing about Apple's willingness
to serve the products**. It caught `premium_annual` vs `premium_yearly`, which was worth having,
but a green run is not evidence that a purchase works. Only a device purchase is.

**Verified on a device since:** Restore Purchases, which App Store review does test, and a
lapsed subscription re-locking the gates.

**Still unverified:** `linkUser` carrying a guest's purchase onto a new account. It needs a
sandbox purchase made as a guest and then a fresh sign-in, which is the one sequence no script
can stand in for.

**Nothing outside `src/lib/purchases.ts` imports `react-native-purchases`**, the same rule as
`supabase` and `use-catalog`. `use-premium` asks whether someone is entitled, the paywall asks
what they can buy, and neither knows who answers. That indirection is why wiring the real store
changed `resolveEntitlement` from a stub to one identifier and touched no gate anywhere.

**There are TWO API key variables, and that is a safety decision rather than a style one.** A
Test Store key (`test_…`) in a release build does not degrade — **the SDK shows an alert and
crashes the app.** With one variable holding a different value per environment, a single wrong
value in the EAS production environment ships a guaranteed launch crash to every user, and
nothing in the build output would say so. With `EXPO_PUBLIC_REVENUECAT_KEY_TEST` and
`EXPO_PUBLIC_REVENUECAT_KEY_APPLE`, a release build cannot select the test key, because the line
that chooses reads only the Apple one outside `__DEV__`. The remaining hole — somebody pasting a
`test_` key into the Apple variable — is caught at runtime and refused, because premium being
unavailable is a bad day and a launch crash is a one-star review.

**Every failure resolves to "not entitled".** Network down, SDK unconfigured, Expo Go: all false.
A paying customer who briefly sees a lock recovers on the next launch; premium handed out because
a call failed does not come back.

**The paywall reads `offerings.current`, never a hardcoded offering identifier.** `current` is
whichever offering is marked Default in the dashboard, so pricing, packaging, targeting and
experiments change without an App Store release. Looking up an identifier in code throws away
most of the reason for using RevenueCat at all.

**Prices come from `package.product.priceString`.** The paywall used to hold `'$24.99'` as a
literal, which shows dollars to a British customer who is then charged pounds — a rejection, and
wrong regardless. The literals survive only as `fallbackPrice`, rendered when the store cannot be
reached at all so the layout stays reviewable in Expo Go.

**`linkUser` ties purchases to the account.** Without it a guest's purchase lives under an
anonymous RevenueCat id, and signing in on a second phone finds nothing — the subscription they
paid for appears to have vanished. `logIn` aliases the anonymous id onto the real one, so buying
before signing up survives signing up. It runs BEFORE the entitlement is read, or the answer
belongs to whoever was signed in a moment ago.

**`logOut` throws when the current user is already anonymous**, which is the normal state on a
guest launch — so it is guarded by `isAnonymous()`. Calling it blind reports an error to Sentry
on most app starts and buries the real ones.

`PremiumProvider` depends on `user?.id`, a primitive, never the `user` object: an effect keyed on
a fresh object reference re-runs forever, and this codebase has already paid for that once.

**Permission strings are reviewed by a human.** `app.json` spells out what is collected, why, and
that it is optional, for photos and location. Location is foreground-only and taken as a single
reading at the point of use — background location is a second, much harder permission the app has
no reason to ask for.

**Writing a good string is only half of it — the other half is deleting the keys you never
asked for.** Build 11's signed Info.plist was read out of the `.ipa` and carried three usage
descriptions the app has no code path for, all three with Expo's generic placeholder text:

| Key | Added by | Why it was wrong |
|---|---|---|
| `NSMicrophoneUsageDescription` | `expo-image-picker` | The picker runs `mediaTypes: ['images']`. There is no video and no recording anywhere in the app. |
| `NSLocationAlwaysUsageDescription` | `expo-location` | Only `requestForegroundPermissionsAsync` is ever called. |
| `NSLocationAlwaysAndWhenInUseUsageDescription` | `expo-location` | Same. `isIosBackgroundLocationEnabled` was already false and does NOT remove these. |

**A plugin writes its defaults for every key it owns unless the key is set to `false`.**
`IOSConfig.Permissions.applyPermissions` reads `permissions[key] === false` as *delete*, and
anything else — `undefined` included — as *fall back to the plugin's own placeholder*. So
`cameraPermission: false` was already doing this correctly for the camera and the three above
were simply never named. Fixed by adding `microphonePermission: false`,
`locationAlwaysPermission: false` and `locationAlwaysAndWhenInUsePermission: false`.

The Android half of the same fault was already handled — `blockedPermissions` lists
`RECORD_AUDIO` — which is the useful tell: **when one platform has a block for a permission the
app does not use, check whether the other platform needs the same thing said differently.**

Two reasons this was worth a build rather than a shrug. The Beta App Review notes say location is
foreground-only, and a plist claiming Always contradicts the thing being submitted alongside it.
And the strings were Expo's placeholders — "Allow MagicalTracker to access your microphone" — so
they would have been the only unreviewed permission copy in an app whose other three strings were
written carefully.

**`NSLocalNetworkUsageDescription` is still there and is deliberately left alone.** It comes from
`expo-dev-launcher`'s config plugin, which runs at prebuild because `expo-dev-client` is a real
dependency, and it is inert in a release build. Removing it means moving `expo-dev-client` out of
`dependencies`, which changes autolinking for development builds — a real cost for a key that
prompts nothing. **Verify the whole set with `npx expo config --type introspect`** rather than
reasoning from `app.json`, since what lands in the plist is the sum of every plugin's defaults.

---

## The share card

`src/app/share.tsx` previews the card and `src/components/share-card.tsx` draws it. Free and
ungated, permanently: it is the only organic acquisition channel the app has, and behind the
paywall it would only ever be posted by people who already paid.

**The card must be on screen to be captured.** `captureRef` snapshots what the render server
actually drew, so parking the card off-screen at `left: -9999` yields a blank or a failure on iOS
depending on how the view was culled. The preview screen is not courtesy, it is the mechanism —
and it also means nobody posts a readout of their own travel sight-unseen.

**`collapsable={false}` on the captured wrapper is required.** React Native flattens a view with no
styling of its own out of the native hierarchy, and a view that does not exist natively cannot be
snapshotted. The failure is a null ref that looks like a bug in view-shot.

**Square, and literal colours only.** 1:1 survives an Instagram post, a story, a text message and
Facebook uncropped; anything else means picking one platform to look right on. Every colour is a
literal because the card is the sky gradient, which is dark in both schemes — a theme token would
invert to near-black in light mode and ship an unreadable image.

**It shows totals and nothing else.** No place, no date, no rating. The card is designed to be
posted publicly, so what goes on it is a privacy decision rather than a layout one.

## Split stays and reservation times

Added 2026-11-06 at local `SCHEMA_VERSION 11` and drizzle `0010_pale_christian_walker.sql`.
Three columns: `trips.resort_id_2`, `trips.resort_switch_on`, `trip_plans.reservation_time`.

### The migration MUST be live in Postgres before this code SHIPS

Same rule and same failure as `challenge_marks`, and worth restating because it bites the same
way: `pull()` names its columns explicitly, so the moment a phone runs the new `sync.ts` it asks
Postgres for `resort_id_2, resort_switch_on, reservation_time` on **every sync**. Missing columns
fail the whole cycle for **every user**, including the ones who never split a stay.
`npm run db:migrate` comes before `npm run update:prod`, not after.

### Two columns, not a `trip_resorts` table

A join table keyed on (trip_id, resort_id, nights) is the general answer and the wrong size for
the problem. A split stay is two hotels in practice — "a few nights here, then there" — and the
table buys a third at the cost of another sync table, another RLS policy, and a UI that has to
teach people what a stay segment is. If three ever turns out to be real the way out is
mechanical: each trip becomes one or two rows in the new table and these columns drop.

**`resort_switch_on` is the day you CHECK IN to the second resort**, so 14th–18th switching on
the 16th is two nights at each. Storing the changeover rather than two ranges means the halves
cannot contradict each other or leave a gap, which two independent date pairs would.

Two server CHECKs hold the shape, because RLS lets an authenticated request POST at Postgres
directly and the app is not the only possible writer:

| constraint | says |
|---|---|
| `trips_split_needs_first` | a second resort requires a first |
| `trips_split_needs_date` | the second resort and the changeover are both null or both set |

`setResort(id, null)` therefore clears the split too. Leaving `resort_id_2` behind would make a
row that fails to sync forever, and it is right on its own terms: "not staying anywhere yet"
cannot be true of half a trip.

**The changeover cannot be the first or last day.** Moving on arrival means you never stayed at
the first resort; moving on departure means you never stayed at the second. Both are one stay
entered wrongly, and either would print a zero-night range.

### `reservation_time` is `text`, and is not a timestamp

'HH:MM', 24-hour, park-local.

**Not a timestamp**, because a reservation is a wall-clock time at a restaurant. It does not move
when the person planning is in another zone, which is exactly what storing an instant would do:
book 7:40pm from California, fly to Florida, and a UTC-backed field reads 10:40pm. The date is
already on the row as `planned_on`.

**`text` rather than Postgres `time`**, because sync is a straight column copy and `time` comes
back as '19:40:00' — a different string from the '19:40' the app wrote, so a row would change
shape on every round trip. Matching the local representation beats a self-describing column type.

Helpers are in `src/lib/clock.ts`: `formatTime`, `isValidTime`, `byTimeThenName`. Pure, and kept
out of any `.tsx` for the `datesBetween` reason — `trip-share.ts` formats itineraries outside
React and must not pull React Native in to print a time.

**Untimed meals sort LAST within a day.** A day's plan is read as a schedule, so rows with a place
in it come first and the loose ones gather at the bottom as "also, some time today", which is
what they are. Sorting them to the top would put the least settled thing at the hour somebody is
checking. Lexicographic comparison is correct for zero-padded 24-hour times, so nothing parses.

### `TimeField` is hand-rolled, and has to be

`src/components/time-field.tsx`. `@react-native-community/datetimepicker` is the obvious answer
and is a **native dependency**, so adding it changes the runtime fingerprint and forces a new
binary — a fortnight of TestFlight, to pick a time. Hours then minutes rather than one list of
slots: five-minute granularity from 6am to 11pm is 205 rows.

Nothing is typed, for `DateField`'s reason. A mistyped time is silent and consequential —
`07:40` for a dinner booking is a plausible slip, and an itinerary telling four people to turn up
twelve hours early is wrong rather than broken, which is the kind nobody questions.

The half-finished selection lives inside the sheet, not in the row. Writing `19:00` the moment
somebody taps 7pm would leave a wrong time behind every time a sheet was dismissed.

### `TripStay` is also the first way to change a trip's resort at all

`src/components/trip-stay.tsx`. Before this, the resort was chosen once in `TripPlanner` and
**`setResort` had no caller** — "Choose a resort" pushed to the resorts tab and nothing there
wrote back, so a trip created without one could never get one. Building a picker for the second
resort meant the first got one for free. Long-standing gap, closed incidentally.

## Sharing a trip

`src/app/trip-share.tsx`, reached from a **Share** button in the trip screen's header. Two
outputs: the poster (`src/components/itinerary-card.tsx`) and plain text. Also free and ungated,
for the same reason the passport card is.

**One `Itinerary`, two formatters.** `src/lib/trip-share.ts` turns the trip tables into a single
shape and both outputs read it. Two formatters going at the tables directly would drift the first
time a rule changed — "a meal planned outside the trip's own dates counts as unplaced" is exactly
the sort of rule that gets fixed in one and not the other, and the drift is invisible because one
of the two is a picture.

**Both, rather than one, because they carry different messages.** The poster is "look where we are
going": sky gradient, wordmark, the acquisition channel. The text is "here is the plan" — it
pastes into the group chat where the trip is actually being organised, a recipient who has never
heard of the app can read it, and a restaurant name can be copied straight out of it to go and
book. Shipping only the image would have been the prettier choice and the wrong one, because an
itinerary's job is to be acted on.

**`Share` from react-native, not `expo-sharing`.** expo-sharing shares a FILE and there is no file
in the text case. The two share paths on this screen genuinely use different APIs.

**The text is plain, never Markdown.** It lands in Messages, WhatsApp and Mail, none of which
render it — `**EPCOT**` would arrive with the asterisks. Two leading spaces and a bullet survive
everywhere.

**The last line carries the domain, and it is the only line written for somebody without the
app.** This output is the best acquisition surface the app has — it is read in the group chat
where the trip is being organised, by people who have never heard of MagicalTracker, which is the
whole reason a plain-text output exists alongside the poster. For a long time it signed off
`Planned with MagicalTracker` and gave them nowhere to go: a signature with no door beside it.

The domain is **bare, with no scheme**, because Messages, WhatsApp and Mail all autolink a bare
domain with a known TLD and a visible `https://` is noise in a message somebody is reading for
the restaurant names. **Nothing follows it on the line**, since some clients swallow a trailing
full stop into the link.

It comes from `SITE_DOMAIN` in `src/constants/links.ts`, which exists because the domain was
spelled out at five call sites in `settings` and `paywall` before this needed a sixth. That file
**imports nothing**, deliberately: `src/constants/theme.ts` pulls in `react-native`, so it cannot
be read by `trip-share.ts`, which is pure and tested headlessly with `tsx`. Same rule as
`calendar.ts` and `clock.ts`.

**What the link lands on is a separate question from whether to send it.** As of 2026-12-10 the
site's hero carries a static gold `Coming to the App Store` pill — not a link, no App Store id,
no email capture — so the page explains the app and offers no way to get it. That is a decision
for `web/app/page.tsx` and not a reason to withhold the domain, but the two should not drift: the
day the App Store listing goes live, that pill is the thing to change.

**The plan for that pill is now decided, in two stages (2026-12-11).** At the next beta it becomes
a **public TestFlight link**, so the domain in every shared itinerary lands on a page that can
actually hand somebody the app while it is still in beta. At launch it becomes the App Store
button, with an **email capture** alongside it for the people who arrive before then. Both stages
are a site deploy and touch no app code.

`ascAppId 6824630095` is already in `eas.json`, so the App Store URL is predictable — and it
**404s until the app is actually released**, which is why it is not wired up ahead of time. Do
not pre-empt stage two by pointing the pill at a listing that does not exist yet.

**Spacing differs between the two text shapes, deliberately.** With the dining list on, each day
is a block and a blank line separates the blocks. With it off, every day is one line and the same
blank lines would double the length of the message for nothing. The right spacing depends on what
is being spaced.

**An undecided day keeps its row** and reads "Nothing planned yet" in both outputs. Dropping it
would make a seven-night trip look like five, and `—` leaves a recipient guessing whether it
means a rest day or an oversight.

**The poster is not square.** The passport card is 1:1 because it is one number going into a feed;
this is a list, and a list forced into a square either sets the week in type too small to read or
crops it. It grows with the trip, caps at `MAX_DAYS` 14 days and 3 meals a day, and is sent in a
message where a tall image scrolls fine. Everything else about capture — on-screen,
`collapsable={false}`, literal colours — is identical to the passport card above.

**Meals within a day sort alphabetically**, because `trip_plans` has no time column. Breakfast-to-
dinner order would be better and is not available; alphabetical is at least stable.

### The poster printed the date twice, in both outputs

Reported 2026-12-19: the card showed `Nov-Dec 2026` large with `Nov 27 - Dec 4, 2026` beneath it.
**A trip is BORN named after its dates** — `suggestedTripName` derives it and `renameTrip` falls
back to it — so any trip nobody has renamed carries a name that says strictly less than the date
line directly under it. It read as the sender not knowing their own trip.

`nameIsDerived` is resolved in `buildItinerary`, not in either formatter, **and the text output
had the identical fault** (`[it.name, it.dates]`) — which is the single `Itinerary` earning its
keep exactly as this file predicted it would: a rule about what to print is the kind that gets
fixed in the poster and forgotten in the text, and the text is the half nobody looks at, being
the one that goes in the group chat.

**The precise range takes the big slot and the small gold line goes**, rather than simply dropping
the name — the hero position is where the eye lands, so leaving it to a vaguer version of the same
fact was the worse of the two. A named trip is untouched and keeps both lines, which is the shape
the block was designed for.

The comparison folds dashes and the whitespace around them, so `Nov-Dec 2026`, `Nov - Dec 2026`
and the derived `Nov – Dec 2026` are one string. **The asymmetry is the reason to be tolerant:**
failing to match means the duplicated date comes back, which is the reported bug, while matching
too eagerly means a trip deliberately named after its dates shows them once instead of twice,
which is not a bug at all. `suggestedTripName` has only ever emitted an en dash — checked through
the file's history rather than assumed — so this guards against a future spelling and a
hand-typed one, not a past release.

### The wordmark cannot be a link, because the poster is a photograph

Asked the same day: can tapping the logo open the site. **No, and nothing can.** The card is
captured with `captureRef` and shared as an IMAGE, so Instagram, Messages and Facebook receive
pixels — there is no element left to hang a `Linking.openURL` on and no anchor a viewer could
tap. This is worth stating plainly rather than approximated, because the request is reasonable
and the answer is a property of the medium.

What an image CAN do is print the address, so the poster now carries `SITE_DOMAIN` under the
footer in gold — readable, memorable and typable, which is how a poster has always worked. From
the constant and not spelled out, so the app keeps one place that knows the domain. The TEXT
share, which every client autolinks, has carried it since it shipped; **the poster was the half
with no way back, and it is the better acquisition surface of the two.** Bare, with no scheme,
matching `itineraryText`'s sign-off.

A QR code was the other option and was not taken: it is visual clutter on a card whose job is to
look like a trip, it cannot be read from a story at phone size, and it would need a dependency.

### `datesBetween` lives in `calendar.ts`, not `use-trips`

Moved 2026-11-06. It is pure date arithmetic with no state and no React in it, and while it sat in
a hooks module **importing it pulled React Native in** — which is what stopped `trip-share.ts`
being a plain transform runnable outside the app. It is now testable with `npx tsx` against a
made-up trip, which is how the text output above was checked before it shipped. Keep pure helpers
out of `.tsx` hook files for this reason.

### The sharer picks what goes on the card

Nought to three stats, chosen on the share screen with the card visible above the chooser, stored
as a JSON array of ids in `app_settings` under `share_card_stats`. `src/lib/share-stats.ts` owns
the list, because three things need it and none of them should own it: the card renders the chosen
stats, the screen offers the choice, and the stored preference is a list of names that has to
still mean something next release.

**Three is a property of the layout, not a preference.** The footer is one row on a square image,
and four stats at that type size start to wrap on a phone-width card — a wrapped footer on an
image somebody posts is not a bug they report, they just do not post it. The cap is enforced
where the selection is made, and at the cap a new pick **drops the oldest** rather than refusing:
a disabled fourth chip means someone who wants Months instead of Resorts has to work out that
they must deselect something first, and a chip that does nothing when tapped reads as broken.

**Every option is a number that already exists somewhere else in the app.** That is the criterion
for being on the list at all — a stat invented for the share card is a number nobody can find
anywhere else, which on an image shared publicly is the beginning of "where did that come from?".
Order comes from the options list and never from the stored array, so the card reads the same way
whichever order someone tapped them in, and an id a later release drops is simply not shown
rather than rendered as a gap.

Why it is on the share screen rather than in Settings: picking numbers for an image you cannot
see is guesswork, and a preference buried two taps from the thing it affects is a preference
nobody finds.

### A font size above the inherited line height MUST set its own

This cost a bug report — "the number in the middle of the ring gets cut off, like a block is
overlapping it". Nothing was overlapping it. `ThemedText` defaults to `type="default"`, which sets
`lineHeight: 24`, and **a style further down the cascade that sets only `fontSize` leaves that 24
in place.** A ~48pt numeral was being drawn into a 24pt line box and cropped top and bottom.

So: any `ThemedText` whose font size exceeds 24 has to set `lineHeight` alongside it. The share
card computes both from the ring diameter for that reason. The footer stats deliberately do NOT
set one — 17 and 9 are both below the inherited 24, so their line boxes are roomy rather than
cropped, and adding numbers there would move spacing that is already right.

---

## Steps

`src/hooks/use-steps.ts` rolls `expo-sensors` into the `step_days` table (schema 9).

**This is a rollup, not a read, and it cannot be anything else.** CMPedometer keeps seven days:
"Specifying a start date that is more than seven days in the past returns only the available
data." So "how far did we walk in October" is not a question the sensor can ever answer — only
something that was copying the totals down at the time can. The window is re-read on mount and on
every foreground, all seven days rather than just today, so opening the app once a week loses
nothing. Ten days closed loses the first three, and nothing can recover them; that gap is real and
is documented rather than hidden.

**Days are written with `MAX(existing, incoming)`, never overwritten.** If motion access is revoked
or the phone is restored from a backup, the sensor answers 0 for days that really had 12,000
steps, and an overwrite would destroy the only copy. MAX cannot lose data; the worst it can do is
keep a number that is too high, which is visible and recoverable, whereas a zeroed trip is
neither.

**Failures are per-day.** The oldest day drifting past the seven-day edge mid-run should cost that
day, not the six that would have come after it.

**Days are LOCAL days.** A guest walking Magic Kingdom until midnight walked on that day, not on
tomorrow in UTC. Today's range is clamped to now, because asking a sensor about the rest of the
afternoon is asking about the future. The window logic was verified headlessly against month, year
and leap-day crossings, and against the **25-hour DST fall-back day** in America/New_York — which
Florida trips in early November actually straddle, so the range has to cover all 25 hours rather
than stopping an hour short. That test was not committed: it mirrored the implementation by
copy-paste, and a copied test gives false confidence the moment the original changes. These rules
are the thing to preserve.

**Distance is deliberately absent.** It would have to come from CMPedometer's stride estimate,
which is guessed from height and wrong by a wide margin for most people. A step count is a number
someone can trust; "4.2 miles" invites an argument the app cannot win.

**`challenge_marks` (schema 10) is the opposite call, and deliberately so.** Step counts stay on
the phone because they are health-adjacent and the only reader is the device that generated them.
A ticked quest step is the same kind of thing as a visit — a fact a person entered about their own
trip — so losing it to a reinstall would be the same loss, and it gets the same backup. The
contrast is the useful part: "does this sync?" is answered by who needs to read it and what it
costs to disclose, not by which table happened to be added first.

**`step_days` is local-only on purpose** — no `synced_at`, no server table. Step counts are
health-adjacent, so a server copy means a new RLS policy, a new line in the privacy policy and a
new answer on the App Privacy questionnaire, none of which buys anything while the only reader is
the phone that generated them. Adding sync later is an ALTER and a backfill, which is a smaller
act than retracting a disclosure.

**`StepsSection` renders nothing — heading included — when there is no pedometer.** A simulator, an
iPad and an Android device without Health Connect all land there, and a bare "STEPS" label over
empty space reads as a broken feature rather than an absent sensor. That is why `Section` lives in
`src/components/section.tsx` instead of inside the Stats screen: a section has to be able to
return null and take its own title with it.

**Denied is final.** iOS will not show the system prompt twice, so the denied state names the
Settings path instead of offering a button that would do nothing.

---

## Reminders

`src/lib/reminders.ts` decides, `src/lib/notifications.ts` schedules,
`src/hooks/use-reminders.tsx` is the plumbing, and the row is in Settings. Added 2026-12-11.

**The gap this closes is one the app created itself.** `booking.ts` computes the sixty-day mark
— the most stressful date in Walt Disney World planning — and until now the app could not tell
anybody it had arrived. `BOOKING_OPENS_AT` is 6:00am ET, so a premium feature whose whole value
is knowing a time you have to be awake for was worth nothing unless you happened to open the app
at 5:45am. Two reminders per trip, both the day before: the evening before dining opens, and the
morning before you travel.

**Local only. No push, no token, no server.** Everything is scheduled on the device from data
already on the device, and `enableBackgroundRemoteNotifications` stays off. Worth stating because
the alternative — a server that knows everybody's trip dates and pushes to them — is a different
privacy posture, a different App Privacy answer and a new thing to disclose. A trip log does not
need it.

**The reminder fires the EVENING BEFORE, and that is not a dodge.** `BOOKING_OPENS_AT` is printed
and never computed against, because this app does not model Eastern time — a notification fires
at a LOCAL time, so a 6am alarm is an hour late in California and five hours early in London. The
evening before is also the right thing on its own terms, because the action being asked for is
*set an alarm*, which is what `booking.ts` already says the user has to do. A 6:02am reminder that
the thing you needed to be awake for has started is worse than none.

**One booking reminder per trip, even though a rolling window has up to ten mornings.** An `other`
stay opens one day at a time, so technically every morning of the trip is a new window; scheduling
all of them is ten notifications about one trip, which buries the one that matters. The copy
carries the fact instead — "a new day opens each morning after" — and the wording is keyed on
`stayKind`, so a partner hotel and a resort guest are told different true things.

**Off by default, and nothing is requested at launch.** iOS shows the notification prompt once; a
denial sets `canAskAgain` false and the only route back is the Settings app. An app that asks
before it has said what for gets denied by people who would have said yes to "tell me when
booking day is", and then cannot ask them again. The switch in Settings is the trigger, which
makes the prompt the answer to something the user just did — the same shape as the motion
permission in `use-steps`, and the denied state is handled the same way: it is final, so the copy
names the Settings path rather than offering a button that would do nothing.

**The switch is the stored value AND a permission that still holds.** Somebody can revoke
notifications in iOS Settings while the app is backgrounded, and a row reading "On" above a system
that will deliver nothing is a lie the app is telling about itself. The permission is re-read on
every foreground and the switch falls back to off when it has gone.

**Scheduling is reconciliation, never incremental.** The inputs move for reasons this module
cannot see — dates change, a resort is chosen and the booking rule changes underneath it, a plan
is booked and the body's count goes stale, a sync pulls in a trip planned on another phone.
Tracking those individually is a cache that has to be right; recomputing the whole set and
overwriting is a few native calls and cannot drift. Identifiers are deterministic
(`mt-booking-<tripId>`), so re-scheduling a pending one REPLACES it, which is what refreshes a
stale body.

**Cancelling filters on the `mt-` prefix rather than calling
`cancelAllScheduledNotificationsAsync`.** That would also take out anything scheduled by another
part of the app or by a library — true today, and the sort of thing that stops being true quietly.

**`reminderDate` uses the LOCAL `Date` constructor, not `Date.UTC`.** This is the one deliberate
exception to the rule in `calendar.ts`, and the same one `todayISO()` takes: 7pm means 7pm where
the phone is, and routing it through UTC would fire it at 7pm Greenwich for a user in Florida.
Everywhere else in this app a date is a date and local parsing is the bug; here it is the point.

**The planner is pure and the clock is a parameter**, so `plannedReminders` emits anything from
today onward and `syncReminders` answers the one question needing a clock — is 7pm today already
behind us. Checked headlessly with `npx tsx` against made-up trips: eleven cases including the
partner-hotel fallback, a resort missing from the catalog resolving to the rolling rule, unbooked
plan counts scoped to the right trip, singular/plural, the cap, and a past booking day dropping
only its own reminder. That test was not committed, for the reason the steps window test was not:
it would mirror the implementation and give false confidence the moment the original changes.

**`MAX_REMINDERS` is 32.** iOS keeps a limited number of pending local notifications per app and
silently drops the rest, so an unbounded list is a list whose tail does not exist. Applied
soonest-first, so what is dropped is furthest away and gets rescheduled long before it matters —
a reconcile runs on every foreground.

**No config plugin entry was added, and that is checked rather than assumed.** Every
`expo-notifications` plugin option is Android-only except `enableBackgroundRemoteNotifications`,
which is for background REMOTE notifications and stays off. So the iOS path needs nothing in
`app.json`, and not touching it keeps one more fingerprint source still. **When Android happens**
it needs the plugin for the tray `icon` and `color`, and `SCHEDULE_EXACT_ALARM` in the manifest
for exact-time triggers on API 31+; neither is needed now and neither is pretended to be.

### Asking for a rating

`src/lib/review.ts`. **The gates are the feature** — `requestReview` is one call, and knowing
when not to make it is the part that takes a file.

Nothing in this app had ever asked for a review, and the ratings count on a listing is most of
what decides whether a search result gets tapped. The direct competitor sits on 69 ratings and
the abandoned one on 12, which is the whole bar in this category.

Apple's own usage notes, which the implementation follows: **never from a button**, don't spam,
not while the user is navigating, and **ask nothing first** — no "are you enjoying this?"
pre-prompt, which is a dark pattern Apple explicitly says not to use.

**The second-day rule exists because of onboarding.** The backfill writes twenty-odd visits in one
go, so any threshold on `visits.length` is crossed in the first thirty seconds by every new user
— and a review prompt half a minute after install asks somebody to rate an app they have not used.
So signals are a counter incremented by MANUAL saves only, never by `addVisitsBulk`, and on top of
that the first signal has to fall on an earlier calendar day than the ask. Coming back a second
day is the smallest honest evidence the app was worth returning to.

**Editing does not count as a signal.** Correcting a date is maintenance; asking for a rating
because somebody fixed a typo is the "don't spam" rule broken.

**The ask is recorded BEFORE the request, not after.** `requestReview()` can throw
`ERR_STORE_REVIEW_FAILED`, and a throw after the prompt appeared is indistinguishable from a
throw instead of one. Recording first means the worst case is one ask nobody saw; recording after
means a retry on every save for a user whose platform rejects the call.

**The app cannot know whether the prompt was shown.** Apple rate limits it and `requestReview()`
resolves either way, so an exhausted quota and a dismissed prompt are the same observation. The
SDK documentation states no number for that limit, so nothing is coded against one.

**`isAvailableAsync()` is false on iOS in TestFlight, so this cannot be tested by a tester at
all.** It is the one thing in this batch whose first real run is in production. That is a platform
property, not something to work around: **do not add a dev button to force it**, because a review
prompt triggered from a button is the first item on Apple's list of what not to do.

**Both packages are native, so this batch moved the fingerprint** — `6e9bd462380c…` (137 sources,
build 9) to `80d2e5887ec3…` (140 sources), the new ones being `node_modules/expo-notifications/ios`,
`node_modules/expo-store-review/ios` and the autolinking config rehashing. Neither feature can
reach a phone over the air; build 10 is what carries them.

**Which creates an ordering trap worth reading before publishing anything**, and the widget has
since made it worse rather than different — the fingerprint is now `24e07a25…`, and reminders,
the rating prompt and the widget all ride build 10 together.

**The trap did not fire, and that is confirmed rather than assumed.** An earlier note here said
the reservation fixes and `meet-mickey` from `b9e5338` were "committed but not yet published",
which was wrong: `eas update:list --branch production` shows an iOS update published 2026-12-12,
"fixed reservations and added a challenge", against runtime version
`6e9bd462380c55bcbc666b38fc46b0ffb5302a56` — **byte-identical to build 9's fingerprint**, so it
reached every phone on build 9. Nothing is sitting unpublished, and there is nothing to do before
build 10.

The trap itself is still real and is the thing to remember: `npm run update:prod` from a tree with
these three packages installed would publish against `24e07a25…`, which **no existing binary can
see**. Build 9 phones would check in, be told there is nothing for them, and keep the JS they have
— while the publish reported a perfectly healthy update group. The fingerprint is read from
`node_modules`, so checking out an older commit is not enough to get back to a publishable tree;
it needs `npm ci` as well.

**And the general rule, which this is the second instance of:** a claim in this file about what
has or has not shipped is a claim. `eas update:list` and `eas build:list` are the evidence, and
they take one command. The same lesson is recorded above against a hand-copied fingerprint.

## Widgets

`src/lib/widget-data.ts` decides, `src/widgets/trip-countdown.tsx` draws,
`src/lib/widgets.ts` hands it to iOS, and `src/components/widget-sync.tsx` keeps it in step.
One widget, `TripCountdown`, in `systemSmall` and `systemMedium`. Added 2026-12-12.

### The question that deferred this for six builds, answered

It was recorded under Builds as "whether widget JS is reachable over the air at all", and the
honest state of it was that neither the SDK 57 page nor Expo's announcement says. **It is
reachable.** The deferral outlasted the uncertainty by several builds, which is the real lesson:
the answer was in the installed package the whole time, and nothing in the documentation was ever
going to produce it.

The mechanism, read out of `node_modules` rather than inferred:

1. The `'widget'` directive is handled by `babel-preset-expo`'s `widgets-plugin`, which
   **replaces the entire function with a template literal containing its own generated source.**
   Confirmed by running Babel over the file: the output is
   `var TripCountdown = ` + backtick + `function(props,environment){...}` + backtick, and then
   `createWidget('TripCountdown', TripCountdown)` is called with that string.
2. Native takes it as a `String`. `WidgetObject.swift` is two lines:
   `WidgetsStorage.set(layout, forKey: "__expo_widgets_\(name)_layout")` — App Group storage,
   rewritten every single time the app constructs the widget.
3. The extension evaluates that string in an isolated JS runtime, against `@expo/ui` component
   factories that arrive on `globalThis` from `ExpoWidgets.bundle`. That bundle is built by an
   Xcode script phase (`:execution_position => :before_compile` in the podspec) and shipped as a
   `resource_bundles` resource **inside the binary**.

So the split is clean, and it is the opposite of what was assumed:

| Ships over the air | Needs a new binary |
|---|---|
| The layout: structure, copy, colours, fonts, sizes, which props it reads | Adding, removing or renaming a widget |
| The timeline and everything that computes it | `supportedFamilies`, the app group, the target itself |
| | An `@expo/ui` component newer than the shell in the installed build |

**The right-hand column's last row is inference, not a documented guarantee** — `expo-widgets`
contains no reference to `expo-updates` anywhere, so nothing promises the shell and the layout
stay compatible across an update. Treat reaching for an `@expo/ui` component this app has never
used as a build, and a rewrite of the existing layout as free.

### The widget cannot read anything, so the props carry finished strings

This is the constraint that shapes `widget-data.ts`, and it is harder than it sounds. A widget
component **cannot import a module, cannot use a hook, cannot hold state, cannot do anything
asynchronous, cannot reach the app's runtime, and cannot read the app's sandbox.** It also
**cannot reference anything declared outside itself** — not an import, not a top-level `const` in
its own file. Identifiers resolve against the extension's globals, which hold `@expo/ui` and
nothing else.

So it can reach neither SQLite nor the catalog nor `formatRange`, and every value it draws
arrives as a prop. Which is why `CountdownProps` is **display-ready strings and never raw data**:
`dates` is already `Apr 3-10, 2027`, and `caption` is already singular or plural. The app
formats; the widget only lays out. A widget choosing between "day" and "days" would be a
conditional in the one place in this codebase that cannot be tested.

It also means the gradient's four stops are **copied** into the widget file as literals. That is
the share card's and the splash overlay's sanctioned exception — the sky gradient is dark in both
schemes, so a theme token would invert and leave white text on near-white — but it carries the
same standing obligation: **if `SkyGradient` moves in `theme.ts`, that file has to move with
it, and nothing checks it.**

**Three colours are copied, not one**, and the newest is the teal on the date line: `#2FB5AF`,
which is dark-mode `brandTeal` and `accentText` (they are the same value in that scheme). The
same obligation covers it. The DARK value is correct unconditionally here rather than by
coincidence — this surface is the sky gradient in both schemes, so light mode's `#0A6E6B` would
be a near-black smudge on it. **Copy the dark value of any token this file ever needs, and say in
a comment that you did.**

It is drawn at full opacity and that is load-bearing. The white it replaced was faded to 60%,
which is how a neutral stays subordinate; fading a saturated colour the same way takes it to about
2:1 and leaves a muddy smear instead of a brand colour. On the gradient's upper middle (~`#2B4063`)
the teal lands at **4.1:1** — under the 4.5:1 a paragraph needs and comfortably over the 3:1 that
text at this size is held to, which is the right trade for a date being glanced at. **A colour on
this gradient has to be measured against the stop it actually sits over**, not against the darkest
one, which is the same rule `goldText` learned on area washes. The face is the system one, because `BrandFontsProvider` loads
Pacifico and Berkshire Swash at runtime and they therefore do not exist in the extension at all.

### A timeline, not a snapshot, and that is the whole value

`updateSnapshot` would set the number once and leave it there until the app next ran, so a
countdown would be wrong by morning. `updateTimeline` takes `{ date, props }[]` and iOS draws the
entry whose date most recently passed, so **one entry per local midnight decrements the number
with the app never running at all** — which is the only thing a widget does that a notification
cannot.

Three details are load-bearing:

- **The first entry is dated midnight THIS MORNING**, already in the past. An entry list starting
  at the next midnight leaves a newly-added widget blank until tomorrow.
- **`tripOn` is asked per DAY, not once.** So the entries roll from "47 days to go" through
  "Day 1" to the next trip by themselves, and a trip starting and ending while the app is closed
  is still drawn correctly.
- **Runs of identical days collapse to one entry**, because iOS holds an entry until the next is
  due. Somebody with no trip gets one entry rather than sixty-four copies of the empty state.

`MAX_ENTRIES` is 64 — about nine weeks. Past the last entry iOS keeps drawing the final one, so
that is the point at which a countdown left completely alone goes stale; every foreground rewrites
the whole timeline, so reaching it means having a trip booked and not having opened the app since
summer. The alternative is thousands of entries for a trip planned two years out.

**`localMidnight` uses the LOCAL `Date` constructor**, the same deliberate exception `reminderDate`
and `todayISO()` take. A countdown turns over when the day turns over where the phone is.

### The booking line has no "opens today", and a test is why

A `window.inDays === 0` branch reading "Dining opens today" was written first and was **dead
code**: `bookingWindow` reports `open` on the sixty-day morning itself, never `waiting`, so
`waiting` always means `inDays >= 1`. A headless case caught it. The behaviour that replaced it is
better anyway — on the one morning that matters the widget shows "4 still to book", which is the
actionable fact, where "opens today" is news the user set an alarm for.

Checked headlessly with `npx tsx`: **38 cases, all passing** — the plural boundary at one day,
the handover to `Day 1`, rollover to the next trip, a finished trip being ignored, the earliest
upcoming trip winning whatever the array order, a resort missing from the catalog falling back to
the rolling rule, plan counts scoped to the right trip, "no plans" not claiming everything is
booked, entry dates strictly increasing at 24-hour gaps, and the cap. Not committed, for the
reason the steps and reminders tests were not: it would mirror the implementation.

### Verify it reached the bundle, and search UTF-16 when you do

`src/lib/widgets.ts` reaches the widget through a `require` inside a `try`, because
`expo-widgets` resolves its native module with the NON-optional `requireNativeModule` and
`createWidget` runs at module scope — so a static import would take the whole app down on launch
in Expo Go and on every binary up to build 9. `@expo/ui` had never been imported by this app
before this feature, and whether IT tolerates a missing native module is undocumented too; the
`try` covers both.

**Metro treats a `require` inside a `try` as an OPTIONAL dependency**, which means a path it
cannot resolve is left as a literal rather than failing the build. That is precisely the shape
where a typo ships green and the widget simply never registers, so the export is worth checking:
`npx expo export --platform ios`, then search the Hermes bundle for a string that exists only
inside the compiled layout.

**Search it as UTF-16, not ASCII.** The compiled layout is one long string literal, and a single
non-ASCII character anywhere in it — an em dash in one of its comments is enough — makes Hermes
store the whole thing as two-byte characters. An ASCII grep then reports the widget missing from
a bundle that contains it. That produced a confident wrong diagnosis once, and a "fix" to a
non-existent bug, before the encoding was the thing that got checked.

### A `Spacer` spends space on nothing, which took three goes to learn

The medium widget was reported as bland twice, and the first fix made it no better. Worth
recording in full because the wrong diagnosis was reasonable both times.

**Build 12's attempt was wrong in a way that typechecked, exported and verified clean.** The
original layout was an `HStack` of two `VStack`s with a `Spacer` between them, which put the
number against the left edge and the trip against the right with a hole in the middle. That was
replaced by one column — and two VERTICAL `Spacer`s, which moved the hole from the middle to
between the rows, left the number hugging the left of a 338pt box, and nudged the type by about
15%. Reported again, in almost the same words: "still small font and very spaced out and
empty/bland."

**A `Spacer` is not layout, it is the absence of layout.** It fills with nothing, so any box whose
widest element is a short phrase has nothing to spend the remaining width on — and the only way to
make a 338pt row look deliberate with a short phrase in it is to shrink everything until the
emptiness reads as margin. That is the trap, and type-size nudges are its symptom, not its cure.
A `Spacer` earns its place when it holds two REAL things apart, which is why the name and the
dates now sit at opposite ends of one row and the only vertical one anchors the bar to the
bottom.

**The fix is information shaped like the space available.** A dining progress bar spans the full
width because a bar is the one element that WANTS to be 338pt wide, and it says something that
changes as the trip is planned. `CountdownProps` therefore carries `booked` and `total` as
NUMBERS — the one deliberate exception to that type being display-ready strings, because a ratio
cannot be recovered from `6 still to book` and dividing two integers is arithmetic rather than a
judgement the untestable extension has to make.

**`tint` exists and `@expo/ui`'s modifier directory listing does not show it.** It is declared
inline in `modifiers/index.d.ts` rather than as its own file, so `ls` reports no way to colour a
`ProgressView` and the type definitions report the opposite. That nearly cost a hand-rolled bar
built out of backgrounds and frames. **Grep the index, do not list the directory.** The track
behind the bar is the system's own and still cannot be coloured, which is the one part of this
left unverified until it is on a screen.

**Grep for `export declare const` as well as `export declare function`, and this cost a wrong
answer twice.** A note here previously stated that this version has no plain `background`
modifier and only the deprecated `backgroundOverlay` — used to justify leaving the progress
bar's track alone. **It was wrong.** `background(style, shape?)` is real, lives in its own
`modifiers/background.d.ts`, and is re-exported from the index; the earlier grep searched for
`export declare function` across the index and found only the deprecation comment that *mentions*
it. Most modifiers are arrow consts, not functions. `offset({x, y})` and `opacity(v)` were
missed the same way, and both turned out to exist when the star field needed them. There is also
a `Background` COMPONENT for drawing an arbitrary view behind another, which is what the
docstring points at for anything a shape style cannot express. So the bar's track is now a
one-modifier change whenever it is wanted — it is still deliberately unshipped, but no longer
for want of an API.

**This is the third instance of the same mistake** — `tint`, then `background`, now `offset` —
and all three were "the library cannot do this" conclusions reached by searching for the wrong
shape. The reliable check is to grep the index for the bare NAME followed by `(` or `:` and read
what comes back, rather than for a declaration keyword.

**`fill` has to be applied per layout, not once per element.** `frame({ maxWidth: 1000 })` on the
trip name is right in the small widget and wrong in the medium one, where the name shares a row
with the dates and a full-width line shoves its neighbour off the edge. `solo` spreads it only
into the single-column layout for that reason.

**Raising the `minimumScaleFactor` floors was the other half of the alignment fix.** A line that
never shrinks cannot be centred by shrinking, so the crooked-glyph artefact is prevented rather
than corrected. 0.6 let a 46pt numeral fall to 28pt before anything stopped it.

**And the delivery lesson, which cost a round of its own.** When the report came back a second
time the instinct was that the update had not landed — it had. The layout is rewritten into App
Group storage at module scope on EVERY launch (`WidgetObject.swift` line 8), the extension
re-reads it from storage on EVERY render (`EntryView.swift` line 28), and its JS cache is keyed by
the layout source string itself, so a changed layout is a different key. **There is no stale-layout
path, so "it looks the same" always means the design is the same, never that the code did not
arrive.** Check the mechanism once, write it down, and then believe the tester.

**All of this ships over the air.** The layout lives in the JS bundle, so a rewrite reaches an
installed binary in minutes with no build and no review — which is what makes iterating on a
surface that cannot be rendered on Windows tolerable at all. Confirm the fingerprint still matches
the installed build before publishing, or the update reaches nobody while reporting success.

### "Off-centre" meant off centre, and overflow was eating the type

The fourth report on the same widget, and it contained two faults that had each survived three
rounds. Both are recorded because the wrong reading was defensible each time and the right one
was in the words.

**"Off-centre" was read as "crooked" twice, and it meant "not centred".** The first fix chased a
real `minimumScaleFactor` artefact — a shrinking `Text` keeps the width it was offered and centres
the scaled glyphs in it, so two lines shrinking by different amounts sit at different indents —
and pinned every line to the leading edge to cure it. The complaint came back twice more, the
third time as "it may be left aligned as there is a lot of open space on the right." It was left
aligned, deliberately, by me. **When a report names a direction, take the direction literally
before reaching for a mechanism that explains it away.** The artefact was real and is handled by
the scale floors, which is where it belonged all along.

So alignment is now **per family**: `center` for `systemSmall`, `leading` for `systemMedium`. A
square widget holding a numeral and three short lines reads as a card when centred and as text
that fell to one side when not; at 338pt wide, centring four short lines of different widths
would put a ragged column down the middle, which is worse than any edge. One choice cannot serve
both, which is why the earlier attempts to find one kept failing.

**And the type sizes in the source were never the type sizes on the screen.** The medium layout
had grown to six rows — name, dates, numeral, unit, a "1 of 7 booked" label, a bar and a booking
line — inside roughly 126pt of usable height. SwiftUI resolves an overflowing stack by letting
`minimumScaleFactor` shrink the text, so **raising every font size produced a layout that
rendered smaller than the one before it.** "The fonts are still small" was not a disagreement
about taste and not a delivery failure; it was overflow, and it is the second time on this
surface that a reasonable-sounding fix made the reported symptom worse.

The medium widget is four rows now and the row count is the fix: name and dates at opposite edges,
numeral and unit on a shared baseline, the booking line, the bar. The dropped row is the one that
was redundant anyway — "1 of 7 booked" sat above "6 still to book", two true statements about one
fact. **The bar carries the proportion and the booking line carries the number**, and that split
needs no second label.

**The diagnostic to reach for first, on any stack inside a fixed-height box: count the rows
against the height before touching a font size.** A `minimumScaleFactor` floor is what makes
overflow silent — without one the text would clip and the fault would be obvious.

**Four rounds on a surface that cannot be rendered from this machine is three too many, and the
missing input was a screenshot.** Every round was reasoned from source, and every round the source
was consistent with what was reported — which is exactly the condition under which reading more
source produces another confident wrong answer. Ask for a photograph of the widget before the
second attempt, not the fourth.


### What the screenshot said that four rounds of reading source could not

It arrived on 2026-12-17 and answered in one look what three rewrites had guessed at. Both of the
faults in it were invisible from the source, and one of them is a SwiftUI behaviour worth keeping.

**The type really was being shrunk, and the picture gives the number.** The medium widget is 338pt
across and rendered about 1000px wide, so at 2.96 px/pt the numeral's cap height of ~105px works
out to roughly 35pt — a **49pt glyph from a 68pt font**, which is `minimumScaleFactor`'s 0.75 floor
almost exactly. That is the overflow theory confirmed by measurement rather than by argument, and
it is a cheap check to repeat: measure a glyph against the card's known width and compare it with
the size in the source. If they disagree, the stack is overflowing and no font-size change will
help.

**A `Spacer` spreads only in a stack that has the width to spread in, which the nested one did
not.** This is the real find. The name and the dates sat correctly at opposite edges, because that
`HStack` is a direct child of the outer `VStack` and inherits its full width — the `ProgressView`
underneath, with its `maxWidth`, is what gives the column that width in the first place. The
booking row was one level deeper, inside a `VStack` wrapping it together with the bar, and it
**hugged its content**, leaving the right third of the card empty. Four reports of "a lot of open
space on the right" were describing one misplaced level of nesting.

So: **in a widget layout, keep every row a direct child of the outer stack.** A wrapper added to
group two rows together is not free — it re-proposes the width, and a `Spacer` inside it divides
the content's width rather than the card's. The medium layout is three direct children now, and
the booking line sits at the trailing edge of the numeral's own row, which is what finally spends
the width on information instead of on nothing.

**The bar renders, and the note above it that called the track "unverified" can be retired.** At 0
of 7 booked a `ProgressView` draws only its track, which on this gradient is a faint line. That is
honest and it is quieter than it should be. A `ZStack` holding a `Capsule` behind it would give
the channel some contrast, and it was written and then **deliberately taken back out**: neither
component has ever rendered in this app's extension, the extension's JS shell ships inside the
BINARY rather than over the air, and a view type the shell cannot build takes the whole layout
down. A blank widget is a far worse outcome than a quiet bar, and bundling that risk into the same
round as a layout fix would make a blank widget ambiguous. It goes in a round of its own.

**The screenshot also proves delivery works end to end**, which retires the last of the doubt about
it: the card in the picture is unmistakably the layout published two hours earlier, progress bar
and all. Over-the-air really does reach the widget, on a relaunch, exactly as the mechanism said.
### The night sky, and the first new view types the extension has ever drawn

Asked for on 2026-12-19. The widget was the only sky surface in the app with no stars — the
share card, the itinerary poster and every `SkyCard` have carried them since they shipped.

**It needed `ZStack` and `Circle`, and neither had ever rendered in this extension.** That is
the same risk that kept the progress bar's track unshipped: the extension's JS shell is compiled
into the BINARY, so a view type the shell cannot build takes the whole layout down and leaves a
blank widget. Both are exported from `@expo/ui/swift-ui`'s index — `Circle` via
`export * from './Shapes'` — and the installed version is the one build 12's shell was compiled
from, so it should hold. **It cannot be verified from Windows**, which is why this shipped as a
round of its own: bundled with anything else, a blank widget would be ambiguous.

**Percentages became offsets from the CENTRE**, because a `ZStack` centres its children and
SwiftUI has no percentage unit. `8%` of the width is `(0.08 - 0.5) * span`, a negative number
meaning "left of centre". The horizontal span is per family and the vertical one is not: both
widgets are about 158pt tall and only the medium is wide, so one vertical number serves both and
the field stretches sideways rather than being cropped.

**The stars are siblings of the content, not a layer wrapped in a stack of their own.** `offset`
reserves the view's original centred space rather than removing it from the layout, which is
harmless for decoration sitting behind everything — and a nested stack is what emptied the right
third of this card for four rounds, so one is not introduced where it buys nothing.

**The gradient moved from the column to the `ZStack`**, since `containerBackground` belongs to
whatever is now the root view. The ZStack needs an explicit `frame({ maxWidth: 1000, maxHeight:
1000 })`, because a ZStack sizes to its largest child and its largest child would otherwise be a
3pt circle. A large finite number rather than Infinity, for the reason the bar already uses one.

**A FOURTH copied constant**, joining the four gradient stops, the teal and the white. `STARS` in
`sky-card.tsx` is the original and the widget cannot import it. Same standing obligation, still
unchecked by anything: if the field moves there, it moves here. The values are a touch larger and
brighter than the card's, deliberately — a card is looked at and a widget is glanced at from arm's
length, and 1.5pt at 0.3 opacity does not survive that.

### Free and ungated, and not in `PremiumFeature`

Three reasons, in order of weight. A widget is the strongest retention surface an app has,
because it puts the product on the home screen of somebody who has not opened it — gating that
means only people who already pay are reminded the app exists. It is a readout of a countdown the
free tier already shows, so charging for it charges twice for one number. And there is no decent
way to gate it: iOS lists every widget in the gallery whether the app likes it or not, so a
locked one is an advert sitting on a home screen. Same family of reasons as the share card and
trip sharing. **Do not add a widget gate.**

`WidgetSync` is a component that renders null rather than a provider, because nothing consumes
it — there is no permission to request and no switch to show, since a widget is added from the
home screen gallery and not from Settings. A provider supplying an empty context would be a lie
about what it does, and a bare hook that must be called exactly once is a rule nothing enforces.
It reconciles on a trips, plans or catalog change and on foreground, **never on a timer**, for
`use-sync`'s reasons. Foreground still matters even though the timeline counts down on its own,
because the entries encode facts as they were written: a booking line goes stale the moment a
plan is booked, and choosing a resort changes which of Disney's two rules the trip falls under.

### `expo-widgets` adds the APNs entitlement whether you want it or not

**Upstream bug in 57.0.28, and it reaches signing.** `withIosWidgets.js` puts
`withPushNotifications` in its plugin list unconditionally (line 66), and that plugin's body sets
`mod.modResults['aps-environment'] = 'development'` without ever consulting the
`enablePushNotifications` prop — the prop is used only for an Info.plist key. So
`npx expo config --type introspect` now reports `aps-environment: development` on an app that
sends no push of any kind and has `enableBackgroundRemoteNotifications` off.

It is the same shape as `expo-image-picker` adding `RECORD_AUDIO` on Android, and it does not have
the same cheap fix: **there is no `blockedEntitlements`**, and **`ios.entitlements` in `app.json`
cannot override it** — that object is the base the entitlement mods receive and mutate, not the
last word, so a plugin that writes the key still wins.

**Fixed by `plugins/with-no-aps-environment.js`**, this repo's first local config plugin: four
lines of `withEntitlementsPlist` that delete the key, plus the reasoning. It was worth doing rather
than ignoring, for two reasons past the principle that an app should not claim a capability it
never exercises. EAS syncs capabilities from the entitlements, so leaving it in has EAS enable
**Push Notifications on the Apple App ID** by itself — a silent change to the App ID for a feature
that does not exist. And `development` is the wrong value in a store build, which wants
`production`; a signing surprise on a first App Store submission is an expensive way to learn that.
Nothing is lost: a LOCAL notification needs no APNs entitlement.

**It is listed FIRST in `plugins`, and the ordering runs backwards from the obvious guess.** A
plugin EARLIER in the array has its entitlements mod applied LATER, so first in the array means
last to run. Listed after `expo-widgets` — where it plainly belongs — the entitlement came back,
and the tell was that `aps-environment` had moved to the END of the entitlements object: deleted,
then written straight back. **The failure mode is silent and looks exactly like the plugin not
working.** Verify with `npx expo config --type introspect`, where the app's `entitlements` should
now show only `com.apple.developer.applesignin` and `com.apple.security.application-groups`. The
widget target's own entitlements are generated separately and only ever held the app group, so
they are untouched.

**Do not grep the introspect output for `aps-environment` — the plugin's own FILENAME matches.**
`./plugins/with-no-aps-environment` is printed in the `plugins` array, so a substring search
reports the entitlement present on a config where it has been correctly stripped. Read the
`entitlements` object itself. This produced one false alarm already, on a tree that was fine.

**It held in a real signed build, which is stronger evidence than introspect.** Build 11's `.ipa`
was downloaded and the embedded entitlements plist read out of the Mach-O: `application-identifier`,
`beta-reports-active`, `com.apple.developer.applesignin`, `com.apple.developer.team-identifier`,
`com.apple.security.application-groups`, `get-task-allow`, and no `aps-environment`. The widget
target's own blob carries the app group and nothing else. **Introspect runs the mods on Windows;
only the artifact proves what Apple signed.** Unzipping the `.ipa` and extracting the embedded
`<?xml … </plist>` region from the binary is a two-minute check and the only one that answers the
question — `expo prebuild --platform ios` cannot run on Windows at all.

**Delete the plugin when `expo-widgets` gates its own.** A later SDK that respects
`enablePushNotifications` turns this into a no-op, and a no-op plugin is one more fingerprint
source and one more thing to explain.

### What is untested, and what cannot be tested from here

- **Everything visual, and the only cure is a screenshot.** A widget needs a development build at
  minimum and none of it renders in Expo Go — the library says so itself — so from Windows the
  checks available are a typecheck, the directive transform, and the compiled string's presence in
  the bundle. **All three passed on all three layouts that were reported wrong**, which is the
  thing to understand about them: they prove the code arrived, never that it looks right. Ask the
  tester for a photograph of the home screen on the FIRST report, not the fourth. One picture
  ended four rounds of this; see the section above for what it contained.
- **`containerBackground` is iOS 17+** and the widget's own floor is 16.4, so on 16.4 to 16.7
  the gradient does not apply and white text lands on the system widget background. No fallback
  was added: the only ones available either draw an inset rectangle with a visible seam on the
  overwhelming majority of devices, or replace the gradient with a flat fill everywhere. Flagged
  rather than papered over.
- **The deep link is a guess that degrades safely.** `widgetURL` is set to
  `magicaltracker://trip/<id>`, by analogy with `magicaltracker://auth`, which works. If the route
  does not match, the tap opens the app at home — which is most of the value anyway. Note that
  `widgetURL` is in the installed `@expo/ui` and is **absent from the SDK 57 documentation page**,
  which is worth knowing generally: that page understates what `@expo/ui/swift-ui/modifiers`
  actually exports, and the type definitions in `node_modules` are the better reference.
- **Lock Screen families are deliberately not shipped.** `accessoryCircular`,
  `accessoryRectangular` and `accessoryInline` render in a monochrome vibrant mode where colour
  is ignored, so they need a layout designed for that rather than the same one in a smaller box —
  and adding a family needs a binary, so it is not a thing to guess at. `AccessoryWidgetBackground`
  exists in `@expo/ui` for when it happens.
- **`Text` can take `date` with `dateStyle: 'relative' | 'offset' | 'timer'`** and auto-update
  without any timeline at all. Not used, because Apple owns the wording and the format, and this
  design wants a bare numeral at 42pt and `Day 3` during the trip. Worth remembering as the
  cheaper option if the timeline ever becomes a problem.

### Build 10 failed first, on a nested copy of `@expo/ui`

The first attempt died in the Xcode step with two Swift errors:

    cannot find type 'WidgetKitModifiers' in scope
    type 'ViewModifierRegistry' has no member 'widgetKit'

**Nothing was wrong with this app's code, and nothing was wrong with `node_modules` either.** The
chain:

- `npx expo install expo-widgets` installed **57.0.28**, which is NEWER than the `~57.0.20` that
  `expo@57.0.24`'s own `bundledNativeModules.json` pins. Worth knowing on its own: `expo install`
  does not always land on the SDK's pinned version.
- `expo-widgets@57.0.28` declares `"@expo/ui": "~57.0.26"` as a real dependency, and
  `ios/Widgets/WidgetModifiers.swift` assigns `ViewModifierRegistry.widgetKit`, a symbol
  `@expo/ui` only grew in 57.0.26.
- This repo already pinned `@expo/ui` at `~57.0.19` — the SDK's number — so npm hoisted 57.0.19 to
  the root and nested a correct 57.0.26 under `node_modules/expo-widgets/node_modules/`.

So JS resolution was right: `expo-widgets` imported the 57.0.26 beside it. **CocoaPods is not
npm.** Autolinking resolves ONE pod per native module, it took the hoisted root 57.0.19, and the
Swift in the newer `expo-widgets` referenced types that pod does not contain.

**The general rule, which is the thing to keep:** for a JS-only package a nested duplicate is
invisible and harmless. For a package with native code it is **fatal and invisible until the build
machine compiles it** — and the error names a Swift symbol, which looks like a bug in the library
rather than a version skew in your own tree. When an Xcode step fails on a missing type from an
Expo package, check for a nested copy of the package that defines it before anything else:

    ls node_modules/<dep>/node_modules            # a nested native module is the suspect

The fix was raising the root pin to `~57.0.26`, which **still satisfies the SDK's own `~57.0.19`**
— a tilde on a patch version allows anything below 57.1.0 — so nothing was forced out of the SDK's
supported range, and npm then deduped the nested copy away. Verified afterwards that exactly one
`@expo/ui` remains and that it carries both `WidgetKitModifiers.swift` and
`public static var widgetKit: WidgetKitModifiers?`.

This is also why the upgrade was the right direction rather than downgrading `expo-widgets`: the
widget uses `containerBackground` and `widgetURL`, and both go through that same `widgetKit`
registry. Pinning `expo-widgets` back to 57.0.20 to match an older `@expo/ui` would have given up
the gradient and the tappable widget to avoid changing one line in `package.json`.

**The SDK has since caught up, and the hand-made pin is now the SDK's own.** `expo@57.0.34`'s
`bundledNativeModules.json` pins `@expo/ui` at `~57.0.26` and `expo-widgets` at `~57.0.28` —
exactly the pair this repo arrived at by hand. So `expo-doctor` now passes on them rather than
tolerating them, and the versions are no longer a local deviation to defend. Worth knowing before
anyone "corrects" them back toward 57.0.19.

### The fingerprint, and build 10

`expo-widgets` and `@expo/ui`'s iOS directory are both native, and `app.json` gained two plugin
entries, so this moved the runtime version again — **`80d2e5887ec3...` (140 sources) to
`24e07a25fc05...` (166 sources)**. The new sources are `node_modules/@expo/ui/ios`,
`node_modules/expo-widgets/ios`, the twenty-odd files of that package's config plugin,
`plugins/with-no-aps-environment.js`, `expoConfig`, and `expoAutolinkingConfig:ios` rehashing.
(Two earlier readings never corresponded to a build and are recorded only so they are not
mistaken for one later: `4e0a550419bc...` at 165 sources, before the local config plugin, and
`611c5d6de4a8...` at 166, before `@expo/ui` was raised to 57.0.26.)

Which means **reminders, the rating prompt and the widget all ride ONE binary together**, and the
ordering trap recorded under Asking for a rating covers three features rather than two. It also
means this batch is what the native-batching rule was waiting for: three native additions in one
binary instead of three binaries, which is the build-6 lesson applied rather than restated.

**Build 10 errored and build 11 is the one that carries them.** Build 10 died in the Xcode step on
the nested `@expo/ui` above, at runtime `611c5d6de4a8...`; build 11 finished 2026-12-13 from commit
`095254f` at `24e07a25fc05...`. `eas build:list` is the record — a build number in this file is a
claim, and build 10's exists only as a failure.

### Build 12: the patch sweep and the permission keys

Nothing about a feature, and it still moved the fingerprint: **`24e07a25fc05...` to
`704b598a665b...`, still 166 sources**. Same source set, different contents — which is the shape
worth recognising, because a count that does not move reads like nothing happened.

Two changes, both from reviewing build 11 rather than from building anything:

- **Twelve packages were behind their SDK-pinned patch versions**, `expo` itself at 57.0.24
  against `~57.0.34`. `npx expo install --fix` does **not** bump `expo` itself — it resolves
  against the installed `expo`'s own `bundledNativeModules.json`, so it fixes everything that
  file pins and leaves the file's owner alone. The sequence is `npm install expo@~57.0.34`, then
  `npx expo install --fix` again against the new pin list, then `npx expo-doctor`: 21/21.
- **Three unused permission keys** — see the table under Premium.

**`babel-preset-expo` came along with `expo`, so the widget transform had to be re-verified.** The
`'widget'` directive is implemented there, which makes an `expo` patch bump the one upgrade that
can silently stop a widget registering. Re-exported and searched the bundle as UTF-16: the
compiled layout is present. Do that check on any `expo` bump, not just on a widget change.

`web/tsconfig.json` survived both installs untouched this time, but check it anyway — the hazard
recorded under Project layout is still live.

## Dates

**`SyncProvider` is the innermost data provider**, below both `VisitsProvider` and
`TripsProvider`, because it has to refresh BOTH after a pull or a wipe. Mounted above
`TripsProvider` it could only refresh visits — so pulled trips were written to SQLite and never
displayed, and a wiped account's trips stayed on screen under the next user. Both looked like
sync failures when the database was in fact correct, which cost two rounds of testing.

**Never render a raw ISO date.** `2026-11-02 – 2026-11-06` reads badly for a specific reason:
ISO dates are full of hyphens, so a hyphen between two of them looks like more date rather than
a separator. `formatRange` collapses whatever the ends share — `Nov 2–6, 2026`,
`Oct 30 – Nov 3, 2026`, `Dec 30, 2026 – Jan 2, 2027` — and `formatDate` handles a date
standing alone.

**Never ask anyone to type a date.** `DateField` is a box the size of a text field that opens a
small calendar when tapped, and it is used for EVERY date in the app — trip dates, visit dates,
resort check-in and check-out. It takes `minISO`, an optional `maxISO`, and `openOn` for the
month to show when empty: a picker floored at the park's 1971 opening would otherwise open in
1971 and need fifty years of paging, and `src/lib/calendar.ts` holds the arithmetic. The calendar is a
`Modal`, not an absolutely-positioned popover — a popover inside the home screen's ScrollView
would be clipped by it and would scroll away from the field it belongs to. A typed date is the one input where a mistake is
silent and consequential: `2027-04-31` does not exist, `2072-04-03` is a plausible slip, and a
countdown that is wrong rather than broken is a countdown nobody questions. A grid cannot produce
a date that does not exist.

**All grid arithmetic goes through `Date.UTC`.** `new Date('2027-04-03')` parses as midnight UTC
and renders in local time, so west of Greenwich every cell would render as the day before. Build
with `Date.UTC`, read back with `getUTC*`, and a date stays a date rather than becoming an
instant. The single exception is "today", which must be genuinely local — `todayISO()` in
`local-db.ts` — because someone planning at 11pm in Florida means today.

The month grid is **always six rows**, never five, so the card does not resize under your thumb
mid-tap as you page through months.

**The picker has two levels, and the second one is what makes the 1971 floor mean anything.**
The month arrows move one month per tap, which is right for a trip next spring and useless for a
meal eaten on a trip in 2019 — eighty-four taps, so in practice the past was unreachable and the
floor was a promise the picker did not keep. Tapping the month name opens a year stepper over a
twelve-month grid, and picking a month drops back onto the day grid there. Deliberately only two
levels deep: a decade grid above that is a third thing to learn, for the few people logging
something from the nineties.

The year stepper's ceiling bounds **navigation, not selection**. `log-visit` has no `maxISO` on
purpose — logging a meal on a date the phone thinks is tomorrow is a real thing across time
zones — so the stepper stops two years past the month it opened on only to stop the arrow
walking to the year 9999. The day grid still enforces the real minimum and maximum, so nothing
the stepper can reach becomes selectable that was not already.

**Months do not compare as numbers**, which is why `compareMonths` exists: `{2026, 0}` is after
`{2025, 11}` despite the smaller month field. The month grid asks it whether a whole month falls
outside the range, rather than comparing an ISO date — October 1971 is open even though only the
1st of it is.

**The depart field's minimum is the arrive date**, so a trip that ends before it starts is simply
not offerable rather than being validated after the fact. Picking an arrival later than an
existing departure clears the departure instead of silently keeping a choice that would be
rejected at save time.

`src/lib/calendar.ts` is pure and has no React in it, so it is testable headlessly — leap years,
year boundaries, the DST change, and all 132 months of a decade checked contiguous. Compile it
with `npx tsc src/lib/calendar.ts --ignoreConfig --outDir <tmp>` and import the output rather than
regex-stripping the types, which breaks on union return types.

---

## Onboarding

**A card's heading goes inside the card.** A section label floating above a surface makes the
surface look like a form bolted on under someone else's heading, and it cost a whole gradient
card to the empty state repeating what the card beneath it already said. If a screen and a card
would both carry the same title, the card wins and the screen's goes.

**The planner renders on the twilight gradient, and that is structural rather than decorative.**
It is the one surface the brand owns, shared with the countdown and the website hero, and a
planner that looks like a settings form is one nobody is excited to fill in. Everything on a
SkyCard is a colour literal — white, `#E5B45F` gold, or white at an explicit opacity — because
the gradient is dark in both schemes and theme tokens invert underneath it.

**Progress is shown by tinting, not only by a badge.** A visited venue row and a stayed resort row
carry a wash of their own area/tier colour at 0.10, so coverage is legible while scrolling rather
than only visible in the tick. Only the done rows get it — 366 tinted rows would be a wall, and
the done ones are the minority for a long time.

**A list row shows CHARACTERS as well as SIGNATURE.** The detail screen had said "Character
dining" from the start and the row said nothing, so the only way to find a character meal while
scrolling was to already know which ones they are. Both badges are gold, matching the detail
screen: a row that marks a fact one colour and a screen that marks it another reads as two
different facts. The data was never the problem — all 13 character venues agree across
`venues.csv`, the bundle and Postgres, in both the `is_character_*` columns and the
`character-dining` tag.

**`CatalogMap` knows nothing about venues or resorts.** Callers map their own rows to `MapPlace`
— id, name, coordinates, a `RampToken` tone, and two display lines — which is why Resorts got a
map for about thirty lines instead of a second copy of the file. The only real differences were
which colour map to index (`AreaTone` vs `TierTone`) and which strings go on the card, and both
are the caller's business. `SkySegment` is shared for the same reason: one copy means the
too-faint-to-read version of that control cannot come back on only one screen.

**The row-to-`MapPlace` mapping lives in `src/lib/map-places.ts`, not in the callers.** It
started in the two tabs, which was fine at two; the focused map made it three, and three copies
of "which ramp and which two strings" is how a venue comes to read one way on the Dining map and
another on the map you reach from the restaurant itself. Plain functions, not hooks — the callers
already memoise, and a hook would force them to.

**Shared styles carry no `flex`.** `skyInput` had `flex: 1`, which is correct inside Dining's row
next to the Filters button and wrong as a direct child of the header's column, where it stretches
to fill the height instead of staying 48pt. Sizing is the layout's business; add `flex` at the
call site.

**List screens open with a `SkyHeader`.** Dining and Resorts were a black-on-grey title over a
grey search field, which is a settings screen. The twilight band gives them the surface the
planner and the countdown use, with the search field and the coverage bar inside it. The safe-area
inset goes INSIDE the gradient so the colour runs under the status bar instead of stopping in a
line beneath it, and only the bottom corners are rounded.

**To tint a surface in a theme colour, lay an absolutely-positioned fill at low opacity behind
the content** rather than computing an rgba. `AreaTone`/`TierTone` resolve to theme hexes, and a
wash View needs no colour maths and no new tokens. Used by the passport's area tiles and the
home screen's action and stat cards.

**The planner lives on the home screen, not behind a button.** Planning is the app's main job, so
it belongs on the first screen for the same reason Expedia and Trivago put the search box on
theirs. `TripPlanner` is defined once and rendered in both places it appears — inline on home and
in the `/new-trip` modal — because two copies of a form with a date range and a resort search in
it would drift within a week. It collapses to a header once a trip exists, since by then the
countdown is what someone opened the app for.

**The trip name is derived from the dates, not asked for.** "What do I call this trip?" is a
question nobody wants between choosing dates and seeing a countdown, and `April 2027` is what they
would have typed.

**"It stays editable" was written here and was false for months.** `name` was written by `addTrip`
and by no other statement in the app, so a trip was called whatever the planner derived and stayed
that way for good. Reported from use on 2026-12-16 — "surprisingly that currently does not exist" —
and the surprise is the point: the line above had claimed the opposite the whole time, so anybody
reading this file would have assumed it worked and anybody reading the code would have had no
reason to look. **Exactly the shape of `setResort` having no caller**, which this file also records,
and of the booked pill vanishing when a meal moved onto a day. All three were a capability
described in prose with no code path, and in none of the three did anything fail.

`renameTrip` is in `use-trips`. Two things about it are load-bearing:

- **Blank falls back to the derived name rather than storing an empty string.** Every screen prints
  `trip.name` directly, so `''` is a trip with no name anywhere — and the fallback is already
  written down, because it is whatever creating the trip would have produced. That is why
  `suggestedTripName` moved out of `TripPlanner` and into `calendar.ts`: creating and renaming must
  agree, and a second copy of the month table is how they come to disagree about a trip crossing a
  year. Nine headless cases, including `Dec – Jan 2028` taking the END year.
- **The name is now in the hero card and the navigation title is empty.** The name had only ever
  been the header title, which is why there was nothing to tap — and the rule for this was already
  here: if a screen and a card would both carry the same title, the card wins and the screen's goes.
  The card is also the only one of the two that can carry an affordance, so it reads `April 2027
  Edit` rather than being a silently tappable title. `headerBackButtonDisplayMode: 'minimal'` means
  nothing downstream reads the title it replaced.

**The general rule, and this file is now three for three on it:** a sentence here saying the app can
do something is a claim about code, and the cheap check is to grep for the writer. A capability with
no caller fails silently and forever, because there is nothing to fail.

**The first-run pass is the retention play, not a nicety.** A new install gets "which of these
have you eaten at?" over two dozen well-known places, and thirty seconds later has a populated
passport, a percentage and usually a tier. The alternative is an empty grid and a "Log your first
visit" button.

**Those picks are computed, never typed.** `src/lib/onboarding-picks.ts` scores venues from flags
already verified in the catalog — signature, character dining, reservations, table service — with
a score floor and a per-area cap so the list spans the property. A hand-written list of famous
restaurants is exactly where a place that closed in 2019 gets in. It is a *recognisability proxy*
standing in for popularity data that does not exist yet; swap it for real counts when
`venue_stats` has them.

**Onboarding visits carry `date_exact = 0`.** Nobody remembers when they ate somewhere years ago,
so those rows get today's date as a sort key and every screen that would print it shows "date not
set" instead. Inventing a date the user later sees and does not recognise is worse than admitting
the gap.

**"Has onboarding run?" is stored, not inferred.** "Has any visit been logged?" looks like the
same question: someone who genuinely skipped would otherwise be asked again on every launch.

---

### Meeting Mickey, and why the character flags cannot score it

Added 2026-12-11 as `meet-mickey`, a seventh quest: see Mickey in all four theme parks. Four
steps, one per park, fully manual — every step starts `false` and only a tick moves it.

**It looks half-observable and is not, for two reasons that are both in the data.** The catalog
carries `is_character_dinner_dining`, `is_character_breakfast_dining` and a `character-dining`
tag, so "they logged a character meal at EPCOT" looks like it should tick EPCOT off. But of the
thirteen character venues only five are in a park at all — most of the Mickey meals are at
resorts, Chef Mickey's at the Contemporary and Topolino's at the Riviera. And **nothing records
WHICH characters turn up**: Akershus and Cinderella's Royal Table are princesses, The Crystal
Palace is Pooh, Story Book Dining is Snow White. Scoring this off the flags would tick Magic
Kingdom for somebody who sat down with Winnie the Pooh and never saw Mickey. Fixing that needs a
per-character column, which is a catalog of meet-and-greets rather than a column.

Seeing him is mostly not a meal anyway — a queue, a parade or a stage show, none of which leave a
row behind. Same case as `NIGHTTIME_SHOWS` and the same answer.

**The steps name the park and nothing else, deliberately.** Where to find him is the one fact
worth adding and the one fact that goes stale: his meet-and-greet locations move, and the live
times are in Disney's own app. A location typed in here would be wrong within a season and
nothing in this repo would catch it. This is the opposite call from the Monorail Bar Crawl, which
names its resorts — the difference is that a resort does not move and a character does.

Adding it needed **no migration**: `challenge_marks` keys on free-form `(challenge_id, step_id)`
text with no whitelist, and every passport count is derived from `challenges.length`. The site's
"more than thirty stamps" copy also stays true. Two comments in `challenge/[id].tsx` said "the
six challenges that have them" and now say "the quests", because a hardcoded count of the manual
set had already gone stale once by being written down.

**Large challenges are tiered** — Bronze 25%, Silver 50%, Gold 75%, Platinum 100% — because "4
of 61" reads as hopeless where "16 more for Silver" reads as a next step. Pavilion challenges
stay all-or-nothing: eleven countries is a small complete set, and nobody claims a partial
Drinking Around the World. Tier medal colours are literal, not theme tokens — bronze is bronze
in both themes.

**Passport denominators have two exclusions, and both exist so 100% stays reachable.** Events are
out — a seasonal dessert party must not make a park uncompletable for someone who visits in June.
Permanently-closed venues are out — you cannot eat somewhere that no longer exists. Resort
coverage counts only `ownership = 'disney-owned'`: Shades of Green is restricted to US military
eligibility, and partner hotels are a different product.

**Events are hidden unless asked for.** The 26 `venue_kind = 'event'` rows are ticketed parties
and festivals, not places you sit down to eat, so the default list excludes them and the Type
filter is the only way in. They are excluded from passport denominators for the same reason — a
seasonal dessert party must not make a park uncompletable for someone who visits in June.

**The eleven World Showcase pavilions are defined twice and must agree** —
`scripts/vocabulary.mjs` for the data tooling and `src/hooks/use-passport.ts` for the app.
`outpost` is a legal `sub_area` but is NOT one of the eleven. It was in the vocabulary list once,
and the result was the validator reporting Drinking Around the World as permanently uncompletable
because no bar would ever be tagged in Refreshment Outpost.

**Pavilion challenges count pavilions covered, not venues visited.** A drink at either Mexico bar
completes Mexico. `require: all` over the tagged venues would demand all 47 bars.

### There is no name unless you ask for one

"Welcome back, Jake" looks like a one-line change and is not, because **the app does not know a
name**. Three sources were considered and all three fail for most people:

- **Guest mode is the default and first-class.** No account, so no name, and that is the majority.
- **A magic link carries an email and nothing else.** Supabase never learns a name from one.
- **Apple hands over a name on the FIRST authorization only** (see Auth). Later sign-ins return
  null, so it is saved then or never.

So it is asked for, once, in onboarding, and it is optional. `use-profile` holds it in
`app_settings` under `display_name`, and `null` is a **permanent, normal state** — every caller
renders something sensible for it rather than treating it as a loading flicker. Do not reach for
`user_metadata.full_name` here; it would personalise the greeting for a small minority and show a
blank to everyone else.

**It is a provider, not a bare hook like `useOnboarding`.** Home and Settings are mounted at the
same time, so editing the name in Settings has to reach the Home tab sitting behind it. Two
independent `getSetting` reads would leave Home showing the old name until something remounted it.

It is **local and does not sync**: `app_settings` is not in `USER_TABLES`, so the nickname does
not follow an account switch and is not wiped by one. That is the right call — the phone knows who
is holding it.

#### The greeting fires once a day, and not on a floating banner

`use-welcome-back` gates on a **calendar day**, not a launch. Somebody checking a restaurant three
times in a queue does not want welcoming back twice more; a greeting on every open is wallpaper by
the third one. `welcome_last_day` is written on the first check of the day whether or not anything
is shown, so the answer is stable for the rest of that day.

**Cold start alone is most of the feature missing.** iOS keeps the JS context alive across a
backgrounded app, so Home does not remount when you return to it — which is far more common than
the app being killed. The `AppState` listener is what makes it fire at all in normal use.

**It renders inline under the wordmark, deliberately not as a banner.** `AchievementBanner` owns
the top of the screen over every route and `UpdateBanner` was pushed to the bottom specifically so
the two could not meet; a third thing in that space collides on exactly the launch this is for —
the first of the day, which is also when a sync lands the medals earned on another device.

**It does not repeat the countdown.** The trip card eight lines below already sets "47 / days to
go" at 60pt. Pairing the greeting with the same number was the first draft and it was the app
saying one thing twice before you had finished reading it once.

The negative margin that tucks the greeting under the wordmark lives on `mastheadBlock`, not on
`masthead`. With no greeting the block renders exactly as the bare row used to.

### Celebrating an achievement: a badge and a banner are different things

`use-achievements` splits them deliberately, and conflating them is the bug waiting to happen.

**The badge is derived, the banner is a transition.** Only the acknowledged set is stored, as
`achievements_seen` in `app_settings`; the unread count is `current \ seen`, computed. There is
no counter to increment, so there is nothing to drift out of step with what the user has
actually reached. The banner, by contrast, fires on a change observed WITHIN a session, tracked
in a ref. A badge should survive a relaunch; a celebration should not. Being congratulated on
launch for something earned last Tuesday is confusing rather than exciting.

**The first computation after load is a silent baseline, and the feature is unusable without
it.** Onboarding backfills twenty-odd visits in one go, so a ledger starting empty would open
the app on a stack of banners for achievements the user did not just earn — and a device pulling
a synced account's history would celebrate meals eaten years ago. Seeding the baseline costs
nothing and is the difference between a reward and a spam folder.

**A challenge card opens its own screen, and `steps` is why that screen is trustworthy.** Every
`Challenge` carries the full checklist — each place, done or not — so `challenge/[id]` renders
what the card was counting instead of re-deriving it. The rules that decide what counts (events
and closed venues excluded, pavilions counted by pavilion, tiers rounded up with `tierTarget`)
are the thing that must not fork: a detail screen with its own query is how it ends up
disagreeing with the card that opened it, which is why `useChallenge` is `usePassport` plus a
`find` rather than something narrower.

**A pavilion step has no `venueId`.** Several places inside Mexico satisfy Mexico, so the row
does not navigate and `options` carries the candidates as separate taps. Picking one for the
user would be guessing.

**A step's second line names the resort when the venue is at one**, falling back to the area.
This is the difference between a list that is complete and one that is useful: the Monorail Bar
Crawl promises "Grand Floridian, Contemporary and Polynesian" and then labelled all ten of its
bars "MK Resorts", because they share an area and not one of them carries a `sub_area`. The one
fact needed to plan the crawl was the one fact the checklist withheld. Signature dining had the
same problem for the half of it that is at resorts. Area-scoped challenges still name the LAND
instead, since repeating "Magic Kingdom" down forty rows says nothing.

**The tier ladder exists because percentages are not a plan.** `TIERS` stores fractions, which
is right for scoring and useless for someone deciding where to eat — the detail screen runs them
back through `tierTarget` so Silver reads as "31" rather than "50%".

**`remaining` is only for sets short enough to read on a card**, and stays undefined on the
tiered challenges. It is derived from `steps` rather than computed separately, and it arrives
already formatted — the Passport used to run it through `titleCase`, which lowercases first and
turned "D-Luxe Burger" into "D Luxe Burger".

**One milestone per challenge, not one per tier crossed.** Somebody who logs a backlog and jumps
from nothing to Gold is told they got Gold. Three banners climbing the ladder they skipped would
bury the actual news.

**The milestone key is `challengeId@Tier`**, so Silver on the same challenge is a distinct
unlock from Bronze and gets its own celebration. All-or-nothing challenges use `@earned`.

**Looking is acknowledging, but the highlight outlives the badge.** Opening the Passport clears
the count immediately and captures what was new into component state for the length of the
visit. Without that capture, arriving from the banner would clear the badge and show nothing to
explain why you came — `unseen` is empty by the time the list renders.

**Every milestone takes over the screen, and what separates them is intensity rather than
format.** This went through two wrong answers first. Platinum and Bronze originally arrived in
the same slim card with the same single buzz, which a tester correctly called underwhelming —
the biggest moment in the app presented as a notice. Splitting it so that only completions got
`AchievementCelebration` fixed that end and broke the other: three out of every four medals
still looked like a notification from another app, so earning one never registered as a reward.

`GRADE` in `achievement-celebration.tsx` now scales confetti, dwell and haptic beats per tier —
Bronze 14 pieces, 5.2s, one beat, up to Platinum at 30, 9s, three. Give every tier the same
fanfare and finishing stops meaning anything; give the lower tiers a different FORM and they read
as something other than a reward. `AchievementBanner` is a router over this and nothing else.

**The card's wording is per-tier, and it was wrong when only completions reached it.** Every
tier read `BRONZE — COMPLETE / All 30 of them`, which is wrong twice: Bronze completes nothing,
and you have eight of the thirty rather than all of them. `headline()` gives a rung
`BRONZE EARNED / 8 of 30 · 7 more for Silver`, computing the next target with `tierTarget` — the
same function the scoring uses, rounding included — so the number it promises is the one actually
measured against.

**"See it" opens the challenge, not the Passport.** Landing on the tab left you to find the card
that had just changed; the detail screen opens on the checklist, which for a rung is the question
being asked — which ones have I done, and what is left.

**The confetti is twenty-six plain Views, not a library, and that is a shipping decision as much
as a taste one.** A native animation dependency would change the fingerprint, which strands
every installed build from over-the-air updates — the trap documented under EAS Update. Pure
`Animated` transform and opacity ships OTA. One `Animated.Value` drives all the pieces, each
reading it through its own clamped interpolation window, so the stagger costs one native
animation rather than twenty-six.

**Confetti is suppressed under reduce-motion; the card and medal are not.** Lots of independent
peripheral movement is the pattern that actually makes people unwell, while a celebration with
no motion at all is not a celebration. `calm` starts false and may flip a frame later, which is
the right way round: the setting is usually off, and guessing late shows one extra burst instead
of silently removing it for everybody.

**All haptics live in `src/lib/haptics.ts`.** They used to be two inline calls in the banner,
which meant the only thing in the entire app you could feel was an achievement unlock — rare
enough that the first tester concluded haptics were broken, with nothing to compare against.
Logging a visit, logging a stay and adding a restaurant to a trip now tap too.

**Match the pattern to the act.** `tapSaved` is the success notification and means something was
filed away. `tapPicked` is `selectionAsync`, the light tick under a picker wheel, and is what
toggling rows in a list gets — adding places to a trip is a run of taps down a long list, where
a notification-weight buzz on each one would be both wrong and quickly unbearable.
`tapCelebrate(beats)` takes 1, 2 or 3 beats rather than being
one fixed pattern, because a lone Success pattern is exactly what an arriving text message feels
like — and because every tier gets a celebration now, so the haptic is one of the few things
left to tell Bronze from Platinum. It returns a cancel, so an early dismissal stops the phone
buzzing at someone who has already moved on.

**When haptics seem dead, suspect the phone first.** `expo-haptics` resolves its native module
with `requireOptionalNativeModule`, so every failure is silent by design — a simulator, an older
binary, and Settings → Sounds & Haptics → System Haptics being off are indistinguishable from
no haptic having been requested.

**The dwell is per-tier, and the entrance eats the front of it.** The medal lands at 140ms and
the confetti falls for 2.6s, so the card is only STILL for the remainder — which is why an
earlier 4.2s read as the thing flashing past, being three lines and a decision in about two
seconds. When another unlock is already queued behind this one, `DWELL_QUEUED_MS` applies
instead of the tier's: one visit can tip two challenges at once, and two full takeovers back to
back is eighteen seconds of scrim for a single tap.

**The dwell and the beat count are frozen at mount with `useState` initialisers.** `queued` can
flip true while the card is up, and reading it live would put it in the entrance effect's
dependencies — replaying the animation and re-firing the haptic on a card already sitting still.

**Every animation here is `useNativeDriver: true`**, which is possible only because
nothing animated is a layout property — transform and opacity, no height, no margin. It runs on
the UI thread and cannot be stuttered by whatever JS is doing. The header collapse animates
height and therefore cannot do this; the two are different for a reason, not by accident.
Reanimated is not used here either, for the reason recorded above: it silently did nothing on
device twice, and a celebration that fails invisibly means the user never learns the feature
exists.

**Known gap:** switching accounts does not clear `achievements_seen`, so the next user may see
the previous one's acknowledgements. It is in `app_settings`, which the user-table wipe does not
touch. Harmless today — worst case a badge that should have appeared does not — but it belongs
in the wipe once a second account on one phone is a real scenario rather than a test.

**The map is Apple Maps via `PROVIDER_DEFAULT`, and that is a choice, not a placeholder.** It
needs no API key and runs in Expo Go, so it works before the Apple Developer Program clears.
Styled Google Maps needs a key through a config plugin, which needs a development build, which
needs the paid account. That last constraint has since lifted — the account cleared — but the
trade has not: `customMapStyle` is Google-only, so full control of the map's own colours still
means a provider swap, an API key, a Google Cloud billing account and a new binary.

### The default layer is aerial, and the old one was mostly unlabelled

Reported as "very bland/washed out, hard to tell which buildings you are looking at", in both
schemes. The cause was one prop: `showsPointsOfInterests={false}`, which suppresses **every**
label Apple draws — building names, the lands, the lagoons, parking, transport. With `mapType`
unset it defaulted to `standard`, so the map was Apple's plain vector tiles with all names
stripped.

That is especially bad here. Walt Disney World is private land, so Apple's vector data carries
few named building footprints inside it; at park zoom the standard map is a handful of beige and
green polygons with road lines through them, and the thing that would normally say "that is the
Contemporary" is exactly the POI label that was off. **No reason for it was recorded anywhere** —
not beside it, not here — which in a file commented as heavily as `catalog-map.tsx` is its own
evidence that it was a default somebody turned off rather than a decision.

`mapType` is now `hybrid` by default: aerial photography with Apple's label layer over it. From
the air the parks are unmistakable, which is the actual question somebody has when they open a
map of a resort they are standing in. `standard` stays one tap away behind a two-option control,
because imagery is heavier to fetch on park wifi and the vector map is the better one for reading
road layout.

**The preference is stored in `app_settings` under `map_layer`.** The map unmounts every time you
switch to the list and back, so a choice held only in component state would have to be made again
on every visit — which is how a control gets reported as not working. It renders on `imagery`
immediately and corrects a frame later if the stored value disagrees, rather than showing a blank
rectangle until the read lands.

**`pointsOfInterestFilter` replaces the boolean, because the boolean's two settings are both
wrong.** All categories on means Apple labels all 392 restaurants underneath the 392 pins this map
draws itself — the same name twice, in two typefaces, a few points apart. The filter keeps
everything that helps you place yourself (`amusementPark`, `hotel`, `parking`, `publicTransport`,
`stadium`, `marina`, the park and water categories) and drops everything that competes with a pin
(`restaurant`, `cafe`, `bakery`, `brewery`, `nightlife`, `store`).

It works at this app's 15.1 floor: on iOS 16+ it goes through `MKMapConfiguration`, and below
that the library falls back to setting `pointOfInterestFilter` straight on the `MKMapView`, which
has existed since iOS 13.

### Apple's labels are a switch, and it takes both props

Reported after the filter shipped: Apple's points of interest "are still just showing up as the
pink or coloured dots/icons and the words are still not showing up", with a request to raise
whatever threshold governs when the words appear. **There is no such threshold.** The two props
that exist choose which CATEGORIES get drawn, and nothing in them governs label text.

**It is the layer, and nothing of ours.** Tested on a device on 2026-11-25: on the standard layer
Apple's points of interest show their names, and switching that same screen to satellite loses the
text while keeping the icons. Same pins, same filter, same zoom, same session — the only thing that
changes is the map configuration, so the configuration is the variable. That is the candidate this
file ranked LAST yesterday, and it ranked the other two above it on reasoning that the test has now
killed:

- **Not our annotations.** Every marker we draw is `displayPriority: required` and 30 to 50 are on
  screen at park zoom, which was a good story — but they are identically on screen on the standard
  layer, where the names appear anyway. Collision with our pins cannot be the cause of something
  that only happens on one of two layers that have the same pins.
- **Not the include-list filter.** `POI_FILTER` is applied to whichever configuration is installed,
  by the same code path in `AIRMap.mm`, with the same 18 categories either way. The names come back
  on standard with the filter still on. The filter selects categories and does not touch text, as
  the documentation said all along.

So: `MKStandardMapConfiguration` names points of interest and `MKHybridMapConfiguration` does not,
at least as this library installs them, and `mapType="hybrid"` is what our satellite layer is —
`RCTConvert+AirMap.m` maps it to `MKMapTypeHybrid`, confirmed in the source rather than inferred
from the icons. Neither configuration class has a label property, so there is no prop to turn this
on with. **Do not go looking for one. It has now been looked for three times.**

**One refinement is still open, and it is the only one worth a device.** Hybrid labels have to be
legible over photography, so they carry more weight and halo than their standard-layer
counterparts and may simply need more room to place. If that is what is happening, the names are
not absent so much as outbid. Test it on SATELLITE specifically: filter to a sparse area — ESPN
Sports has 3 venues, Blizzard Beach 9 — and look at bare ground away from our pins. Names there
means hybrid labels exist and lose a collision our pins win; nothing there means hybrid does not
name points of interest at all. It is a distinction with one consequence: only the first version
has even a theoretical fix, `displayPriority` on our markers, and that fix lets MapKit hide our
own pins, which is the wrong trade for a catalog whose pins are the product.

**Maps.app is not a counter-example, and this is where the earlier reasoning went wrong.** The
owner read those names off satellite in Maps.app on the same phone, which is what demoted this
candidate in the first place. It should not have. Maps.app is not required to render through a
public `MKMapConfiguration`, and the fact that Apple's own app can do something is not evidence
that the framework exposes it. A capability has to be in the API to be reachable, and "I can see it
in Maps" is not an API.

**The nearest thing to an Apple answer, and read it narrowly.** Forum thread 104732, accepted
answer from an Apple DTS engineer: "Selecting a system provided point of interest is not
possible", and "if you only want to show certain points of interest, like a type of restaraunt,
you can use `MKLocalSearch` to query for those locations in a specific map region, and add the
results to the map as your own annotations" (their spelling).

Two cautions on citing it. It is from **June 2018**, four years before the configuration API and
before `selectableMapFeatures` existed, so its first sentence is simply out of date — selecting a
system POI is possible now, with a property this library never sets on the Apple path. And its
second sentence is about which PLACES to show, not about label text; it is not an answer to this
question. What it is good for is the shape of Apple's advice, which has not changed: when you want
specific named places on the map, you find them and you draw them. That is the same conclusion the
current documentation reaches by omission, and it is `map-labels.ts`, which already draws on both
layers — so the venues this app is actually about are named on satellite regardless of what Apple
does.

**The product question this raised is DECIDED: satellite keeps all 18.** On satellite, Apple's
eight pink entertainment categories are mute icons — `amusementPark`, `aquarium`, `zoo`,
`stadium`, `theater`, `movieTheater`, `museum`, `landmark` — and on standard the same eight carry
their names. The array's identity is keyed on the layer, so the two layers COULD be given
different filters, and the owner's call on 2026-11-28 was not to: a pin that marks where something
is still earns its place over imagery that shows the building but never names it, and losing the
icons would cost orientation to buy tidiness.

So `POI_FILTER` stays one array of 18 for both layers. **This is now the third time these eight
categories have been looked at and the second time they have been left alone**, and the reasons
are not the same reasons: the first trim was made on a false premise and reverted, and this one was
declined on the merits with the cause understood. Anyone proposing to drop them again needs an
argument about CLUTTER, which is the only argument left — the missing text is settled, and it is
not a reason to remove an icon.

Reported on 2026-11-24 by a second person on a second phone, before the test above. Worth keeping
for the general lesson rather than the datum: nothing had shipped that could have changed it, so
the sighting confirmed the symptom and narrowed nothing. Reports establish that something is
wrong. Only a changed variable establishes why.

**This is MapKit, not a gap in `react-native-maps`.** Checked against Apple's documentation after
the report came a third time: `MKStandardMapConfiguration` carries `pointOfInterestFilter`,
`showsTraffic` and `emphasisStyle`; `MKHybridMapConfiguration` carries `pointOfInterestFilter` and
`showsTraffic`; `MKPointOfInterestFilter` carries `includingAll`, `excludingAll`, the two category
initialisers and `includes`/`excludes`. Every one selects categories. None mentions a name, title
or label, so there is nothing for a native module to reach for either. (`emphasisStyle` is the
only one that touches prominence, it is standard-only, it has no label setting, and 1.27.2 does
not expose it.)

**All 18 categories stay in `POI_FILTER` until the question above is settled.** The eight pink
entertainment ones — `amusementPark`, `aquarium`, `zoo`, `stadium`, `theater`, `movieTheater`,
`museum`, `landmark` — were briefly dropped on the reasoning that an icon which cannot name itself
earns no place. That reasoning depended on the labels being unobtainable, which is exactly the
claim that turned out to be wrong, so they went back. Trim this array for clutter if clutter is
the complaint; do not trim it as a workaround for missing text.

**`selectableMapFeatures` is not wired up on the Apple path at all.** `AIRMap.mm` never sets it,
and `onPoiClick` exists only in `AirGoogleMaps`. So whatever an Apple POI does when tapped is
MapKit's own default behaviour: the app cannot read which feature was hit, cannot style the
selection, and cannot put its name in our own card. Worth knowing before promising anything about
a tappable landmark.

What could be offered is the switch, so a dot that cannot say what it is can be turned off. It is
a `Landmarks` chip beside the layer control, stored in `app_settings` under `map_poi` for the same
reason `map_layer` is, and declared `role="switch"` with a `checked` state — the objection
recorded above about a two-state control not saying whether it means "you are here" or "tap to go
there" was about an ICON, and a word that is lit when on answers it.

**Turning them off needs BOTH props, and an earlier claim here that passing both is pointless was
wrong.** Read `AIRMap.mm`: `setPointsOfInterestFilter` falls back to the boolean's behaviour when
the array is empty, and `setShowsPointsOfInterests` returns early when the array is not. They are
one control in two halves. Pinning the boolean to `false` and letting a non-empty filter win is
right on iOS 16 and wrong below it, where the boolean sets `MKMapView.showsPointsOfInterest`
directly and hides every POI whatever the filter holds. So `showsPointsOfInterests` carries the
state. Either order of application settles correctly, because whichever prop lands second reads
the other's new value. (The same file also disproves the old note that the boolean is iOS 16-only;
it has an `else` branch for the legacy property.)

**`mapType` must stay above the filter in the JSX, and the filter array is keyed on the layer.**
`mapType` and `preferredConfiguration` are two views of one piece of MapKit state, so setting the
map type replaces the configuration the filter was installed on. React would otherwise send
`mapType` alone on a layer switch and leave Apple on its default POI set — every restaurant named
a second time under our own label, the exact thing the filter exists to prevent. A fresh array per
layer makes the filter a changed prop too, so it is reinstalled after the configuration it belongs
to. Not verifiable from a Windows machine; it costs one native call per switch.

**`showsBuildings` is not a lever on iOS.** The typings say "@platform iOS: Not supported", so
there is no extruded-building switch for Apple Maps; `hybridFlyover` is the only route to massing.
Apple's `emphasisStyle` and `elevationStyle` are not exposed by `react-native-maps` 1.27.2 at all.

### Over imagery a marker cannot read a theme token

Aerial photography is the **same picture in both schemes**, so the share card's rule applies
exactly: a token exists to invert with the scheme, and this ground does not invert. The pins used
`theme.background` as the rim that separates them from what they stand on, which gives a
near-white rim in light mode and a near-black one in dark mode over the same tree canopy — and the
dark one disappears. `IMAGERY` in `catalog-map.tsx` holds fixed values instead: white rims, and a
near-black label chip with white ink, which are the two that hold against both a sunlit car park
and a canopy. Literals there are sanctioned for this reason, like the share card's.

A not-yet pin gets a **bullseye** over imagery — white inside the tone and white outside it —
which is why the rim is a wrapper view rather than a thicker border. Its total width must stay
inside `PIN_HIT`: every anchor in `map-labels.ts` is computed from `PIN_HIT`, so a pin that
outgrew its box would drag every marker off its coordinate. 18 + 2 + 2 = 22, and 30 selected,
against 34.

**Switching layers repaints the pins through the marker KEY, never through `tracksViewChanges`.**
Adding the layer to that prop is the obvious move and is a regression: tracking is not a
one-frame request, it stays on, and a tracking marker redraws continuously — the documented cause
of this map stuttering, two paragraphs down. A key change remounts the marker once, draws it in
the new colours, and leaves it not tracking. Switching layers is a rare deliberate tap, so one
remount of the pins on screen is the right thing to spend.

**The map's chrome is one centred column, not boxes positioned against opposite edges.** A count
badge used to sit above the layer control, centred, while the control was written hard against the
right edge — and those two collide: "Visited 48 of 392" and "Satellite / Map" are each around half
a phone wide, so on a 393pt screen their boxes meet in the middle. Two overlays whose widths both
depend on their text is a layout that works until a longer word arrives. A column cannot overlap
itself, so anything added to this map goes in it. The container needs `pointerEvents="box-none"`
or it eats taps meant for the map.

**The map prints no count, and the header's bar counts what is on screen instead.** The map
carried "Visited 48 of 392" until a review pointed out that the SkyHeader bar says the same thing
a few points above it on both tab screens — the same verb, the same two numbers, twice on one
screen. The map's job is where things are; how many of them are done belongs to the header that is
already there, and on show-on-map, which has no such header, a catalog-wide total was never what
that screen was about.

The badge's figure was not quite a duplicate, though, and that part was kept: it counted the SHOWN
set where the bar counts the catalog, so a map filtered to EPCOT had nothing saying how much of
EPCOT was done. Both tab screens now pass the shown set to the bar whenever the user has narrowed
something — "Eaten at 12 of 48 shown" — and the plain total when they have not. The narrowing is
read from the filter STATE, never from `filtered.length < venues.length`, which is true with no
filters on at all because the default Dining view hides the events. The word is "shown" rather
than the area's name because `CollapsibleChips` already prints that below the header in every
state, collapsed included.

Two things about markers are load-bearing. `tracksViewChanges` must be `false` on any marker with
custom children, or the map re-renders every one of them continuously and visibly stutters — it
is only `true` for the selected pin, which genuinely needs one more frame. And
`react-native-maps` mounts every `<Marker>` child whether or not it is on screen, so
`src/lib/cluster.ts` culls to the viewport as well as clustering: without culling the deepest
zoom mounts all 366 pins at once. Together they keep the mounted count at roughly 14–57 instead
of 366.

**A tap on a pin fires TWO native handlers, and nothing orders them.** On Apple Maps the marker
has its own `UITapGestureRecognizer` and the map's runs alongside it — `cancelsTouchesInView = NO`,
`shouldRecognizeSimultaneouslyWithGestureRecognizer` returns `YES`, and `handleMapTap:` never
checks whether the tap landed on an annotation. So `MapView.onPress` fires on a pin tap as well
as on bare map. The marker's handler selected the place and the map's cleared it, in the same
React batch — so **tapping a pin did nothing at all**, and had done since the map shipped. The
card was selected and deselected before anything rendered, which is indistinguishable from a
dead tap target.

`stopPropagation` on the `<Marker>` closes the React-level bubble, which is only ONE of the two
routes. The map's own recognizer is the other and no JS can stop it, so `onMapPress` defers a
tick and backs off if a marker claimed the same tap. Deferring rather than reading a flag
synchronously is deliberate: the observed order on one device is not a contract, and a guard
that depends on it is a guard that breaks on the next iOS release.

### Apple will not name these places, so we do — `src/lib/map-labels.ts`

**There is no prop for when Apple draws a POI's NAME.** `react-native-maps` 1.27.2 exposes
`showsPointsOfInterests` and `pointsOfInterestFilter`, and both choose which CATEGORIES are
drawn. Whether a name appears beside the icon is Apple's own label engine, it takes no input from
us, and on private land with few named footprints it mostly declines. So "the map is showing
coloured dots and icons with no words" — reported twice — is not a setting anybody turned down.
Do not go looking for the lever; it does not exist. The only thing that can name a dot here is
this app.

**Names are placed, not rationed.** The rule was one count, `LABEL_MAX`: every name appeared
below 28 individual pins on screen and none above it. Raising the number did not fix the report,
because a count is the wrong measure — whether two names collide depends on where those two pins
are, not how many are on screen, so no threshold both names a park and keeps World Showcase
readable. `pickLabels` tests the boxes instead and returns which SIDE of each dot its name goes
on.

**Four positions, and that is most of the value.** Below, above, right, left. A first version
tried only below and was measurably WORSE than the count it replaced — two names out of
seventeen pins at EPCOT park zoom. `clusterPins` buckets on `latitudeDelta / 7`, so at park zoom
the cluster badges land on a lattice roughly 88pt apart and a chip up to 96pt wide cannot be
threaded between them in one fixed direction.

**A name over another NAME is a veto; a name over a MARK is a cost.** Two chips on top of each
other leave neither readable. A chip clipping a dot or a cluster's number is a real loss and the
smaller one — an anonymous dot is worse. So each pin takes the side that covers fewest marks and
only goes unnamed if every side is off the edge of the map or under another name. Measured on a
393×620 map against the real catalog: every on-screen pin named at most framings, four fifths in
the densest, and **100% below 450m across, where the count rule showed nothing at all** — 33 to
50 pins is past 28, so the one zoom that answers "which building is it" was the one zoom with no
words on it.

Clusters are obstacles, never candidates: a cluster is several places and has no one name.
Priority is centre-of-screen outward, so a dropped name is one at the edge, and `focusId` jumps
the queue. It is deliberately NOT keyed on the SELECTION — giving the selected pin priority
re-places every label the instant anybody taps one, and since the side is part of the marker key,
remounts every marker on screen including the one under the finger. The card at the bottom names
the selection anyway.

**A labelled marker needs a DIFFERENT anchor, and that is why the label's box is computed rather
than measured.** A marker is anchored as a fraction of its own view, so anything beside the dot
moves the dot off its coordinate unless the anchor moves too. For a name above or below, only the
height matters and the horizontal anchor stays 0.5 at any width; for one to the left or right the
WIDTH is in the anchor. So `labelWidth` is authoritative — the chip is GIVEN that width, which
makes the number used by the collision test, the anchor and the tap target the number that
renders. Measuring text would cost a layout pass per label and guessing would put the dot a few
points off its coordinate. `anchorFor` and the flex layout in `PlacePin` are one decision in two
files and must move together; the probe in the commit that added this derives one from the other
and asserts they agree.

Hence also one line, a fixed `LABEL_H`, and `allowFontScaling={false}`: a label that grew with the
system font size would drag every pin off the map.

**The label's side is in the marker KEY, and `tracksViewChanges` is not how this is done.**
Markers with custom children keep the snapshot they were first drawn with, so a name appearing,
disappearing or changing side has to remount the marker. The previous code put `showLabels` in
`tracksViewChanges` instead, which is a worse trade than it looks: tracking is not a one-frame
request, it stays on, so every named marker was redrawing continuously — the documented cause of
this map stuttering, and a plausible part of why taps were reported as needing to be really
accurate, since an annotation being rebuilt under a finger is one that can drop it. Labels are
recomputed on `onRegionChangeComplete`, which is once per gesture, so a key change costs one
remount at the end of a pan.

**A marker's frame is its hit area, so it must not be wider than its chip.** `pinWithLabel`
carried a hard `width: 96`, on the belief that the fixed box was what centred the dot. It is not
— `alignItems: 'center'` does, at any width. What the 96 actually did was give a short name like
Tiffins 60pt of invisible, tappable nothing that overlapped the pins either side of it and could
answer taps aimed at them.

**A cluster tap must claim the tap too.** Only `selectPlace` stamped `markerTapAt`, so the map
press arriving alongside a cluster tap was never recognised as part of it: the cluster zoomed,
and a tick later the near-miss search ran against the pins and viewport as they were BEFORE the
camera moved and raised a card for whatever was within `TAP_SLOP` of the badge. One tap, two
unrelated outcomes. `openCluster` is the fix.

**The name is a tap target, not just the dot.** People aim at the word. `nearestTo` resolves a
tap inside a chip's box to that chip's pin, and containment beats proximity — a near-miss on a
neighbouring dot does not outrank landing inside a name.

**The pin's hit area is a transparent 34pt box around an 18pt dot.** Apple asks for 44pt and an
18pt marker is less than half of that, but 44 has neighbouring pins overlapping each other's hit
areas at the closest zoom, which trades a missed tap for a wrong one.

**A detail screen's "Show on map" opens OUR map; "Directions" is the one that leaves.** Handing
the coordinates to Apple Maps used to be the only option, and it answers a different question:
Apple Maps knows where the building is and nothing about whether you have eaten there, what else
is within walking distance, or which of those you have not tried. Inside a park you cannot drive
through, it is the worse answer. Directions stayed as the secondary action because routing is
real and `CatalogMap` cannot do turn-by-turn — but it is secondary.

**`show-on-map` plots the WHOLE catalog, focused on one place, and is a pushed route.** A single
pin on an empty map is just a coordinate; the neighbours are the reason to look, and tapping one
makes the screen double as "what else is near here". It is a route rather than a map embedded in
the detail screen because mounting a `MapView` is not cheap and every restaurant you opened would
pay for one whether or not you looked. It is also NOT the Dining tab with a pin pre-selected:
that rewrites which tab the user was on, and the back gesture then lands on the tab's list rather
than the restaurant they came from.

**`focusId` seeds the viewport STATE, not just `initialRegion`, and is read exactly once.**
`viewport` is what the clustering reads and `onRegionChangeComplete` fires after a change rather
than on mount, so seeding only the map would cluster the first frame as though it still showed
all four parks. It is read in a `useState` initialiser rather than a `useMemo` because the
catalog loads asynchronously: re-framing whenever `places` changed would yank the camera back
from wherever the user had panned. `show-on-map` therefore waits for the catalog before mounting
the map at all — an empty first render is a map that opens on the whole resort and never corrects
itself.

**`clusterPins` takes a `keepId` that is never folded into a cluster.** The focused place has to
be its own pin: a screen opened to see where Cinderella's Royal Table is, that answers with a
circle reading "4", has failed at its only job. `regionAround` opens below `MIN_CLUSTER_DELTA`
so nothing clusters anyway, but that is belt and braces — the map widens the region to fit the
view's aspect ratio and reports the adjusted one back, which can land above the threshold.

Filtering and search happen **in memory**. The catalog is ~400 rows and already loaded, so a
round trip per keystroke would be slower and would break offline.

**A JS-only change goes out with `npm run update:prod`, not a build.** EAS Update is configured,
so the loop for anything that is not native is seconds rather than a seven-minute build plus up
to half an hour of Apple processing. What still needs a full build: a new native dependency, a
change to `app.json`'s native surface (permissions, plugins, icons, bundle id), a version bump,
**an edit to `eas.json`, or ANY change to `package.json`'s `scripts` block** — the last two are
not native in any sense and both move the fingerprint anyway. That list has been wrong twice by
being too short; the only safe habit is to check the hash rather than to reason about whether a
change "is native". Compare `npx expo-updates fingerprint:generate --platform ios` against the
build's fingerprint — a difference means the update cannot reach that binary and a build is
required.

**The runtime version policy is `fingerprint`, and `appVersion` would be a bug waiting to
happen.** `eas update:configure` writes `appVersion`, which makes the runtime version "1.0.0" —
so an update would be offered to ANY 1.0.0 binary whether or not its native code matches. This
project has already shipped that exact failure once, when `expo-image-manipulator`'s JS reached a
binary without the native module and the app crashed on launch. `fingerprint` ties the runtime
version to the real native fingerprint, so a mismatched update is never offered at all. Note that
`eas.json` is itself a fingerprint source, so editing it changes the runtime version.

**`eas update` needs `--environment`.** Required from SDK 55 on, and it is also what loads
`SENTRY_AUTH_TOKEN` for `--upload-source-maps`. Without the source maps an OTA bundle's Sentry
traces are unsymbolicated, which would have made the `ExpoImageManipulator` crash unreadable —
and reading that trace is how it was found. Both flags are baked into the npm scripts; publish
through those rather than by hand.

**`eas update:configure` wrote back the RESOLVED app config, and that is destructive.** It baked
plugin-added Android permissions into `app.json` as source, duplicating the two already there and
adding `RECORD_AUDIO` to `permissions` while it was still in `blockedPermissions`. Check
`git diff app.json` after running any Expo configure command and keep only the lines it was
supposed to add — here, `updates.url`.

**`UpdateBanner` prompts; it does not reload by itself.** The default is to download in the
background and apply on the next launch, which means a tester sees a fix two cold starts after
being told it is fixed — indistinguishable from the fix not working, and the whole point of
shipping in seconds is lost to a silent handover. It is not automatic either: `reloadAsync` tears
the JS context down and would take an unsaved visit note with it. It sits at the BOTTOM because
`AchievementBanner` owns the top, and this one persists until acted on while that one is
transient.

**Getting a change to TestFlight is one command**, and the submit profile is why:

    eas build --platform ios --profile production --auto-submit

`eas update` additionally needs `--message` in non-interactive mode, which the `update:prod`
script does not hardcode — pass it through: `npm run update:prod -- --message "..."`.

`--auto-submit` submits the binary it just built, so there is no gap in which the wrong build can
be picked. The TestFlight group lives in `eas.json` as `submit.production.ios.groups`, NOT on the
command line, because `--auto-submit` reads the submit profile — the `-g` flag only exists on a
standalone `eas submit`. Running `eas build` and `eas submit` as two separate commands at the
same time is how this went wrong once: the submit had no finished store build to find, offered a
menu of development builds, and App Store Connect rejects those.

**`eas.json` is one of the fingerprint's 137 sources, so editing it orphans every installed
build from over-the-air updates.** This is the trap that cost a build: adding `ascAppId` — pure
submission metadata, nothing the binary can observe — moved the iOS runtime version from
`ed8385a7…` to `d41cd429…`, and the next `eas update` published to a runtime version that no
shipped app had. The update succeeded, reported a healthy-looking update group, and reached
nobody.

Check before publishing, not after:

    npx expo-updates fingerprint:generate --platform ios   # hash + every source
    npx eas build:list --platform ios --limit 1            # the shipped build's Fingerprint

**Use `npx expo-updates`, never `npx @expo/fingerprint@latest`.** The standalone package at
`@latest` is a different version with a different source list, and it prints a different hash for
an unchanged tree — `0f59f0a3…` where the real runtime version was still `d41cd429…`. That looks
exactly like the orphaning bug above and sends you hunting for a native change that was never
made. The only hash that means anything is the one the project's own pinned `expo-updates`
computes.

If they differ, an `eas update` is wasted and the change needs a build. Do NOT reach for
`.fingerprintignore` to exclude `eas.json`: build profiles there genuinely do affect the native
binary, and silencing the whole file to buy back a metadata field trades a visible annoyance for
the invisible kind — an OTA landing on a binary that cannot run it, which is the
`expo-image-manipulator` crash this project already shipped once.

### Adding an npm script orphans every build, and it cost a fortnight of work

**2026-12-07. The same trap as `eas.json` above, through a door nobody would think to watch.**
Reported as "my wife is not seeing the spend entry anywhere" — which was completely accurate, and
not about the spend field at all.

`packageJson:scripts` is one of the fingerprint's 137 sources. The `scripts` BLOCK is hashed; the
rest of `package.json` is not, which is why it is easy to check the file for dependency changes,
find none, and conclude the fingerprint cannot have moved. Commit `5bdc504` added one line:

```json
"check:schema": "node ./scripts/check-user-schema.mjs",
```

That moved the iOS runtime from `6e9bd462…` to `b76e0b5d…`. The next `npm run update:prod`
published successfully, reported a healthy update group, and **went to a runtime version no binary
has ever had.** Build 9 is the newest build and it is on `6e9bd462…`, so every phone kept running
the last update published to that runtime — two days older, and predating spend, the journal,
booking day, day suggestions and the trip recap. Four features, invisible, with correct code on
origin/main and a green everything.

**The fix was to delete the line.** The guard is run as `node ./scripts/check-user-schema.mjs`
instead, the fingerprint went back to `6e9bd462…` — verified, exactly equal to build 9's runtime —
and one `update:prod` then delivered the lot. A dev-only script is never worth a fortnight of
TestFlight, so **do not add anything to `scripts` unless a build is already going out.** Run new
tooling by path.

Two things to take from it beyond the specific trap:

- **"A feature is missing" is a delivery question before it is a code question.** The affordance
  rule elsewhere in this file — suspect the affordance before suspecting delivery — was written
  about a tappable card that was genuinely on screen. It does not apply when an update has not
  actually arrived, and the cheap way to tell the two apart is to compare the runtime of the newest
  build against the runtime of the newest update **before** reading any UI code. Two commands, and
  they would have answered this in a minute.
- **The hash is the only evidence.** Reasoning about whether a change is "native" produced the
  wrong answer here, and produced the wrong answer for `ascAppId`. Both times the change was
  obviously inert and both times it stranded every install.

**An orphaned build does not look orphaned — it looks like your code is broken**, which is what
makes the trap expensive rather than merely annoying. A phone on a cut-off runtime reports
missing features with complete accuracy, and the code it is talking about is fine.

**But do not reach for this explanation first — it was wrong here, twice.** Two tester reports
were diagnosed as build 4 being orphaned, from the update history, the runtime hashes, the commit
each update was built from, and an in-app restart prompt. All of that reasoning was sound and the
conclusion was false: App Store Connect showed build 4 with **six invites and zero installs**,
and build 5 with five installs and fourteen sessions. Nobody was on build 4. The feature was in
build 5's own embedded bundle the whole time, and the real cause was that the control which
opened it had no affordance — see the discoverability note under Design tokens.

The lesson is about evidence, not about fingerprints: **the install counts on App Store Connect's
TestFlight tab settle in one glance what the update history can only suggest.** Delivery
mechanics tell you what COULD have reached a phone; only the install count tells you what did.
Read it before theorising, and treat "the tester is on a stale build" as a hypothesis to check
rather than a conclusion to act on.

**No publish fixes this. Only installing the newer build from TestFlight does.** An update is
offered to a binary only when the fingerprints match exactly, so republishing, bumping the
message, or waiting changes nothing for an orphaned phone — it will run the JS it shipped with
until it is replaced. When a fingerprint moves, assume every installed copy is frozen and get a
new build to testers before publishing anything else.

Therefore: **when a tester says a feature is missing, establish which build they are on BEFORE
reading any code.** Settings → This build answers it, and `eas build:list --platform ios` maps a
build number to its fingerprint.

**The `scripts` block of `package.json` is a fingerprint source too.** Adding a one-line npm
alias — `"update:legacy": "node scripts/update-legacy.mjs"`, no dependency, no native anything —
moved the hash from `d41cd429…` to `510c7a7b…` and would have orphaned build 5 exactly as
`ascAppId` orphaned build 4. A file under `scripts/` does NOT count, so the script is invoked as
`node scripts/update-legacy.mjs` rather than through npm. Check the hash after touching
`package.json` for any reason at all, including ones that look like pure convenience.

**`npx expo lint` is one of those touches, and this project has no eslint.** It is not a
read-only command: it installs `eslint` and `eslint-config-expo`, writes `eslint.config.js`, and
adds `"lint": "expo lint"` to the `scripts` block — so the runtime version moved from
`6e9bd462…` to `76fdc943…` on 2026-12-01 and an over-the-air update published from that tree
would have reached nobody on build 9. It was reverted (`git checkout -- package.json
package-lock.json`, delete `eslint.config.js`) and the hash came back byte-identical, which is
also the proof that `scripts` was the whole cause. The stray `node_modules` entries are harmless,
being no part of the fingerprint, and the next `npm ci` prunes them.

The lesson generalises past this one command: **a tool that offers to set itself up will take the
offer**, and in a project whose runtime version is a fingerprint, setup is a native change. Lint
with `npx tsc --noEmit --noUnusedLocals -p .`, which is what the repo actually uses, and treat
any command that can write to `package.json` as a build-forcing act until the hash says
otherwise.

**`scripts/update-legacy.mjs` reaches the orphaned builds when TestFlight cannot.** It removes
`ascAppId`, which puts the runtime version back to `ed8385a7…`, publishes, and restores the file
in a `finally`. This is only sound because nothing native has changed since that build — it
verifies that itself and refuses otherwise — so the fingerprint difference is bookkeeping rather
than an incompatibility. Run it in addition to `npm run update:prod`, never instead: one reaches
builds 3 and 4, the other reaches build 5.

**`submit.production.ios.ascAppId` is what makes the submission work unattended.** Without it,
EAS has to ask which App Store Connect app it is submitting to, so `--auto-submit` paired with
`--non-interactive` fails the instant the upload finishes — `Set ascAppId in the submit profile
(eas.json) or re-run this command in interactive mode` — while the build itself carries on and
succeeds. The recovery is a standalone `eas submit --platform ios --id <build id>` once it is
done. The value is the app's ten-digit Apple ID from App Store Connect's App Information page
(`6824630095`), which is public — it is the number in every App Store URL — so it belongs in
`eas.json` and not in the environment.

**Do NOT pass `--what-to-test`.** It maps to the submission's `changelog` parameter, which EAS
gates behind the Enterprise plan, and the submission is rejected before it is even scheduled —
`Failed to schedule iOS submission ... available for Enterprise plan only`. The build still
runs, so the recovery is a plain `eas submit --platform ios --id <build id>` afterwards. Release
notes for testers go in App Store Connect's TestFlight tab, by hand, for free.

**Before any build that changes a synced column, the migration has to be live.** Production and
local point at the same Supabase project, so `npm run db:migrate` covers both — but the ORDER
matters: the push sends every column the local row has, so a build that knows about a column
Postgres does not will fail to sync, silently, on a tester's phone. Migration first, build
second.

## The four fixes of 2026-12-05

Four reports in one message, and three of them are the same fault in different places: the app
held a fact in the catalog and printed a coarser version of it on screen.

### A changed filter moves the camera

Reported as: picking EPCOT while looking at Magic Kingdom left the map where it was, so the user
had to pinch out, find the park and pinch back in — on a question the chip had already answered.

**The frame is derived from the places, not from a table of per-area regions.** `regionFor` in
`src/lib/cluster.ts` takes the bounding box of whatever is being shown, pads it by a fifth each
side and floors it at `MIN_CLUSTER_DELTA`. A hardcoded region per area was the obvious option and
is worse three ways: it is a second copy of the catalog's geography to keep in step, it answers
nothing for a filter that is not an area — "no reservations needed", a search, a price tier — and
it would need a second table for resort tiers. Measured against the real catalog the derived
frames are 0.43 mi across for Magic Kingdom, 0.78 for EPCOT, 0.38 for Disney Springs and 1.3–3.1
for the resort areas, and the unfiltered frame (0.12°) is tighter and better centred than
`WDW_REGION`'s 0.17 — so tapping "All" is an improvement rather than a round trip.

**`CatalogMap` re-frames on a changed `frameKey`, never on changed `places`.** This is the whole
guard and it matters: the component is handed a fresh `places` array when the catalog finishes
loading out of SQLite, when a visit is logged, and on every nearest-first re-sort. Watching the
array would yank the camera back from wherever somebody had panned — the same bug the opening
region's `useState` initialiser already exists to prevent. The ref is seeded with the initial key,
so the first render does not re-frame a map `initialRegion` has just framed.

`filterSignature` lives beside `activeFilterCount` in `use-venues.ts` and deliberately includes
`areaId` and `search`, which that count deliberately excludes. They answer different questions:
one is "how many refinements do I badge", the other is "is the user looking at different places
than a moment ago". Typing in the search box narrows the map exactly as a chip does. Keeping it
next to the filter shape is what stops a facet being added and the map quietly not following it.

`show-on-map` passes no `frameKey` at all, because it opens framed on one place and must stay
there.

### Character dining is a MEAL, and the app was printing it as an all-day fact

`src/lib/meals.ts`. The catalog has carried `is_character_breakfast_dining` and
`is_character_dinner_dining` separately since the first import, and **every screen OR'd them into
one "Character dining" badge.** That is wrong on six of the thirteen character venues: four are
breakfast only and two are dinner only, so the row promised characters at a meal they are not out
for. 'Ohana read as a character dinner; its characters are at breakfast.

| Where | Now reads |
|---|---|
| `venue/[id]` badge | `Character breakfast` / `Character dinner` / `Character breakfast and dinner` |
| `VenueRow` badge | `CHARACTERS AM` / `CHARACTERS PM` / `CHARACTERS` |
| A trip day's meal row | `CHARACTERS`, shown only when the row's time is a meal they are out for |

The row gets `AM`/`PM` rather than the full phrase because its title line holds the name, a
`SIGNATURE` badge and this one on **one** line with the name the only thing allowed to shrink —
`CHARACTER BREAKFAST` at 9pt would eat about 120pt of a long restaurant name. The spelled-out
version goes in the accessibility label, where there is no width to run out of.

**The windows are 11:00 and 16:00**, drawn where a character MEAL turns over rather than where a
restaurant changes menu, and compared as strings because a zero-padded 24-hour time sorts
lexicographically.

**Lunch is inferred, and that is the known gap.** There is no `is_character_lunch_dining` column,
so lunch is answered `true` only when characters are out at BOTH bookends — a breakfast-only venue
has demonstrably finished by noon and a dinner-only one has demonstrably not started, and
characters at both ends is the only evidence in the catalog that they are there in between. It
errs toward showing rather than hiding on purpose: a pill that appears when it should not is
something a user can check, and one that vanishes is a character meal they never find out about.
Closing the gap properly means a third column and **reading thirteen pages on disneyworld.com and
typing the answers**, per the catalog's own rule — not guessing, which is what a model's instinct
about Hollywood & Vine's seasonal character lunch would be.

**One row looks wrong and was deliberately NOT changed.** `tusker-house-restaurant` is flagged
dinner-only, yet it carries a breakfast menu URL and its own description is about meeting Mickey
and friends in safari attire. That is a data question, and the rule is to open the page and read
it rather than to let a model's recollection edit a row. Flagged, not touched.

An untimed meal still shows the pill. No meal has been claimed yet, so "at some meal, yes" is the
honest answer — and most meals are untimed.

### "No reservations needed" is one value, not a second boolean

The sheet had "Reservations recommended" and no way to ask the opposite, which is the more useful
question in the park: booking sixty days out is a planning question and "where can I just turn up"
is a one-o'clock question.

`VenueFilters.reservationsOnly` is therefore gone and `reservations: 'recommended' | 'walk-up' |
null` has replaced it. **One value because the two cannot both be true**, and two booleans would
let them be — a user who ticked both would get an empty list with nothing on screen explaining
why, and every reader would eventually have to pick a winner. Mutual exclusion is structural here
rather than enforced by two coupled setters. It is its own `Reservations` section in the sheet,
because two rows under "Only show" would not say they are one question.

### A travel day is a day, and every trip has at least one

`DAY_KINDS` is `['rest', 'resort', 'travel']`. Day one of a trip is a flight or a drive and so is
the last day, and neither is a park day, a resort day or a rest day — so the two days every single
trip contains were the two the picker had no word for, and they ended up marked "Not decided" or
wrongly as a resort day. It is offered between Resort and Rest: it is a plan rather than an
absence, and it reads back differently from a resort day, because landing at four in the afternoon
is one evening meal near the hotel rather than a day's worth of choices. `brandViolet` is the one
ramp stop no park or resort tier claims on a trip screen.

**The local column needed nothing and Postgres did.** SQLite holds `kind` as plain TEXT with no
CHECK of its own, so the value is legal on the device the moment the picker offers it;
`trip_days_kind_known` is server-side only. That is exactly the silent failure this file warns
about twice already — `pull()` and `push()` copy the column straight across, so a value the CHECK
does not know is rejected by Postgres while the day sits on the phone looking saved.
**`drizzle/0011_travel_day.sql` must be live before the JS that can write `travel` ships:
`npm run db:migrate`, then `npm run update:prod`.**

`trip-share.ts` now reads a `KIND_LABEL` map rather than a chain of ternaries. It was three
levels deep and a kind added to `DAY_KINDS` and forgotten there fell through to `null`, which both
share outputs print as "Nothing planned yet" — quietly turning a travel day into an oversight. A
lookup keyed on `DayKind` cannot miss one.

All four are JS-only except the migration, so they reach an installed build over the air.

## There are no in-app directions, and that was decided rather than skipped

Asked for on 2026-12-05: "when you click these it opens a separate app" — and "since the user
will show on the map in our app, why can't we provide directions?"

**Half the premise was already wrong, which is itself a finding.** `Show on map` has never left
the app; it pushes `/show-on-map`. Only `Directions ↗` hands off, and the arrow is the only thing
distinguishing two buttons that look identical. If the arrow is not enough signal, that is the
thing to fix — not the routing.

### Why not, in the order the reasons bite

- **`react-native-maps` 1.27.2 has no routing.** Read its `src/index.ts`: `Polyline`, `Polygon`,
  `Circle`, `Geojson`, `UrlTile`, `Heatmap` — geometry you supply. There is no `MKDirections`
  binding in the package, and grepping the iOS sources finds the word only in an unrelated
  callout header. It renders maps; it does not plan paths. **Do not go looking for a prop.**
- **Every route to real directions costs a binary or a bill.** The MKDirections wrappers
  (`react-native-ios-directions`, `react-native-apple-mapkit-directions`) are native modules, so
  a fingerprint change and a fortnight of TestFlight — to ship a route line, from iOS-only
  packages whose maintenance could not be confirmed. The JS-only option is
  `react-native-maps-directions`, which is the Google Directions API: a billed key embedded in a
  shipped app, charged per request, and a polyline rather than guidance. OSM-backed routing is
  the cheap good one and **is already ruled out here** — ODbL share-alike into a paid app,
  detector only.
- **And the route would be worst exactly where the catalog is densest.** There are no public
  roads inside a park, general routing engines carry almost no pedestrian network on private
  land, and the way people actually move is the monorail, the Skyliner, the boats and the buses —
  which no routing engine models and Disney's own My Disney Experience does. There are
  anecdotal reports of Google routing guests through a service entrance and a restricted bus
  gate; weak sources, and nothing found establishes either Google or Apple as reliable for
  in-park walking. Paying a bill or a build to ship a worse answer than the button it replaces is
  the compromise-that-reads-as-a-bug failure this file has recorded twice already.

### What shipped instead: "Where am I?"

A header action on `show-on-map`. It takes one foreground reading, draws the system position dot,
and the selected place's card gains a line in the accent: **`450 ft northeast`**, or
`You are here` inside `HERE_RADIUS_M`. `bearingBetween`, `compassPoint` and `formatHeading` are in
`cluster.ts` beside `metresBetween`, pure and verified headlessly against real coordinates —
the Polynesian reads 1.0 mi north to the castle and the castle 195° back, reciprocals within
0.2°, the Contemporary southeast of the castle, Disney Springs east of EPCOT.

**It follows the SELECTION, not the focused place**, so tapping a neighbour re-answers the
question for that one. That is the whole reason this screen plots the catalog instead of one pin.

**Eight compass points, offset by 22.5 degrees.** Sixteen implies a precision a Balanced-accuracy
reading does not have; four makes half the property "east". The offset is what makes north a
sector rather than a boundary — flooring the raw bearing would call 350° "northwest" and 10°
"north", two directions a person would both call north. The bearing is true north, not magnetic;
Florida's ~7° declination can move the word one sector near a boundary, which is fine for a word
read alongside a map and would NOT be fine for an arrow somebody holds up and follows. That would
need the device heading.

**A straight line was deliberately not drawn.** A polyline from the Polynesian to Magic Kingdom
crosses Seven Seas Lagoon and reads as "walk this way". The distance and the compass point say
the same true thing without implying a path, and the aerial layer already shows where the water
and the walkways are — more than Apple Maps will tell you inside the berm.

**`showsUserLocation` is gated on the grant, never on intent.** Setting it asks for location the
moment the map mounts, so passing it from the tab maps would make opening Dining prompt for a
permission nobody asked about — the opposite of this file's rule that location is requested at the
point of use. The prompt comes from the button, so it arrives with a reason attached. A denial is
final (iOS will not re-prompt), so it names the Settings path rather than leaving a button that
silently does nothing.

### `useNearby` had one flag doing two jobs, and that was a latent bug

`enabled` meant both "we have a reading" and "sort the dining list nearest-first". The sort is
premium; a position is not. So the first other caller to ask for a reading would have switched the
paid sort on for every free user, on a different screen, with nothing saying why — it just had not
happened yet because nothing else had ever asked.

It is now `located` (free, "we have a reading") and `sorting` (premium, "the user asked for
nearest-first"), with `locate()` and `setSorting()`. The asymmetry is the point: **turning sorting
on locates first, and locating never turns sorting on.** `sorting` also requires `coords`, so no
reader has to write `&& coords` for itself.

**This narrows the Premium line above rather than contradicting it.** "near-me" is premium and
still is — it is the nearest-first SORT. Orientation is not that: it helps somebody find the
place they are about to log, and data entry is never paywalled here. Decided 2026-12-05.

A reading lives in memory for the session only — never SQLite, never synced, dropped when the app
is killed — which is why turning the sort off does not forget it. `forget()` exists for the case
where somebody wants it gone.

## The three features of 2026-12-06

Asked for as "what would make the app better than the rest". The answer that mattered was that
the app had a year's worth of somebody's own ratings and only ever pointed it BACKWARDS, into
percentages and medals. All three of these point it forwards.

| | Where | Gate |
|---|---|---|
| **Suggestions** | a day card with nothing on it | premium — `suggestions` |
| **Booking day** | the trip screen, and `/booking` | premium — `booking` |
| **Trip recap** | a past trip, and `/recap` | **free, permanently** |

Two premium and one free, and the split is not arbitrary. Both paid features sell **planning**,
which is the "depth and convenience" the premium rule already names. The recap is a **keepsake**,
and the share card's reasoning applies to it unchanged: a card behind the paywall is only ever
posted by people who already paid, which is the one place a gate costs more than it earns.

All three are built on columns the catalog and the log already carry. **No new tables, no new
columns, no migration, no native dependency** — so all of it ships over the air.

### Suggestions: the one thing a competitor cannot copy

`src/lib/suggest.ts`, rendered by `src/components/day-suggestions.tsx`, wired into each day card
in `trip-days.tsx`.

Disney's own app knows where every restaurant is and what is on the menu. It does not know that
you rated Via Napoli a five in 2024, that you have never set foot in Spice Road Table, or that
you are two pavilions short of a stamp. That is the whole moat, and it is data rather than code.

**Every suggestion carries exactly one reason, and that is the product.** A row that says
"Garden Grill" is a name somebody now has to research; a row that says `2 to go · Drinking Around
the World` is an argument. Each candidate is scored on several grounds, the strongest wins, and
that one is the sentence shown — never a blend, never a score, never "recommended for you", which
is the phrasing that makes people distrust recommendations in the first place.

The five reasons, in the order they outrank each other:

| reason | when | reads as |
|---|---|---|
| `stamp` | a step in a started challenge within `NUDGE_MAX_TO_GO` | `2 to go · EPCOT` |
| `loved` | visited, most recent rating 4 or 5 | `you rated this 5` |
| `characters` | `characterDiningAt` says yes for this meal | `character breakfast` |
| `new` | never visited, reservations recommended | `never tried · signature` |
| `walkup` | never visited, no reservation needed | `never tried · no reservation needed` |

**Selection is not the same as ranking, and that is the part worth reading twice.** Taking the top
three by score reliably produced three rows that all said "never tried", because that is the
commonest fact about a catalog of 401 places. So the picker prefers a suggestion whose reason has
not been used yet and only falls back to raw score when it runs out of kinds. Three rows reading
"2 to go", "character breakfast" and "never tried · signature" are three arguments; three
identical rows are one.

**A place you rated 3 or below is never suggested.** Proposing somewhere you told the app you did
not like is worse than proposing nothing — it is the app forgetting what you said. A visit with no
rating is also not suggested, because "it was fine" is not a reason to spend one of five dinners.

**`walkup` deliberately outscores plain `new`.** On a day with nothing booked, somewhere you can
simply walk into is the suggestion that can still be acted on; a signature restaurant sixty days
out is a different kind of answer. A signature you have never tried beats both, because it is the
meal somebody remembers.

**Only days with no meals on them, and that is the feature rather than a limitation.** A ten-night
trip with three suggestions under every day card is thirty rows of restaurant nobody asked for,
and it would push the day planner — which exists to show the shape of a trip — off the screen.
Shown only where the gap is, the block appears exactly where the question is and disappears as the
trip fills in. It does NOT try to work out which meal is missing: without a time on every row
there is no way to know that lunch is spoken for and dinner is not, and guessing would put
"ideas" under a day that is already settled.

**Suggestions for the whole trip are computed in one pass, because the days have to see each
other.** Day-at-a-time would offer the same restaurant on Monday, Tuesday and Wednesday — each is
the best answer to the same question — and three identical cards read as the app being broken
rather than confident. `suggestionsByDay` walks the dates in order and feeds each day's picks into
the next day's exclusion set, along with everything already on the trip.

**Only `restaurant` and `lounge`.** The catalog carries 94 kiosks, 40 snack windows, 2 carts and 5
food trucks against 161 restaurants, and nobody schedules a popcorn stand. Lounges stay in because
Trader Sam's is a lounge and is one of the best answers this will ever give on a resort day.

**Only `status === 'open'`.** `seasonal` is excluded rather than demoted because the catalog
records THAT a venue is seasonal and not WHICH season, so there is no way to tell whether it is
open during the trip being planned.

**Where a day searches** comes from `suggestWhere`, and returning null is the whole guard against
noise: a park day searches that park, a resort day and a travel day search the resort's own area
with the resort's own restaurants preferred, and a rest day or an undecided day gets **nothing**.
An undecided day getting nothing matters — guessing from the trip's resort would propose the same
three resort restaurants on every blank day of the trip.

**Stamp nudges come only from challenges somebody has STARTED** (`earned > 0`). A nudge means "you
are part way through this", and a four-step challenge at zero would announce itself to a brand-new
user three times a day about stamps they have never heard of. `NUDGE_MAX_TO_GO` is 8, which is
where the named challenges live — Drinking Around the World is eleven pavilions, so it starts
speaking up once three are done — and which excludes the long coverage grinds the passport's own
notes describe.

**`meal` is always null from the only caller**, because a day with no meals has no reservation time
to read one off. It stays a parameter of `suggestFor` for the day a single empty SLOT gets its own
suggestions, and it is tested at all four values.

Free users get **one** teaser above the day list, never one per day card — ten identical gold
boxes down a trip screen is not an upgrade prompt, it is a wall — and only when the trip has a day
the feature would actually have spoken about. `suggestionsByDay` returns empty immediately for a
free user rather than computing a scan of 401 venues per day that nothing will render.

### Booking day: sixty days, 6am Eastern

`src/lib/booking.ts`, with `src/app/booking.tsx` and a `BookingCard` on the trip screen.

**The most stressful date in planning a Walt Disney World trip, and the app had no word for it.**
The trip knew its start date, every planned meal knew whether it was booked, and nothing joined
the two. The sum is trivial; not doing it was the gap.

Three constants, and they are Disney's policy rather than ours:

```
BOOKING_WINDOW_DAYS = 60     // dining opens this far ahead
BOOKING_OPENS_AT = '6:00am ET'
RESORT_STAY_DAYS = 10        // a resort guest books this much at once
```

**They are policy, not catalog.** The catalog rule — never type a row from memory, open
disneyworld.com and read it — is about the 401 places and their coordinates. These three are the
booking rules themselves, named and isolated in one file precisely so they can be checked against
Disney's planning pages in one place instead of being spread as magic numbers through a screen.
**Worth re-reading before launch**, and if Disney moves the window it is one edit here.

`BOOKING_OPENS_AT` is **printed and never computed against**. The app does not model Eastern time
and has no business pretending to; the user sets their own alarm.

Two rules, and which one applies is `StayKind` — see **Where you are sleeping, and which booking
rule it buys** below, which is the entry to read before changing any of this:

- **A Disney-owned resort** means the whole stay opens at once, sixty days before CHECK-IN. Past
  ten days it needs two mornings, which is what `tailFrom` is for.
- **Anything else** — a partner hotel, a typed stay, or nothing chosen yet — means each day opens
  on its own date, so the screen says when the first day opens and when the last one does.

This paragraph used to say the branch "depends on whether the trip has a resort", and that was the
code: `wholeStay = !!trip.resort_id`. It was wrong for the four partner hotels in the catalog,
which got a benefit Disney grants to "a Disney Resort hotel" and does not extend to them in
writing. **Corrected in place on 2026-12-07** rather than left to be rediscovered — the branch now
reads `ownership`, and anything unknown resolves to the conservative side for the reason below.

Being told to come back on a morning you did not need to is a nuisance; being told the whole stay
is booked when it is not is a week of counter service. A **split stay needs no special case** —
the window is measured from check-in either way, so the FIRST resort decides the rule for the
whole trip, which is correct because the length-of-stay benefit hangs off the reservation you
arrive on.

**The order is a priority, not a prediction.** There is no availability feed behind this and there
is not going to be. `bookingDifficulty` scores off `is_signature`, the character-dining flags,
`reservations_recommended` and `price_tier`, which is enough to say "go for Cinderella's Royal
Table before Via Napoli" and nowhere near enough to say whether either has a table at seven. The
screen says so in as many words, because a priority list that reads as a promise is worse than no
list. Price breaks a tie inside a tier as a fact rather than a judgement: of two restaurants that
both merely recommend a reservation, the expensive one has fewer tables.

**Walk-ups are a separate group, not the bottom of the list.** Being told that four of your nine
places need no booking at all is worth as much at 6am as being told which one to get first.
**Booked things leave the queue entirely** rather than sorting to the bottom of it — a list whose
first two rows are already done is a list somebody has to read past every time they come back.

**The window is premium and the tick is not, and the distinction is the whole gate.**
`trip_plans.booked` has always been free to toggle on the trip screen. Gating a screen that writes
the same column would be paywalling data entry somebody is already doing, which the premium rule
forbids outright. What is sold is knowing WHICH MORNING and in WHAT ORDER. The pill is on the
booking screen too, because having to leave the list to record what you just got would be absurd —
a free user simply reaches it on the trip screen instead, exactly as before. The screen is gated
AND guarded: nothing routes there without premium, and it renders the pitch rather than bouncing,
because a screen that closes itself is indistinguishable from a crash.

**Above the day planner on an upcoming trip.** The sixty-day mark arrives months before the trip
does and the tables are gone in minutes, so it outranks the day-by-day shape of a week that is
still a year away. It removes itself once the trip is over.

### Trip recap: the end of a trip is worth more than the word "Complete"

`src/lib/recap.ts`, `src/components/recap-card.tsx`, `src/app/recap.tsx`.

The app marked the beginning of a trip and not the end of one. There is a countdown, a day planner
and now a booking list, and then the last day passes and the trip card says "Complete" — at
precisely the moment somebody is on a plane home with a week of meals logged and something to say
about it. That is also the one time in the year people post about Disney.

**Free, permanently, and that is arithmetic rather than generosity.** See `share.tsx`: the card is
the only organic acquisition channel the app has, and behind the paywall it is only ever posted by
people who already paid. The recap is the same card at the better moment, so it gets the same
answer.

**Past trips only.** A recap of a trip still in progress is a half-finished one, and its share
button would be inviting somebody to post Tuesday. The trip screen only offers it once the end
date has passed, and the screen says so itself rather than rendering a partial card, so a
hand-typed URL cannot produce a misleading image either.

**A visit only counts toward a trip when its date is real.** Onboarding backfills carry today as a
placeholder with `date_exact = 0` — "I have eaten here, I could not tell you when". Somebody who
onboards during a trip would otherwise have every place they have ever eaten folded into that
trip, and a recap claiming forty meals in a week is not a keepsake, it is a bug people screenshot.
The same guard runs on both sides of the "first time" comparison, so a placeholder can neither
claim a first nor steal one from the trip that actually earned it.

**"First time" is computed over the whole log, not the trip.** It means the first time ever, which
is the thing worth printing; a venue's earliest real-dated visit falling inside the trip is the
test.

**Logged stays win; the trip's own resorts are the fallback.** A stay is the recorded fact and is
what the passport counts, but plenty of people fill in the trip's resort and never log the stay
separately, and a recap saying you slept nowhere on a trip whose resort is on the screen above
reads as the app having lost something.

**Steps, never miles.** The Steps section above is emphatic and it applies here: a stride estimate
guessed from height is wrong by a wide margin for most people, and "41.2 miles" on an image
somebody has posted publicly invites an argument the app cannot win. `shortCount` renders 128,400
as `128k`, because the figure boxes are a quarter of a square card and the precise number is not
what anybody is showing off. Steps come back zero whenever they cannot be known — no pedometer,
motion access declined, or simply a different phone, since `step_days` is local-only on purpose —
and `recapFigures` drops the figure rather than printing a zero, which would read as a failure
rather than an absence.

**The figures are fixed, not chosen.** The lifetime card lets people pick their three because
which number they are proud of is not something a component can know. A recap is not the same
object: it describes one week, nobody has a favourite statistic about a week they have just had,
and a chooser would be a decision imposed between the trip ending and the thing being posted. So
the order is fixed — meals, nights, first times, parks, steps, areas — and the only variation is
dropping what did not happen. Meals and nights always appear, so the layout always holds.

**The card carries the trip's name and dates, which is the one place it says more than the
passport card does.** That card shows "no place, no date, no rating" because it is designed to be
posted publicly. The exception here is narrow and deliberate: the name is a string the person
typed themselves, the dates are the trip they are posting about, and a recap of an unnamed week in
no particular month is not a recap. It still carries **no venue names, no ratings and no
photographs** — "best meal of the trip: Space 220" belongs on the screen, where the only person
reading it is the person who ate there.

**Figures two by two rather than a row of four.** The passport card's ring is a fraction of a
fixed whole and the point is how much of it you have eaten; a trip has no denominator — nineteen
meals in five nights is not nineteen out of anything. So the middle is the trip itself and the
numbers sit under it in rows of two, which fills a square without any of them shrinking. Three
figures leave one centred on the second row, which reads as a deliberate shape where three across
a square do not.

### One thing fixed on the way past

`src/app/(tabs)/index.tsx` had `otherTrips` as a `useMemo` BELOW the loading gate, which made it a
conditional hook: the first render returns the spinner after eight hooks and the next one asks for
nine, and "Rendered more hooks than during the previous render" is a thrown error rather than a
warning. Moved above the gate. **It was never going to be caught automatically, because there is no
`eslint.config.js` in this project** — `npx eslint` fails with "couldn't find an eslint config
file", so `react-hooks/rules-of-hooks` has never run over this codebase. Anything that returns
early goes last; worth a look by hand when adding one.

---

## Where you are sleeping, and which booking rule it buys

Added 2026-12-07 at local `SCHEMA_VERSION 13` and drizzle `0013_stay_other.sql`. One column,
`trips.stay_other`, and one correction to a rule the app was already applying too generously.

### There is no thirty-day window. Do not add one.

This section exists mostly to stop the same change being made twice. The app was asked for a
thirty-day booking alert for guests not at a Disney resort, on the understanding that Disney
grants sixty days to its own hotel guests and thirty to everybody else. **It does not.** Read off
Disney's own FAQ on 2026-12-07 —
`disneyworld.disney.go.com/faq/dining-reservations/advance-reservations/`:

> **Disney Resort hotel Guests:** Make reservations starting 60 days in advance of your arrival
> for your entire length of stay (for up to a 10-night stay).
>
> **All Other Guests:** Make reservations starting 60 days in advance.

Sixty days for everybody. No page Disney publishes mentions a thirty-day dining window for any
guest or any hotel, and no current secondary source does either. The nearest real thing is that
**cancellations** start surfacing around thirty days out, which is a true and useful fact about a
different subject — and if that ever becomes a feature it must not borrow this one's words.

**What actually differs is the SHAPE of the window, not its length**, and that turned out to be
the more useful distinction anyway. A Disney Resort hotel guest books their whole stay in one
sitting. Everybody else books one day at a time, each date opening on its own morning sixty days
ahead. On a ten-night trip that is one alarm against ten — a far bigger practical difference than
thirty days would have been, and it is what `StayKind` carries.

**The catalog rule's reasoning covers policy too.** "Never type a row from memory, open
disneyworld.com and read it" is written about venues and coordinates, and a booking window the app
prints as a DATE somebody sets an alarm for is the same kind of claim. The constants were already
isolated in `src/lib/booking.ts` for this; the quotes now sit beside them, dated, so the next
person can see what was checked and when rather than re-deriving it.

### `StayKind` keys on `ownership`, not on whether a hotel was named

The window used to be `wholeStay = !!trip.resort_id`, which is right for the 31 Disney-owned
resorts and **wrong for the four partner hotels already in the catalog** — Swan, Dolphin, Swan
Reserve and Four Seasons. It promised a Swan guest their whole stay at once, on a benefit Disney
extends to "a Disney Resort hotel" and does not extend to them in writing.

Disney names no qualifying hotels, and secondary sources openly contradict each other about these
four, so they are treated as `other`. **Unknown resolves to `other` as well** — a catalog still
loading, or a resort withdrawn from it. The two errors are not the same size:

| Told | When the truth was | Costs |
|---|---|---|
| one day at a time | the whole stay was bookable | a few wasted mornings, maybe a hard table |
| the whole stay opens at once | it did not | days two to ten never got booked |

So the default leans toward checking back too often. That was already the stated reasoning for a
trip with no resort on it; it now applies to every case where the answer is not certain.

`undecided` is a third state and not a cosmetic one: it is treated exactly as `other` for the
arithmetic, but it says "add your hotel for the exact rule" instead of asserting a rule, because
which one applies is genuinely not known yet.

### `rollingToday` is the only line on the screen about today

A rolling window has been "open" for weeks by the time anybody reads the booking screen, so
"booking is open" is not news. **Which date opens this morning** is. `rollingToday` is the trip
date whose own window opens today, or null — and it is null for a resort stay inside the ten-day
cap, where there is exactly one morning and everything opened on it. It also covers the tail of a
resort stay past the cap, which rolls like an off-site trip does.

### `stay_other` is free text, and it is not a catalog row

`resort_id` is a real foreign key, so until now a trip could name one of 35 resorts or name
nothing — and nothing already means "not decided yet". A guest in a rental on 192 had no way to
say where they were sleeping, and the app could not tell them from somebody still deciding.

**Not a `resorts` row with a flag.** A place one person slept once has no tier, no transport and no
coordinates worth keeping, and resort coverage counts `disney-owned` rows — an Airbnb in that
denominator would make 100% unreachable for everybody.

**Mutually exclusive with `resort_id`**, enforced server-side by `trips_one_place_to_sleep` for the
split columns' reason: RLS lets an authenticated request POST at Postgres directly. The client
cannot produce a row holding both, because `setResort` and `setStayOther` each clear the other
column in the same UPDATE — and `setStayOther` clears the whole split with it, since
`trips_split_needs_first` refuses a second resort without a first. Either slip is a row that looks
saved on the phone and is rejected on every push for the rest of its life.

**No length CHECK and no not-blank CHECK**, which is `spend_cents`' lesson applied without
re-learning it: a server-side limit on something somebody typed degrades to silent permanent data
loss. The client caps at `STAY_OTHER_MAX` (80) and stores NULL for anything blank, because `''`
and NULL would be two spellings of "nowhere recorded" and every reader of this column tests it for
truthiness.

**The typed stay goes on the shared itinerary.** `trip-share.ts` prints it exactly as it prints a
single resort — that output is the one place the hotel is read by somebody other than the person
who typed it, and a travelling companion scanning for which bed they are in is most of why an
itinerary gets opened.

### Three states, and every screen that names the hotel has to read all three

A trip names one of the 35, names somewhere the catalog has never heard of, or has nowhere decided
yet. The third is not the same as the second, and a branch written as
`resort_id ? name : 'No resort chosen yet'` collapses the middle one into the last — which is
exactly what the home screen's countdown hero did for a day after `stay_other` shipped, so a trip
with a typed hotel on it reported no hotel on the first screen of the app.

**The precedence is fixed, and `src/lib/trip-share.ts` is the reference copy:** the catalog row
wins, the typed name is the fallback, and undecided says so in words. The audit is one grep for
`resort_id` over `src/`, reading every hit that is about a TRIP rather than a venue or a stay.
When that was run, the only other candidates were all correct for their own reasons:
`trip-days.resortOn` returns null for a typed stay because a non-catalog hotel has no area and no
venues to suggest, `recap.ts` counts catalog resorts by design, and the CSV export does not
include trips at all.

**Say "hotel" and not "resort" in the undecided copy.** A resort is one of 35 rows; the answer
need not be one, and the word that covers both is the one that cannot be wrong.

### The rule is free; the morning is premium

The booking screen is premium, which meant a free user saw a gold teaser headed "Booking day" and
had **no way to learn what a booking day is**. That is worse information and a worse advert at
once: the reason to want a countdown is knowing there is a morning worth counting to.

So Disney's published rule is now stated free, in two places — a caption under the trip screen's
"Booking day" heading, and a note in the stay picker the moment somebody chooses a non-Disney
stay. Every planning blog on the internet carries that rule; what this app sells is what it does
with it — the exact morning, the countdown, the two-mornings tail, and the order to work the list
in at 6am. Stating a rule is not giving away a computation.

The picker's note matters most for the people it fires for: they are on the rolling window, and
without it the only place that fact appeared was behind the gate.

### A guard that stops covering the newest change is worse than no guard

`node ./scripts/check-user-schema.mjs` had `check('a fresh install has visits.spend_cents', …)` and a row-survival
test built around that column. Both still passed the moment migration 13 landed on `trips` —
testing a column two migrations old while reading as "the new one is wired up".

It now **diffs the schema at `SCHEMA_VERSION - 1` against the schema at `SCHEMA_VERSION`** to find
what the newest step adds, prints it by name, and fails if a step adds nothing at all. The
row-survival test loops over whatever that diff found, writing a row with values sampled from each
column's name and declared type rather than from a hand-written per-table list. So the next
migration is covered without touching this file.

Both failure modes were mutation-tested after the change:

- **Removing the `ALTER`** gives five failures, including `table trips has no column named
  stay_other` from `insertPulled` and `pull() column list for trips exists locally` — the
  `destination_id` disaster, caught before a phone sees it.
- **Twelve columns against eleven placeholders** in `sync.ts` fails twice here while
  `npx tsc --noEmit` **exits 0** on the same mutation.

### Still open

**Whether the four partner hotels really get the length-of-stay benefit.** Disney does not say,
and the question is worth an answer because treating them as `other` under-serves four real
hotels. It cannot be settled from Disney's dining FAQ; it needs either a hotel's own page or a
booking attempt. Until then `other` is the safe direction and the reason is recorded above.

### A typed stay at trip creation, and the offer that appears only when it is needed

Closed on 2026-12-08. `TripPlanner` searched the catalog only, so a trip to a rental was created
with no stay and had to get one from the trip screen afterwards — a two-tap gap, and the planner
is on the home screen and is where a hotel is actually chosen, so it was most of the feature
missing rather than a rough edge.

**The offer appears when the catalog comes back empty, not as a row of its own.** The sheet in
`trip-stay.tsx` puts the way out below the list; the planner has no list, it has a search box
that reveals up to five matches, so the equivalent is a `Stay at “Hilton Bonnet Creek”` row that
shows up exactly when nothing matched. That is the moment somebody staying off-property finds out
the app can hold it, and it costs nothing to everybody who did not need it. The placeholder now
reads `Search resorts, or type any hotel`, so the capability is legible before the search fails
rather than only after.

**It is keyed on the FOLDED query, so punctuation is never offered as a hotel name.**
`foldForSearch` drops everything that is not a letter or a digit, so an empty fold means there is
nothing searchable in the box to be missing from the catalog. The raw trimmed text is what gets
stored, keeping the spaces and apostrophes somebody actually wrote.

**Showing it beside real matches was rejected.** A typed “Poly” sitting next to the row for the
Polynesian invites the wrong one: a catalog row carries a tier, an area and a booking rule that
free text cannot, and a trip at a resort recorded as free text is one the passport cannot count.

**`addTrip` enforces the mutual exclusivity at the WRITE, not in the form.** `setDay`'s rule, and
the server CHECK is why: `trips_one_place_to_sleep` refuses a row naming both a resort and a
typed stay, and **a rejected push is invisible** — the trip looks saved and silently never leaves
the device. A catalog row wins because it is the more specific answer, and the typed name is
cleaned exactly as `setStayOther` cleans it: trimmed, capped at `STAY_OTHER_MAX`, NULL when
blank. The form already makes both-at-once unreachable; the guard is there for the second caller.

**The planner does not restate the booking rule.** `TripStay` states it on the trip screen, which
this form pushes to a second after saving, so repeating it here would be the app telling you the
same thing twice before you had finished reading it once. The card carries the one fact with a
consequence attached — `Not a Disney Resort hotel` — and the rule follows on the next screen.

**The rule is one function, `onePlaceToSleep` in `src/lib/booking.ts`, and that is what makes it
testable.** It started as a branch inside `addTrip` and the guard below transcribed it — which is
the copied-test fault recorded against the step-window tests, and it would have passed through any
edit to the original. It is now imported by the writer and by the guard, so changing the rule
changes what is tested. `STAY_OTHER_MAX` and `cleanStayOther` moved to the same file for the same
reason, out of `use-trips.tsx`, because a `.tsx` hook module cannot be imported headlessly —
`datesBetween`'s reason exactly.

**`scripts/check-add-trip.ts` is the guard, run with `npx tsx ./scripts/check-add-trip.ts` and
NOT an npm script** — see the orphaning rule; a key in `scripts` would move the fingerprint. It
builds `trips` from the real base DDL plus every real `ALTER`, lifts the INSERT out of
`use-trips.tsx` by pattern, and runs nine assertions through `node:sqlite`, ending with a query
asserting no row it wrote could be refused by `trips_one_place_to_sleep`.

**It is the first `.ts` file in `scripts/`, and that cost a line of `tsconfig.json`.** Everything
else in there is `.mjs`, which `tsc` ignores; a `.ts` script is picked up by `include` and then
fails on `node:sqlite` because the app's tsconfig carries no Node types — correctly, since
`@types/node` in a React Native compile brings its own `setTimeout` and friends into global
scope. So `scripts` is excluded. The cost is that this guard is not itself typechecked, which is
the right side of the trade: `tsx` transpiles without checking anyway, and the assertions fail
loudly. Do not answer this by installing `@types/node`.

**It was mutation-tested, which is the only way to know a guard works.** Making the typed stay win
over the catalog row fails 1; storing `''` instead of NULL for a blank fails 2, including the
undecided case, because an empty string reads as truthy and would hand an undecided trip the
rolling window; and dropping `stay_other` from the column list fails with
`10 values for 9 columns` — the exact mismatch `tsc` exits 0 on.

## Looking backwards: spend, anniversaries and the diary

Three more on 2026-12-06, after the three above, and the thing they have in common is
direction. Everything that shipped before them points forwards — a countdown, a planner, a
booking window, a list of places you have not tried. These point at what already happened.

**All three are free.** Not generosity: spend is data entry, which this app never paywalls, and
the other two are readings of data entry. The two premium features in the batch above both sell
PLANNING, which is depth and convenience; looking back at your own log is not something to charge
for, and the recap already settled the same argument for the same reason.

### Spend is `spend_cents`, an integer, and the name is load-bearing

`visits.spend_cents`, local `SCHEMA_VERSION 12`, drizzle `0012_spend_cents.sql`. One nullable
column, and the only new column any of this needed.

**Cents, not dollars, because these get summed.** A trip total, a month in the journal, a
lifetime figure — thirty meals at `$x.99` is thirty chances for a float to land a cent out, on a
number somebody is going to check against their credit card statement.

**Postgres `numeric` would be exact and is still wrong, for `reservation_time`'s reason.** Sync
is a straight column copy; supabase-js returns a `numeric` as a **string** to preserve precision,
and SQLite has no decimal type to receive it into. The two sides would disagree about how the
same value is spelled and the row would change shape on every round trip. An integer is an
integer in Postgres, in SQLite and in JS, up to 2^53 — about ninety trillion dollars.

**`smallint` would not do either:** it caps at 32,767, which is $327.67, and a signature dinner
for four clears that.

**The column is `spend_cents` and never `spend`.** A column called `spend` holding `4250` is the
bug waiting to happen: one reader prints "$4,250" and nothing throws. Every conversion in either
direction lives in `src/lib/money.ts` and nowhere else — `parseMoney`, `spendInput`,
`formatMoney`, `formatMoneyWhole`.

**Null means not recorded; zero means free.** A kiosk churro at $0.00 is a claim and no figure at
all is the absence of one, and folding them together is what happens the first time somebody
averages the column. So `parseMoney('.')` is **null, not 0** — a string with no digit in it is
not a number. That was a real bug, caught by its own test: `'.'` survives the "is there anything
here" check and parses to zero.

**The server CHECK has no upper bound, on purpose.** `visits_spend_not_negative` rejects a
negative, which is not a quantity this column can express and which RLS would otherwise let an
authenticated request POST directly. It deliberately does NOT cap the amount: the app caps input
at $9,999.99 so a fat-fingered field cannot record a hundred thousand dollars, but a ceiling in
the database would turn one genuinely expensive meal into a push that fails forever on a row that
looks saved. **A client-side cap degrades to an annoyance; a server-side one degrades to silent
data loss.**

**One currency and no column for it.** Walt Disney World charges in USD and every catalog read is
scoped to `ACTIVE_DESTINATION`, so there is exactly one currency in play. A currency column now
would be a field that can only hold `USD`, and it would not be enough anyway — a trip recorded in
two currencies needs a dated rate per trip before a total means anything. That is a feature, and
it arrives with Disneyland Paris or not at all.

**The CSV exports DOLLARS**, under the header `spend_usd`, with two decimal places always. The
audience opens it in Numbers and wants to format a column as currency and total it; `4250` is a
number nobody asked for. Empty for a visit with no figure, never `0.00`.

**Where the total appears, and where it does not.** The trip screen (a running total, only once
there is a figure), the recap screen, and the journal's lifetime figures. **Never on a share
card.** `share-card.tsx` records that what goes on the card is a privacy decision rather than a
layout one, and what somebody spent on holiday is the most personal number this app holds — it is
the one thing here that would be actively unwelcome in a feed. That is also why it is not in
`recapFigures`: a figure in that list is a candidate for the card by construction.

**The caveat under a total is not optional.** `spendCaveat` prints "across 6 meals · 4 without a
figure", because that is the difference between a total and a floor. A number that quietly omits
half the trip is one somebody checks against their statement and concludes the app cannot add up.

**`spendWithin` requires `date_exact`; `spendEver` deliberately does not.** Opposite rules, both
right. A placeholder-dated backfill cannot be placed inside a trip's dates — that is the recap's
rule and the reason it exists — but if somebody went back and filled in what one cost, the amount
is a real fact about real money and belongs in a lifetime total. The date being unknown says
nothing about the figure.

### `node ./scripts/check-user-schema.mjs`, because `tsc` cannot read inside a string

`scripts/check-user-schema.mjs`. `check:catalog` proves the five disposable `catalog_` tables
survive a DDL change; this is the other half, and the half that holds data nobody can get back.

It reads the ladder out of `local-db.ts` and the statements out of `use-visits.tsx`,
`use-trips.tsx`, `use-steps.ts`, `use-challenge-marks.tsx` and `sync.ts` — never its own copy,
for the reason the uncommitted step-window test records: a test holding a transcription agrees
with itself and nothing else.

Four things it checks, and **both failure classes were mutation-tested when it was written:**

1. **Every version from 1 upgrades to `SCHEMA_VERSION`**, replayed step by step in a real
   in-memory SQLite, ending with the same columns a fresh install has. A fresh database is the
   path that is easy to test and not the path users run — which is exactly how `destination_id`
   shipped green and killed `onInit` on every existing device.
2. **A row written at the previous version survives the newest step** and reads `null` in the new
   column rather than zero.
3. **Every literal user-table statement prepares** against the migrated schema. Removing the
   `ALTER` produces four "table visits has no column named spend_cents" failures, which is the
   `destination_id` disaster caught before a phone sees it.
4. **Each `INSERT`'s column list and `VALUES` list are the same length.** `INSERT INTO visits (a,
   b, c) VALUES (?, ?)` is valid TypeScript. The mutation was run and **`tsc --noEmit` exited 0
   on it** — this check and `prepare` both caught it.

Plus: every column `pull()` names in its select string must exist locally, since that string is
the half of the sync contract that lives in plain text.

The scanner has two traps worth knowing if it ever needs editing. Template literals are found by
anchoring to `execAsync(` rather than to the next backtick, because step 4's `//` comment
contains a RAW backtick around `syncCatalogSchema` and a naive scan read that as a step's worth of
SQL. And `] as const;` is searched for **from** the opening bracket, because `USER_TABLES` at the
top of `sync.ts` ends the same way — a search from zero finds that one, the slice runs backwards,
and the result reads as "pull() names no tables" rather than as a broken scanner.

### "Three years ago today", and it fires on the exact day

`src/lib/onthisday.ts`, rendered by `src/components/on-this-day.tsx` on Home only.

**This is the answer to the real problem with a trip tracker: for eleven months of the year there
is nothing to do in it.** The countdown covers the weeks before a trip and the passport covers
the days during one. The dead months have a planner somebody already filled in and statistics
that do not change. An anniversary is the one thing in the app that arrives on its own.

**Exact, never a window.** "This week" or ±3 days was considered and rejected: a card headed
"three years ago today" that means "roughly this time of year" is a small lie about the one fact
it is built on, and it would appear on about a hundred days a year instead of a dozen — at which
point it is wallpaper rather than a surprise. **Rare is the feature.**

**29 February gets an anniversary once every four years.** Sliding it onto 1 March would be
inventing the date, which is the same mistake as printing a backfill's placeholder.

**Placeholder dates are excluded, and without that guard the feature is a bug.** Onboarding
writes today's date with `date_exact = 0` for twenty-odd places at once. A year later every one of
them would have an anniversary on the same morning, and the app would announce that one year ago
today you ate at twenty-three restaurants.

**The OLDEST anniversary wins, not the most recent.** Five years ago is the better card, and the
one-year memory comes round four more times before the five-year one does. Ties break on rating,
then on having a photo, then on id — and that last clause is not decoration: the card is rebuilt
whenever the visit store refreshes, and a comparator that can return 0 for two different rows
lets the headline memory change between renders on the same day.

**Company is counted by PLACE, not by row.** "and 2 more places that day" is what the card says,
and two meals at the same restaurant in one day is one place.

It renders below the countdown — a trip you are about to take beats one you already took — and
above everything else, because in the months when there is no countdown it is the only thing on
the screen that changed since last time. It returns null on an ordinary day and takes its whole
card with it, the same shape as `StepsSection`.

`todayISO()` is read inside the memo, so a day rolling over while the app sits in the foreground
will not move it until the visit store changes. That is a few hours of staleness on a decorative
card and is not worth an `AppState` listener; `use-welcome-back` has one because it WRITES a
"last seen" day and getting that wrong costs a greeting.

### The journal is the third reading of the same log

`src/lib/journal.ts` and `src/app/journal.tsx`.

Passport is the log as **stamps** — what you have covered, as a keepsake. Stats is the log as
**numbers** — how much of the property you have eaten through. Neither answers "what did we
actually do", which is the question somebody has when they want to look back rather than plan
forward, and it is the reading that feels like a scrapbook.

**Months, not trips.** Grouping by trip was the first instinct and is wrong twice: plenty of
logged meals belong to no trip at all — anything logged before trips existed, anything from a
visit nobody planned in the app, every onboarding backfill — so a trip-grouped diary needs an
"everything else" bucket holding most of the early entries. And a trip is not a property of the
entry, it is a row in another table: group by it and the diary silently rewrites itself when
somebody edits a trip's dates. The trip NAME still appears on entries that fall inside one, which
is the useful half of the idea without making the structure depend on it.

**Days descend and entries inside a day ascend.** The two halves point opposite ways on purpose.
Reading a diary means starting with the most recent day. Inside one day a check-in opens it and
the meals follow — and `trip_plans` already established the rule this inherits: **there is no
time on a meal, so the order it was added in is the only honest order available.** Reversing
within the day would put dinner above breakfast and claim an order the data cannot support.

**Undated entries get a trailing section of their own**, labelled "Date not set · tap one to say
when". In a chronological view a placeholder is twenty rows claiming to be the most recent thing
that happened, on top of a real meal from last week. The label is also a quiet invitation to fix
them, which is exactly how a placeholder stops being one. A placeholder never picks up a trip
name either — "on your April 2027 trip" is a claim the row cannot support.

**A `SectionList`, not a ScrollView**, and the undated bucket is a SECTION rather than a footer.
A long-standing user has hundreds of entries each carrying up to six photos, and a footer holding
twenty rows is twenty rows mounted at all times. Same reasoning as `cluster.ts` on the map.

**A pushed route, not a sixth tab.** Five is iOS's maximum before the rest collapse into "More",
and `app-tabs.tsx` already records what a sixth would cost: Dining and Resorts merging behind a
segmented control. Not a trade worth making for a screen somebody opens to reminisce. The way in
is the "Recently logged" section on Home, which is a four-row preview of this exact list and
previously stopped at four rows with nothing saying there were more.

**A row shows three photos where a visit may hold six.** A diary entry is not a gallery: six
thumbnails is a band of pictures wide enough to push the note off the bottom of the row, and the
rest are one tap away on the venue.

**The left gutter is the day number over the weekday.** The month is the section heading, so
repeating it per row would be the third time that word appeared on screen — and the weekday is
the half people actually orient by, "that was the Saturday" being how a holiday is remembered. An
undated row keeps a blank gutter rather than losing it, because the gutter is what holds every
row on the same left edge.

**A month caption falls back to an entry count.** A month holding nothing but a stay somebody has
not checked out of has no meals and no nights, every clause drops out, and an empty caption
prints a blank line under the heading — which reads as something that failed to load.

Notes and dishes render on a journal row whenever they exist, with no second premium check, for
the venue screen's reason: taking away something somebody wrote is a different act from declining
to let them write more.

---

## Settings is a grouped list, and it was the same complaint

Reported on 2026-12-01 — "a lot there ... overwhelming and hard to find exactly what you are
looking for", and "due to the styling, which is heavy text, it all sort of runs together" — by
the same person who said that about the passport below. Both readings were accurate and
measurable rather than a matter of taste.

Thirteen interactive rows, each its own bordered card at an 8pt gap, so thirteen hairline borders
competed with the six sections they sat inside and the sections stopped reading as sections. Every
row was `smallBold` over `small`: two tiers of **14pt** differing only in weight and colour, which
is why it ran together — there was no size step anywhere on the screen. No icons, so nothing could
be scanned and every row had to be read. And the section headings were `textFaint`, the quietest
colour in the app on the one element whose whole job is to be found first.

| | before | after |
|---|---|---|
| borders | 13 | 7 |
| label / sub type | 14pt bold / 14pt | **16pt / 14pt** |
| heading colour | `textFaint` | `accentText`, via the shared `Section` |
| scan targets | none | one SF Symbol per row |
| trailing words | 13 | 6 |

**Settings had its own local copy of `Section`** with a `textFaint` title, while
`src/components/section.tsx` — whose docblock claims it is what puts the brand on "Stats, a trip,
Settings, a venue and a resort" — was used by Stats and `StepsSection` only. The claim was false
for the better part of a month. The local copy is gone; if a screen wants a titled group it uses
the shared one.

**A chevron is what "this opens something" should cost in text: nothing.** The word `Open`
appeared three times down the About section and `Manage`, `Refresh`, `Run`, `Check` and `Share`
once each — thirteen right-hand verbs competing with the labels they sit beside. A trailing word
now has to say something a chevron cannot: a format (`CSV`), a state (`Checking…`), a toggle
(`Turn off`), or an action on a row whose label is already a noun (`Manage` on the premium row).
The sign-in row lost its `Manage` because the label there is the email address.

**Two rows were called almost the same thing in different sections.** "Check for updates" under
Catalog refreshed the restaurant list; "Check for an update" under This build fetched new app
code. Nothing on either row said which was which, and they are three sections apart. They are now
**Refresh places** and **Check for app update**, and the section is `Places` rather than
`Catalog`, which is jargon for the thing the app elsewhere calls places.

**Nothing was removed and nothing was folded away.** The non-affiliation disclaimer, the crash
reporting statement in every build, and the whole of This build are the three things on this
screen that exist because of what it cost not to have them — a diagnostic nobody can find is a
diagnostic that does not exist. The fix for an overwhelming screen here was hierarchy, not
deletion, which is the opposite call from the passport's and for a reason: the passport was
rendering the same twelve areas twice, and Settings has no duplicate. **Count the duplicates
before reaching for a split.**

`GLYPH_SLOT` is fixed at 26 rather than intrinsic because a 19pt symbol's drawn width varies with
the glyph, and a column that shifts two points per row reads as crooked. The row dividers are
inset by it, so the glyphs read as a column instead of being chopped up by six full-width rules.

It is JS-only: no `src/` file is a fingerprint source, so this reaches build 9 over the air.

## The passport and the stats tab

**They were one screen and it did not work.** Passport rendered an area grid of twelve tiles,
then five challenge cards, then the SAME twelve areas again as full cards — seventeen cards,
each with a stripe, a medal, a title, a badge, a blurb, a progress bar and up to three further
lines. Over a hundred text elements in one scroll, and the bottom half was a second rendering of
the top. It was reported as overwhelming by the person it was built for.

The split follows what the two halves actually are:

| Tab | Holds | Shape |
|---|---|---|
| **Stats** | coverage percentages, the area grid, resort progress | numbers |
| **Passport** | the stamps, on three pages | a keepsake |

The three pages are split **by what earns the stamp**, via `STAY_CHALLENGE_IDS` and
`QUEST_CHALLENGE_IDS` in `use-passport.ts`:

| Page | Earned by | Count |
|---|---|---|
| **Food and drink** | eating — finishing a list, or covering a park or area | 9 + 12 |
| **Resort stays** | sleeping somewhere — no meal involved | 4 |
| **Quests** | the ones the app cannot observe, tickable by hand | 6 |

The area half holds **12**, not 14: `byArea` groups the venues that exist, so Typhoon Lagoon and
Disney's BoardWalk have no stamp because they have no eligible venue. An area appears the day it
gets its first row.

**It was four pages, and the areas had one of their own captioned "Also food".** That caption was
the tell: the page needed a sentence explaining that it belonged with the one three scrolls above
it, which is what a page break in the wrong place looks like. Both halves are earned by eating —
one by finishing a list someone set out to finish, the other by covering a place — and while the
distinction is real it is not a distinction between PAGES. Splitting them meant somebody looking
for "how am I doing on EPCOT" had to know that food lived in two places. Merged 2026-11-05 at
Jake's request, who said the earlier split was never what he had meant.

Inside the page, **named challenges come before coverage.** The named ones have a hook — Drinking
Around the World is a thing people set out to do — while "every place to eat in Disney Springs" is
a long grind that reads better as the back half of a page than the front of one.

Each area tile on Stats opens `challenge/area-<id>`, which is what the duplicate card list used to
do. Deleting a list and making the thing above it tappable is usually the better trade: the
content was never the problem, the second copy was.

### Stamps

`src/components/stamp.tsx`. Three states, and the distance between them is the point — the
complaint that started this was that completing something "can be missed":

| state | ring | disc | lean | ink | legend |
|---|---|---|---|---|---|
| complete | 3px | yes | crooked | `gold` | `EARNED` on an arc |
| in progress | 1.5px | no | square | `accent` | `4/26`, straight |
| untouched | 1px at 40% opacity | no | square | `textFaint` | `0/26`, straight |

**There are exactly three inks, and `gold` means EARNED and nothing else.** An earlier version
inked an unfinished tiered stamp in its tier's metal, which was reported as confusing and was:
`TIER_COLOR.Gold` and `theme.gold` are the same hex, so a stamp three-quarters of the way through
a long challenge was painted the exact colour of a finished one. "I assumed gold meant complete"
is the correct reading of the only colour on the page carrying a meaning, and two things cannot
share it. The medal was not legible even when it did not collide — the tier was shown as a colour
and NOWHERE as a word, so bronze versus silver was a difference nobody could name, while the
untiered stamps borrowed `accent` and made the same teal mean "in progress" on one stamp and "no
tier yet" on its neighbour. Colour on the passport now answers one question, how far along is
this, with three answers. The tier still exists and is still worth something; it is shown on the
challenge's own screen as a ladder with the names and counts spelled out, which is the only place
with room to say what Silver means.

**And the three are labelled.** `StampKey`, above the first page — three miniature stamps
carrying the ring weight and disc of the state they stand for, so the key teaches the visual
language and not just the hue. Three unlabelled colours are still three colours someone has to
guess at, which is how the collision above got as far as a tester in the first place.

It is a **rubber** stamp, not a postage stamp — no serrated edge, no
perforations, no rectangle with a picture in it. What makes an entry stamp
recognisable is all of these together and no one of them alone: a thick outer
ring with a thin second ring inside it, a rule across the middle splitting the
face into mark and legend, short wide-tracked all-caps type, ink that is not
quite opaque, and a lean. A single ring with an icon in it is an icon chip,
which is what the first version was and what it was reported as.

**A stamp's glyph is a THING, never a diagram.** The transportation stamp was
`arrow.triangle.branch` — a branching arrow, which is what a transport network looks like drawn
on a map, and which reads as a git merge or a detour sign. It is now `bus.fill`: the challenge is
about riding things, so the mark is a thing you ride. A bus rather than a monorail or a boat
because both of those already have their own stamps on the same page, and the bus is the one mode
that reaches every resort on property. Same family as the earlier Magic Kingdom fix, where
`building.columns` was read as a courthouse — at 34% of a ~99pt circle there is no room for a
glyph that needs interpreting.

**The disc is a wash of the ink, not `goldSurface`.** The first version filled
a finished stamp with `goldSurface` — which is the colour of the page it sits
on, so there was nothing to see. That is why "I completed some and it doesn't
look much like a stamp" was the report.

**Everything inside a stamp is a fraction of the MEASURED diameter**, captured with `onLayout` —
nothing inside is in points. A stamp is ~99pt wide in the passport grid and 84pt in the home
strip, and a version of this used a fixed 22pt mark for both, which is 22% of the grid cell and
reads as a small icon lost in a big circle. The ratios: mark `0.34`, straight legend `0.115`, arc
legend `0.105`, inner-ring inset `0.05`, rule width `0.28`. A percentage width cannot be resolved
during render, so the grid draws its rings on the first frame and their contents on the second.

**The arc is hand-placed letters, because there is no text-on-a-path and no SVG.** Each letter is
its own absolutely-positioned box filling the circle — which puts its transform origin exactly at
the centre — and then `transform: [{ rotate: a }, { translateY: r }]`. Transforms compose left to
right as in CSS, so the frame turns by `a` first and the letter then slides `r` down that turned
axis, landing on the circle of radius `r` already rotated tangentially. A **positive** angle lands
left of bottom-centre, so the angles count DOWN across the word for it to read left to right.
Spacing is one approximated advance width (`0.66em + 0.16em`) per letter rather than measured
metrics: measuring costs a layout pass per character for a six-letter word nobody will kern.
**Only the completed state gets the arc.** "4/26" on a curve is unreadable at this size and the
arc is there to mark the one state worth marking.

**The inner ring is a full point, not a hairline.** At `StyleSheet.hairlineWidth` over a tinted
disc it was invisible, which left one visible ring — and one ring is a badge.

**Only an earned stamp leans**, and the angle is hashed from the challenge id rather than random —
a random angle re-rolls on every render and the page wobbles. Square to the page is what a printed
form looks like; the lean is the whole illusion.

Glyphs are SF Symbols that shipped in **SF Symbols 4 or earlier**. A name iOS does not recognise
renders as empty space with no error, and an empty stamp is indistinguishable from a layout bug,
so this is not the place for a new glyph.

Cells are **30% wide with an 8pt column gap**. At 31% with a 16pt gap the third cell overflows a
393pt screen by 9pt and silently wraps to two per row. If you change either number, check it
against a 320pt screen.

`borderStyle: 'dashed'` is deliberately not used for the unearned ring: combined with a corner
radius it renders solid on iOS, so the dashes would appear on web and Android only.

### Rings

`react-native-svg` landed in the native batch of 2026-11-05, so the Stats headline is a ring now
rather than a bare number. `ProgressRing` takes a diameter, a 0–1 fraction and two colours, and
centres whatever you pass as children.

**The radius is `(size - stroke) / 2`, not `size / 2`.** A stroke straddles its path, so half of it
falls outside a radius measured to the edge and the ring is clipped on all four sides.

**The rotation is on a `<G>`, not the `<Circle>`.** A dash array starts at three o'clock and
progress has to start at twelve. Rotating the group leaves `r` and the circumference readable as
the numbers they are, and circle-level `rotation` is honoured on iOS but dropped by some web
renderers — and this component renders on web.

**Nothing is drawn at zero.** `strokeLinecap="round"` paints a dot for a zero-length dash, so an
empty ring would carry a bead at twelve o'clock that reads as one visit logged out of hundreds.

**Text inside a ring is sized against the bore, not the diameter.** The 92pt ring on Stats has an
8pt stroke, leaving 76pt of usable width; the 44pt number that used to sit there alone is half
again wider than that. It is 26pt now.
---

## Challenges

Thirty-three of them, and all but one need **no catalog import**. They are derived from
columns the rows already carry — `venue_kind`, `dining_style`, `price_tier`,
`cuisine`, `resort_id`, `area_id`, `sub_area`, `tags`, resort `tier` and
`transport` — plus the dates already on the visit and stay log. That is what
makes a new challenge an over-the-air change rather than a new binary.

Every builder ends in **`fromSteps`**, which counts the ticks and fills in either the tier ladder
or the all-or-nothing fields. Each builder therefore decides one thing only: which rows become
steps. Six of them were each writing out the same eight properties before this.

| builder | shape | used by |
|---|---|---|
| `tagChallenge` | tiered, one step per tagged venue | Character, Signature |
| `setChallenge` | all-or-nothing, one step per tagged venue | Monorail Bar Crawl |
| `pickChallenge` | either, one step per venue matching a predicate | the crawls and collections |
| `stayChallenge` | either, one step per RESORT matching a predicate | Skyliner Line, Resort Collector |
| `pavilionChallenge` / `cuisineChallenge` / `groupedStayChallenge` | all-or-nothing, one step per GROUP, ticked by any member | Drinking/Snacking Around the World, A Taste of Everywhere, Monorail Resorts, Every Kind of Stay |

The group shape is the one to reach for whenever several places satisfy one
step. `venueId` is null there unless exactly one place would tick it, because
picking one on the user's behalf is guessing.

**`ChallengeStep.kind` decides which detail screen a tap opens** — `'resort'` for the stays
challenges, a venue otherwise. And a step can have no `venueId` and no `options` at all: a month
of the year is a real step with nothing to open. That is why `options` is left `undefined` there
rather than empty, because an EMPTY array means "this step is a choice and the catalog has
nothing to offer for it", and the detail screen says exactly that.

**Steps are sorted by their second line, then alphabetically inside it.** The catalog's own order
is alphabetical by name across the whole list, which scatters a crawl: the Monorail Bar Crawl's
three Contemporary bars came out first, fourth and eighth, interleaved with the Grand Floridian's.
A list that named every resort correctly still could not be walked in the order it was printed.
On an area challenge the same sort groups by land, which is what the second line is for there.

### The half that is not about eating

Everything up to this point was something you ate or drank. These are scored off the **stay log**
and the **dates on it**, so none of them needs a meal:

| challenge | counts | target |
|---|---|---|
| The Monorail Resorts | a night at each of the three, either half of each | 3 |
| The Skyliner Line | a night at each resort whose `transport` has `skyliner` | 4 |
| Every Kind of Stay | a night in each resort `tier` | 4 |
| Resort Collector | every Disney-owned resort, tiered | 31 |
| All Year Round | a visit or a stay in each calendar month | 12 |
| Four Parks, One Day | the four parks on your BEST single day | 4 |

**The monorail resorts are grouped, not listed.** Six rows carry `monorail`, because each of the
three resorts has a DVC half — Bay Lake Tower is the Contemporary, the Villas are the Grand
Floridian, the Bungalows are the Polynesian. Scoring over six rows would quietly require buying
into Disney Vacation Club, so either half ticks the resort off and both are offered as ways in.

**Only exactly dated visits count toward All Year Round.** The onboarding backfill writes today's
date with `date_exact = 0` against everything someone ticks off, so counting those hands whoever
installed the app in March a free March for a hundred meals from years ago — and the one month it
filled would be the one month they could never then earn honestly.

**Four Parks, One Day is scored on the best single day, not cumulatively.** Four parks across four
trips is not park hopping. Three of four means one day got close, not that three parks are banked.

`stayable` is `eligible`'s counterpart: Disney-owned and open. The resort percentage on Stats and
every stay challenge count from it, so the two cannot disagree about the total.

### Quests

| challenge | counts | target |
|---|---|---|
| Four Parks, One Day | the four parks on your best single day | 4 |
| The Transportation Challenge | reaching a resort served by each way of getting around | 5 |
| Under the Fireworks | the four free nighttime shows, hand-ticked only | 4 |
| The EPCOT Festivals | the four festivals, hand-ticked only | 4 |
| The Holiday Parties | the three after-hours parties, hand-ticked only | 3 |
| All Year Round | a visit or a stay in each calendar month | 12 |

The page is captioned **"More fun challenges."** Not "where you were, when you were here, and
how you got around", which was accurate and said nothing — four stamps whose only shared trait
is that none of them is a meal. Nobody needs that taxonomy; they need to know there is more in
here.

#### Four food challenges were removed on 2026-11-06

**The Buffet Line**, **Street Eats**, **Set Menu** and **Top Dollar** are gone from the array in
`use-passport.ts` and their glyphs are gone from `stamp.tsx`. Jake's wife judged them surplus, and
the reasoning holds up: three of the four sorted venues by a property nobody plans a trip around.
"Every prix-fixe restaurant" and "every four-dollar-sign restaurant" are facts about a price
column, not things anyone sets out to do, and the passport works because its challenges name an
outing someone would actually describe to a friend.

**Nothing is lost by removing one.** A challenge is derived from the log on every render, so a
stamp is a view over meals that are still there — delete the challenge and the meals remain, add
it back and the stamp returns at exactly the progress it had. The only casualty is
`achievements_seen`, which keeps the orphaned milestone keys forever; they are inert, and a
re-added challenge would simply not re-celebrate a tier it had already acknowledged.

Food and drink went 13 named challenges to **9**, so the page now holds 9 + 12 area stamps.

#### These six, and ONLY these six, can be ticked by hand

`MANUAL_CHALLENGE_IDS` in `use-passport.ts`, which is `QUEST_CHALLENGE_IDS`. The reason it is
exactly the quests is that they are the only challenges **the app cannot observe**, and each one
fails differently:

- **Four Parks, One Day** is scored off MEALS in four parks on one date. Park hopping is done
  with your feet; a day in all four parks that involved no sit-down meal counts for nothing.
- **The Transportation Challenge** infers a mode from a resort you ate or slept at. But the
  monorail runs between Magic Kingdom and EPCOT, the Skyliner stops at two parks, and the ferry
  needs no resort at all — so the most obvious way to ride each of them is exactly the one with
  no resort to infer it from.
- **Under the Fireworks** has nothing whatsoever to score from — see below.
- **The EPCOT Festivals** looks observable and is not. A festival is a DATE RANGE over a park,
  and the log holds dates and areas, so "ate at EPCOT in October" seems like it ought to settle
  it. The dates move every year, nothing in the app knows them, and hardcoding four moving
  ranges would be a calendar to maintain forever that silently mislabels a trip the first year
  it goes stale.
- **The Holiday Parties** are separate tickets and nothing about buying one reaches the app.
  A party is not a meal either: somebody can spend a whole evening at Not-So-Scary eating
  nothing but the free candy.
- **All Year Round** reads dates off the log, which a day trip with no meal and no hotel never
  leaves behind.

Three of the six — fireworks, festivals and parties — **the log can never move at all.** Every
step is `done: false` at birth and only a tick changes it.

#### The festivals and the parties are hardcoded too

Added 2026-11-06 at Jake's request. `EPCOT_FESTIVALS` and `HOLIDAY_PARTIES` in
`use-passport.ts`, beside `NIGHTTIME_SHOWS` and for the same reason: neither a festival nor a
party is a place you book a table at, so neither belongs in `catalog_venues`.

**The catalog is a trap for both, in exactly the fireworks shape.** It carries three festival
DINING PACKAGES — the Candlelight Processional package, Disney on Broadway, the Food & Wine
Concert Series — and two Not-So-Spooky dessert parties. Every one is a paid add-on. Scoring
either challenge off them would count the people who bought a dinner and miss everyone who
walked the booths or wore a costume, which is what attending actually is.

**The free-with-admission rule does NOT apply to the parties, and that is deliberate.** Under the
Fireworks excludes the Halloween and Christmas party fireworks because they need a party ticket;
this challenge is ABOUT that ticket. A separate ticket is the defining feature of a hard-ticket
party, not a barrier that crept in. Do not "fix" one of these by applying the other's rule.

The festivals carry no `where`, because all four are at EPCOT and the challenge says so in its
title. The parties do, because they are not all in the same park — Jollywood Nights is at
Hollywood Studios and the other two are Magic Kingdom.

**`party.popper.fill` is the obvious stamp for the parties and cannot be used.** It is SF
Symbols 4, so iOS 16, and this app's deployment floor is 15.1 — where an unknown symbol renders
as empty space, indistinguishable from a layout bug. `moon.stars.fill` has shipped since SF
Symbols 1 and says the thing all three parties actually share, which is that they happen after
the park has closed to everyone else.

#### Under the Fireworks counts SHOWS, and they are hardcoded

`NIGHTTIME_SHOWS` in `use-passport.ts`, beside `TRANSPORT_ORDER`. Four steps: Happily Ever After,
Luminous, Fantasmic! and Fantasy in the Sky.

**Everything in it is free with park admission, and that is the rule for editing it.** Until
2026-11-06 the challenge was scored off the fifteen catalog rows tagged `fireworks`, and every
one of them is a BOOKING — California Grill, the Rose & Crown and Spice Road dining packages, the
three Magic Kingdom dessert parties, the Not-So-Spooky and Minnie's Christmastime parties. Jake's
wife put it plainly: it should not be the fireworks you pay for, nor the restaurants near them.
She is right, and the mislabelling was worse than the undercount — a tick on "Rose & Crown
Fireworks Dining Package" claims you attended THAT, so somebody who watched the show from a bench
had no honest way to record it.

The Halloween and Christmas party fireworks stay out because they need a separate party ticket.
Fantasy in the Sky is in because New Year's Eve needs nothing but admission.

**A show is not a catalog row and must not become one.** It has no menu, no price tier and no
reservation, and giving it a `catalog_venues` row would put a thing you cannot eat at into every
list that reads from that table. The list is also volatile — Luminous replaced Harmonious,
Happily Ever After replaced Enchantment — so expect to edit it, and re-check the
park-admission rule each time rather than adding whatever is newest.

**This is the only challenge the log can never score.** Every step is `done: false` at birth and
stays there until someone ticks it, because standing in a crowd leaves no row behind. The other
three quests are at least partly observable — four parks from meals, a transport mode from a
resort reached — which makes this the purest case for `MANUAL_CHALLENGE_IDS` rather than an
exception to it. Not tiered: four steps is a ladder you can read at a glance.

In every case the app is not WRONG about what it saw; it cannot see the thing being asked about.
Everything else in the passport is derived — a stamp is the shadow of a meal or a night already
logged, so a checkbox there would be a second, contradictory source of truth for something
already known. **Do not add a tick to a derived challenge.**

**Marks are additive only, and that is a safety property rather than a storage decision.** A mark
can ADD a tick the log did not earn; it can never remove one the log did. There is no "not done"
row and no override — un-ticking is a DELETE, which drops the step back to whatever the log says.
In code it is one line, `done: st.done || marked`, and it lives in `fromSteps` — the single place
every challenge passes through — because `earned` is derived from `done` on the next line, and a
builder that marked its own steps and forgot to recount would show ticked boxes above a count
that disagreed with them.

Be precise about what the asymmetry promises. It guarantees **nothing the log earned can be taken
away by a tap**: a step backed by a logged meal is not tappable, so no sequence of taps un-earns a
stamp the log is holding up. It does NOT mean a stamp can never be lost — un-ticking a mark that
was carrying a stamp on its own drops that stamp back to incomplete, which is correct, because
retracting a claim should retract what the claim earned. The celebration does not fire twice on a
re-tick: `achievements_seen` only ever grows, so the milestone key stays acknowledged.

A step the log earned is deliberately **not tappable**. There is nothing a tap could do there
that would be honest: un-ticking cannot un-log the meal, so the circle would either lie or bounce
back. `step.marked` is true only when the mark is doing the work, which is what the "Marked by
you" line under a row is keyed on — saying it under a step the log earned would be false, and
saying nothing at all leaves no way to tell which ticks are yours to undo.

**On a manual step the WHOLE ROW is the control, and a chevron does the navigating.** The first
cut made only the circle tappable, reasoning that the row's tap belonged to navigation. That was
wrong in the most ordinary way: three of the four manual challenges — park-hopper, transportation,
all-year-round — build steps with `venueId: null` and no options, so on those the row had nothing
to navigate to and was simply **inert**. A tester tapped the box, nothing happened, and there was
no way to discover that a 20pt circle was the only live part of a full-width row.

**A control you have to be told about is not a control.** The circle still looks different on a
markable row — `borderWidth: 1.5` in `theme.accent` against a hairline `theme.border` — but it now
says "this row is a checkbox" rather than "aim here".

The chevron renders only when `canMark && venueId`; on every other row the row itself navigates
and a chevron would point at the thing already under your thumb. It is the ordinary trade — the
row does the main thing, a small button does the secondary thing — and marking is unambiguously
the main thing on a screen that exists BECAUSE the app cannot observe the achievement.

**It was built for Under the Fireworks, which no longer needs it, so right now it is dormant:**
no manual challenge has steps with a `venueId` any more. Keep it. The condition is self-checking
and the alternative is that the next manual challenge with venue steps silently loses its
navigation, which is the bug this whole section is about.

Marks live in `challenge_marks`, carry NOTHING but the challenge id and step id, and **sync** —
see Sync and Database. No date, no place, no note: the step id is the whole claim. "I rode the
Skyliner" is the fact worth keeping; when and from where is a trip diary this is not, and storing
it would be collecting data no part of the app reads.

**A resort counts as REACHED if you stayed there OR ate there**, because both mean you travelled
to it — you cannot have dinner at the Polynesian without a monorail, a boat or a bus. What the
app cannot know is which one you took. "The monorail, the Skyliner, a bus and a ferry in the same
trip" was the request, and nothing short of a transport log would support it, so the blurb
promises only what is counted. Transport steps carry no `options`: bus serves 32 resorts, and a
row of 32 chips is not a checklist, so the second line names them under five and counts them
above.

**`eligible` excludes events; `withEvents` does not, and which one a builder uses depends on its
SHAPE.** The rule at the top of `use-passport.ts` keeps events out of a denominator, and that is
right for a flat challenge, where one more tagged row is one more thing you must do — the
Signature Dining bug was a New Year's Eve party standing between every user and a finished
challenge. It is wrong for a GROUPED challenge, where an event can only add a way in. Routing
the pavilions through `eligible` quietly stopped six real ways in from counting: La Cava, the
Rose & Crown and Shiki-Sai fireworks packages, and the three festival packages at the American
Adventure. `data/README.md` had said so all along.

**Under the Fireworks used to be the other half of this note, and no longer is.** It was counted
from `withEvents` because every row it matched was an event — a dessert party, a dining package,
a rooftop reception — and it was tiered so that two Halloween-only and two Christmas-only parties
did not mean three trips before the first sign of progress. It now reads no catalog rows at all;
see the section on it below.

**Every challenge counts from `eligible`, never from the raw catalog.** This
was a live bug: Signature Dining counted from all rows, and "The Magic of New
Year's Eve at California Grill" carries the `signature` tag and is an `event`,
so finishing the challenge required attending one specific New Year's Eve
party. The rule at the top of `use-passport.ts` — events and permanently
closed venues never appear in a denominator — was being applied to the area
percentages and not to the challenges. Target went 25 to 24; Monorail (10) and
Character (13) were unaffected.

**Cuisines are lower-cased before grouping.** The catalog holds `american` and
`American`, and `Norwegian` and `norwegian`. Without normalising, one cuisine
becomes two steps and the second is one almost nobody would ever tick. Fixing
the CSV would be better, but surviving it is required either way, because the
import runs on data people type by hand.

### Challenges still blocked on catalog data

A Skyliner crawl and a Bay Lake crawl are both real, popular routes and both
come out too thin to ship — two stops each — because the resort pool bars are
missing from `venues.csv`: Petals Pool Bar (Pop Century), The Drop Off (Art of
Animation), and on the BoardWalk side Jellyrolls, Atlantic Dance Hall and
Boardwalk Joe's. Add those rows and both challenges become one `pickChallenge`
call each.

Two name defects show up in a checklist, where the full name is printed rather than a card
heading: **"The Perch at Disneys Grand Floridian Resort and Spa"** repeats its own resort — which
is already the row's second line — and several rows have lost their apostrophes (`Narcoossees`,
`Trader Sams Grog Grotto`). Fixing these is a `venues.csv` edit and an import, not a code change.

---

## Export

Every text field goes through the RFC 4180 quoting in `src/lib/export-csv.ts`, not just the ones
that look risky — a venue description with a comma is the normal case here. A value starting `=`,
`+`, `-` or `@` is prefixed with an apostrophe, because a spreadsheet will otherwise evaluate a
restaurant note as a formula. Exports are written to the cache directory, not documents: the file
exists to be handed to another app, and iOS reclaims it on its own.

---

## Editing something already logged

`updateVisit` / `updateStay` in `src/hooks/use-visits.tsx`, reached by passing `visitId` or
`stayId` to the existing `log-visit` / `log-stay` modal. The modal switches to edit mode on that
param rather than being duplicated: same fields, same validation, same date picker, with
`addVisit` swapped for `updateVisit` and the title and button relabelled.

**`synced_at = NULL` is what makes an edit real.** Push selects rows where it is null and upserts
them on `id`, so clearing it is the entire sync story. Omit it and the correction looks saved,
survives a restart, and silently reverts the next time that row is pulled — the worst shape of
bug available here, because the UI confirmed it.

**The venue and the resort are deliberately not editable**, which is why the input types are
`Omit<AddVisitInput, 'venueId'>` and `Omit<AddStayInput, 'resortId'>`. Moving a visit to a
different restaurant is not a correction: it rewrites passport progress and can un-earn a medal
that has already been celebrated. Logging the right place and deleting the wrong one says the
same thing visibly.

**Premium fields pass through UNGUARDED on an edit, and must.** The add path guards `note`,
`dishes` and `photos` behind `isPremium` as defence in depth. Copying that to the edit path is a
data-loss bug: all three sit behind `PremiumGate` and are seeded from the row, so the guard
cannot prevent a write the UI already prevents — it just erases a lapsed subscriber's notes and
photos the moment they fix a date. `log-stay` carries `note` across explicitly for the same
reason: that form has no note field at all, so letting it default would wipe any note that
arrived from another device.

**`existing` is read once, in a `useState` initialiser.** Reading it from `visits` on every
render means a pull landing mid-edit swaps the fields out from under whoever is typing. If the
row is missing the form refuses rather than falling back to the blank one — otherwise an edit of
a row deleted on another device becomes a duplicate visit.

Deleting a visit or stay now **confirms**. It was a single unguarded tap, survivable while it was
the only control on the row; Edit sits beside it now, and a mis-tap destroyed a visit, its rating
and its note with no undo.

---

## Telling a tester which build they are on

`src/lib/build-info.ts` plus the **This build** section of `src/app/settings.tsx`. It exists
because for the first week the app named its version nowhere, so neither a tester nor a developer
could answer "which build is this" without going to App Store Connect — and two bug reports were
misdiagnosed in the gap. It is the cheap version of the install-count check above: in the app,
in one screenshot, from the person actually holding the phone.

Everything it shows is read from the **binary**, never the manifest, and the distinction is the
whole point — an update can rewrite the manifest, so asking the manifest which update is running
lets the suspect supply its own alibi:

- `Constants.platform.ios.buildNumber` is the embedded `Info.plist` `CFBundleVersion`, fixed for
  a given binary. `Constants.expoConfig.ios.buildNumber` is NOT the same value and travels with
  updates.
- `Updates.runtimeVersion` is the fingerprint this binary will accept. Two phones differing here
  can never run the same update, which makes it the single most useful line on the screen.
- `Updates.isEmbeddedLaunch` distinguishes "running the JS I shipped" from "running an update".

**Do not add a native module to display this.** `expo-application` is the documented home for
`nativeBuildVersion`, it is not a dependency here, and adding it would move the fingerprint and
orphan build 5 — the diagnostic for the orphaning bug would have caused one. `expo-constants`
and `expo-updates` are already in the binary and between them cover every field. Verified: the
whole feature left the hash at `d41cd429…`/130 sources, so it shipped over the air.

**"Check for an update" must not say "you are up to date" when `isAvailable` is false.** The
server filters by runtime version before replying, so an orphaned build and a current one get the
identical `noUpdateAvailableOnServer`. Reassuring a phone that can never be updated again is the
one actively harmful answer, so the copy splits on `isEmbeddedLaunch` and points at TestFlight
instead of making a claim it cannot support.

`describeBuild` is kept pure and import-free so Node can check it headlessly — the 12am/12pm
hour wrap is the part that silently breaks.

---

## Crash reporting

Sentry, configured in `src/lib/sentry.ts`, which is the **first import in
`src/app/_layout.tsx`** — imports evaluate top-down, so that is what gets the SDK running before
`SQLiteProvider` starts migrating. A crash inside a migration is exactly the one nobody can
reproduce by hand, and initialising inside a component would be too late to see it.

**A render error caught by a boundary does not reach Sentry on its own.** React considers the
error handled the moment the boundary renders, so it never reaches the global `ErrorUtils`
handler the SDK hooks. This app has a custom `ErrorBoundary` in the root layout, which meant
every screen that threw would have shown "Something broke" to the one person who cannot fix it
and reported nothing to the one who can. `Sentry.wrapExpoRouterErrorBoundary` wraps it, keeps the
UI exactly as it was, and attaches the route name, path and params.

**The SDK is v8, deliberately against Expo's pin.** `npx expo install` resolves
`@sentry/react-native` to `~7.11.0` from `bundledNativeModules.json`, which was published two
weeks before Sentry v8 existed and still lists the deprecated `sentry-expo` beside it — it is
stale, not a judgement. The v7→v8 break is entirely native floors (iOS 15, Xcode 16.4, AGP 7.4,
Kotlin 1.8) and SDK 57 already requires iOS 16.4 and Xcode 26.4, so every floor is cleared and
the JS API is unchanged. `expo.install.exclude` in `package.json` is what stops `expo-doctor`
and `expo install --check` quietly pulling 7.11 back.

**`metro.config.js` exists only for Sentry.** There was none before; Metro used the default
implicitly. `getSentryExpoConfig` is that same default plus a Debug ID stamped into every bundle
and its source map, which is what matches a minified frame back to a line of TypeScript. Without
it a crash report is a wall of `index.bundle:1:84213`. Verify after a config change by grepping
an export for `sentry-dbid-`.

**`sendDefaultPii` is false, and that is a decision.** Sentry's own example sets it `true`, which
attaches the user's IP address and request headers to every event — making IP a collected
identifier that the Privacy Nutrition Label must declare and the privacy policy must describe. A
stack trace fixes a crash in a trip log; who was holding the phone does not.

**A missing DSN warns, it does not throw** — the opposite of `supabase.ts`, and for a reason. No
Supabase key means the app cannot work. No DSN means only that crashes go unrecorded, and taking
the app down over that would make the crash reporter the largest single source of crashes.

The real risk is the inverse, and it is the heartbeat workflow's `exit 0` again: **an empty
Sentry dashboard reads exactly like a stable app.** If `EXPO_PUBLIC_SENTRY_DSN` is missing from
an EAS environment, a release build reports nothing and nothing says so. Hence `SENTRY_ENABLED`,
and hence the line in Settings → About stating it in *every* build rather than only in dev.

**`SENTRY_AUTH_TOKEN` is build-time only.** It must never take an `EXPO_PUBLIC_` prefix and never
go in `app.json` — the plugin accepts an `authToken` prop and deletes it again precisely because
it would otherwise be written into the shipped package. Org and project slugs *do* appear in the
public manifest, which is fine: both are visible in any Sentry URL and the DSN encodes them
anyway.

Sentry needs a **new development build**; the config plugin adds native code, so Expo Go reports
JS errors over HTTP and nothing else. `isRunningInExpoGo()` gates the options that read native
frames, so Expo Go does not warn on every launch about a module that was never going to be there.

---

## Builds

### `challenge_marks` MUST be live in Postgres before the code that reads it SHIPS

Added 2026-11-05 at local `SCHEMA_VERSION 10` and drizzle `0009_chilly_ironclad.sql`. This is the
rule below about synced columns in its sharpest form, and the failure is worse than a missing
column: `pull()` selects from `challenge_marks` on **every sync, unconditionally**, so if the
table does not exist the whole cycle throws and every user — including the ones who never tick a
quest step — gets a sync error instead of a backup.

**"Ships" means the binary OR the over-the-air update, whichever carries the code.** The rule is
easy to mis-state as "before the build", which is wrong in the common case: this work was pure JS
on an unchanged fingerprint, so it reached build 6 through `npm run update:prod` and never saw a
build at all. The gate is the moment the new `sync.ts` starts running on somebody's phone.
`npm run db:migrate` comes first either way.

Build 6 itself was cut from `6e23f26`, which predates `challenge_marks`, so a phone sitting on the
shipped bundle queries nothing that does not exist. That is the only reason there was no window
of broken syncs between the commit and the migration.

### The native batch landed on 2026-11-05, and the runtime version moved

`react-native-svg`, `react-native-view-shot` and `expo-sensors` were added together, on purpose.
Each one is a native dependency, so each one alone would have moved the fingerprint and cost a
build; batching them cost one. The hash went from **`d41cd429e25dcb2a8513567d4b7617f6a1a7e7fa`**
(130 sources, build 5) to **`5e3f743684cfbce7aa186d72159a3e88cb955b2b`** (136 sources, build 6) —
among the new sources being `node_modules/expo-sensors/ios`, `node_modules/react-native-svg` and
`node_modules/react-native-view-shot`, plus both autolinking configs rehashing.

**`bd1bedc58beaa998a1332aaeed19f4eb6894371e` (133 sources) was recorded here earlier and is
wrong.** It never corresponded to a build. `eas build:list` reports build 6's Fingerprint as
`5e3f7436…`, which is exactly what `expo-updates fingerprint:generate` returns on this machine,
so the two agree and the 133 reading was simply bad. Corrected 2026-11-05.

The lesson is the procedural one and it is worth more than the hash: **a fingerprint written down
by hand is a claim; `eas build:list --platform ios` is the evidence.** Comparing the local
fingerprint against a number in a file risks concluding "the binary is orphaned, cut a new build"
when nothing of the kind is true — which is a wasted build, a wasted TestFlight round, and an
install your testers did not need.

**Builds 4 and 5 are therefore orphaned and cannot be reached over the air again.** An
`eas update` published while they were the newest thing installed would succeed, report a healthy
update group, and reach nobody — exactly the trap documented under Over-the-air updates. There
was no OTA path to the new fingerprint; the testers had to install the binary.

**That window closed on 2026-11-05: build 6 (`5e3f7436…`) is in TestFlight and OTA works again.**

### Build 9, 2026-11-28 — the gradient launch image

    Build number   9
    Build id       d7b732f3-b795-4936-9279-00568f62a968
    Fingerprint    6e9bd462380c55bcbc666b38fc46b0ffb5302a56   (137 sources)
    Commit         74e63135d31e98d950b4417f348241956c495097
    Version        1.0.0, channel production, distribution store

Cut for one reason: the twilight gradient could not be in the native launch image without
touching `app.json` and adding an asset, and no over-the-air update can carry either. The
fingerprint `eas build:list` reports for this build is byte-identical to what
`npx expo-updates fingerprint:generate --platform ios` returns on this machine, which is the
check this section exists to insist on — **the local hash was a claim until the build agreed with
it.** Build 8 (`b5bdd34b697f…`) is orphaned from here on and cannot be reached over the air again.
Anything that does not move the fingerprint now reaches build-6 phones through
`npm run update:prod` with no build at all. Before reaching for a build, check whether the change
actually touches a fingerprint source — nothing under `src/` does, so the honest answer for most
work is no.

**That question is now answered — see Widgets below.** It was: whether widget JS is reachable over
the air at all. It is, and the deferral it caused outlasted the uncertainty by several builds.
The layout reaches the extension as a STRING in the main bundle, which `expo-updates` replaces
like any other JS; only the widget's existence, name and sizes live in the native target.

### Build 11, 2026-12-13 — reminders, the rating prompt and the widget

    Build number   11
    Build id       1a7e16ad-b330-4061-93b2-75a756b9052b
    Fingerprint    24e07a25fc05adef1993f3217c9e5806da9d13a4   (166 sources)
    Commit         095254f0349476c18c0890a1813205412aef204d
    Version        1.0.0, channel production, distribution store

**Build 10 is the same work and it errored** — `61f6c94e-6b9b-482a-be5a-fc3a300e4a05`, runtime
`611c5d6de4a8…`, killed in the Xcode step by the nested `@expo/ui` written up under Widgets. It
produced no artifact, so build 9 remained the newest installable binary until build 11 finished.

What the artifact confirms, read out of the `.ipa` rather than inferred:
`PlugIns/ExpoWidgetsTarget.appex` exists with extension point `com.apple.widgetkit-extension`, a
16.4 floor and the app group matching the host app's; `main.jsbundle` carries the compiled widget
layout while `ExpoWidgets.bundle` carries only the generic shell, which is the OTA split proved
rather than argued; the `magicaltracker` URL scheme is registered, so the widget's deep link has
somewhere to land; and the entitlements are the six keys listed under the `aps-environment`
section, with no APNs among them.

**Build 9 (`6e9bd462…`) is orphaned from here on.** The last iOS update published against it was
"fixed reservations and added a challenge" on 2026-12-12, and build 11's embedded bundle is at or
ahead of that, so nothing was stranded — but a tester on build 9 has to INSTALL build 11 rather
than wait for it, and `npm run update:prod` now reaches only `24e07a25…`. TestFlight expiry is 90
days from upload, so about 2027-03-13.

### Identifiers

The bundle identifier is **`com.greyfoxcreations.magicaltracker`** on both platforms, and it is
permanent — changing it after the first App Store submission means a new listing with no reviews
or ranking. Company prefix rather than product prefix because the LLC may own more than one app;
Disneyland and the other destinations are NOT one of them, they land inside this app via
`destination_id`.

`eas.json` uses `appVersionSource: "remote"`, which EAS has recommended since CLI 12. The build
numbers live on EAS servers and the values in `app.json` are ignored, so nothing needs committing
per build. `autoIncrement` is on for `production` only; it bumps `ios.buildNumber` and does not
touch the user-facing `version`, which you bump yourself for a release.

**EAS environments do not inherit from each other, and `.env` reaches none of them.** `.env` is
gitignored, so it exists only on this machine; EAS reads `development`, `preview` and
`production` as three separate buckets, and setting a variable in one puts it in exactly one.

That combination was nearly fatal once. The Supabase vars had been set in `development` and
nowhere else, which looked completely fine — every local run worked — while `preview` and
`production` held nothing at all. `supabase.ts` **throws at module scope** when its two vars are
missing, and `use-catalog` imports it into the root layout, so the first TestFlight or App Store
build would have thrown before rendering a single pixel. A crash on open is also an automatic
review rejection, so the failure would have arrived with a week of latency attached.

Nothing in the build output would have said so: a build with no env vars succeeds. **After adding
any `EXPO_PUBLIC_` variable, set it in all three environments and then `eas env:list` each one to
confirm** — the success line from `env:set` tells you a write happened, not that the other two
environments are complete.

Current state, which `eas env:list` should keep matching:

| Variable | development | preview | production | visibility |
|---|---|---|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | ✅ | ✅ | ✅ | sensitive |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | ✅ | ✅ | ✅ | sensitive |
| `EXPO_PUBLIC_SENTRY_DSN` | ✅ | ✅ | ✅ | plaintext |
| `EXPO_PUBLIC_REVENUECAT_KEY_APPLE` | — | ✅ | ✅ | sensitive |
| `SENTRY_AUTH_TOKEN` | — | ✅ | ✅ | **secret** |

`EXPO_PUBLIC_REVENUECAT_KEY_APPLE` is absent from `development` deliberately, and the mechanism
is worth understanding because it is not obvious: a development build gets its NATIVE code from
EAS but its JAVASCRIPT from Metro, and Metro inlines `EXPO_PUBLIC_*` from the local `.env`. So
`EXPO_PUBLIC_REVENUECAT_KEY_TEST` in `.env` is what a dev build actually reads, and it never
needs to exist in EAS at all. The table above is the EAS state; `.env` is a separate, local
fourth column that only development uses.

`SENTRY_AUTH_TOKEN` is absent from `development` on purpose: a dev build serves JS from Metro, so
no source map is ever uploaded and the token has nothing to do. It is `secret` rather than
`sensitive` because secret values cannot be read back out of EAS at all — appropriate for a
credential that can write to the whole Sentry org, and unnecessary for a publishable key.

**Check what `eas init` writes into `app.json`.** It does not only add the project id — evaluating
the config also materialises whatever the installed config plugins ask for. It added
`android.permissions: [RECORD_AUDIO, ACCESS_COARSE_LOCATION, ACCESS_FINE_LOCATION]`, and
RECORD_AUDIO is wrong: `expo-image-picker`'s Android plugin requests it because the picker *can*
capture video with sound, which this app never does — `log-visit.tsx` passes
`mediaTypes: ['images']` and the plugin is configured with `cameraPermission: false`. A Play
Store listing claiming the app can record audio asks users to trust it for nothing. It is in
`android.blockedPermissions` now, which strips it from the merged manifest; the plugin re-adds it
on every prebuild, so the block has to stay even though the request is gone.

**Both location permissions are deliberate.** `ACCESS_COARSE_LOCATION` alone is 1–3 km on
Android, and Walt Disney World is about four miles across — EPCOT to Magic Kingdom is three — so
a coarse fix cannot order a restaurant list at all. `Accuracy.Balanced` needs FINE to be useful
here.

`ITSAppUsesNonExemptEncryption: false` is correct and worth keeping: the app uses only standard
HTTPS, which is exempt, and the key stops App Store Connect asking the export-compliance question
on every single upload.

**Expo Go and a development build are both usable.** Expo Go still runs everything built so far.
A development build is needed for anything native that Expo Go does not bundle: WidgetKit, Sign
in with Apple, push, RevenueCat, Sentry, styled Google Maps.

---

## Database

Schema lives in **two** files, and `drizzle.config.ts` must list both or the missing one is
silently absent from every generated migration:

| File | Holds |
|---|---|
| `src/db/schema.ts` | The read-mostly catalog. World-readable, written only by the import script |
| `src/db/user-schema.ts` | Per-user data, every row scoped to `auth.uid()` |

**User-data primary keys are generated on the device.** `local-db` already mints a UUID per row,
and reusing it server-side is what makes the push idempotent — an upsert on `id` that runs twice
is a no-op the second time. A server-generated key would force the client to keep a mapping, and
a retry after a dropped response would duplicate the row.

**The two foreign-key directions are deliberate.** `user_id` cascades from `auth.users`, so
in-app account deletion is one delete rather than a transaction that has to remember every
table. References into the catalog are `restrict`, so a catalog cleanup cannot silently erase
someone's history — "you may not delete a restaurant someone has eaten at" is the right thing to
tell whoever is tidying up.

Migrations are generated, never hand-written.

```
edit schema.ts → npm run db:generate → READ the generated SQL → npm run db:migrate
```

**The Free Plan pauses a project after ~7 days of inactivity, and restoring is manual.**
`.github/workflows/keep-supabase-awake.yml` pings daily to prevent it. Two things about it are
the point rather than the detail:

It **fails** when `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` are missing. It used to `exit 0`
with a friendly "not configured yet — skipping", so an unconfigured repo showed a column of
green ticks while pinging nothing. The project paused anyway, and the only symptom was a
screen that said "Could not load resorts". **A guard that turns "misconfigured" into "passing"
is worse than no guard** — it costs attention and returns nothing.

The secrets are **per Supabase project**. Recreate the project and the URL and key change, so the
workflow silently starts pinging a host that no longer exists. Re-add them, and use
"Run workflow" to prove it before trusting it.

`public.heartbeat` is the one table deliberately NOT in `src/db/schema.ts` — it is created by
`docs/supabase-heartbeat.sql` in the dashboard. It is pure ops, nothing reads it, and adding it
to the schema now would make `db:generate` emit a `CREATE TABLE` for a table that already
exists. Recorded here so the omission is a decision rather than a gap.

### Photo storage will outgrow the Free Plan, and a date is the wrong alarm

Measured on a device, not estimated: a resized photo is **~500 KB**, a visit holds up to six, so
a fully-photographed visit is **~3 MB**. The Free Plan's 1 GB of file storage is therefore about
**340 six-photo visits across every user combined** — not per user. Pro's 100 GB is the answer
and is deliberately NOT a launch requirement: at launch there is no photo sync at all, and the
first users will not fill a gigabyte.

**The upgrade trigger is usage, not a date.** A calendar reminder set today fires when the
calendar says so, which is uncorrelated with when the storage actually fills — it will go off
while the bucket is at 4%, get dismissed, and not go off again on the month that matters. So:

- The daily `keep-supabase-awake` workflow is where the check belongs, and it **fails** above a
  threshold rather than printing a warning nobody reads. Same reasoning as that workflow's
  `exit 0` bug: a check that cannot fail is a check that costs attention and returns nothing.
- Alert at **60% of the plan's storage**, not 90%. The point is to have time to upgrade
  deliberately, not to be told while uploads are already failing.
- Reading the number needs `storage.objects`, which PostgREST does not expose. A
  `SECURITY DEFINER` function in `public` is the way in, with the same four protections as
  `delete_own_account`.

**What happens at the limit is an app problem, not only a billing one.** Uploads start failing,
and the photo-sync work must treat that as expected: the photo stays on the device, the visit
still saves, and nothing tells the user their picture was rejected by a quota. A failed upload
that loses the photo, or blocks the visit from saving, turns a bill into data loss.

Build the check as part of the storage migration, not as a follow-up. An alarm added after the
thing it watches is an alarm that gets added after the thing it watches overflows.

**Never change tables in the Supabase dashboard.** The dashboard has no migration history, so a
dashboard change makes the repo lie about the database and the next `db:generate` will try to
undo it.

### RLS is mandatory, and Drizzle enforces it

Every table declares its policies inline, in the same definition as its columns:

```ts
export const venues = pgTable('venues', { /* columns */ }, (t) => [
  index('venues_area_idx').on(t.areaId),
  pgPolicy('anyone can read venues', {
    for: 'select',
    to: [anonRole, authenticatedRole],
    using: sql`true`,
  }),
]);
```

A table with **RLS off** is readable by anyone holding the publishable key — which ships inside
the app binary. A table with **RLS on and no policy** is unreachable. `npm run db:check` fails on
either, so run it after every migration.

**`npm run db:check` now enforces `withCheck`, and `npm run db:check:verify -- --yes` proves
that it does.** The guard used to print "RLS on, 1 policy" for a correct table and for one whose
write policy carried only `using`, which is to say it could not see the rule this section calls
non-optional. It now fails when any table with a `user_id` column has an `ALL`/`INSERT`/`UPDATE`
policy with no `with_check`, and prints a `writes` column so the state is visible rather than
asserted. "User-owned" comes from the presence of that column, not a list, so the next table is
covered the day it is added rather than the day somebody remembers.

The verifier exists because a guard nobody has watched fail is a guard nobody should trust — the
same lesson as the heartbeat workflow's `exit 0` and the catalog seed test. It creates one empty
table with a deliberately broken policy, asserts `db:check` rejects it and says why, fixes the
policy, asserts it passes, and drops the table in a `finally`. It **writes to the database it is
pointed at**, so it refuses to run without `--yes` and is deliberately not part of `db:check`.

For user-owned tables (`visits`, `trips`, `stays`), the policy needs **both** clauses:

```ts
pgPolicy('own visits only', {
  for: 'all',
  to: authenticatedRole,
  using: sql`auth.uid() = ${t.userId}`,        // governs reads
  withCheck: sql`auth.uid() = ${t.userId}`,    // governs writes
})
```

Omitting `withCheck` lets a user write rows assigned to someone else's id. It is not optional.

### Debugging RLS

**RLS returns empty results, not errors.** When a query unexpectedly returns `[]`, check policies
before checking your code. And never test policies in the SQL Editor — it runs as superuser and
bypasses RLS entirely, so everything looks fine there. Test as an authenticated user.

### Connection

Supabase's transaction pooler (port 6543) does not support prepared statements. Any
`postgres()` client must pass `prepare: false` or you get errors unrelated to the real cause.

---

## Catalog data

`data/venues.csv` and `data/resorts.csv` are the **source of truth**. They are git-tracked,
diffable, and reviewable; the database is downstream of them.

- **Never populate rows from memory or from an LLM.** Models invent restaurants that closed years
  ago and coordinates that are plausible but wrong. Open disneyworld.com, read it, type the row.
- **Coordinates have no published source, so imagery read by hand is the source of record.**
  Disney does not publish lat/lng anywhere, which is the one field the rule above cannot be
  followed literally for. `2d9ae30` captured 125 of them off satellite imagery; do the same.
- **OpenStreetMap is a detector and never a source.** Overpass is the right way to FIND a wrong
  coordinate — query the named dining points in the resort bbox, match on name, and anything more
  than about 60 m from its counterpart is worth looking at, against a median agreement of 25 m
  across 249 matched rows. Do not copy a single value it returns. OSM is ODbL: pasting its
  coordinates in would make this catalog a derived database and carry an attribution and
  share-alike obligation into a paid app. That is the owner's decision and it has been made —
  detector only. Record what OSM found as a direction, a distance and a neighbouring landmark,
  which is what `docs/coordinate-worklist.md` holds, and let a human read the number off imagery.
  OSM is also wrong sometimes, and not rarely: of the 22 rows it flagged as more than 60 m out,
  16 were ours and **6 were OSM's**. A disagreement is a question, not a verdict. The worklist
  names those six so a later sweep does not move a correct row to the wrong place.
- **Two sources are only two sources if they are independent, and a field that never varies is
  not a source at all.** Maji Pool Bar took three cheap answers and all three were wrong. Disney's
  own page says *"Located in Disney's Animal Kingdom Villas - Kidani Village"* — and **Sanaa's
  page says the identical sentence**, though Sanaa is in the lobby block and Maji is out at a
  pool 170 m away. **A location field identical across every venue in a resort is a filing field,
  not a position:** read it to check `resort_id` and never to place a pin. Then Disney's resort
  map and Google both drew the two venues on top of each other, which looked like two
  independent sources beating OSM — except a resort amenity's place entry commonly resolves to
  the resort's ADDRESS point, which at Kidani is the lobby. One address used twice is not two
  confirmations, and the stored coordinate sat at that same lobby point, which is what a
  geocoded-and-never-placed row looks like.

  **What settled it was a physical measurement, not another opinion:** the pool was 169 m from
  the stored pin and 42 m from OSM's. A venue Disney itself types "Pool Bar" cannot be 169 m from
  the nearest pool. Imagery then found a structure at the pool's edge matching the venue's own
  photographs, 4 m from OSM's point. **Ask what the venue physically IS, find that object on
  imagery, and treat every map's pin as a hint** — including OSM's.

- **A name-matching sweep cannot see a row OSM does not name, and that blind spot is where the
  errors live.** Three passes over this catalog compared rows to OSM points by NAME, so of 401
  rows only 249 were ever tested, and a row inside the 60 m threshold passed regardless of how it
  got there. **Audit the PRECISION instead.** A coordinate written to four decimal places was
  typed by hand — four decimals is ~11 m of slack on its own — and the hand-typed ones are where
  the errors are. 40 of 401 rows carry four or fewer decimals against 361 carrying five to
  fourteen, and on 2026-12-02 that one filter contained every outstanding coordinate defect in the
  catalog: 10 of the 40 disagreed with OSM by more than 60 m, their median disagreement was 40 m
  against the corrected baseline's 25 m, and **12 of the 40 matched no OSM name at all** — which
  is exactly why they had survived. `liberty-square-market` was 139 m out, sitting 3 m from the
  Partners statue in the castle hub, and no name-matching pass could ever have raised it because
  OSM carries no feature of that name.

  **There was a placeholder batch, and its longitude is the signature.** Casey's Corner was
  `28.4192,-81.5812`, Columbia Harbour House `28.4191,-81.5814`, Auntie Gravity's
  `28.4186,-81.5812`, Liberty Square Market `28.4187,-81.5812` — and `-81.5812` is the castle
  meridian, carried by `cinderellas-royal-table`, which is physically inside the castle. Those
  rows were never placed; they were defaulted to the middle of the park and then corrected one
  pass at a time. **When several rows share a coordinate to three decimals, they share an origin,
  not a location** — find the rest of the batch rather than fixing the one that got reported.

- **"Closer to its resort's centre" is the wrong test for a detached venue, and it protected
  four wrong pins for ten days.** Four rows were cleared as better than OSM's on that basis and
  written into `docs/coordinate-worklist.md` as do-not-touch. **All four were wrong.** Geyser
  Point Bar & Grill is an open-air pavilion out on Bay Lake, Cove Bar is the Contemporary's Bay
  Cove pool bar, and Maji Pool Bar is at Samawati Springs — all three had been pinned on the
  resort's main building, which is why they scored well, and OSM's "disagreement" of 190, 217 and
  204 m was OSM being right. Re-reading moved them 148 m, 194 m and (still outstanding) ~170 m,
  and took OSM's disagreement to 16 m and 17 m.

  **Roaring Fork is the instructive one, because it was cleared twice.** The anchor test passed it
  at 26 m, and then a second review passed it again on the grounds that it sat 16 m from
  Whispering Canyon Cafe and was therefore plainly in the lodge. It is on the lodge's LOWER level;
  re-reading moved it 97 m and took OSM's disagreement from 84 m to 22 m, landing it 12 m from the
  guest laundry on that same floor. **Same building is not same spot, and a building has floors** —
  a sibling-proximity check is the anchor test at a smaller scale and fails the same way.

  **A pool bar, a lakeside pavilion or a marina counter is SUPPOSED to be far from the building.**
  Proximity to a resort anchor is evidence for a lobby venue and evidence of nothing for an
  outdoor one, so the metric scored highest exactly where it was least applicable.

  Two rules come out of it. **Write down which property a clearance rests on**, so it can be
  reopened when the property turns out not to hold — the table said "ours is closer to the anchor"
  and not "we assume venues sit near their anchor", which is what hid the flaw. And **a
  do-not-touch list is a liability as well as an asset**: it stopped three correct flags twice.
  When one entry on such a list is disproved, re-derive the rest rather than striking one line.

- **A check that compares venues to other venues goes blind when a group is wrong together.**
  `2d9ae30` measured each venue against the median of its own land and reported nothing, while six
  Magic Kingdom rows were 102 to 176 m out: a venue 130 m off inside a land 150 m across cannot
  move that median enough to flag itself. Use a reference the venue rows cannot contaminate —
  `resorts.csv` for a resort venue, something outside the repo for a park venue.
- **`verified_on` is a gate.** `db:import` skips any row without it. Unverified data cannot reach
  the app.
- **The CSVs are the only source of truth. `catalog-entry.xlsx` is generated and gitignored.**
  Rebuild it with `npm run data:workbook` at the *start* of every editing session — it reads the
  current CSVs, so it picks up anything changed since the last export. Editing a stale workbook
  and downloading it silently reverts those changes.
- **Controlled vocabularies live in `scripts/vocabulary.mjs`** — one copy, shared by the validator
  and the importer. `data/README.md` is the human-readable mirror; update both together.
- **Imports upsert, never delete.** A truncated CSV cannot wipe the catalog. Rows in the database
  with no CSV match are reported as orphans for you to remove deliberately.
- **A sitemap is an index, not a census; and a 200 under `/dining/` is not a restaurant.**
  Two opposite traps, both hit on 2026-12-02 while establishing whether Typhoon Lagoon has a
  seventh dining location, and each one produced a confident wrong answer.

  **Absence from the sitemap proves nothing.** `Surf Doggies` was declared unaddable because
  `sitemap.xml` has no match for it in any section — and
  `/dining/typhoon-lagoon/surf-doggies/` exists, answers 200, and is a full 990 KB page with its
  own `<h1>`, its own "Located at Disney's Typhoon Lagoon Water Park" line, a snack menu and a
  price range. Disney's sitemap lists six of that park's seven venues. **Test the URL before
  concluding a page does not exist**; a `curl -o /dev/null -w '%{http_code}'` is one line.

  **Presence of a 200 proves nothing either.** `/dining/typhoon-lagoon/crush-and-gusher/` also
  answers 200, and it is the raft ride: its `<link rel="canonical">` points at
  `/attractions/typhoon-lagoon/crush-and-gusher/`, its title says "Typhoon Lagoon Attractions",
  and it carries no menu link. The `/dining/<park>/<slug>/` path will serve any entity it can
  resolve. **The canonical URL is the test**, not the path you asked for — and a venue page also
  carries a menu link and a price range, which an attraction does not.

  Compressed transfer size is not page size, either: that Surf Doggies page arrived as 120 KB
  over the wire with `--compressed` and looked like a soft 404 next to the ~900 KB the real pages
  decompress to. Measure the decoded bytes.

- **A venue's `area_id` is whatever Disney's own page says, and a district is not a resort.**
  All sixteen BoardWalk venues were filed `area_id = epcot-resort-area`, `resort_id =
  boardwalk-inn`, which asserts every one of them is inside the hotel. Their pages say three
  different things: **"Located at Disney's BoardWalk"** for eleven, **"Located in Disney's
  BoardWalk Inn at EPCOT Resort Area"** for three, and **"Located in Disney's BoardWalk Villas"**
  for one. The district form is `area_id = boardwalk` with an EMPTY `resort_id`, which is how all
  63 Disney Springs rows are already filed. Fixed in `4385ac6`.

  **An area with zero venues is a symptom, not a fact about the resort.** `boardwalk` existed in
  `areas`, had a tone in `AreaTone`, and held nothing — so it never appeared as a filter chip
  (the chips drop empty areas) and never earned a passport stamp. The cause was twelve rows in
  the wrong place, not a gap in the catalog.

  **And the diagnosis that got there was wrong first.** The empty area was reported to the owner
  as "a tester at BoardWalk Inn cannot find Flying Fish at all", which was false — Flying Fish
  has been in the catalog throughout. He checked, pointed out that Disney files it under
  BoardWalk rather than BoardWalk Inn, and that correction is what found the real defect. An
  empty bucket looks like missing data and is just as often misfiled data; **count the rows
  before claiming any are absent.**

**Catalog scope is decided — do not widen it without being asked.** A venue belongs in
`venues.csv` if a non-guest can book a table there, regardless of who owns the building;
guest-only pool bars and club lounges are out. `resorts.csv` is Disney-owned resorts plus the
Swan, Dolphin and Swan Reserve, and nothing off Walt Disney World property — the Good Neighbor
programme is explicitly out of scope. Adding a resort adds it to the passport denominator and
makes 100% harder for every user, which is why Shades of Green (US military eligibility only)
must never be added without an `is_disney_owned` flag to exclude it from coverage. Full reasoning
in `data/README.md`.

Some fields are functionally load-bearing rather than descriptive: the eleven World Showcase
pavilion slugs drive Drinking/Snacking Around the World, and `transport` on resorts drives the
Transportation Challenge. Wrong value, unearnable badge.

### A CSV edit that has not been imported does not exist

This one reached a phone, and its symptom pointed nowhere near its cause: **the Monorail Bar
Crawl opened to an empty checklist** — the banner, the blurb, the progress bar, and nothing
underneath.

`data/venues.csv` had grown a `monorail-bar-crawl` tag on ten rows and `src/data/catalog.json`
had been regenerated from it, so the change looked shipped. `npm run db:import` was never run, so
Supabase still held those ten rows untagged. On a device:

1. **install or update** — SQLite is seeded from the bundled `catalog.json`, which HAS the tag.
   The challenge works.
2. **first refresh** — `writeCatalog(..., source: 'remote')` DELETEs every row and rewrites it
   from Supabase, which does not. The challenge silently drops to zero steps.

So it was broken only on devices that had been online, which is the opposite of how a
missing-data bug is expected to behave, and it looked like a layout bug rather than a data one.
`use-catalog`'s guard catches a refresh that returns NOTHING — the loud failure. Nothing caught
one that returned rows that were merely old.

**The remote catalog always wins on a device.** Regenerating the bundle makes a CSV change look
live right up until the first refresh takes it away again, which is worse than not shipping it.
So the order is always: edit CSV → `npm run db:import` → `npm run data:bundle` → publish.

    node scripts/check-catalog-sync.mjs

compares every verified CSV row against the deployed catalog, field by field, using the same
publishable key and the same columns the app reads — so it sees what a phone sees and needs no
`DATABASE_URL`. Coordinates are compared to 1e-9 degrees, because PostgREST serialises a double
to 15 significant digits and 28.371383424602794 comes back as 28.3713834246028: a rendering
difference, not a data difference. Orphans are reported and do not fail, since the importer never
deletes.

**It is deliberately not an npm script.** The `scripts` block of `package.json` is a fingerprint
source (`packageJson:scripts`), so one more line in it moves the runtime version and orphans
every binary already on a phone. A developer convenience is never worth a new build. Same reason
`check-catalog-sync.mjs` and `import-catalog.mjs` share their CSV cell converters out of
`scripts/vocabulary.mjs`: a guard with its own private idea of what an empty cell means is a
guard that will eventually disagree with the thing it guards.

---

## Before saying something works

- `npm run typecheck` passes.
- `npm run db:check` passes, if the schema changed.
- `npm run validate:data` passes, if the CSVs changed.
- `npm run check:catalog` passes, if `CATALOG_DDL` changed. A fresh install is not a test —
  this one upgrades an existing database, which is what every current user actually does.
- `node scripts/check-catalog-sync.mjs` passes, if either CSV changed. A bundle rebuild is not an
  import, and the device prefers the server — see "A CSV edit that has not been imported does not
  exist".
- `npm run check:iap` passes, if a product identifier or the paywall changed. A mismatch has
  no symptom: the plan shows its fallback price, says "Not available here" when tapped, and the
  only sign is revenue that never arrives. It caught `premium_annual` vs `premium_yearly` on its
  very first run.
- Checked on a real device in **both** light and dark, **and on a device that already had the
  previous build installed.** A clean install exercises a different code path from an upgrade,
  and the upgrade path is the one with users on it.
- No color literals added outside `theme.ts`.
- No credentials in any committed file — real values go in `.env`, which is gitignored.
