/**
 * Money, in integer cents.
 *
 * ## Cents, and never a float
 *
 * A spend figure is summed — a trip total, a month in the journal, a lifetime
 * figure — and floating point cannot be trusted to add up. `0.1 + 0.2` is the
 * canonical example and this is the canonical use for it: thirty meals at
 * `$x.99` is thirty chances to land a cent out, on a number somebody is going
 * to compare against their credit card statement.
 *
 * `numeric` in Postgres would be exact, and it is still the wrong choice here
 * for the reason `reservation_time` is `text` rather than `time`: **sync is a
 * straight column copy**, supabase-js hands a `numeric` back as a STRING to
 * avoid losing precision, and SQLite has no decimal type at all to receive it
 * into. The two sides would disagree about the representation of the same
 * value, which is how a row changes shape on every round trip.
 *
 * Integers agree everywhere. `integer` in Postgres, `INTEGER` in SQLite, a
 * safe JS number up to 2^53 — about ninety trillion dollars, which is enough
 * for a holiday.
 *
 * **The column is called `spend_cents`, not `spend`.** A column named `spend`
 * holding `4250` is the bug waiting to happen: one reader treats it as
 * dollars, prints "$4,250", and nothing throws.
 *
 * ## One currency, and no column for it
 *
 * Walt Disney World charges in US dollars and every catalog read in the app is
 * scoped to `ACTIVE_DESTINATION`, so there is exactly one currency in play.
 * Adding a currency column now would be a field on every row that can only
 * ever hold `USD`, and it would not be enough on its own anyway: a trip
 * recorded in two currencies needs a rate, dated, per trip, before a total
 * means anything. That is a feature, not a column, and it arrives with
 * Disneyland Paris or not at all.
 *
 * Pure and in `lib/`, like `calendar.ts` and `clock.ts`: no React, no React
 * Native, runnable headlessly.
 */

/** The most anybody can enter for one meal: $9,999.99. */
export const MAX_SPEND_CENTS = 999_999;

/**
 * `'42.50'` -> `4250`. Null when there is no number in it at all.
 *
 * Tolerant on input because the field it backs is a text field. A dollar
 * sign, thousands separators and trailing whitespace are all things people
 * type, and refusing them would mean an error message where a shrug will do.
 *
 * More than two decimal places ROUNDS rather than truncating — `12.005`
 * becomes `$12.01` — because the only way to type a third decimal is to have
 * meant something, and rounding down loses it silently.
 *
 * **A string with no DIGIT in it is null, not zero.** `'.'` and `'$'` survive
 * the "is there anything here" check and parse to `0`, and zero is a claim:
 * it says the meal was free. "I did not record what this cost" has to stay
 * distinguishable from "this cost nothing", or the two fold together the
 * first time anybody averages the column.
 *
 * A minus sign is stripped by the character filter above, so `'-20'` reads as
 * `$20` — which is the friendlier answer for a field somebody is typing into,
 * and the only way a minus can arrive is a paste. The `< 0` guard below is
 * therefore unreachable today and stays as the correct behaviour if that
 * filter ever loosens: this column cannot express a refund.
 */
export function parseMoney(text: string): number | null {
  const cleaned = text.replace(/[^0-9.]/g, '');
  if (!/[0-9]/.test(cleaned)) return null;
  // A second dot is a typo, not a number: keep what came before it.
  const parts = cleaned.split('.');
  const whole = parts[0] || '0';
  const frac = parts.length > 1 ? parts[1] : '';
  const dollars = Number(`${whole}.${frac || '0'}`);
  if (!Number.isFinite(dollars) || dollars < 0) return null;
  const cents = Math.round(dollars * 100);
  return Math.min(cents, MAX_SPEND_CENTS);
}

/** `4250` -> `'42.50'`. What goes back INTO the field when editing a visit,
 *  so it has no currency symbol and no grouping — both would have to be
 *  stripped again on the next keystroke. */
export function spendInput(cents: number | null | undefined): string {
  if (cents == null) return '';
  return (cents / 100).toFixed(2);
}

/**
 * `4250` -> `'$42.50'`.
 *
 * Built by hand rather than through `Intl.NumberFormat`'s currency style.
 * Hermes resolves `toLocaleString` through the platform, which this codebase
 * already relies on for grouping, but the currency style additionally has to
 * agree about where the symbol goes and how many digits the currency has —
 * and the one thing worse than an unformatted number is a number formatted as
 * a different currency's amount.
 */
export function formatMoney(cents: number): string {
  const negative = cents < 0;
  const abs = Math.abs(Math.round(cents));
  const whole = Math.floor(abs / 100).toLocaleString('en-US');
  const frac = String(abs % 100).padStart(2, '0');
  return `${negative ? '-' : ''}$${whole}.${frac}`;
}

/**
 * `4250` -> `'$43'`, `412_300` -> `'$4,123'`.
 *
 * For a TOTAL rather than a single meal. Nobody reads the cents on a trip
 * total, and "$4,123.00" is four characters of noise in a line that has a
 * sentence to fit around it. The cents stay on an individual visit, where
 * they are the number somebody actually paid.
 */
export function formatMoneyWhole(cents: number): string {
  const negative = cents < 0;
  const abs = Math.round(Math.abs(cents) / 100);
  return `${negative ? '-' : ''}$${abs.toLocaleString('en-US')}`;
}
