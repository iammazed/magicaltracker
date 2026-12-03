# Coordinate worklist

Where every venue pin came from, what is still wrong, and what a later sweep must
not "fix". Coordinates are read off satellite imagery by hand — see the standing
rules — so this file is the handover between a detector that nominates rows and a
human who places them.

**Status, 2026-12-02.** Four passes closed, 47 rows corrected, 401 of 401 pinned.
**No coordinate is open.** Four non-coordinate items remain. Everything
you need to act on is in the next section; everything below it is reference.

---

# What needs doing now

## 1. Push the fourteen rows that were just corrected

Done already: `data/venues.csv` updated (14 rows) and `npm run validate:data` and
`npm run data:bundle` both run clean (bundle version `68fc8ede78c2`, so apps will
re-seed). **What is left is the database and the release:**

```
npm run db:import                      # devices read Supabase, not the CSVs
node ./scripts/check-catalog-sync.mjs   # confirm the server matches the CSV
git add -A && git commit && git push
npm run update:prod                    # ships the rebuilt bundle
```

**Without `db:import` the next background refresh pulls the old coordinates back
over the new ones** — the app reads Supabase, and the CSV is only the source of
truth for the bundle.

## 2. Coordinates: nothing open

**All 401 rows are pinned and every flagged row is closed.** The last one,
`maji-pool-bar`, was read off imagery on 2026-12-02 and is the best-corroborated pin
in the catalog — 4 m from the point OSM names, against a 25 m baseline. The story of
how it resisted three wrong sources is under the fourth pass below, because the
method is worth more than the row.

## 3. Four things that are not coordinates

- **`market` is a uselessly generic name.** Hollywood Studios, `pixar-plaza`. Same
  problem as the two rows that once shared the Ale and Compass name — it cannot be
  told apart in a list. Whatever disneyworld.com calls it is better.
- **`funnel-cake-cart` is `permanently-closed` while Disney says "Temporarily
  Unavailable".** `useVenues` filters `permanently-closed` out entirely, so that row
  never reaches the app at all. Decide which is true.
- **`lowtide-lous` should become `seasonal`, not `open`, when Typhoon Lagoon reopens
  on 2027-01-27.** Its own blurb ends "Open seasonally", so it is both things at
  once and `status` holds one value. Easy to lose otherwise.
- **Run a catalog-wide check for rows whose `keywords` disagree with their
  `sub_area`.** Hollywood Scoops was found exactly this way: `keywords` already read
  `sunset-blvd` while `sub_area` said `hollywood-blvd`. A contradiction inside a
  single row is the cheapest check available and has never been run across all 401.

## 4. Leads, if you want them — nothing here becomes a row without a Disney page

OSM dining points with no catalog row nearby. Several are probably closed or not
guest-facing, and this is optional work.

- **Animal Kingdom:** `Dino Diner` (171 m to the nearest catalog row), `Dino-Bite
  Snacks` (116 m), `Trilo-Bites` (74 m), `The Feeding Ground` (43 m). The catalog
  carries **no DinoLand `sub_area` at all**. Partly settled: the park's dining page
  reports "28 dining options" and the catalog holds exactly 28 Animal Kingdom rows,
  which leaves no room for four more — so OSM may still be carrying the closed area.
  The count is evidence, not proof.
- **Hollywood Studios:** `Dinosaur Gertie's Ice Cream of Extinction` (45 m),
  `Joffrey's Coffee` (62 m), two points named `Concessions` (201 m and 256 m).
- **Royal Anandapur Tea Company** (Asia) — Disney's dining URL returns 404, so there
  is no page. No row until there is one.
- **Zuri's Sweets Shop** (Africa) — Disney lists it under `/shops/`, not `/dining/`.
  Whether a sweets shop belongs in a dining catalog is the owner's call. Note the
  spelling: **Sweets**, not Sweet.
- **Crush 'n' Gusher Hot Dog Cart** (Typhoon Lagoon) — stays out.
  `/dining/typhoon-lagoon/crush-and-gusher/` answers 200 and is the *raft ride*: its
  canonical URL points at `/attractions/`. A 200 under `/dining/` is not a restaurant.

---

# The standing rules

