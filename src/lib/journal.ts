import { MONTH_LABELS, nightsBetween, parseISO } from '@/lib/calendar';
import { jsonList, type Stay, type Visit } from '@/lib/local-db';
import { summariseSpend, type SpendSummary } from '@/lib/spend';

/**
 * The diary.
 *
 * The app reads the same log three ways and until now it only had two of
 * them. The Passport is the log as STAMPS — what you have covered, as a
 * keepsake. Stats is the log as NUMBERS — how much of the property you have
 * eaten your way through. Neither answers "what did we actually do", which is
 * the question somebody has when they want to look back rather than plan
 * forward, and it is the reading that feels like a scrapbook.
 *
 * So: everything logged, newest first, with the photos and the ratings and
 * what it cost, grouped by month.
 *
 * ## Months, not trips
 *
 * Grouping by trip was the first instinct and it is wrong twice over. Plenty
 * of logged meals belong to no trip at all — anything logged before trips
 * existed, anything from a visit somebody never planned in the app, and every
 * onboarding backfill — so a trip-grouped diary needs an "everything else"
 * bucket that would hold most of the early entries. And a trip is not a
 * reading of the log, it is a row in another table: group by it and the diary
 * silently rewrites itself when somebody edits a trip's dates.
 *
 * A month is a property of the entry itself. The trip NAME still appears on
 * the entries that fall inside one, which is the useful half of the idea
 * without making the structure depend on it.
 *
 * ## Undated entries get their own bucket at the bottom
 *
 * Onboarding writes today's date with `date_exact = 0` as a sort key — "I
 * have eaten here, I could not tell you when". In a chronological view that
 * is twenty-odd rows claiming to be the most recent thing that happened, on
 * top of a real meal from last week. They go in a trailing group that says
 * what they are, which is also a quiet invitation to fix them: every one of
 * them is editable, and editing the date is exactly how a placeholder stops
 * being one.
 *
 * Pure, `lib/`, headlessly testable. Only TYPES come from `local-db` plus
 * `jsonList`, which parses a stored JSON column and touches no database.
 */

export type JournalVisit = {
  kind: 'visit';
  id: string;
  /** YYYY-MM-DD. A placeholder when `dateKnown` is false. */
  date: string;
  dateKnown: boolean;
  venueId: string;
  rating: number | null;
  wouldReturn: boolean | null;
  spendCents: number | null;
  dishes: string[];
  photos: string[];
  note: string | null;
  /** The trip this date falls inside, if any. */
  tripName: string | null;
  loggedAt: string;
};

export type JournalStay = {
  kind: 'stay';
  id: string;
  /** Check-in. A stay is filed under the day it started. */
  date: string;
  dateKnown: true;
  resortId: string;
  checkOut: string | null;
  nights: number;
  rating: number | null;
  roomType: string | null;
  note: string | null;
  tripName: string | null;
  loggedAt: string;
};

export type JournalEntry = JournalVisit | JournalStay;

export type JournalMonth = {
  /** `2026-11`. */
  key: string;
  /** `November 2026`. */
  label: string;
  entries: JournalEntry[];
  spend: SpendSummary;
  meals: number;
  nights: number;
};

export type Journal = {
  months: JournalMonth[];
  /** Backfilled visits with no real date. Most recently logged first. */
  undated: JournalVisit[];
  /** Every visit ever, dates irrelevant — see `spendEver`. */
  spend: SpendSummary;
  meals: number;
  nights: number;
  /** The earliest dated entry, or null when there are none. */
  since: string | null;
};

type TripSpan = { id: string; name: string; start_date: string; end_date: string };

/** `2026-11` -> `November 2026`. */
export function monthLabelOf(key: string): string {
  const [year, month] = key.split('-');
  const index = Number(month) - 1;
  const name = MONTH_LABELS[index];
  return name ? `${name} ${year}` : key;
}

/**
 * Which trip a date falls inside.
 *
 * Linear over the trips rather than indexed, because a person has a handful
 * of them and building a date index would cost more than it saves. The FIRST
 * match wins: overlapping trips are not a thing the planner can produce, and
 * if two somehow overlap, naming one beats naming neither.
 */
function tripOn(trips: TripSpan[], date: string): string | null {
  for (const t of trips) {
    if (date >= t.start_date && date <= t.end_date) return t.name;
  }
  return null;
}

/**
 * Newest day first, and within a day the order it happened in.
 *
 * The two halves point opposite ways on purpose. Reading a diary means
 * starting with the most recent day, so days descend. Inside one day the
 * entries ascend, because a check-in opens the day and then the meals follow
 * — and `trip_plans` already established the rule this inherits: there is no
 * time on a meal, so the order it was added in is the only honest order
 * available. Reversing within the day would put dinner above breakfast and
 * claim an order the data cannot support.
 *
 * A stay sorts before the meals of its own check-in day, which is almost
 * always true and is the only arrangement that reads as a day.
 */
