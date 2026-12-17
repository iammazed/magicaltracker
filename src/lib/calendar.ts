/**
 * Date maths for the date pickers.
 *
 * Everything here is pure and string-in, string-out on `YYYY-MM-DD`, which is
 * what the database stores and what the rest of the app passes around.
 *
 * **All grid arithmetic goes through `Date.UTC`.** `new Date('2027-04-03')`
 * parses as midnight UTC and then renders in local time, so west of Greenwich
 * every date in the calendar would render as the day before. Building with
 * `Date.UTC` and reading back with `getUTC*` keeps a date a date rather than an
 * instant, which is the only thing that makes this correct everywhere.
 *
 * The one exception is "today", which must be genuinely local — someone
 * planning a trip at 11pm in Florida means today, not tomorrow in UTC. That
 * lives in `todayISO()` in `local-db.ts` and is passed in.
 */

export type YearMonth = { year: number; month: number };

/** A single cell in the month grid. */
export type DayCell = {
  iso: string;
  day: number;
  /** False for the leading and trailing days that pad the grid to whole weeks. */
  inMonth: boolean;
};

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** `Jan`…`Dec`, for the twelve-month grid in the date picker. */
export const MONTH_SHORT = MONTHS.map((m) => m.slice(0, 3));

/** Spelled out, for somewhere with room — a checklist rather than a grid. */
export const MONTH_LABELS = MONTHS;

/** Sunday-first, which is the US convention and Walt Disney World is in Florida. */
export const WEEKDAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function toISO(year: number, month: number, day: number): string {
  return `${year}-${pad(month + 1)}-${pad(day)}`;
}

export function parseISO(iso: string): { year: number; month: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]) - 1;
  const day = Number(m[3]);
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  // Rejects 2027-02-30: the UTC constructor rolls it into March, so a date
  // that survives the round trip is a date that exists.
  const date = new Date(Date.UTC(year, month, day));
  if (date.getUTCMonth() !== month || date.getUTCDate() !== day) return null;
  return { year, month, day };
}

/** Zero-padded ISO dates also compare correctly with `<` directly, which is
 *  what the grid does inline — no helper needed for that. */
export function isValidISO(iso: string): boolean {
  return parseISO(iso) !== null;
}

export function daysInMonth(year: number, month: number): number {
  // Day 0 of the next month is the last day of this one, which handles leap
  // years without a special case.
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}

export function addMonths({ year, month }: YearMonth, delta: number): YearMonth {
  const total = year * 12 + month + delta;
  return { year: Math.floor(total / 12), month: ((total % 12) + 12) % 12 };
}

/**
 * Negative when `a` is the earlier month, zero when they are the same month,
 * positive when `a` is later.
 *
 * Months do not compare as numbers — `{2026, 0}` is after `{2025, 11}` despite
 * the smaller month — so the picker asks here rather than comparing fields.
 */
export function compareMonths(a: YearMonth, b: YearMonth): number {
  return a.year === b.year ? a.month - b.month : a.year - b.year;
}

export function monthOf(iso: string): YearMonth | null {
  const parsed = parseISO(iso);
  return parsed ? { year: parsed.year, month: parsed.month } : null;
}

export function monthLabel({ year, month }: YearMonth): string {
  return `${MONTHS[month]} ${year}`;
}

/**
 * Six weeks of cells, padded with the neighbouring months.
 *
 * Always six rows, never five or four. A grid that changes height as you page
 * through months makes the calendar card resize under your thumb mid-tap.
 */