**OSM is the detector, never the source.** Its coordinates are deliberately not
written down in this file. OSM is ODbL-licensed, so copying its values in would make
this catalog a derived database and carry an attribution and share-alike obligation
into a paid app. Each row above says how far off it looks, which way to move it and
what sits next to it. **Read the position off satellite imagery and type it.**

That also keeps `AGENTS.md`'s rule intact: never populate a row from a model. Disney
publishes no coordinates, so imagery read by hand is the source of record for lat/lng.

**A disagreement with OSM is a question, not a verdict.** Across four passes OSM was
the wrong one roughly a third of the time. Check what sits next to the pin before
moving it.

**A venue-to-venue check can nominate and cannot adjudicate.** Lands are not circles,
so a pin sitting nearer another land's median than its own is a flag and not a
finding. Use the catalog to build the list and something outside it to settle each one.

**Audit precision, not just names.** A coordinate written to four decimal places was
typed by hand — ~11 m of slack on its own — and the hand-typed rows are where the
errors are. Name-matching cannot see a row OSM does not name, which is how Liberty
Square Market survived three passes while sitting 139 m out in the castle hub.

**Say which property a clearance depends on.** The mistake this file made twice is
recorded below under "a clearance is only as good as its assumption".

---

# Do not "fix" these

A later sweep that re-runs a name comparison will raise all of these again.

## A clearance is only as good as its assumption — and this one failed

**There used to be a table here headed "four where our coordinate beats OSM's",
listing Cove Bar, Maji Pool Bar, Geyser Point and Roaring Fork. Three of its four
rows were wrong. It has been deleted rather than corrected**, because leaving it
would keep protecting bad pins.

All four were cleared in November on the reasoning *ours is closer to the resort's
own anchor than OSM's, so ours wins*. That assumed a venue should sit near its
resort's centre, and it is false for exactly the venues most likely to be mis-pinned:

| row | the assumption said | the truth |
|---|---|---|
| Geyser Point | 41 m from the lodge beats OSM's 190 m | **wrong** — a detached pavilion out on Bay Lake. Corrected 2026-12-02; the new pin is 16 m from OSM's. |
| Cove Bar | 71 m beats OSM's 217 m | **wrong** — the Bay Cove pool bar, not the tower. Corrected 2026-12-02; the new pin is 17 m from OSM's. |
| Maji Pool Bar | 44 m beats OSM's 204 m | **wrong** — the Samawati Springs pool bar. Corrected 2026-12-02; the new pin is 4 m from OSM's. |
| Roaring Fork | 26 m beats OSM's 65 m | **wrong as well.** It is on the lodge's lower level, not the lobby, and re-reading it moved the pin 97 m and took OSM's disagreement from 84 m to 22 m. **All four rows in that table were wrong.** |

Roaring Fork is the instructive one, because it was cleared **twice** — once by the
anchor test and once by me, on the grounds that it sat 16 m from Whispering Canyon
Cafe and so was plainly in the lodge. That is the same mistake in a smaller form:
same building is not same spot, and a lodge has floors.

**A pool bar, a lakeside pavilion and a marina counter are supposed to be far from
the building.** Proximity to a resort anchor is evidence for a lobby venue and
evidence of nothing for an outdoor one. When clearing a row, write down the property
the clearance rests on, so it can be reopened when the property turns out not to hold.

## False positives from the Animal Kingdom / Hollywood Studios pass

