# Coordinate worklist

Sixteen venue rows whose pin was far enough off to be visible on the map. Reported
after a review found Casey's Corner and Auntie Gravity's in the wrong place; these
are every row that failed the same test.

**Status: complete, 2026-11-22.** Fifteen rows were re-captured and one,
Funnel Cake, was confirmed already correct. 242 of the 249 rows OSM can match
are now within 60 m of it, against 227 before; the seven that remain are all
cases where OSM is the one that is wrong, and they are listed at the end so a
later sweep does not "fix" them.

## How these were found, and the rule for fixing them

OpenStreetMap was queried through Overpass for every named dining point in the
resort area, 743 of them, and 249 matched a catalog row by name. The catalog is
mostly right: the median disagreement is 25 m and 227 of the 249 agree within
60 m. What follows is the tail.

**OSM is the detector, not the source.** Its coordinates are deliberately not
written down here. OSM is ODbL-licensed, so copying its values into this catalog
would make this a derived database and bring an attribution and share-alike
obligation with it — a decision nobody should make by accident, in an app that
charges money. Each row below says how far off it is, which way to move it and
what sits next to it. Read the position off satellite imagery and type it,
the same way `2d9ae30` did.

That also keeps `AGENTS.md:2896` intact: never populate a row from a model.
Disney publishes no coordinates, so imagery read by hand is the source of record
for lat/lng.

## Why the earlier pass missed them

`2d9ae30` checked each venue against the median of its own land. A venue 130 m
off inside a land 150 m across does not move that median enough to flag itself,
and six wrong rows in one park drag the median toward themselves. The check
needed a reference from outside the catalog, which it did not have. Magic
Kingdom's lands are in fact all correctly placed, to within 62 m.

## Magic Kingdom

### Auntie Gravitys Galactic Goodies

- `auntie-gravitys-galactic-goodies`
- Currently `28.4186,-81.5812` — **176 m** out, move it **north-east**
- Tomorrowland. The counter is on the walkway between the Speedway and the Carousel of Progress; OSM has it beside Merchant of Venus.
- **Applied 2026-11-22** as `28.418868030380242,-81.57942524658016` — now 10 m from the OSM point.


### Caseys Corner

- `caseys-corner`
- Currently `28.4192,-81.5812` — **141 m** out, move it **south-west**
- Main Street USA, west side, right at the hub end. Next to where the horse-drawn streetcar turns.
- **Applied 2026-11-22** as `28.418152067726,-81.58134507356408` — now 24 m from the OSM point.


### Columbia Harbour House

- `columbia-harbor-house`
- Currently `28.4191,-81.5814` — **133 m** out, move it **north-west**
- Liberty Square, on the boundary with Fantasyland, beside Memento Mori.
- **Applied 2026-11-22** as `28.420184163741954,-81.5825658177438` — now 33 m from the OSM point.


### Golden Oak Outpost

- `golden-oak-outpost`
- Currently `28.4182,-81.5835` — **130 m** out, move it **north-west**
- Frontierland, close to the Walt Disney World Railroad and about 30 m from Pecos Bill.
- **Applied 2026-11-22** as `28.418863530388784,-81.58474186007223` — now 26 m from the OSM point.


### Cosmic Rays Starlight Cafe

- `cosmic-rays-starlight-cafe`
- Currently `28.4183,-81.5796` — **120 m** out, move it **north-west**
- Tomorrowland, west end facing the hub, near Fairytale Garden.
- **Applied 2026-11-22** as `28.41950190863081,-81.5798191447281` — now 18 m from the OSM point.


### Gastons Tavern

- `gastons-tavern`
- Currently `28.42045,-81.5803` — **102 m** out, move it **north-west**
- Fantasyland, beside the Gaston fountain.
- **Applied 2026-11-22** as `28.421537425382738,-81.58044923123582` — now 21 m from the OSM point.


## Resort venues

### Banana Cabana

- `banana-cabana`
- Currently `28.3575,-81.5389` — **686 m** out, move it **north-west**
- Caribbean Beach, at Old Port Royale about 12 m from Sebastian's Bistro. The current pin is 658 m from the resort's own coordinate in resorts.csv; it should be inside about 60 m.
- **Applied 2026-11-22** as `28.363063852933234,-81.5425685600729` — now 30 m from the OSM point.


