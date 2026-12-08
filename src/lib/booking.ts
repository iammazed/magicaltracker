import type { CatalogVenue } from '@/lib/catalog-db';
import type { TripPlan } from '@/lib/local-db';
import { daysBetween, shiftISO } from '@/lib/calendar';
import { hasCharacterDining } from '@/lib/meals';

/**
 * Booking day: the sixty-day mark, and what to grab the moment it opens.
 *
 * **This is the most stressful date in planning a Walt Disney World trip and
 * the app had no concept of it.** The trip knew its start date and each
 * planned meal knew whether it was booked; nothing joined the two. So the one
 * thing a planner needs the app to tell them — *set an alarm for this
 * morning, and when it goes off, book these three first* — was the one thing
 * it could not say.
 *
 * Pure and string-in, string-out, like `calendar.ts`, and `today` is always a
 * parameter. Nothing here reads the clock, for the reason `calendar.ts` sets
 * out at length: "today" has to be genuinely local and so lives in
 * `todayISO()` in `local-db.ts`, which is a module this one must not pull in.
 *
 * ## The policy is three constants, and they are Disney's, not ours
 *
 * Read off Disney's own FAQ on 2026-12-07 —
 * `disneyworld.disney.go.com/faq/dining-reservations/advance-reservations/`
 * — rather than from memory, because the catalog rule's reasoning applies to
 * a policy the app prints as a DATE just as much as it applies to a row:
 *
 * > **Disney Resort hotel Guests:** Make reservations starting 60 days in
 * > advance of your arrival for your entire length of stay (for up to a
 * > 10-night stay).
 * >
 * > **All Other Guests:** Make reservations starting 60 days in advance.
 * >
 * > At approximately 6:00 AM daily, new reservation booking windows become
 * > available for select Walt Disney World restaurants.
 *
 * **Everybody gets sixty days. There is no shorter window for anybody.**
 * This is worth stating flatly because it is the thing people get wrong, and
 * the app was asked for a thirty-day rule that does not exist — Disney's
 * pages mention no thirty-day window for dining, for any guest or any hotel,
 * and nor does any current secondary source. Thirty days out is when
 * CANCELLATIONS start appearing, which is a real and useful fact about a
 * different subject.
 *
 * **What actually differs is the SHAPE of the window, not its length.** A
 * Disney Resort hotel guest books their whole stay in one sitting from the
 * sixty-day mark before check-in. Everybody else books one day at a time,
 * each date opening on its own morning sixty days ahead. For a ten-night
 * trip that is one alarm against ten, which is a much bigger practical
 * difference than any number of days would have been — and it is the thing
 * `StayKind` exists to carry.
 *
 * **Disney names no qualifying hotels.** The FAQ says only "a Disney Resort
 * hotel", so the four partner hotels in our catalog — Swan, Dolphin, Swan
 * Reserve, Four Seasons — are neither confirmed nor excluded by it, and
 * secondary sources openly contradict each other about them. They are
 * therefore treated as `other`; see `stayKind` for why that is the safe
 * direction to be wrong in.
 *
 * Everything below is derived from the three numbers, so if Disney moves the
 * window it is one edit here and nothing else in the app changes. Re-read
 * the FAQ before launch, and again whenever somebody reports a date.
 */

/** Days ahead that dining reservations open. */
export const BOOKING_WINDOW_DAYS = 60;

/** Printed, never computed against — the app does not model Eastern time and
 *  has no business pretending to. The user sets their own alarm. */
export const BOOKING_OPENS_AT = '6:00am ET';

/** The longest stay a resort guest can book in one sitting. */
export const RESORT_STAY_DAYS = 10;

/**
 * Which of Disney's two rules applies to this trip.
 *
 * `disney-resort` books the whole stay at once; `other` books one day at a
 * time. Both at sixty days — see the constants above. `undecided` is a trip
 * with nowhere to sleep recorded yet, and it is treated exactly as `other`
 * because that is the conservative shape (below).
 */
/**
 * The longest name we keep for a stay that is not in the catalog.
 *
 * Capped on the CLIENT and nowhere else, which is the lesson `spend_cents`
 * paid for: a CHECK in Postgres on something somebody typed turns one long
 * hotel name into a row that looks saved on the phone and is rejected on
 * every push for the rest of its life. 80 characters fits every real hotel
 * name — "Signia by Hilton Orlando Bonnet Creek" is 37 — and the field is
 * one line, so it is a limit nobody meets by accident.
 *
 * It lives here rather than in `use-trips.tsx` so that the rule below can be
 * pure and therefore testable outside React, for `datesBetween`'s reason.
 */
export const STAY_OTHER_MAX = 80;

/**
 * A typed stay as it is stored: trimmed, capped, and NULL when blank.
 *
 * NULL rather than `''` because the two are not the same claim — an empty
 * string is a hotel whose name is nothing, and `stayKind` reads any truthy
 * value as "somewhere that is not ours". An empty string would make an
 * undecided trip report a non-Disney hotel and hand it the rolling window.
 */
