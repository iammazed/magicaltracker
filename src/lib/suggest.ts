import type { CatalogVenue } from '@/lib/catalog-db';
import type { DayKind } from '@/lib/local-db';
import { characterDiningAt, characterLabel, type Meal } from '@/lib/meals';

/**
 * What to eat on a day with nothing on it.
 *
 * **This is the one feature in the app that no competitor can copy, and the
 * reason is the data rather than the code.** Disney's own app knows where
 * every restaurant is and what is on the menu; it does not know that you ate
 * at Via Napoli in 2024 and gave it a five, that you have never set foot in
 * Spice Road Table, or that you are two pavilions short of a stamp. All of
 * that is already in the log, and until now it only ever flowed BACKWARDS
 * into percentages and medals. This points it forwards.
 *
 * Pure, and in `lib/` for `calendar.ts`'s reason: it is ranking and string
 * building with no React in it, which is what makes it testable headlessly.
 * Nothing here touches SQLite or the catalog loader — every input is handed
 * in by the caller.
 *
 * ## Every suggestion carries exactly one reason, and that is the product
 *
 * A row that says "Garden Grill" is a name somebody now has to go and
 * research. A row that says "3 to go · Drinking Around the World" is an
 * argument. So each suggestion is scored on several grounds, the strongest
 * one wins, and that one is the sentence shown — never a blend, never a
 * score, never "recommended for you", which is the phrasing that makes
 * people distrust recommendations in the first place.
 *
 * ## It never suggests the same place twice
 *
 * Deduplication across days is the CALLER's job, because only the caller
 * knows the whole trip: see `suggestionsByDay` in `trip-days.tsx`, which
 * walks the days in order and feeds each one's picks into the next day's
 * exclusion set. Doing it here would need this function to know about days,
 * and it deliberately knows about one day at a time.
 */

/** Three. The day card has room for three rows without becoming a list, and
 *  a fourth suggestion is the one nobody reads. */
export const SUGGEST_LIMIT = 3;

/**
 * A day plan is a sit-down meal, so only places you sit down at are offered.
 *
 * The catalog carries 94 kiosks, 40 snack windows, 2 carts and 5 food trucks
 * against 161 restaurants. Offering all of them would bury every restaurant
 * in the park under popcorn stands — and nobody schedules a popcorn stand.
 * Lounges stay in: Trader Sam's is a lounge and is one of the best answers
 * this will ever give on a resort day.
 */
const MEAL_KINDS = new Set(['restaurant', 'lounge']);

/**
 * Only `open`.
 *
 * `seasonal` is excluded rather than demoted because the catalog records
 * THAT a place is seasonal and not WHICH season — so there is no way to tell
 * whether a seasonal venue is open during the trip being planned, and a
 * suggestion for somewhere shut is worse than no suggestion at all.
 */
const OPEN = 'open';

/** Where a day's suggestions may come from, or null when there is nothing
 *  sensible to suggest. */
export type SuggestWhere = {
  /** Venues in these areas are eligible. */
  areaIds: string[];
  /** Venues at this resort rank slightly above the rest of the area. */
  resortId: string | null;
};

/**
 * Turns a day into a search area.
 *
 * Null is a real and common answer, and returning it is the whole guard
 * against noise: a trip nobody has filled in yet gets no suggestions at all,
 * rather than nine day cards each proposing three restaurants from the wrong
 * side of the property.
 *
 * - **A park day** searches that park. That is the app's thesis sentence —
 *   "you are at EPCOT on Thursday, here are places you have not eaten" —
 *   made literal.
 * - **A resort day and a travel day** search the resort's own area, with the
 *   resort's own restaurants preferred. They are treated the same because the
 *   answer is the same shape: one meal near where you are sleeping. They read
 *   differently to a human — landing at four in the afternoon is not a day at
 *   the hotel — but not to this.
 * - **A rest day** gets nothing, which `trip-days.tsx` has said since it was
 *   written: "Only `rest` means nothing to suggest."
 * - **An undecided day** gets nothing. Without a place there is no question to
 *   answer, and guessing from the trip's resort would propose the same three
 *   resort restaurants on every blank day of the trip.
 */