### Oasis Bar and Grill

- `oasis-bar-and-grill`
- Currently `28.40993052732107,-81.58396956222643` — **464 m** out, move it **south**
- Polynesian Village, at the Oasis pool rather than the Great Ceremonial House, roughly 110 m from Capt. Cook's. Currently 489 m from the resort anchor.
- **Applied 2026-11-22** as `28.406122599225,-81.58406553123592` — now 41 m from the OSM point.


### Cape Town Lounge & Wine Bar

- `cape-town-lounge-and-wine-bar`
- Currently `28.356187084122393,-81.60411708020222` — **446 m** out, move it **south-east**
- Animal Kingdom Lodge. It is inside Jiko, so it should be within about 20 m of it. Currently 373 m from the resort anchor.
- **Applied 2026-11-22** as `28.352405738382725,-81.60341883123752` — now 22 m from the OSM point.


### Intermission Food Court

- `intermission-food-court`
- Currently `28.339424,-81.574598` — **171 m** out, move it **east**
- All-Star Music, about 30 m from the Singing Spirits pool bar. Currently 179 m from the resort anchor.
- **Applied 2026-11-22** as `28.339815778177535,-81.57302946007333` — now 42 m from the OSM point.


### World Premiere Food Court

- `world-premiere-food-court`
- Currently `28.336309,-81.573273` — **121 m** out, move it **south-east**
- All-Star Movies, about 45 m from the Silver Screen Spirits pool bar. Currently 111 m from the resort anchor.
- **Applied 2026-11-22** as `28.33573048580401,-81.57238041774544` — now 14 m from the OSM point.


### Steakhouse 71 Lounge

- `steakhouse-71-lounge`
- Currently `28.415948,-81.574233` — **121 m** out, move it **south-west**
- Contemporary, ground floor. Same footprint as California Grill fifteen floors up, so within about 10 m of it horizontally. Currently 105 m from the resort anchor.
- **Applied 2026-11-22** as `28.41546577299325,-81.57429844472813` — now 67 m from the OSM point. The 67 m to OSM is OSM's node sitting off-centre in a large building; this value is 2 m from our own Steakhouse 71 row and 18 m from California Grill, so the Contemporary cluster agrees with itself.


## Elsewhere

### Harambe Fruit Market

- `harambe-fruit-market`
- Was `28.35811407,-81.58985573` — **243 m** out
- **Applied 2026-11-22** as `28.35908017912438,-81.59209675156076` — now 5 m from
  the OSM point, 11 m from our own Kusafiri Coffee Shop row, and every neighbour
  inside 50 m is `africa`.
- Settled by reading Disney's page for the cart and then finding it on Google
  Street View. The pin had been in the wrong land since import; `sub_area` was
  `africa` and correct all along, so no other field changed.
- It was the one row where the documentary evidence and the stored position
  disagreed about which land it was in, which is why it was held back rather
  than written with the other thirteen.


### Jaleo by Jose Andres

- `jaleo-by-jose-andres`
- Currently `28.3732,-81.5173` — **478 m** out, move it **south-west**
- Disney Springs, Town Center, about 47 m from Splitsville.
- **Applied 2026-11-22** as `28.37077580078899,-81.52112367356516` — now 22 m from the OSM point.


## Two that needed a decision rather than a correction — both settled

### Funnel Cake — `funnel-cake`, no change needed

- Stays at `28.3676,-81.5494`, `sub_area=american-adventure`.
- Confirmed against Disney's own page as the cart between Japan and the
  American Adventure, which is where the stored coordinate already was: 37 m
  from our Regal Eagle Smokehouse row, 64 m from Fife and Drum, 83 m from
  Kabuki Cafe. It sits on the pavilion boundary, exactly as described.
- The 75 m "error" was OSM's. It carries two nodes — `Funnel Cake` at EPCOT and
  `Funnel Cakes` over by the BoardWalk — and the EPCOT one is simply placed 75 m
  from where the cart is. This row was never wrong.
