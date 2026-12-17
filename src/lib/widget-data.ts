import { bookingWindow, stayKind } from '@/lib/booking';
import { daysBetween, formatRange, shiftISO } from '@/lib/calendar';
import type { Trip, TripPlan } from '@/lib/local-db';

/**
 * What the home screen widget shows, as data, for every day it can be asked
 * about.
 *
 * **Pure, and the clock is a parameter** — the same rule and the same reason
 * as `reminders.ts`, `calendar.ts` and `booking.ts`. Nothing here imports
 * `expo-widgets` or `@expo/ui`; drawing it is
 * `src/widgets/trip-countdown.tsx` and handing it to iOS is
 * `src/lib/widgets.ts`. The split is what lets "what number does the widget
 * show on the 3rd of April" be answered with `npx tsx` instead of with a
 * build, a TestFlight round, and a home screen.
 *
 * ## The widget cannot read anything, so the app has to say everything
 *
 * This is the constraint that shapes the whole file, and it is a hard one.
 * A widget component runs in an isolated JS runtime inside the extension
 * where it **cannot import a module, cannot reach the app's state, cannot do
 * anything asynchronous, and cannot read the app's sandbox** — so it can
 * reach neither SQLite nor the catalog nor `formatRange`. Everything it
 * renders has to arrive as a prop.
 *
 * So these props carry **display-ready strings, never raw data**: the app
 * formats, and the widget only lays out. That is why `dates` is already
 * `Apr 3-10, 2027` rather than two ISO dates, and why `caption` is already
 * singular or plural. A widget that had to pick between "day" and "days"
 * would need a conditional in the one place conditionals are most expensive
 * to get wrong, because it is the one place that cannot be tested.
 *
 * ## A timeline, not a snapshot, and that is the point
 *
 * `updateSnapshot` would set the number once and leave it there until the
 * app next ran — so a countdown would be wrong by morning, and a widget
 * whose whole job is a number that changes daily would be lying by the time
 * anybody looked at it. A timeline is a list of `{ date, props }`, and iOS
 * renders the entry whose date has most recently passed. One entry per local
 * midnight therefore decrements the number **with the app never running at
 * all**, which is the entire reason a widget is worth having over a
 * notification.
 *
 * It also means the widget survives a trip starting and ending while the app
 * is closed: `tripOn` is asked again for every day, so the entries roll from
 * "47 days to go" through "Day 1" to the next trip on their own.
 */

/**
 * How many daily entries to hand over at once.
 *
 * Past the last entry iOS keeps drawing the final one, so the ceiling is the
 * point at which a countdown left completely alone goes stale — about nine
 * weeks. Every foreground rewrites the whole timeline, so in practice this is
 * only reached by somebody who has a trip booked and has not opened the app
 * since summer. The alternative is thousands of entries for a trip planned
 * two years out, which is a lot of data to hold for days nobody will see.
 */
export const MAX_ENTRIES = 64;

/** Where a trip is, relative to the day being drawn. */
export type CountdownPhase =
  /** The trip has not started. The headline is a number. */
  | 'before'
  /** The trip is happening. The headline is which day of it. */
  | 'during'
  /** There is no current or upcoming trip at all. */
  | 'empty';

/**
 * Everything the widget draws, for one day.
 *
 * Every field is a finished string. A field that has nothing to say is `''`
 * rather than absent, so the layout can test it without optional chaining —
 * which the widget runtime supports, but which reads as though a prop might
 * legitimately be missing, and none of them ever is.
 */
export type CountdownProps = {
  phase: CountdownPhase;
  /** The large line. A bare number before the trip, `Day 3` during it. */
  headline: string;
  /** The small line under the headline: `days to go`, already pluralised. */
  caption: string;
  /** The trip's name, or an invitation when there is no trip. */
  trip: string;
  /** The formatted date range, or `''`. */
  dates: string;
  /** The booking line, or `''` when there is nothing worth saying. */
  booking: string;
  /**
   * How many of the trip's dining plans are ticked booked, and how many
   * there are.
   *
   * **Numbers rather than a formatted string, which is the one exception to
   * this type being display-ready.** The rule above holds for anything the
   * widget would otherwise have to decide — pluralising, choosing a word —
   * because the extension cannot be tested. A progress bar needs a RATIO,
   * and a ratio cannot be recovered from `6 still to book`. The layout does
   * `booked / total` and nothing else, which is arithmetic rather than a
   * judgement, and `total === 0` is the one case it branches on.
   */
  booked: number;
  total: number;
  /** Where tapping the widget goes. */
  url: string;
};

export type CountdownEntry = { date: Date; props: CountdownProps };

export type WidgetInput = {
  trips: Trip[];
  plans: TripPlan[];
  /** Ownership by resort id, for `stayKind` — a resort missing from the map
   *  resolves to `other`, which is `stayKind`'s own deliberately
   *  conservative default. Same shape as `ReminderInput`. */
  ownershipById: Map<string, string>;
};

/**
 * Where tapping the widget lands.
 *
 * A trip opens its own screen rather than the home tab, because the widget
 * showing a countdown for that trip has already answered the question the
 * home screen leads with — and the thing somebody wants after glancing at
 * "12 days to go" is the plan, not the planner.
 */
function tripUrl(tripId: string): string {
  return `magicaltracker://trip/${tripId}`;
}

/**
 * Which trip the widget is about on a given day.
 *
 * Mirrors `activeTrip` in `use-trips` — the trip happening now, else the
 * earliest one still to come — and is deliberately asked per DAY rather than
 * once, so a timeline written today stays right after the trip in it ends.
 * Trips are pre-sorted by the caller so two overlapping ones resolve the same
 * way every time rather than by array order.
 */
