import type { CatalogVenue } from '@/lib/catalog-db';
import type { Stay, Visit } from '@/lib/local-db';
import { nightsBetween } from '@/lib/calendar';

/**
 * What a trip came to, once it is over.
 *
 * **The app marks the start of a trip and not the end of one.** There is a
 * countdown, a day planner and a booking list, and then the last day passes
 * and the trip card says "Complete" — at the exact moment somebody is on a
 * plane home with four hundred photos and something to say. That moment is
 * also the one time in the year people post about Disney, and the share card
 * is this app's only organic acquisition channel, so the end of a trip is
 * worth more than the word "Complete".
 *
 * **Free, permanently, and that follows from the above rather than from
 * generosity.** `share.tsx` already records the reasoning: a card behind the
 * paywall is only ever posted by people who already paid, which is the one
 * place a gate costs more than it earns. The recap is the same card at the
 * better moment, so it gets the same answer. The two premium features shipped
 * alongside it — suggestions and booking day — both sell planning, which is
 * depth and convenience; a keepsake is neither.
 *
 * Pure, string-in, and every input handed in. `parkIds` is a parameter rather
 * than an import of `PARKS` from `use-passport` for the usual reason: that is
 * a hooks module, importing it drags React Native in, and this has to stay
 * runnable headlessly.
 */

export type Recap = {
  nights: number;
  /** Visits logged inside the trip's dates. */
  meals: number;
  /** Venue ids eaten at, earliest first, each once. */
  venueIds: string[];
  /** The ones eaten at for the FIRST time on this trip. */
  firsts: string[];
  /** Distinct catalog areas eaten in. */
  areas: number;
  /** Distinct theme parks eaten in. */
  parks: number;
  /** Resort ids slept at. */
  resorts: string[];
  /** Steps across the trip, or 0 when unknown. */
  steps: number;
  /** The best-rated meal of the trip, or null when nothing was rated. */
  best: { venueId: string; rating: number; on: string } | null;
};

/**
 * A visit only counts toward a trip when its date is real.
 *
 * Onboarding backfills carry TODAY as a placeholder with `date_exact = 0` —
 * "I have eaten here, I could not tell you when". Somebody who onboards
 * during a trip would otherwise have every place they have ever eaten folded
 * into that trip's recap, and a recap that claims forty meals in a week is
 * not a keepsake, it is a bug people screenshot.
 */
function counts(v: Visit, start: string, end: string): boolean {
  return v.date_exact === 1 && v.visited_on >= start && v.visited_on <= end;
}

export function recapFor(input: {
  trip: {
    start_date: string;
    end_date: string;
    resort_id: string | null;
    resort_id_2: string | null;
  };
  /** Every visit, not just this trip's — "first time" needs the whole log. */
  visits: Visit[];
  stays: Stay[];
  venueById: Map<string, CatalogVenue>;
  /** Area ids that are theme parks. `PARKS` from `use-passport`. */
  parkIds: string[];
  /** From `useSteps().totalBetween`. Zero when the sensor never answered. */
  steps: number;
}): Recap {
  const { trip } = input;
  const start = trip.start_date;
  const end = trip.end_date;

  /**
   * The earliest REAL date each venue was ever eaten at.
   *
   * Built over the whole log, which is what makes "first time" mean first
   * time rather than first time on this trip. Placeholder-dated rows are
   * skipped on both sides of the comparison, so a backfill can neither claim
   * a first nor steal one from the trip that actually earned it.
   */
  const firstEver = new Map<string, string>();
  for (const v of input.visits) {
    if (v.date_exact !== 1) continue;
    const held = firstEver.get(v.venue_id);
    if (!held || v.visited_on < held) firstEver.set(v.venue_id, v.visited_on);
  }

  const inTrip = input.visits
    .filter((v) => counts(v, start, end))
    .sort((a, b) => a.visited_on.localeCompare(b.visited_on));

  const venueIds: string[] = [];
  const seen = new Set<string>();
  const areas = new Set<string>();
  const parks = new Set<string>();
  const parkSet = new Set(input.parkIds);
  let best: Recap['best'] = null;

  for (const v of inTrip) {
    if (!seen.has(v.venue_id)) {
      seen.add(v.venue_id);
      venueIds.push(v.venue_id);
    }
    const venue = input.venueById.get(v.venue_id);
    if (venue) {
      areas.add(venue.area_id);
      if (parkSet.has(venue.area_id)) parks.add(venue.area_id);
    }
    // Ties go to the later meal, because `inTrip` is in date order and this
    // takes a strictly-greater rating — so the last five of the trip wins,
    // which is the one somebody remembers.
    if (v.rating != null && (!best || v.rating > best.rating)) {
      best = { venueId: v.venue_id, rating: v.rating, on: v.visited_on };
    }
  }

  const firsts = venueIds.filter((id) => {
    const at = firstEver.get(id);
    return !!at && at >= start && at <= end;
  });

  /**
   * Logged stays win; the trip's own resorts are the fallback.
   *
   * A stay is the recorded fact and is what the passport counts, but plenty
   * of people fill in the trip's resort and never log the stay separately —
   * and a recap that says you slept nowhere, on a trip whose resort is on the
   * screen above, reads as the app having lost something.
   */
  const slept = input.stays
    .filter((s) => s.check_in <= end && (s.check_out ?? s.check_in) >= start)
    .map((s) => s.resort_id);
  const planned = [trip.resort_id, trip.resort_id_2].filter(
    (id): id is string => !!id,
  );
  const resorts = Array.from(new Set(slept.length ? slept : planned));

  return {
    nights: nightsBetween(start, end),
    meals: inTrip.length,
    venueIds,
    firsts,
    areas: areas.size,
    parks: parks.size,
    resorts,
    steps: input.steps,
    best,
  };
}