function byDayThenSequence(a: JournalEntry, b: JournalEntry): number {
  if (a.date !== b.date) return b.date.localeCompare(a.date);
  if (a.kind !== b.kind) return a.kind === 'stay' ? -1 : 1;
  const logged = a.loggedAt.localeCompare(b.loggedAt);
  return logged !== 0 ? logged : a.id.localeCompare(b.id);
}

export function buildJournal(input: {
  visits: Visit[];
  stays: Stay[];
  trips?: TripSpan[];
}): Journal {
  const trips = input.trips ?? [];

  const dated: JournalEntry[] = [];
  const undated: JournalVisit[] = [];

  for (const v of input.visits) {
    const entry: JournalVisit = {
      kind: 'visit',
      id: v.id,
      date: v.visited_on,
      dateKnown: v.date_exact === 1,
      venueId: v.venue_id,
      rating: v.rating,
      wouldReturn: v.would_return == null ? null : v.would_return === 1,
      spendCents: v.spend_cents,
      dishes: jsonList(v.dishes),
      photos: jsonList(v.photos),
      note: v.note,
      // A placeholder date must not pick up a trip name. The whole reason it
      // is a placeholder is that nobody knows when it happened, and "on your
      // April 2027 trip" would be a claim the row cannot support.
      tripName: v.date_exact === 1 ? tripOn(trips, v.visited_on) : null,
      loggedAt: v.created_at,
    };
    if (entry.dateKnown) dated.push(entry);
    else undated.push(entry);
  }

  for (const s of input.stays) {
    dated.push({
      kind: 'stay',
      id: s.id,
      date: s.check_in,
      dateKnown: true,
      resortId: s.resort_id,
      checkOut: s.check_out,
      nights: s.check_out ? nightsBetween(s.check_in, s.check_out) : 0,
      rating: s.rating,
      roomType: s.room_type,
      note: s.note,
      tripName: tripOn(trips, s.check_in),
      loggedAt: s.created_at,
    });
  }

  dated.sort(byDayThenSequence);
  undated.sort((a, b) => b.loggedAt.localeCompare(a.loggedAt) || a.id.localeCompare(b.id));

  /**
   * Grouped by walking the sorted list rather than by bucketing into a map
   * and sorting the keys. The list is already in the order the months have to
   * come out in, so a month boundary is just "the key changed" — and a map
   * would need its keys sorted back into the same order anyway.
   */
  const months: JournalMonth[] = [];
  for (const entry of dated) {
    const key = entry.date.slice(0, 7);
    let month = months[months.length - 1];
    if (!month || month.key !== key) {
      month = { key, label: monthLabelOf(key), entries: [], spend: summariseSpend([]), meals: 0, nights: 0 };
      months.push(month);
    }
    month.entries.push(entry);
    if (entry.kind === 'visit') month.meals += 1;
    else month.nights += entry.nights;
  }

  for (const month of months) {
    month.spend = summariseSpend(
      month.entries
        .filter((e): e is JournalVisit => e.kind === 'visit')
        .map((e) => ({ spend_cents: e.spendCents })),
    );
  }

  const nights = input.stays.reduce(
    (sum, s) => sum + (s.check_out ? nightsBetween(s.check_in, s.check_out) : 0),
    0,
  );
  const last = months[months.length - 1];
  const since = last ? last.entries[last.entries.length - 1].date : null;

  return {
    months,
    undated,
    spend: summariseSpend(input.visits),
    meals: input.visits.length,
    nights,
    since,
  };
}

/**
 * `2026-11-02` -> `{ day: '2', weekday: 'Sun' }`, for the diary's left gutter.
 *
 * The month is already the group heading, so repeating it on every row would
 * be the third time the same word appeared on one screen. The day number and
 * the weekday are what a diary's margin carries, and the weekday is the half
 * people actually orient by — "that was the Saturday" is how a holiday is
 * remembered.
 *
 * `Date.UTC`, like everything else in this codebase that does date
 * arithmetic: `new Date('2026-11-02')` is midnight UTC rendered in local
 * time, so west of Greenwich every weekday would be the one before.
 */
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function gutterFor(iso: string): { day: string; weekday: string } {
  const p = parseISO(iso);
  if (!p) return { day: '', weekday: '' };
  const weekday = WEEKDAYS[new Date(Date.UTC(p.year, p.month, p.day)).getUTCDay()];
  return { day: String(p.day), weekday };
}