function tripOn(sorted: Trip[], day: string): Trip | null {
  const current = sorted.find((t) => t.start_date <= day && t.end_date >= day);
  if (current) return current;
  return sorted.find((t) => t.start_date > day) ?? null;
}

/**
 * The booking line, which is the one piece of this the app knows and a
 * glance at a phone otherwise cannot.
 *
 * Before the window opens it counts down to it — that is the sixty-day mark,
 * the most stressful date in Walt Disney World planning, and the reason
 * `booking.ts` exists. Once it is open the useful fact changes from *when* to
 * *how much is left*, so it switches to the outstanding count.
 *
 * It says nothing at all rather than something weak. A trip with no plans on
 * it has no outstanding count worth printing, and `''` lets the layout drop
 * the line instead of reserving space for a sentence that says nothing.
 */
function bookingLine(
  trip: Trip,
  day: string,
  input: WidgetInput,
  counts: { booked: number; total: number },
): string {
  const ownership = trip.resort_id ? input.ownershipById.get(trip.resort_id) : undefined;
  const kind = stayKind(trip, ownership ? { ownership } : undefined);
  const window = bookingWindow(trip, day, kind);

  /**
   * `waiting` means strictly before the sixty-day mark, so `inDays` is always
   * at least 1 here. A `=== 0` branch reading "Dining opens today" was
   * written first and was **dead code** — `bookingWindow` reports `open` on
   * the morning itself, not `waiting` — which a headless case caught. That
   * turned out to be the better behaviour anyway: on the one morning that
   * matters, "4 still to book" is the actionable fact and "opens today" is
   * news the person set an alarm for.
   */
  if (window.state === 'waiting') {
    if (window.inDays === 1) return 'Dining opens tomorrow';
    return `Dining opens in ${window.inDays} days`;
  }

  if (window.state === 'open') {
    if (counts.total === 0) return 'Dining is open';
    const toBook = counts.total - counts.booked;
    if (toBook === 0) return 'Everything booked';
    return `${toBook} still to book`;
  }

  return '';
}

/** What the widget shows on one particular day. */
function propsFor(trip: Trip | null, day: string, input: WidgetInput): CountdownProps {
  if (!trip) {
    return {
      phase: 'empty',
      headline: 'No trip yet',
      // Addressed to somebody looking at a home screen, so it names the
      // gesture. There is no other way to find out what this widget does.
      caption: 'tap to plan one',
      trip: '',
      dates: '',
      booking: '',
      booked: 0,
      total: 0,
      url: 'magicaltracker://',
    };
  }

  const dates = formatRange(trip.start_date, trip.end_date);

  // Counted once here and handed to both the line and the props, rather than
  // filtered twice. `bookingLine` used to do its own pass; two passes over
  // the same array with the same predicate is how the sentence and the bar
  // come to disagree the day one of them is changed.
  const mine = input.plans.filter((p) => p.trip_id === trip.id);
  const total = mine.length;
  const booked = mine.filter((p) => p.booked).length;

  const booking = bookingLine(trip, day, input, { booked, total });

  if (day < trip.start_date) {
    const days = daysBetween(day, trip.start_date);
    return {
      phase: 'before',
      headline: String(days),
      caption: days === 1 ? 'day to go' : 'days to go',
      trip: trip.name,
      dates,
      booking,
      booked,
      total,
      url: tripUrl(trip.id),
    };
  }

  // Inclusive, so the first day of the trip is Day 1 and not Day 0 — the
  // same off-by-one `bookingWindow` handles when it measures length.
  const dayNumber = daysBetween(trip.start_date, day) + 1;
  return {
    phase: 'during',
    headline: `Day ${dayNumber}`,
    // Present tense, because they are there. The countdown's job is over and
    // repeating a number would be the widget still counting down to a trip
    // the person is standing in.
    caption: 'you are there',
    trip: trip.name,
    dates,
    booking,
    booked,
    total,
    url: tripUrl(trip.id),
  };
}

/**
 * The local instant an entry takes effect: midnight at the start of `day`.
 *
 * **The LOCAL `Date` constructor, not `Date.UTC`** — the same deliberate
 * exception `reminderDate` and `todayISO()` take, and for the same reason. A
 * countdown has to turn over when the day turns over where the phone is, and
 * routing it through UTC would flip the number at 7pm for a user in Florida.
 * Everywhere else in this app a date is a date and local parsing is the bug;
 * here it is the whole requirement.
 */
function localMidnight(day: string): Date {
  const [year, month, dayOfMonth] = day.split('-').map(Number);
  return new Date(year, month - 1, dayOfMonth, 0, 0, 0, 0);
}

/**
 * The widget's timeline, starting today.
 *
 * The first entry is dated midnight THIS MORNING, which has already passed —
 * that is deliberate and is what makes the widget correct the instant it is
 * added to a home screen. iOS draws the most recent entry whose date is in
 * the past, so an entry list starting at the next midnight would leave a
 * newly-added widget blank until tomorrow.
 *
 * **Runs of identical days collapse to one entry.** Nothing is lost, because
 * iOS holds an entry until the next one is due, and the alternative is 64
 * copies of the same empty state for somebody with no trip planned.
 */
export function widgetTimeline(input: WidgetInput, today: string): CountdownEntry[] {
  const sorted = [...input.trips].sort((a, b) =>
    a.start_date < b.start_date ? -1 : a.start_date > b.start_date ? 1 : 0,
  );

  const out: CountdownEntry[] = [];
  let last = '';

  for (let i = 0; i < MAX_ENTRIES; i++) {
    const day = shiftISO(today, i);
    const props = propsFor(tripOn(sorted, day), day, input);

    const key = JSON.stringify(props);
    if (key === last) continue;
    last = key;

    out.push({ date: localMidnight(day), props });
  }

  return out;
}
