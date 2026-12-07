import type { Visit } from '@/lib/local-db';

/**
 * What a set of meals cost.
 *
 * Disney dining is expensive and a trip total is a number people genuinely
 * want and cannot easily get: the charges land on a room folio in a hundred
 * lines, or across three cards, and by the time anybody adds them up the trip
 * is a fortnight gone. One field per visit answers it, and the field is where
 * the person already is — on the screen where they rate the meal.
 *
 * **Entering it is free, permanently.** It is data entry, which this app never
 * paywalls, and it is also the only way the number can exist at all: nothing
 * can derive what somebody paid. The readouts are free too, which follows —
 * charging to see the sum of figures you typed in yourself would be the worst
 * version of a paywall.
 *
 * Pure, `lib/`, headlessly testable. Only the `Visit` TYPE comes from
 * `local-db`, so nothing here imports the database.
 */

export type SpendSummary = {
  /** Total of the figures that exist, in cents. */
  cents: number;
  /** How many visits carried a figure. */
  counted: number;
  /**
   * Visits in scope with NO figure.
   *
   * Surfaced rather than hidden, because the difference between "$412" and
   * "$412, and four meals you did not record" is the difference between a
   * total and a floor. A total that quietly omits half the trip is worse than
   * no total — somebody will compare it against their statement and conclude
   * the app cannot add up.
   */
  missing: number;
  /** Mean cost of the meals that carried a figure, or null when none did. */
  perMeal: number | null;
};

const EMPTY: SpendSummary = { cents: 0, counted: 0, missing: 0, perMeal: null };

/**
 * Takes the narrowest possible shape, so the trip screen, the recap, the
 * journal's month groups and the lifetime figure all run the same arithmetic
 * instead of each writing their own loop over a slightly different filter.
 */
export function summariseSpend(rows: { spend_cents: number | null }[]): SpendSummary {
  let cents = 0;
  let counted = 0;
  let missing = 0;
  for (const row of rows) {
    if (row.spend_cents == null) {
      missing += 1;
      continue;
    }
    cents += row.spend_cents;
    counted += 1;
  }
  if (!counted && !missing) return EMPTY;
  return {
    cents,
    counted,
    missing,
    perMeal: counted ? Math.round(cents / counted) : null,
  };
}

/**
 * The meals of one trip, by date.
 *
 * `date_exact` is required for the same reason `recap.ts` requires it: an
 * onboarding backfill carries TODAY as a placeholder, so somebody who onboards
 * mid-trip would otherwise have every meal they have ever logged counted
 * against that week. A placeholder date cannot be used to decide whether
 * something happened inside a date range, because it is not a claim about
 * when anything happened.
 *
 * Zero-padded ISO dates compare correctly with `<=`, so nothing parses.
 */
export function spendWithin(visits: Visit[], start: string, end: string): SpendSummary {
  return summariseSpend(
    visits.filter(
      (v) => v.date_exact === 1 && v.visited_on >= start && v.visited_on <= end,
    ),
  );
}

/**
 * Everything ever logged, dates irrelevant.
 *
 * Deliberately NOT filtered on `date_exact`, which is the opposite of
 * `spendWithin` and is correct in both places. A backfilled visit has no
 * usable date and so cannot be placed in a trip — but if somebody went back
 * and filled in what it cost, that figure is a real fact about real money and
 * belongs in a lifetime total. The date being unknown says nothing about the
 * amount.
 */
export function spendEver(visits: Visit[]): SpendSummary {
  return summariseSpend(visits);
}

/**
 * The sentence under a total.
 *
 * One string rather than three call sites assembling the same clauses, since
 * the trip screen, the recap and the journal all have to say the same thing
 * about the same caveat. Returns null when there is nothing to qualify.
 */
export function spendCaveat(s: SpendSummary): string | null {
  if (!s.counted) return null;
  const meals = `${s.counted} ${s.counted === 1 ? 'meal' : 'meals'}`;
  if (!s.missing) return `across ${meals}`;
  return `across ${meals} · ${s.missing} without a figure`;
}