- Worth keeping in mind for any future sweep: a disagreement with OSM is a
  question, not a verdict. Five of the sixteen rows raised here turned out to be
  OSM's mistake rather than ours.

### Spyglass Grill — `spyglass-grill`

- Was `28.3582,-81.5456` — **269 m** out
- **Applied 2026-11-22** as `28.357989426959012,-81.54296718890917`, a 259 m
  move, now 36 m from the OSM point.
- The arithmetic could not referee this one and did not need to: it is 550 m
  from Caribbean Beach's anchor and 566 m from the resort's nearest other venue,
  which is Trinidad being genuinely far out rather than an error. Ours and OSM's
  both agreed the grill was roughly 600 m from the resort centre; they disagreed
  about where, and imagery settled it.

## Not a coordinate: two rows shared a name — fixed

`ale-and-compass-lounge-restaurant` carried the lounge's name, which put the
same text in the list twice with nothing to tell them apart.

- **Applied 2026-11-22.** `name` is now `Ale and Compass Restaurant`, and the
  coordinate is `28.370821240918396,-81.55834454472858` — 25 m from the OSM
  point, 45 m from Yacht Club's own anchor, 17 m from our Crew's Cup Lounge row
  in the same building, and 37 m from the lounge it was confused with.
- Spelled "and" rather than "&" to match the two sibling rows,
  `ale-and-compass-lounge` and `the-market-at-ale-and-compass`. Disney writes it
  "Ale & Compass Restaurant"; this catalog does not, consistently, so the family
  stays consistent with itself.
- The id is unchanged and now no longer matches the name. That is deliberate:
  the id is a stable key that saved visits reference, so renaming it would
  orphan them.
- Nothing in the codebase referenced the old name — checked across `.ts`,
  `.tsx`, `.mjs`, `.json` and `.md` before changing it.

## Four where our coordinate is better than OSM's — do not change these

| venue | ours to its resort | OSM to its resort |
|---|---|---|
| Cove Bar | 71 m | 217 m |
| Maji Pool Bar | 44 m | 204 m |
| Geyser Point Bar & Grill | 41 m | 190 m |
| Roaring Fork | 26 m | 65 m |

Recorded so a later pass that re-runs the same comparison does not
helpfully move them to the wrong place.

## Second pass: Animal Kingdom and Hollywood Studios, 2026-11-28

Asked after a report that "several restaurants" in both parks had incorrect
coordinates. **The sweep did not find a coordinate problem in either park.**

Overpass was queried for named dining points across both parks, 178 of them.
43 of the catalog's 58 rows matched a name, and **41 of those 43 agree within
60 m, with a median disagreement of 25 m** — the same quality as the Magic
Kingdom baseline after it was fixed. Both rows beyond 60 m are bad name
pairings rather than bad pins, and they are listed under false positives below.

`node scripts/check-catalog-sync.mjs` reports the server matching the CSV on all
394 venue rows, so this is also not the stale-`db:import` failure the procedure
at the end of this file warns about. Whatever was seen on the map, the data
behind it is right to within about 25 m.

Three rows are still worth a human's time, and only the first is a coordinate.

**Closed on 2026-12-01.** Both open coordinates were read off imagery and applied,
Hollywood Scoops' land was settled by Disney's own page, and nine further pins were
re-read at the same time. The per-row record is under each heading below; the sweep's
own numbers did not move — still 41 of 43 matched rows within 60 m at a median of
25 m, and the only two beyond 60 m are the same two bad name pairings.

### Backlot Express — the one real coordinate question

- `backlot-express`, Hollywood Studios, `echo-lake`, open, restaurant
- **No external evidence exists.** OSM has no feature named anything like
  "Backlot Express" anywhere in the bbox, so the detector cannot speak.
- Catalog-internal, which is weaker: the pin is **170 m** from the median of
  the other five `echo-lake` rows and **81 m** from the two `grand-avenue`
  rows. It is the only row in either park whose land disagreement survives
  external checking, because there was no external check to survive.
