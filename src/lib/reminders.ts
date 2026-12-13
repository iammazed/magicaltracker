import { shiftISO } from '@/lib/calendar';
import { BOOKING_OPENS_AT, bookingWindow, stayKind, type StayKind } from '@/lib/booking';
import type { Trip, TripPlan } from '@/lib/local-db';

/**
 * Which reminders a set of trips deserves, as data.
 *
 * **Pure, and the clock is always a parameter** — the same rule as
 * `calendar.ts` and `booking.ts`, and for the same reason: this is the half
 * that is easy to get subtly wrong, so it has to be checkable outside React
 * and outside a phone. Nothing here imports `expo-notifications`; scheduling
 * them is `src/lib/notifications.ts`, and the split is what lets the decision
 * "does this trip get a reminder, and what does it say" be tested with
 * `npx tsx` against a made-up trip.
 *
 * ## Why these two and nothing else
 *
 * The app computes the most stressful date in Walt Disney World planning —
 * the sixty-day mark, in `booking.ts` — and until now **could not tell
 * anybody it had arrived.** `BOOKING_OPENS_AT` is 6:00am ET, and a premium
 * feature whose value is knowing a time you have to be awake for is worth
 * nothing if the only way to learn it is to open the app at 5:45am on the
 * off chance. That is the gap these exist to close.
 *
 * So: one reminder the EVENING BEFORE booking day, and one the morning
 * before a trip starts. Both are a nudge to go and look at a screen that
 * already exists, which is deliberately all a notification should be.
 *
 * ## The evening before, not 6am, and that is a decision rather than a dodge
 *
 * `BOOKING_OPENS_AT` is printed and never computed against, because **this
 * app does not model Eastern time and has no business pretending to** — a
 * user in California, or in London, has a different wall clock and the
 * window still opens at 6am in Florida. A notification fires at a LOCAL
 * time, so a 6am alarm would be an hour late for a Pacific user and five
 * hours early for a British one.
 *
 * The evening before is the right thing anyway, because the action it asks
 * for is *set an alarm*. That is what `booking.ts` already says the user has
 * to do, and a reminder at 6:02am telling somebody the thing they needed to
 * be awake for has started is worse than no reminder at all.
 */

/** Local hour the booking-eve reminder fires. Evening, so it lands after
 *  work and before bed — the window in which somebody can actually set an
 *  alarm for the morning. */
export const BOOKING_EVE_HOUR = 19;

/** Local hour the trip-eve reminder fires. Morning, because the thing it is
 *  for — pack, check in, re-read the plan — takes a day, not an evening. */
export const TRIP_EVE_HOUR = 9;

/**
 * A ceiling on how many we hand to the system at once.
 *
 * iOS keeps a limited number of pending local notifications per app and
 * silently drops the rest, so an unbounded list is a list whose tail does
 * not exist. Premium allows unlimited trips, and somebody with a standing
 * habit of planning years out could hold dozens — two reminders each. The
 * cap is applied soonest-first, so the ones dropped are the furthest away
 * and will be rescheduled long before they matter: every reconcile re-reads
 * the whole trip list, and one runs on every foreground.
 */
export const MAX_REMINDERS = 32;

export type ReminderKind =
  /** The evening before this trip's dining reservations open. */
  | 'booking'
  /** The morning before the trip itself starts. */
  | 'trip-eve';

export type Reminder = {
  /**
   * Deterministic, and that is what makes rescheduling idempotent: the same
   * trip always produces the same identifier, so reconciling is a set
   * comparison rather than a diff nobody can compute. The `mt-` prefix is
   * how `notifications.ts` tells its own pending notifications from anything
   * else's without cancelling by hand.
   */
  id: string;
  kind: ReminderKind;
  tripId: string;
  /** The LOCAL calendar day it fires on, YYYY-MM-DD. */
  on: string;
  /** The local hour it fires at. Minute is always zero. */
  hour: number;
  title: string;
  body: string;
};

export const REMINDER_PREFIX = 'mt-';

function reminderId(kind: ReminderKind, tripId: string): string {
  return `${REMINDER_PREFIX}${kind}-${tripId}`;
}

