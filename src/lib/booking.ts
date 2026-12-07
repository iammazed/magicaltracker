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
 * Dining opens sixty days ahead at 6:00am Eastern, and a guest staying at a
 * Disney resort hotel may book their whole stay — up to ten days — from the
 * sixty-day mark before CHECK-IN rather than before each day. Everything
 * below is derived from those three numbers, so if Disney moves the window it
 * is one edit here and nothing else in the app changes.
 *
 * **They are policy, not catalog.** The catalog rule — never type a row from
 * memory, open disneyworld.com and read it — is about the 401 places and
 * their coordinates. These three are the booking rules themselves, named and
 * isolated here precisely so they can be checked against Disney's planning
 * pages in one place rather than being spread as magic numbers through a
 * screen. Worth re-reading before launch.
 */

/** Days ahead that dining reservations open. */
export const BOOKING_WINDOW_DAYS = 60;

/** Printed, never computed against — the app does not model Eastern time and
 *  has no business pretending to. The user sets their own alarm. */
export const BOOKING_OPENS_AT = '6:00am ET';

/** The longest stay a resort guest can book in one sitting. */
export const RESORT_STAY_DAYS = 10;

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
};

/**
 * When this trip's dining opens.
 *
 * The resort branch keys off `trip.resort_id` alone. A trip with no resort
 * chosen is treated as off-site — the conservative direction, because it
 * tells somebody each day opens on its own date, and being told to come back
 * on a day you did not need to is a nuisance where missing the one morning
 * that mattered is the whole trip's dining.
 *
 * A split stay needs no special case: both halves are Disney resorts and the
 * window is measured from check-in either way, so the second resort changes
 * where you sleep and not when you book.
 */
export function bookingWindow(
  trip: { start_date: string; end_date: string; resort_id: string | null },
  today: string,
): BookingWindow {
  const opensOn = shiftISO(trip.start_date, -BOOKING_WINDOW_DAYS);
  const wholeStay = !!trip.resort_id;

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

  return {
    opensOn,
    inDays: daysBetween(today, opensOn),
    state,
    wholeStay,
    lastOpensOn,
    tailFrom,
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