- The nearest OSM dining to our pin is Oasis Canteen at 78 m, then BaseLine Tap
  House at 83 m — i.e. our pin sits out towards Grand Avenue, not among the
  Echo Lake group.
- Read it off imagery. It is a sit-down counter-service building, so it has a
  roof to aim at rather than a cart.

**Fixed 2026-12-01**, read off imagery, in `data/venues.csv`. The old value was the
only one in either park carried to just four decimal places, which is about 11 m of
slack on its own. The pin moved **43 m north-east**, and the detector agrees with the
move without having been able to nominate it: the nearest OSM dining to the new pin is
Oasis Canteen at **56 m**, where the old pin was **78 m** from it. Oasis Canteen is an
Echo Lake stand, so the new position sits with the land the row claims.

The land test still flags this row, and that is now expected rather than unresolved:
Echo Lake's leave-one-out median is 143 m away and Commissary Lane's is 118 m, a gap of
25 m. Backlot Express genuinely stands on that boundary behind Star Tours, so the test
is measuring the park's geometry — the same failure mode written up at the end of this
section. Disney lists it in Echo Lake; `sub_area` stays.

### Hollywood Scoops — the coordinate is right, the land is the question

- `hollywood-scoops`, Hollywood Studios, `hollywood-blvd`, open, kiosk
- **Do not move the pin.** It is 21 m from OSM's own "Hollywood Scoops", and
  6 m from our `fairfax-fare` row, whose pin is in turn 26 m from OSM's
  "Fairfax Faire" (OSM spells it with the extra e, which is why the matcher
  missed it). Three numbers agreeing: the pin is where the shop is.
- What disagrees is `sub_area`. It claims `hollywood-blvd` but sits **168 m**
  from the median of the other `hollywood-blvd` rows and **40 m** from the
  `sunset-blvd` group, next to Fairfax Fare, Anaheim Produce and Catalina
  Eddie's — all of which are `sunset-blvd` rows.
- So this is a metadata fix, not an imagery job, and it has a published source:
  disneyworld.com lists the land for every dining location. Read it there.
- It matters because the app groups and filters by land, so a row in the wrong
  land is missing from the list a guest standing in front of it would use.

**Fixed 2026-12-01: `sub_area` is now `sunset-blvd`.** Disney's own page for the venue
says "Located in Sunset Boulevard at Disney's Hollywood Studios", which is the published
source this row needed and the reason not to settle it from the catalog alone. Three
things agree: Disney's page, the geometry (42 m from Sunset Boulevard's leave-one-out
median, 171 m from Hollywood Boulevard's), and **the row's own `keywords` field, which
already read `sunset-blvd`** while `sub_area` said otherwise — a contradiction inside a
single row, and a cheap check worth running across the catalog some time.

The coordinate was re-read too and moved **6 m north-west**, which is inside the noise
floor either way: it is now 25 m from OSM's Hollywood Scoops where it was 21 m. The
later human reading wins on principle, not on that number.

### Market and Neighborhood Bakery — no external coverage at all

- `market` and `neighborhood-bakery`, Hollywood Studios, `pixar-plaza`, both
  open kiosks, and 20 m apart from each other.
- OSM has **no dining point within 100 m of either** — the nearest is ABC
  Commissary at 113 m and 101 m. That is weak evidence in both directions: OSM
  under-covers small carts, and Pixar Plaza is a walkway rather than a land
  full of buildings, so an absence proves little.
- Worth one glance at imagery while you are in there, and no more than that.
- Separately, **`Market` is a uselessly generic name** — the same class of
  problem as `ale-and-compass-lounge-restaurant` above, where two rows could
  not be told apart in a list. Whatever disneyworld.com calls it is better than
  "Market".

### Nine more pins re-read off imagery, 2026-12-01

Read by hand and applied to `data/venues.csv`; the values live there and are deliberately
not copied here, so the two cannot drift apart. What is worth keeping is how far each one
actually moved, because **seven of the nine moved less than 10 m** — they are
confirmations of the existing pin, not corrections of it.