/**
 * What the booking reminder says, which depends on which of Disney's two
 * rules the trip falls under.
 *
 * A resort guest books the whole stay in one sitting and has exactly one
 * morning to be awake for. Everybody else books one day at a time, so their
 * first morning is the first of several — and saying so is the difference
 * between a reminder that is true and one that quietly implies they are
 * finished after the first go. `stayKind` is the one place that rule is
 * decided; this only phrases it.
 */
function bookingBody(kind: StayKind, toBook: number): string {
  const list =
    toBook > 0
      ? ` ${toBook} ${toBook === 1 ? 'place is' : 'places are'} on your list.`
      : '';

  if (kind === 'disney-resort') {
    return `Set an alarm — the whole stay opens at ${BOOKING_OPENS_AT}.${list}`;
  }
  return `Set an alarm — ${BOOKING_OPENS_AT}, then a new day opens each morning after.${list}`;
}

export type ReminderInput = {
  trips: Trip[];
  plans: TripPlan[];
  /** Ownership by resort id, for `stayKind`. A resort missing from the map
   *  resolves to `other`, which is `stayKind`'s own documented and
   *  deliberately conservative default. */
  ownershipById: Map<string, string>;
};

/**
 * Every reminder these trips are owed, soonest first.
 *
 * Emits anything falling on `today` or later and leaves "is 7pm today
 * already past?" to the caller, which is the only part that needs a clock.
 * A reminder for a date in the past is not an error here, it is simply
 * absent — so a trip whose booking day has been and gone yields nothing, and
 * no caller has to special-case it.
 */
export function plannedReminders(input: ReminderInput, today: string): Reminder[] {
  const { trips, plans, ownershipById } = input;
  const out: Reminder[] = [];

  for (const trip of trips) {
    // A finished trip is a record, not a plan. Nothing about it is coming.
    if (trip.end_date < today) continue;

    const ownership = trip.resort_id ? ownershipById.get(trip.resort_id) : undefined;
    const kind = stayKind(trip, ownership ? { ownership } : undefined);
    const window = bookingWindow(trip, today, kind);

    /**
     * One booking reminder per trip, on the eve of the FIRST morning.
     *
     * A rolling stay technically has a new window every morning for the
     * length of the trip, and scheduling all of them would be up to ten
     * notifications about one trip — which is the definition of spam, and
     * would bury the one that matters. The copy carries the fact instead.
     */
    const bookingEve = shiftISO(window.opensOn, -1);
    if (bookingEve >= today) {
      const toBook = plans.filter((p) => p.trip_id === trip.id && !p.booked).length;
      out.push({
        id: reminderId('booking', trip.id),
        kind: 'booking',
        tripId: trip.id,
        on: bookingEve,
        hour: BOOKING_EVE_HOUR,
        title: `Booking day for ${trip.name} is tomorrow`,
        body: bookingBody(kind, toBook),
      });
    }

    const tripEve = shiftISO(trip.start_date, -1);
    if (tripEve >= today) {
      out.push({
        id: reminderId('trip-eve', trip.id),
        kind: 'trip-eve',
        tripId: trip.id,
        on: tripEve,
        hour: TRIP_EVE_HOUR,
        title: `${trip.name} starts tomorrow`,
        body: 'One more sleep. Check your plan for the first day.',
      });
    }
  }

  out.sort((a, b) => (a.on === b.on ? a.hour - b.hour : a.on < b.on ? -1 : 1));
  return out.slice(0, MAX_REMINDERS);
}

/**
 * The local instant a reminder fires.
 *
 * **Built with the LOCAL `Date` constructor, not `Date.UTC`**, which is the
 * one deliberate exception to the rule in `calendar.ts` — and it is the same
 * exception `todayISO()` takes. Everything else in this app treats a date as
 * a date, where a UTC instant is correct and local parsing is the bug. This
 * is the opposite: 7pm means 7pm where the phone is, and converting it
 * through UTC would fire it at 7pm Greenwich for a user in Florida.
 */
export function reminderDate(reminder: Reminder): Date {
  const [year, month, day] = reminder.on.split('-').map(Number);
  return new Date(year, month - 1, day, reminder.hour, 0, 0, 0);
}