export function cleanStayOther(name: string | null | undefined): string | null {
  return (name ?? '').trim().slice(0, STAY_OTHER_MAX) || null;
}

/**
 * The one place to sleep a trip row is allowed to name.
 *
 * `trips_one_place_to_sleep` refuses a row carrying both a resort and a typed
 * stay, and **a rejected push is invisible** — the trip looks saved on the
 * phone and silently never reaches the server. So this resolves the pair
 * rather than trusting whoever called: a catalog row wins, because it is the
 * more specific answer and the only one that carries a tier, an area and a
 * booking rule. `setDay` settled the same question the same way.
 *
 * Every writer of these two columns goes through here, and so does the guard
 * in `scripts/check-add-trip.ts` — which is the point of it being a
 * function rather than a branch repeated at each write.
 */
export function onePlaceToSleep(input: {
  resortId?: string | null;
  stayOther?: string | null;
}): { resortId: string | null; stayOther: string | null } {
  const resortId = input.resortId ?? null;
  return { resortId, stayOther: resortId ? null : cleanStayOther(input.stayOther) };
}

export type StayKind = 'disney-resort' | 'other' | 'undecided';

/**
 * Resolve the rule from the trip and the resort row it points at.
 *
 * **Keyed on `ownership`, not on whether a resort was chosen at all**, and
 * that is the correction this function exists to make. The window used to be
 * `!!trip.resort_id`, which is right for the 31 Disney-owned resorts and
 * wrong for the four partner hotels in the catalog — it promised a Swan guest
 * their whole stay at once on Disney's resort-guest rule, which Disney grants
 * to "a Disney Resort hotel" and does not extend to them in writing.
 *
 * ## Unknown resolves to `other`, deliberately
 *
 * A missing catalog row — the catalog still loading, or a resort withdrawn
 * from it — reads as `other` rather than as a Disney resort. Both errors cost
 * something and they are not the same size:
 *
 * - Told "one day at a time" when the whole stay was bookable: you book day
 *   one on the right morning and come back for the rest. A nuisance, and you
 *   may lose a hard table on a later day.
 * - Told "the whole stay opens at once" when it did not: you book day one,
 *   believe you are finished, and discover days two through ten were never
 *   reserved. That is the trip's dining.
 *
 * So the default leans toward checking back too often, which is the same
 * reasoning `bookingWindow` already applied to a trip with no resort on it.
 */
export function stayKind(
  trip: { resort_id: string | null; stay_other: string | null },
  resort: { ownership: string } | undefined,
): StayKind {
  if (trip.resort_id) {
    return resort?.ownership === 'disney-owned' ? 'disney-resort' : 'other';
  }
  return trip.stay_other ? 'other' : 'undecided';
}

export type BookingState =
  /** The sixty-day mark has not arrived. */
  | 'waiting'
  /** Open, and the trip has not finished. */
  | 'open'
  /** The trip is over; nothing left to book. */
  | 'over';

export type BookingWindow = {
  /** The day the first reservation can be made. */
  opensOn: string;
  /** Whole days from `today` to `opensOn`. Zero on the day, negative after. */
  inDays: number;
  state: BookingState;
  /** True when the whole stay can be booked on `opensOn`, because the trip
   *  has a resort on it. */
  wholeStay: boolean;
  /** The day the trip's LAST day can be booked. Equal to `opensOn` for a
   *  resort stay inside the ten-day cap. */
  lastOpensOn: string;
  /**
   * The first day of the trip that falls outside the resort's ten-day window,
   * or null. Only a resort stay longer than ten days has one, and it is the
   * difference between "book everything on the 3rd" and "book everything on
   * the 3rd, then come back for the last four days".
   */
  tailFrom: string | null;
  /** Echoed back so a screen branches on one value rather than re-deriving
   *  the rule from the trip a second time and disagreeing with this. */
  kind: StayKind;
  /**
   * The trip date whose own booking window opens TODAY, or null.
   *
   * Only ever set where the window rolls — every day of an `other` stay, and
   * the tail of a resort stay past the ten-day cap. This is the actionable
   * fact at 6am for somebody booking one day at a time: not "your window is
   * open", which has been true for a fortnight, but "today is the morning
   * the 14th opens". Null means there is nothing new to grab today.
   */
  rollingToday: string | null;
};

/**
 * When this trip's dining opens.
 *
 * `kind` is passed in rather than derived here, because deriving it needs the
 * resort's `ownership` and that means the catalog — see `stayKind`, which is
 * the one place the rule is chosen. Callers hand in the answer so that a
 * screen cannot show one rule in its copy and compute another in its dates.
 *
 * A split stay needs no special case: the window is measured from check-in
 * either way, so the second resort changes where you sleep and not when you
 * book. It does mean the FIRST resort decides the rule for the whole trip,
 * which is correct — the length-of-stay benefit hangs off the reservation you
 * arrive on.
 */