| row | moved | OSM, before -> after |
|---|---|---|
| `dawa-bar` | 30 m SE | 41 m -> **17 m** |
| `tamu-tamu-refreshments` | 21 m S | 25 m -> **4 m** |
| `kusafiri-coffee-shop-and-bakery` | 16 m S | 32 m -> **18 m** |
| `mahindi` | 8 m E | no OSM point of its own; nearest named is Tamu Tamu |
| `drinkwallah` | 5 m W | 28 m -> 30 m |
| `pizzafari` | 4 m NW | 32 m -> 32 m |
| `flame-tree-barbecue` | 4 m S | 35 m -> 31 m |
| `isle-of-java` | 3 m SW | 25 m -> 22 m |
| `ronto-roasters` | 2 m SW | 25 m -> 23 m |

Three improved clearly against the detector, none got worse by more than 4 m, and the
park-wide figures were unchanged. `isle-of-java` and `flame-tree-barbecue` are in the
false-positive table below, and the re-read confirms them: a human looking at the same
imagery put both within 4 m of where they already were.

Two of these left pins closer together than they were — `mahindi` and
`tamu-tamu-refreshments` are now 9.2 m apart, `harambe-fruit-market` and `kusafiri` 10.6 m,
`dawa-bar` and `tusker-house-restaurant` 11.0 m. All three are correct: those are adjacent
windows around Harambe. It does mean nine pairs in these two parks now sit under 15 m
apart, which is a map-rendering question rather than a data one.

### Two coordinates with no catalog row

Both came back with a pin but no row to put it on, and **neither became a row.** A
coordinate is not a reason to add a venue; Disney's own listing is.

- **Royal Anandapur Tea Company** (Asia) — `disneyworld.com/dining/animal-kingdom/
  royal-anandapur-tea-company/` returns **404**, so Disney publishes no dining page for it.
  The park's dining list says "28 dining options" and the catalog carries exactly 28 Animal
  Kingdom rows; the readable half of that list, A through N, matches our rows name for name
  with nothing left over. OSM's nearest feature to the pin is Yak & Yeti Local Foods Cafe at
  15 m, and OSM carries no tea company anywhere in the bbox. No row until a Disney page says
  otherwise.
- **Zuri's Sweets Shop** (Africa) — Disney lists it under `/shops/`, not `/dining/`, and
  prints "Located in Africa at Disney's Animal Kingdom Theme Park". Note the spelling:
  **Sweets**, not Sweet. It does take mobile orders for treats, so whether a sweets shop
  belongs in a dining catalog is the owner's call and not a data error either way. Today's
  membership test is Disney's dining list, and it is not on it.

### False positives — do not "fix" these

| row | what flagged it | why it is fine |
|---|---|---|
| `ice-cold-hydraulics` | OSM "Ice Cold", 307 m | A different stand. Our pin is 20 m from BaseLine Tap House in the same land, and OSM's "Ice Cold" has no catalog row within 67 m of it. |
| `market` | OSM "Harambe Market", 2980 m | A 0.50 name match across two parks. Nonsense pairing, kept here so nobody re-derives it. |
| `thirsty-river-bar`, `trek-snacks` | byte-identical coordinates | Correct. OSM carries one point named "Thirsty River Bar & Trek Snacks" and both our rows are 25 m from it. One counter, two rows. |
| `isle-of-java`, `flame-tree-barbecue`, `the-smiling-crocodile`, `eight-spoon-cafe` | each sits nearer Asia's cluster than Discovery Island's | All four are 25–35 m from their own OSM points. Discovery Island wraps east towards Asia; the land test was measuring the island's shape, not an error. |
| `terra-treats`, `creature-comforts`, `sci-fi-dine-in-theater`, `sunshine-day-bar` | nearer another land's cluster by 3–31 m | Inside the noise floor between adjacent lands. |

### What the catalog-internal land test got wrong, and it is worth knowing

The strongest-looking internal detector was: `sub_area` is typed from
disneyworld.com and the coordinate is read off imagery, so they are independent
— therefore a pin sitting nearer another land than the one it claims is a
contradiction the catalog can prove alone. It produced **ten flags across the
two parks and OSM cleared eight of them.** Lands are not circles; Discovery
Island reaches east towards Asia and a leave-one-out median of a curved land
sits off the walkway entirely.