export type RecapFigure = { id: string; label: string; value: string };

/**
 * The four figures on the card, chosen rather than configurable.
 *
 * The lifetime share card lets people pick their three, because which number
 * they are proud of is not something a component can know. A recap is not the
 * same object: it describes one week, nobody has a favourite statistic about
 * a week they have just had, and a chooser would be a decision imposed
 * between the trip ending and the thing being posted. So the order is fixed
 * and the only variation is dropping what did not happen.
 *
 * Meals and nights always appear — every trip has both, and a card that
 * sometimes has two figures and sometimes four would not hold its layout.
 * Everything after them is dropped at zero: no steps means the pedometer was
 * never granted or this is a different phone (`step_days` is local-only on
 * purpose), and a zero where a number belongs reads as a failure rather than
 * an absence.
 */
export const MAX_RECAP_FIGURES = 4;

export function recapFigures(recap: Recap): RecapFigure[] {
  const all: (RecapFigure | null)[] = [
    { id: 'meals', label: 'MEALS', value: `${recap.meals}` },
    {
      id: 'nights',
      label: recap.nights === 1 ? 'NIGHT' : 'NIGHTS',
      value: `${recap.nights}`,
    },
    recap.firsts.length
      ? { id: 'firsts', label: 'FIRST TIMES', value: `${recap.firsts.length}` }
      : null,
    recap.parks ? { id: 'parks', label: 'PARKS', value: `${recap.parks}` } : null,
    recap.steps
      ? { id: 'steps', label: 'STEPS', value: shortCount(recap.steps) }
      : null,
    recap.areas ? { id: 'areas', label: 'AREAS', value: `${recap.areas}` } : null,
  ];
  return all
    .filter((f): f is RecapFigure => f !== null)
    .slice(0, MAX_RECAP_FIGURES);
}

/**
 * `128400` -> `128k`.
 *
 * A trip's step count is six digits and the figure boxes are a quarter of a
 * square card. "128,400" at that size either shrinks until it is unreadable
 * or wraps, and the precise number is not what anybody is showing off.
 *
 * **Steps and not miles, deliberately.** Distance would have to come from
 * CMPedometer's stride estimate, which is guessed from height and wrong by a
 * wide margin for most people — see the Steps section of `AGENTS.md`. A step
 * count is a number somebody can trust; "41.2 miles" on an image they have
 * posted publicly invites an argument the app cannot win.
 */
export function shortCount(n: number): string {
  if (n < 10_000) return n.toLocaleString('en-US');
  return `${Math.round(n / 1000)}k`;
}