| row | what flagged it | why it is fine |
|---|---|---|
| `funnel-cake` | OSM "Funnel Cake", 75 m | OSM carries two nodes and placed the EPCOT one 75 m off. Confirmed against Disney's page as the cart between Japan and the American Adventure. Re-flagged and re-cleared in the fourth pass. This row was never wrong. |
| `refreshment-outpost` | OSM "Outpost", 352 m | "Outpost" is the *land label*, not a venue — a loose substring pairing. The pin is 26 m from La Isla Fresca, which is at the Outpost. |
| `ice-cold-hydraulics` | OSM "Ice Cold", 307 m | A different stand. Our pin is 20 m from BaseLine Tap House in the same land. |
| `market` | OSM "Harambe Market", 2980 m | A 0.50 name match across two parks. Nonsense pairing. |
| `thirsty-river-bar`, `trek-snacks` | byte-identical coordinates | Correct. OSM carries one point named "Thirsty River Bar & Trek Snacks" and both rows are 25 m from it. One counter, two rows. |
| `isle-of-java`, `flame-tree-barbecue`, `the-smiling-crocodile`, `eight-spoon-cafe` | each nearer Asia's cluster than Discovery Island's | All four are 25–35 m from their own OSM points. Discovery Island wraps east towards Asia; the land test was measuring the island's shape. |
| `terra-treats`, `creature-comforts`, `sci-fi-dine-in-theater`, `sunshine-day-bar` | nearer another land's cluster by 3–31 m | Inside the noise floor between adjacent lands. |
| `backlot-express` | Echo Lake's median is 143 m away, Commissary Lane's 118 m | Expected. It genuinely stands on that boundary behind Star Tours. Disney lists it in Echo Lake; `sub_area` stays. |
| `snack-shack`, `typhoon-tillys` | 9.9 m apart, same building | Confirmed on Google Maps: adjacent windows of one counter. |
| `california-grill`, `celebration-at-the-top-sip-savor-sparkle`, `the-magic-of-new-years-eve-at-california-grill` | three rows, one coordinate | Deliberate. Both events are held *in California Grill's room* on the Contemporary's 15th floor, per their own descriptions. One room, three rows. |
| `carousel-cafe` | id does not match its name | Deliberate. The name audit corrected the name to **Carousel Coffee**; the id is a stable key that saved visits reference. Its filing is also correct — `resort_id = boardwalk-inn`, matching Disney's "Located in Disney's BoardWalk Inn at EPCOT Resort Area" and its sibling `belle-vue-lounge`. |

## Pairs under 15 m apart are correct

Adjacent windows of one building, mostly around Harambe: `mahindi` /
`tamu-tamu-refreshments` at 9.2 m, `harambe-fruit-market` / `kusafiri` at 10.6 m,
`dawa-bar` / `tusker-house-restaurant` at 11.0 m, `snack-shack` / `typhoon-tillys`
at 9.9 m, `surf-doggies` / `lets-go-slurpin` at 12.6 m. This is a map-rendering
question, not a data one — they cluster at park zoom.

---

# Closed passes

## First pass — 16 rows, Magic Kingdom and resorts, 2026-11-22

Overpass was queried for every named dining point in the resort area, 743 of them;
249 matched a catalog row by name. Median disagreement 25 m, 227 of 249 within 60 m.
The tail was these sixteen. **Fifteen were re-captured and one (Funnel Cake) was
confirmed already correct.**

| row | was out by | now, against OSM |
|---|---|---|
| `banana-cabana` | 686 m | 30 m |
| `jaleo-by-jose-andres` | 478 m | 22 m |
| `oasis-bar-and-grill` | 464 m | 41 m |
| `cape-town-lounge-and-wine-bar` | 446 m | 22 m |
| `spyglass-grill` | 269 m | 36 m |
| `harambe-fruit-market` | 243 m | 5 m |
| `auntie-gravitys-galactic-goodies` | 176 m | 10 m |
| `intermission-food-court` | 171 m | 42 m |
| `caseys-corner` | 141 m | 24 m |
| `columbia-harbor-house` | 133 m | 33 m |
| `golden-oak-outpost` | 130 m | 26 m |
| `world-premiere-food-court` | 121 m | 14 m |
| `steakhouse-71-lounge` | 121 m | 67 m † |
| `cosmic-rays-starlight-cafe` | 120 m | 18 m |
| `gastons-tavern` | 102 m | 21 m |
| `funnel-cake` | — | no change needed |

† OSM's node sits off-centre in a large building. The value is 2 m from our own
Steakhouse 71 row and 18 m from California Grill, so the Contemporary cluster agrees
with itself.

**Why the pass before it missed these.** `2d9ae30` checked each venue against the
median of its own land. A venue 130 m off inside a land 150 m across does not move
that median enough to flag itself, and six wrong rows in one park drag the median
toward themselves. The check needed a reference from outside the catalog.