export function suggestWhere(day: {
  areaId: string | null;
  kind: DayKind | null;
  /** The resort the trip is at that night, if one is chosen. */
  resortId: string | null;
  /** That resort's area. Null when the resort is unknown. */
  resortAreaId: string | null;
}): SuggestWhere | null {
  if (day.areaId) return { areaIds: [day.areaId], resortId: null };
  if (day.kind === 'resort' || day.kind === 'travel') {
    if (!day.resortAreaId) return null;
    return { areaIds: [day.resortAreaId], resortId: day.resortId };
  }
  return null;
}

/** A stamp within reach, attached to one venue that would advance it. */
export type StampNudge = {
  venueId: string;
  /** The challenge's own title, printed as-is. */
  title: string;
  /** Steps still needed, this one included. Always 1 or more. */
  toGo: number;
};

/**
 * How close a stamp has to be before it is worth mentioning.
 *
 * "2 away" is a reason to book somewhere. "31 away" is a chore, and the long
 * coverage challenges — every place to eat in Disney Springs — are exactly
 * the grind the passport's own notes describe. Eight is where the named
 * challenges live: Drinking Around the World is eleven pavilions, so it
 * starts speaking up once three are done.
 */
export const NUDGE_MAX_TO_GO = 8;

/** The shape `usePassport`'s challenges already have. Structural rather than
 *  importing `Challenge`, so this file stays free of the hooks layer. */
type NudgeSource = {
  title: string;
  complete: boolean;
  earned: number;
  target: number;
  steps: {
    done: boolean;
    venueId: string | null;
    options?: { id: string; done: boolean }[];
  }[];
};

/**
 * The best nudge per venue, from the passport.
 *
 * **Only challenges somebody has STARTED.** A nudge means "you are part way
 * through this", and a four-step challenge at zero would announce itself to a
 * brand-new user on their first trip, three times a day, about stamps they
 * have never heard of. At `earned > 0` the sentence is true and earned.
 *
 * Lowest `toGo` wins when two challenges both point at a venue, because the
 * closer one is the better argument for going.
 *
 * Pavilion steps carry `options` and a null `venueId` — several places satisfy
 * one step — so every undone option is nudged. That is what makes Drinking
 * Around the World suggest a specific pavilion rather than the challenge.
 */
export function nudgesFrom(challenges: NudgeSource[]): Map<string, StampNudge> {
  const out = new Map<string, StampNudge>();

  const offer = (venueId: string, title: string, toGo: number) => {
    const held = out.get(venueId);
    if (held && held.toGo <= toGo) return;
    out.set(venueId, { venueId, title, toGo });
  };

  for (const c of challenges) {
    if (c.complete || c.earned <= 0) continue;
    const toGo = c.target - c.earned;
    if (toGo <= 0 || toGo > NUDGE_MAX_TO_GO) continue;
    for (const step of c.steps) {
      if (step.done) continue;
      if (step.venueId) offer(step.venueId, c.title, toGo);
      for (const option of step.options ?? []) {
        if (!option.done) offer(option.id, c.title, toGo);
      }
    }
  }
  return out;
}

export type SuggestReason = 'stamp' | 'loved' | 'characters' | 'new' | 'walkup';

export type Suggestion = {
  venue: CatalogVenue;
  reason: SuggestReason;
  /** The one phrase shown under the name. Lower case, no full stop — it sits
   *  in a row, not in a paragraph. */
  why: string;
  score: number;
};

/** The most recent visit's verdict, which is what the venue screens already
 *  treat as the venue's rating. */
export type Seen = { rating: number | null };

/**
 * Four and up counts as loved.
 *
 * Below that, a place you have been is simply not suggested. Proposing
 * somewhere you rated two would be the app forgetting what you told it, which
 * is worse than proposing nothing — and a three is "it was fine", which is not
 * a reason to spend one of five dinners on it.
 */
const LOVED_MIN = 4;

type Scored = { reason: SuggestReason; why: string; score: number };