It was not useless — it is what found Hollywood Scoops, which the external
detector could not see because that row's COORDINATE is correct and only its
label is wrong. The lesson is the one already at the top of this file in another
form: **a venue-to-venue check cannot adjudicate, only nominate.** Use it to
build the list and something outside the catalog to settle it.

### Leads, unverified: OSM dining with no catalog row nearby

Not part of this pass and not acted on. Recorded because the query produced them
and they are cheap to check against disneyworld.com. Several are probably closed
or not guest-facing, and **nothing here should be entered as a row without
reading Disney's own page first.**

Animal Kingdom: `Dino Diner` (171 m to the nearest catalog row), `Dino-Bite
Snacks` (116 m), `Trilo-Bites` (74 m), `The Feeding Ground` (43 m). Note that
the catalog has **no DinoLand `sub_area` at all** — the Animal Kingdom lands it
carries are Africa, Asia, Discovery Island, Pandora and the main entrance. That
is either correct because the area closed, or a gap; disneyworld.com settles it.

Partly settled on 2026-12-01: the park's dining list reports **"28 dining options"** and the
catalog holds exactly 28 Animal Kingdom rows, which leaves no room for four more. The list
page truncates after Nomad Lounge, so none of these four names was seen either way — the
count is evidence, not proof, and OSM may simply still be carrying the closed area.

Hollywood Studios: `Dinosaur Gertie's Ice Cream of Extinction` (45 m),
`Joffrey's Coffee` (62 m), two points named `Concessions` (201 m and 256 m).

## Typhoon Lagoon: seven rows, pinned 2026-12-02

**Done.** All seven were read off imagery by the owner and are in
`data/venues.csv`; the values live there and are deliberately not copied here so
the two cannot drift. Every row in the catalog has coordinates — 401 of 401.

Six came from the sitemap. The seventh, **Surf Doggies**, was found because the
owner spotted it on Google Maps after this file had already declared it
unaddable — see the correction below.

For about a day these were the only six rows in the catalog without them, which
exercised a path nothing had used before and which turned out to be built
correctly throughout: the schema's CHECK is written `is null or between ...`,
`visible()` in `cluster.ts` filters null coordinates out with a type guard,
`sortByDistance` sorts them last, the venue screen hides both "Show on map" and
"Directions", and `validate-data` already had the warning "lat is empty — drop a
pin in Google Maps" waiting for someone to need it.

### The pins are the best-corroborated set in this file

OSM as a detector, never a source. Five of the six have a counterpart OSM names,
and the agreement is **a median of 4 m** against the 25 m baseline the Magic
Kingdom pass established:

| row | OSM counterpart | apart |
|---|---|---|
| `leaning-palms` | "Leaning Palms" | **3 m** |
| `lets-go-slurpin` | "Let's Go Slurpin'" | **4 m** |
| `lowtide-lous` | "Lowtide Lou's" | **4 m** |
| `typhoon-tillys` | "Typhoon Tillie's" (OSM spells it Tillie's) | **6 m** |
| `happy-landings-ice-cream` | "Happy Landings Ice Cream" | **24 m** |

### The one flag, now closed

`snack-shack` and `typhoon-tillys` sit 9.9 m apart and both land on the same
building: Snack Shack's pin is 4 m from OSM's "Typhoon Tillie's" and Typhoon
Tilly's own pin is 6 m from that same point. OSM carries no "Snack Shack" at
all, so the detector could nominate this and not adjudicate it — the case
written up at the top of this file.

**Settled by the owner on Google Maps, 2026-12-02: they are on the same building,
next to each other.** So both pins are correct and neither moves. Two rows, one
structure, adjacent windows — the same shape as `thirsty-river-bar` and
`trek-snacks` at Animal Kingdom, which OSM carries as a single point called
"Thirsty River Bar & Trek Snacks".

Worth keeping in mind for the map rather than the data: that makes a seventh pair
under 15 m apart, and at park zoom they cluster.

**They are all `temporarily-closed`,** which is Disney's own word on all six
pages: "Disney's Typhoon Lagoon water park is currently closed for
refurbishment ... will reopen on **January 27, 2027**." Deliberately not
`permanently-closed` — `useVenues` filters that value out entirely, so the rows
would never reach the app at all.

| row | name | what Disney's blurb says about where it is |
|---|---|---|
| `happy-landings-ice-cream` | Happy Landings Ice Cream | "this hut tucked beside **Castaway Creek**" |
| `lets-go-slurpin` | Let's Go Slurpin' | "this **shack on the beach**" |
| `typhoon-tillys` | Typhoon Tilly's | "this **shipwreck-inspired** eatery" |
| `leaning-palms` | Leaning Palms | nothing locating; it is the park's main quick service, so near the entrance |
| `lowtide-lous` | Lowtide Lou's | nothing locating; "Open seasonally" |
| `snack-shack` | Snack Shack | nothing locating |



Each row's `snack_menu_url` or `lunch_menu_url` is its Disney page, so the
description and photos are one click away while you are aiming.

### Two things to do at the same time

- **`lowtide-lous` should become `seasonal`, not `open`, when the park
  reopens.** Its own blurb ends "Open seasonally", so it is both things at once
  and `status` holds one value; the park closure is the current fact and the
  seasonal pattern is the one that outlives it. Easy to lose otherwise.
- **Disney's dining page claims "7 dining options" and the sitemap lists six.**
  Six venue pages exist and all six are here. The seventh is either a cart with
  no page or a stale count. Worth a glance when the park reopens and the list
  populates again.

### The seventh: Surf Doggies, and a correction worth keeping

This section said, a few hours earlier on 2026-12-02, that **"Surf Doggies has no
page at all on disneyworld.com"** and that a seventh row therefore could not be
added without typing it out of OpenStreetMap. **That was wrong.**
`/dining/typhoon-lagoon/surf-doggies/` exists, answers 200, is 990 KB of real
page with its own `<h1>`, its own "Located at Disney's Typhoon Lagoon Water Park"
line, a snack menu and a price range — **it is simply missing from Disney's
sitemap**, which is the index the earlier search trusted.

**A sitemap is an index, not a census.** It is fine for finding pages and worth
nothing for proving one does not exist. Test the URL.

So Surf Doggies went in like the other six, every field off its own page:

> Get stoked for totally awesome eats like hot dogs, bratwurst and Mickey
> pretzels—plus some of your favorite refreshing beverages!

Shaped like `snack-shack` and `happy-landings-ice-cream` — the other two with no
facts strip and a snack menu — so kiosk, quick service, snack. The owner read the
pin off Google Maps and it corroborates better than most: **6.7 m** from the
point OSM names "Surf Doggies", and 12.6 m from our own `lets-go-slurpin` row,
which is the same spacing OSM gives that pair. Disney's "7 dining options" now
reconciles exactly: six in the sitemap plus this one.

### Crush 'n' Gusher is an attraction, and the 200 is a trap

The other OSM lead stays out, and testing it properly is what shows why.
`/dining/typhoon-lagoon/crush-n-gusher/` is a 404, but
**`/dining/typhoon-lagoon/crush-and-gusher/` answers 200** — and it is the raft
ride. Its `<link rel="canonical">` points at
`/attractions/typhoon-lagoon/crush-and-gusher/`, its title reads "Typhoon Lagoon
Attractions", its blurb is about shooting the chute, and it carries no menu link
at all.

**Disney's `/dining/<park>/<slug>/` path will serve a non-dining entity happily,
so a 200 under `/dining/` is not evidence of a restaurant. The canonical URL is
the test.** OSM's "Crush 'n' Gusher Hot Dog Cart" is a cart named after the ride,
and if Disney gives it no page of its own then it is not a row — the rule is
unchanged and this time it actually applies.

## After editing data/venues.csv

```
npm run validate:data            # schema, ranges, duplicate ids
npm run data:bundle              # rebuild src/data/catalog.json so apps re-seed
npm run db:import                # devices read Supabase, not the CSVs
node ./scripts/check-catalog-sync.mjs
npm run update:prod              # only needed for the bundle; coordinates come from Supabase
```

Without `db:import` a refresh pulls the old coordinates back over the new ones.