export function monthGrid({ year, month }: YearMonth): DayCell[][] {
  const firstWeekday = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const weeks: DayCell[][] = [];

  for (let week = 0; week < 6; week++) {
    const cells: DayCell[] = [];
    for (let weekday = 0; weekday < 7; weekday++) {
      // Offset from the 1st: negative values roll back into the previous
      // month, past the length rolls into the next, and Date.UTC normalises
      // both for us.
      const offset = week * 7 + weekday - firstWeekday;
      const date = new Date(Date.UTC(year, month, 1 + offset));
      cells.push({
        iso: toISO(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
        day: date.getUTCDate(),
        inMonth: date.getUTCMonth() === month && date.getUTCFullYear() === year,
      });
    }
    weeks.push(cells);
  }
  return weeks;
}

/** Nights, not days. Arriving Friday and leaving Sunday is two nights. */
/**
 * Every date from `start` to `end`, inclusive.
 *
 * `Date.UTC` throughout, like everything else that does date arithmetic here:
 * `new Date('2027-04-03')` parses as midnight UTC and renders in local time,
 * so west of Greenwich every day would come out as the one before.
 */
export function datesBetween(start: string, end: string): string[] {
  const out: string[] = [];
  const [ys, ms, ds] = start.split('-').map(Number);
  const [ye, me, de] = end.split('-').map(Number);
  let t = Date.UTC(ys, ms - 1, ds);
  const last = Date.UTC(ye, me - 1, de);
  // A guard, not an optimisation: a trip whose dates got swapped would
  // otherwise spin until the tab crashed.
  while (t <= last && out.length < 400) {
    const d = new Date(t);
    out.push(
      `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
        d.getUTCDate(),
      ).padStart(2, '0')}`,
    );
    t += 86_400_000;
  }
  return out;
}

/**
 * `iso` moved by `days`, which may be negative.
 *
 * Here rather than in `booking.ts`, which is its only caller today, because
 * this file's header is emphatic about where UTC date arithmetic lives: a
 * second implementation of "a date, plus or minus some days" is a second
 * place for the local-time slip to come back. Day arithmetic in UTC is exact
 * — no zone ever has a 23-hour UTC day — which is what makes adding 86.4
 * million milliseconds per day safe here and wrong in local time.
 */
export function shiftISO(iso: string, days: number): string {
  const p = parseISO(iso);
  if (!p) return iso;
  const d = new Date(Date.UTC(p.year, p.month, p.day) + days * 86_400_000);
  return toISO(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/**
 * Whole days from `from` to `to`. Negative once `to` is in the past.
 *
 * `daysUntil` in `use-trips.tsx` is the same sum against today, and stays
 * there because it reads the clock. This one takes both ends, which is what
 * a booking date measured from a given day needs.
 */
export function daysBetween(from: string, to: string): number {
  const a = parseISO(from);
  const b = parseISO(to);
  if (!a || !b) return 0;
  return Math.round(
    (Date.UTC(b.year, b.month, b.day) - Date.UTC(a.year, a.month, a.day)) / 86_400_000,
  );
}

/* Moved here from `use-trips.tsx` on 2026-11-06. It is pure date arithmetic
   with no state and no React in it, and living in a hooks module meant that
   importing it pulled React Native in — which is what stopped `trip-share.ts`
   from being a plain transform that can be run outside the app. */

export function nightsBetween(startISO: string, endISO: string): number {
  const a = parseISO(startISO);
  const b = parseISO(endISO);
  if (!a || !b) return 0;
  const ms =
    Date.UTC(b.year, b.month, b.day) - Date.UTC(a.year, a.month, a.day);
  return Math.round(ms / 86_400_000);
}

/**
 * `2027-04-03` -> `Apr 3, 2027`. For a date standing on its own.
 */
export function formatDate(iso: string): string {
  const p = parseISO(iso);
  if (!p) return '';
  return `${MONTHS[p.month].slice(0, 3)} ${p.day}, ${p.year}`;
}

/**
 * A trip's dates as one readable span.
 *
 * `2026-11-02 – 2026-11-06` was the previous rendering, and it reads badly
 * for a specific reason: ISO dates are full of hyphens, so a hyphen BETWEEN
 * them does not look like a separator, it looks like more date. Spelling the
 * months out removes the ambiguity entirely.
 *
 * Collapses whatever the two ends share:
 *   same month   Nov 2–6, 2026
 *   same year    Oct 30 – Nov 3, 2026
 *   neither      Dec 30, 2026 – Jan 2, 2027
 *
 * The tight en dash in the first case is deliberate — a numeric range closes
 * up, a range of two separate dates does not.
 */
export function formatRange(startISO: string, endISO: string): string {
  const a = parseISO(startISO);
  const b = parseISO(endISO);
  if (!a || !b) return '';

  const month = (m: number) => MONTHS[m].slice(0, 3);

  if (a.year === b.year && a.month === b.month) {
    return a.day === b.day
      ? `${month(a.month)} ${a.day}, ${a.year}`
      : `${month(a.month)} ${a.day}–${b.day}, ${a.year}`;
  }
  if (a.year === b.year) {
    return `${month(a.month)} ${a.day} – ${month(b.month)} ${b.day}, ${a.year}`;
  }
  return `${month(a.month)} ${a.day}, ${a.year} – ${month(b.month)} ${b.day}, ${b.year}`;
}

/** `2027-04-03` -> `Sat, Apr 3`. */
export function formatShort(iso: string): string {
  const parsed = parseISO(iso);
  if (!parsed) return '';
  const date = new Date(Date.UTC(parsed.year, parsed.month, parsed.day));
  return `${DAYS_SHORT[date.getUTCDay()]}, ${MONTHS[parsed.month].slice(0, 3)} ${parsed.day}`;
}

/**
 * The name a trip gets when nobody types one: `April 2027`, or
 * `Mar – Apr 2027` when it straddles two months.
 *
 * **Lifted here out of `TripPlanner`, because renaming needs the same rule.**
 * It was a `useMemo` inside that component, which was fine while creating a
 * trip was the only thing that named one. Clearing the name on a rename has
 * to fall back to exactly what creating it would have produced, and a second
 * copy of the month table is how the two come to disagree about a trip that
 * crosses a year.
 *
 * Pure and here rather than in a hook for `datesBetween`'s reason: this file
 * imports nothing, so it stays testable headlessly with `npx tsx`.
 *
 * Both ends are nullable because the planner's are: a half-filled form has a
 * start and no end, and neither is an error worth a cast at the call site.
 *
 * Returns `''` for a missing or unparseable start, which both callers already
 * treat as "no name yet" — the planner cannot save without dates, and
 * `renameTrip` keeps the existing name rather than storing an empty one.
 */
export function suggestedTripName(
  startISO: string | null | undefined,
  endISO?: string | null,
): string {
  const start = startISO ? parseISO(startISO) : null;
  if (!start) return '';

  const startLabel = `${MONTHS[start.month]} ${start.year}`;
  if (!endISO) return startLabel;

  const end = parseISO(endISO);
  if (!end) return startLabel;
  if (start.month === end.month && start.year === end.year) return startLabel;

  // The END year, because a trip crossing New Year is named for where it
  // finishes — `Dec – Jan 2028` rather than 2027, which would read as a trip
  // that ended before it started.
  return `${MONTHS[start.month].slice(0, 3)} – ${MONTHS[end.month].slice(0, 3)} ${end.year}`;
}