function scoreOf(
  venue: CatalogVenue,
  ctx: { meal: Meal | null; visited: Map<string, Seen>; nudges: Map<string, StampNudge> },
): Scored | null {
  const seen = ctx.visited.get(venue.id);

  /**
   * Somewhere you have eaten can only ever be suggested for one reason: you
   * liked it. Everything below — the stamp, the characters, "never tried" —
   * is either untrue or already earned once you have been.
   */
  if (seen) {
    const rating = seen.rating ?? 0;
    if (rating < LOVED_MIN) return null;
    return { reason: 'loved', why: `you rated this ${rating}`, score: 70 + rating };
  }

  const options: Scored[] = [];

  const nudge = ctx.nudges.get(venue.id);
  if (nudge) {
    options.push({
      reason: 'stamp',
      // Short prefix, long title: the title is the thing somebody recognises
      // and it has to survive one line on a narrow row, so the count goes
      // first and spends four characters doing it.
      why:
        nudge.toGo === 1
          ? `finishes ${nudge.title}`
          : `${nudge.toGo} to go · ${nudge.title}`,
      score: 120 - nudge.toGo,
    });
  }

  if (characterDiningAt(venue, ctx.meal)) {
    options.push({
      reason: 'characters',
      why: (characterLabel(venue) ?? 'character dining').toLowerCase(),
      score: 55,
    });
  }

  /**
   * Never tried, and whether you need a table for it.
   *
   * These two are exclusive rather than additive, and the walk-up scores
   * HIGHER. On a day with nothing booked, somewhere you can simply walk into
   * is the suggestion that can still be acted on — a signature restaurant
   * sixty days out is a different kind of answer. A signature you have never
   * tried beats both, because it is the meal somebody remembers.
   */
  if (venue.reservations_recommended) {
    options.push({
      reason: 'new',
      why: venue.is_signature ? 'never tried · signature' : 'never tried',
      score: venue.is_signature ? 46 : 40,
    });
  } else {
    options.push({
      reason: 'walkup',
      why: 'never tried · no reservation needed',
      score: 42,
    });
  }

  let best = options[0];
  for (const o of options) if (o.score > best.score) best = o;
  return best;
}

/**
 * Up to three suggestions for one day.
 *
 * The ranking is a sort and the SELECTION is not, which is the part worth
 * reading twice. Taking the top three by score reliably produced three rows
 * that all said "never tried", because that is the commonest reason in a
 * catalog of 401 places. So the picker prefers a suggestion whose reason has
 * not been used yet, and only falls back to raw score when it runs out of
 * kinds. Three rows reading "2 to go · Monorail", "character breakfast" and
 * "never tried · signature" is three arguments; three identical rows is one.
 */
export function suggestFor(input: {
  venues: CatalogVenue[];
  where: SuggestWhere | null;
  /** From the slot's reservation time, if it has one. Only affects whether
   *  the characters are out — see `meals.ts`. */
  meal: Meal | null;
  visited: Map<string, Seen>;
  /** Venue ids already on this trip, on any day, plus anything an earlier
   *  day of the same trip has already been offered. */
  exclude: Set<string>;
  nudges: Map<string, StampNudge>;
  limit?: number;
}): Suggestion[] {
  const { where } = input;
  if (!where) return [];

  const areas = new Set(where.areaIds);
  const ranked: Suggestion[] = [];

  for (const venue of input.venues) {
    if (venue.status !== OPEN) continue;
    if (!MEAL_KINDS.has(venue.venue_kind)) continue;
    if (!areas.has(venue.area_id)) continue;
    if (input.exclude.has(venue.id)) continue;

    const scored = scoreOf(venue, {
      meal: input.meal,
      visited: input.visited,
      nudges: input.nudges,
    });
    if (!scored) continue;

    // A small thumb on the scale for the hotel you are actually sleeping in,
    // which on a resort day is the difference between "downstairs" and "a bus
    // ride away".
    const home = where.resortId && venue.resort_id === where.resortId ? 5 : 0;
    ranked.push({ venue, ...scored, score: scored.score + home });
  }

  // Ties break on id, not on catalog order, so the three rows do not reshuffle
  // between renders of the same day.
  ranked.sort((a, b) => b.score - a.score || a.venue.id.localeCompare(b.venue.id));

  const limit = input.limit ?? SUGGEST_LIMIT;
  const out: Suggestion[] = [];
  const used = new Set<SuggestReason>();
  const rest = ranked.slice(0, 64);

  while (out.length < limit && rest.length > 0) {
    let at = rest.findIndex((s) => !used.has(s.reason));
    if (at === -1) at = 0;
    const [picked] = rest.splice(at, 1);
    out.push(picked);
    used.add(picked.reason);
  }
  return out;
}
