import { jsonList, type Visit } from '@/lib/local-db';
import { parseISO } from '@/lib/calendar';

/**
 * "Three years ago today you ate at Be Our Guest."
 *
 * Pure nostalgia off data the app already holds, and the cheapest answer there
 * is to the real problem with a trip tracker: **for eleven months of the year
 * there is nothing to do in it.** The countdown covers the weeks before a
 * trip and the passport covers the days during one; the dead months in
 * between have the planner, which somebody has already filled in, and
 * statistics, which do not change. An anniversary is the one thing in here
 * that arrives on its own.
 *
 * ## It fires on the exact day, and that is the feature
 *
 * Widening to "this week" or ±3 days was considered and rejected. A card
 * headed "three years ago today" that actually means "roughly this time of
 * year" is a small lie about the one fact it is built on, and the app would be
 * telling it on about a hundred days a year instead of a dozen — at which
 * point it is wallpaper rather than a surprise. Rare is what makes it worth
 * opening.
 *
 * **29 February gets an anniversary once every four years.** Mapping it onto
 * 1 March would be inventing the date, which is the same mistake as printing
 * an onboarding backfill's placeholder.
 *
 * Pure and in `lib/`, with `today` passed in — `todayISO()` reads the clock
 * and lives in `local-db`, so a date library must never call it.
 */

export type Memory = {
  visitId: string;
  venueId: string;
  /** The visit's own date, YYYY-MM-DD. */
  on: string;
  /** Whole years between that date and today. Always 1 or more. */
  yearsAgo: number;
  rating: number | null;
  /** The first photo attached to that visit, or null. */
  photo: string | null;
  /** OTHER places eaten at on the same day, so the card can say so. */
  alsoThatDay: number;
};

/**
 * The one memory worth leading with, or null on an ordinary day.
 *
 * **Placeholder dates are excluded, and without that the feature is a bug.**
 * An onboarding backfill writes today's date with `date_exact = 0` for every
 * place somebody says they have eaten at — twenty-odd rows, all on one day.
 * A year later every single one of them would have an anniversary on the same
 * morning, and the app would announce that one year ago today you ate at
 * twenty-three restaurants.
 *
 * The oldest anniversary wins, not the most recent. Five years ago is a
 * better card than one year ago, and the one-year memory will come round
 * again four more times before the five-year one does.
 */
export function onThisDay(visits: Visit[], today: string): Memory | null {
  const now = parseISO(today);
  if (!now) return null;

  const candidates = visits.filter((v) => {
    if (v.date_exact !== 1) return false;
    const on = parseISO(v.visited_on);
    if (!on) return false;
    if (on.month !== now.month || on.day !== now.day) return false;
    return on.year < now.year;
  });
  if (!candidates.length) return null;

  /**
   * Oldest first, then best rated, then one that has a photo, then by id.
   *
   * The last clause is not decoration: the card is rebuilt whenever the visit
   * store refreshes, and a comparator that can return 0 for two different
   * rows lets the headline memory change between renders on the same day.
   */
  const best = [...candidates].sort((a, b) => {
    const aOn = parseISO(a.visited_on)!;
    const bOn = parseISO(b.visited_on)!;
    if (aOn.year !== bOn.year) return aOn.year - bOn.year;
    if ((b.rating ?? 0) !== (a.rating ?? 0)) return (b.rating ?? 0) - (a.rating ?? 0);
    const aPics = jsonList(a.photos).length ? 1 : 0;
    const bPics = jsonList(b.photos).length ? 1 : 0;
    if (aPics !== bPics) return bPics - aPics;
    return a.id.localeCompare(b.id);
  })[0];

  const bestOn = parseISO(best.visited_on)!;

  /** Counted by PLACE rather than by row: "two other places" is what the card
   *  says, and two meals at the same restaurant in one day is one place. */
  const sameDay = new Set(
    candidates.filter((v) => v.visited_on === best.visited_on).map((v) => v.venue_id),
  );
  sameDay.delete(best.venue_id);

  return {
    visitId: best.id,
    venueId: best.venue_id,
    on: best.visited_on,
    yearsAgo: now.year - bestOn.year,
    rating: best.rating,
    photo: jsonList(best.photos)[0] ?? null,
    alsoThatDay: sameDay.size,
  };
}

const WORDS = [
  '',
  'A year',
  'Two years',
  'Three years',
  'Four years',
  'Five years',
  'Six years',
  'Seven years',
  'Eight years',
  'Nine years',
  'Ten years',
];

/**
 * `3` -> `'Three years ago today'`.
 *
 * Spelled out up to ten, then numerals. A heading is read as a sentence, and
 * "3 years ago today" in a card that is otherwise prose reads like a log
 * line; past ten the word gets longer than the number is interesting, and
 * "Seventeen years ago today" starts to wrap on a phone.
 *
 * One rather than "a one": the singular has its own form in `WORDS` for that
 * reason, and it is the case most people will hit first.
 */
export function yearsAgoLabel(years: number): string {
  const word = WORDS[years] ?? `${years} years`;
  return `${word} ago today`;
}