**Also fixed:** `ale-and-compass-lounge-restaurant` carried the lounge's name, so the
same text appeared twice in the list with nothing to tell them apart. It is now
`Ale and Compass Restaurant` — spelled "and" to match its two sibling rows, though
Disney writes "&". The id is unchanged and no longer matches the name, deliberately.

## Second pass — Animal Kingdom and Hollywood Studios, 2026-11-28, closed 2026-12-01

Asked after a report that "several restaurants" in both parks had wrong coordinates.
**No coordinate problem was found in either park:** 43 of 58 rows matched a name and
41 of those 43 agreed within 60 m, median 25 m. Both outliers were bad name pairings.

- **`backlot-express`** — re-read off imagery, moved 43 m NE. Nearest OSM dining went
  from 78 m to 56 m. It was the only row in either park carried to four decimals,
  which is the tell the fourth pass was built on.
- **`hollywood-scoops`** — the pin was right; the land was wrong. `sub_area` is now
  `sunset-blvd`, settled by Disney's page ("Located in Sunset Boulevard"), the
  geometry, and the row's own `keywords`, which already said so.
- **`market` / `neighborhood-bakery`** — no external coverage at all. Glanced at; the
  generic name is still open above.

**Nine further pins were re-read** and seven of the nine moved less than 10 m —
confirmations, not corrections. `dawa-bar` improved from 41 m to 17 m,
`tamu-tamu-refreshments` from 25 m to 4 m, `kusafiri` from 32 m to 18 m; none got
worse by more than 4 m.

## Third pass — Typhoon Lagoon, seven rows added and pinned, 2026-12-02

All seven read off imagery; **every row in the catalog has coordinates, 401 of 401.**
The best-corroborated set in this file — a median of 4 m against OSM, where the
baseline is 25 m.

All seven are `temporarily-closed`, Disney's own word on all seven pages ("will
reopen on January 27, 2027"). Deliberately not `permanently-closed`: `useVenues`
filters that value out entirely, so the rows would never reach the app.

- **A sitemap is an index, not a census.** Six came from the sitemap and this file
  declared a seventh unaddable on the strength of its absence from it. **Surf
  Doggies' page exists** — 200, 990 KB, its own `<h1>` and menu — and is simply not
  in the sitemap. Disney's "7 dining options" reconciles exactly. Test the URL.
- For about a day these were the only rows without coordinates, which exercised the
  null-coordinate path for the first time and found it built correctly throughout:
  the schema CHECK is `is null or between …`, `visible()` in `cluster.ts` filters
  nulls with a type guard, `sortByDistance` sorts them last, the venue screen hides
  "Show on map" and "Directions", and `validate-data` already had the warning waiting.

## Fourth pass — the precision audit, 2026-12-02

**Eleven rows corrected.** This pass found what three name-matching passes could not,
by starting from a property of the data rather than from OSM's index.

Four decimal places means a value was typed by hand. 40 of 401 rows carry four or
fewer; the other 361 carry five to fourteen. That one filter contained every
outstanding coordinate defect in the catalog.

| decimals | rows |
|---|---|
| 4 | **40** — hand-typed early entries |
| 5–8 | 213 — re-read off imagery |
| 12–14 | 148 — copied from a precise reading |

Of the 40: 28 matched an OSM name, 10 disagreed by more than 60 m, and **12 matched
no OSM name at all** — the blind spot. Median disagreement among the matched was
40 m against the corrected baseline's 25 m, so the batch was measurably worse than
the catalog around it.

**There was a near-castle placeholder batch.** Casey's Corner was `28.4192,-81.5812`,
Columbia Harbour House `28.4191,-81.5814`, Auntie Gravity's `28.4186,-81.5812`,
Liberty Square Market `28.4187,-81.5812` — and `-81.5812` is the *castle* meridian,
carried by `cinderellas-royal-table`, which is physically inside the castle. Those
rows were never placed; they were defaulted to the middle of the park and corrected
one pass at a time. When several rows share a coordinate to three decimals, they
share an origin, not a location.

What was applied, all read off imagery by the owner:

| row | moved | result |
|---|---|---|
| `marketplace-festival-favorites` | 287 m | 27 m from OSM's "Festival Favorites", 37 m from Communicore Hall — and now consistent with its `world-celebration` land, which was the other half of the question |
| `hurly-burly` | 206 m | 186 m → **34 m** from OSM's; 27 m from Atlantic Dance Hall |
| `liberty-square-market` | 172 m | 139 m → **44 m** from the Hall of Presidents, which Disney's own page names; 30 m from the Liberty Square label |
| `carousel-cafe` | 166 m | 187 m → **31 m** from OSM's Carousel Coffee; 35 m from `belle-vue-lounge` in the same hotel |
| `geysey-point-bar-and-grill` | 148 m | 149 m → **16 m** from OSM's |
| `abracadabar` | 132 m | no OSM counterpart; now 18 m from Flying Fish, which is where it is |
| `joy-of-tea` | 70 m | 64 m → **26 m** from OSM's, and 15 m → 57 m from Nine Dragons, a different building |
| `sleepy-hollow` | 63 m | 50 m → **24 m** from OSM's |
| `california-grill` + 2 event rows | 38 m | 43 m → **11 m** from OSM's. The two events are held in that room, so all three share the pin |
| `cove-bar` | 194 m | 188 m → **17 m** from OSM's; 20 m from the Bay Cove Pool and 19 m from its water slide |
| `roaring-fork` | 97 m | 84 m → **22 m** from OSM's; 12 m from the lodge's guest laundry on the same lower level |
| `maji-pool-bar` | 168 m | 170 m → **4 m** from OSM's, and 169 m → 45 m from the Samawati Springs pool |

### Maji Pool Bar: three sources agreed and all three were wrong

The last row to close, and the most instructive, because every cheap way of settling
it gave the same wrong answer.

- **Disney's "Located in" line** reads *"Disney's Animal Kingdom Villas - Kidani
  Village at Disney's Animal Kingdom Resort Area"* — and **Sanaa's page reads that
  identical sentence**, though Sanaa is in the lobby block and Maji is out at the
  pool. All four Kidani rows carry it. **A location field identical across every
  venue in a resort is a filing field, not a position.** It confirms `resort_id`,
  which was already right, and nothing else.
- **Disney's own resort map and Google both drew Maji beside Sanaa.** Two sources
  against OSM, which in this catalog has been the wrong one about a third of the
  time — so this was checked rather than dismissed. **Two sources are only two
  sources if they are independent**, and a resort amenity's place entry commonly
  resolves to the resort's address point, which at Kidani is the lobby. One address
  used twice is not two confirmations. The stored coordinate sat at that same lobby
  point, 35 m from the gift shop, which is what a geocoded-and-never-placed row
  looks like.
- **The one measurement that settled it was physical.** The Samawati Springs pool
  was **169 m from the stored pin and 42 m from OSM's point.** A venue Disney itself
  types "Pool Bar" cannot be 169 m from the nearest pool.

Then imagery did what no pin could: a structure at the pool's edge matching the
venue's own photographs, with no street view available. The reading landed 4 m from
OSM's point and 45 m from the pool. **Ask what the venue physically is, find that
object on imagery, and let every map's pin be a hint.**



**The AbracadaBar / Hurly-Burly pair was checked for a swap and is not swapped.**
Both Disney pages say only "Located at Disney's BoardWalk", so Disney cannot settle
it; OSM names only Hurly-Burly, and the new pin is 34 m from it at the Atlantic Dance
Hall end, while AbracadaBar's lands next to Flying Fish. Both corroborate.

---

# After editing data/venues.csv

```
npm run validate:data            # schema, ranges, duplicate ids
npm run data:bundle              # rebuild src/data/catalog.json so apps re-seed
npm run db:import                # devices read Supabase, not the CSVs
node ./scripts/check-catalog-sync.mjs
npm run update:prod              # only needed for the bundle; coordinates come from Supabase
```

Without `db:import` a refresh pulls the old coordinates back over the new ones.

**Edit the CSV through `csv.writer`, never string replacement** — values contain
commas (`Paradiso 37, Taste of the Americas`), so splicing textually adds a field.
Check first that the file round-trips `csv.reader` → `csv.writer` byte-identically;
it does, with `QUOTE_MINIMAL`, so only the rows actually changed move in the diff.