export function bookingWindow(
  trip: { start_date: string; end_date: string },
  today: string,
  kind: StayKind,
): BookingWindow {
  const opensOn = shiftISO(trip.start_date, -BOOKING_WINDOW_DAYS);
  const wholeStay = kind === 'disney-resort';

  // Inclusive, so a Friday-to-Sunday trip is three days and not two.
  const length = daysBetween(trip.start_date, trip.end_date) + 1;
  const tailFrom =
    wholeStay && length > RESORT_STAY_DAYS
      ? shiftISO(trip.start_date, RESORT_STAY_DAYS)
      : null;

  const lastOpensOn =
    wholeStay && !tailFrom
      ? opensOn
      : shiftISO(trip.end_date, -BOOKING_WINDOW_DAYS);

  const state: BookingState =
    today < opensOn ? 'waiting' : today > trip.end_date ? 'over' : 'open';

  /**
   * Where the rolling part of this trip starts.
   *
   * For `other` that is the first day; for a resort stay it is only the tail
   * past the ten-day cap, and there is none at all for a resort stay inside
   * it. A resort guest with a nine-night trip has exactly one morning, so
   * `rollingToday` must stay null for them rather than naming a date that
   * opened weeks ago with everything else.
   */
  const rollingFrom = wholeStay ? tailFrom : trip.start_date;
  const opensTodayFor = shiftISO(today, BOOKING_WINDOW_DAYS);
  const rollingToday =
    rollingFrom && opensTodayFor >= rollingFrom && opensTodayFor <= trip.end_date
      ? opensTodayFor
      : null;

  return {
    opensOn,
    inDays: daysBetween(today, opensOn),
    state,
    wholeStay,
    lastOpensOn,
    tailFrom,
    kind,
    rollingToday,
  };
}

/**
 * How hard a table is to get, which is the only sane order to work a 6am
 * booking list in.
 *
 * Scored off columns the catalog already carries rather than off anything
 * invented: a signature restaurant with characters in it is Cinderella's
 * Royal Table and it goes in the first minute; a quick-service counter is not
 * a booking at all. There is no availability feed behind this and there never
 * will be — this is a priority order, not a prediction, and the copy on the
 * screen says so.
 *
 * Zero means no reservation is needed. That is not the bottom of the list so
 * much as a different list, and `bookingOrder` splits it out: being told that
 * four of your nine places need no booking at all is worth as much at 6am as
 * being told which one to get first.
 */
export function bookingDifficulty(venue: CatalogVenue | undefined): {
  score: number;
  why: string;
} {
  if (!venue) return { score: 1, why: 'Reservations recommended' };

  const characters = hasCharacterDining(venue);
  if (venue.is_signature && characters) {
    return { score: 5, why: 'Signature · characters' };
  }
  if (characters) return { score: 4, why: 'Character dining' };
  if (venue.is_signature) return { score: 3, why: 'Signature dining' };
  if (venue.reservations_recommended) return { score: 2, why: 'Reservations recommended' };
  return { score: 0, why: 'No reservation needed' };
}

export type RankedPlan = {
  plan: TripPlan;
  venue: CatalogVenue | undefined;
  /** 1-based, and only meaningful inside `book`. */
  rank: number;
  why: string;
};

/**
 * The 6am list, in three groups.
 *
 * Booked things leave the queue entirely rather than sorting to the bottom of
 * it. A list where the first two rows are already done is a list somebody has
 * to read past every time they come back to it, and the point of this screen
 * is the next thing to do.
 *
 * Within the queue, difficulty first and then price, which is a tiebreak
 * rather than a judgement: among two restaurants that both merely recommend a
 * reservation, the expensive one has fewer tables.
 */
export function bookingOrder(
  plans: TripPlan[],
  venueById: Map<string, CatalogVenue>,
): { book: RankedPlan[]; walkUp: RankedPlan[]; booked: RankedPlan[] } {
  const book: RankedPlan[] = [];
  const walkUp: RankedPlan[] = [];
  const booked: RankedPlan[] = [];

  const name = (v: CatalogVenue | undefined, id: string) => v?.name ?? id;

  for (const plan of plans) {
    const venue = venueById.get(plan.venue_id);
    const { score, why } = bookingDifficulty(venue);
    const row: RankedPlan = { plan, venue, rank: 0, why };
    if (plan.booked) booked.push(row);
    else if (score === 0) walkUp.push(row);
    else book.push(row);
  }

  book.sort((a, b) => {
    const as = bookingDifficulty(a.venue).score;
    const bs = bookingDifficulty(b.venue).score;
    if (as !== bs) return bs - as;
    const ap = a.venue?.price_tier ?? 0;
    const bp = b.venue?.price_tier ?? 0;
    if (ap !== bp) return bp - ap;
    return name(a.venue, a.plan.venue_id).localeCompare(name(b.venue, b.plan.venue_id));
  });
  book.forEach((row, i) => {
    row.rank = i + 1;
  });

  const byName = (a: RankedPlan, b: RankedPlan) =>
    name(a.venue, a.plan.venue_id).localeCompare(name(b.venue, b.plan.venue_id));
  walkUp.sort(byName);
  booked.sort(byName);

  return { book, walkUp, booked };
}
