import Constants from 'expo-constants';
import * as StoreReview from 'expo-store-review';
import type { SQLiteDatabase } from 'expo-sqlite';

import { daysBetween } from '@/lib/calendar';
import { getSetting, setSetting, todayISO } from '@/lib/local-db';

/**
 * Asking for a rating, at most once, and only after the app has earned it.
 *
 * **Why this exists at all.** Nothing in this app has ever asked for a
 * review, and the ratings count on an App Store listing is most of what
 * decides whether a search result gets tapped. The direct competitor sits on
 * 69 ratings and the abandoned one on 12, which is the whole bar in this
 * category — so a single well-placed prompt is the cheapest ranking work
 * available here, and the only reason it was not done is that nobody had
 * written the gates.
 *
 * The gates are the feature. `requestReview` is one call; knowing when NOT
 * to make it is the part that takes a file.
 *
 * ## Apple's rules, from the SDK's own usage notes
 *
 * - **Never from a button.** Call it after somebody finishes a signature
 *   interaction, which in this app is logging something.
 * - **Don't spam.**
 * - **Not while they are doing something time sensitive**, navigation
 *   included — so this fires after a save has landed and the sheet has
 *   closed, never mid-flow.
 * - **Ask nothing first.** No "are you enjoying MagicalTracker?" in front of
 *   it; that pre-prompt is a dark pattern and Apple says not to.
 *
 * ## What cannot be known, and is therefore not assumed
 *
 * **The app cannot tell whether the prompt was actually shown.** Apple rate
 * limits it and `requestReview()` resolves either way, so a quota that is
 * already spent is indistinguishable from a prompt the user dismissed. The
 * SDK documentation states no number for that limit, so nothing here is
 * coded against one — the record is "we asked", written whether or not
 * anything appeared, which is the conservative direction: the failure is a
 * prompt somebody never saw, not a prompt they saw twice.
 *
 * **`isAvailableAsync()` is false on iOS in TestFlight.** So this cannot be
 * verified by a tester, at all, and it is the one feature in this batch whose
 * first real run will be in production. That is a documented property of the
 * platform rather than something to work around: do not add a dev button to
 * force it, because a review prompt triggered from a button is the first
 * thing on Apple's list of what not to do.
 */

/** How many logged visits or stays before asking. */
export const REVIEW_SIGNAL_TARGET = 3;

/**
 * The soonest a second ask may follow the first.
 *
 * Longer than Apple's own window on purpose. Asking again a year later is
 * defensible when the app has changed; asking the moment a quota resets is
 * what makes people turn notifications and prompts off everywhere.
 */
export const REVIEW_COOLDOWN_DAYS = 240;

const SIGNALS_KEY = 'review_signals';
const FIRST_SIGNAL_KEY = 'review_first_signal_on';
const ASKED_ON_KEY = 'review_asked_on';
const ASKED_VERSION_KEY = 'review_asked_version';

export type ReviewState = {
  signals: number;
  /** The day the first signal was recorded, or null. */
  firstSignalOn: string | null;
  askedOn: string | null;
  askedVersion: string | null;
};

/**
 * Whether to ask, given what is known. Pure, so the gates are testable.
 *
 * The second-day rule is the one worth explaining. **Onboarding backfills
 * twenty-odd visits in one go**, so a count alone is reached in the first
 * thirty seconds by every single new user — and a review prompt half a minute
 * after install is asking somebody to rate an app they have not used. Only
 * manual logs are counted as signals (see `recordSignal`), and on top of that
 * the first signal has to be on an EARLIER calendar day than the ask. Coming
 * back a second day is the smallest honest evidence that the app was worth
 * returning to, and it is the thing a rating is actually about.
 */
export function shouldAskForReview(
  state: ReviewState,
  today: string,
  version: string,
): boolean {
  if (state.signals < REVIEW_SIGNAL_TARGET) return false;

  // Came back on a later day than the one they first logged on.
  if (!state.firstSignalOn || state.firstSignalOn >= today) return false;

  // Never twice for the same build, however long ago it was.
  if (state.askedVersion === version) return false;

  if (state.askedOn && daysBetween(state.askedOn, today) < REVIEW_COOLDOWN_DAYS) {
    return false;
  }

  return true;
}

export async function readReviewState(db: SQLiteDatabase): Promise<ReviewState> {
  const [signals, firstSignalOn, askedOn, askedVersion] = await Promise.all([
    getSetting(db, SIGNALS_KEY),
    getSetting(db, FIRST_SIGNAL_KEY),
    getSetting(db, ASKED_ON_KEY),
    getSetting(db, ASKED_VERSION_KEY),
  ]);
  return {
    signals: Number(signals ?? 0) || 0,
    firstSignalOn,
    askedOn,
    askedVersion,
  };
}

/**
 * Record one completed logging action.
 *
 * **Call this from a manual save only — never from the onboarding backfill.**
 * That is the whole reason it is a counter the app increments rather than a
 * read of `visits.length`, which would be simpler and would count the twenty
 * rows onboarding writes before the user has done anything themselves.
 */
export async function recordSignal(db: SQLiteDatabase): Promise<void> {
  const state = await readReviewState(db);
  await setSetting(db, SIGNALS_KEY, String(state.signals + 1));
  if (!state.firstSignalOn) {
    await setSetting(db, FIRST_SIGNAL_KEY, todayISO());
  }
}

/**
 * Ask, if every gate agrees. Resolves true only when the request was made.
 *
 * Fails soft throughout, like `notifications.ts`: this is a native module in
 * a binary that may not have it, and a rating prompt is the last thing in the
 * app that should be able to break a save. The caller is a fire-and-forget
 * `void` after a successful write, so a rejection here would surface as an
 * unhandled promise on a screen that did its job.
 */
export async function maybeAskForReview(
  db: SQLiteDatabase,
  version: string,
): Promise<boolean> {
  try {
    const state = await readReviewState(db);
    if (!shouldAskForReview(state, todayISO(), version)) return false;

    // Both, because they answer different questions: whether the platform
    // offers the native flow at all, and whether there is any review action
    // to take once app-config store URLs are taken into account.
    if (!(await StoreReview.isAvailableAsync())) return false;
    if (!(await StoreReview.hasAction())) return false;

    /**
     * Written BEFORE the request, not after.
     *
     * `requestReview()` can throw `ERR_STORE_REVIEW_FAILED`, and a throw
     * after a prompt has already appeared is indistinguishable from a throw
     * instead of one. Recording first means the worst case is one ask nobody
     * saw; recording after means a retry loop on every save for a user whose
     * platform rejects the call.
     */
    await setSetting(db, ASKED_ON_KEY, todayISO());
    await setSetting(db, ASKED_VERSION_KEY, version);

    await StoreReview.requestReview();
    return true;
  } catch {
    return false;
  }
}

/**
 * How long to wait after a save before the prompt may appear.
 *
 * Apple's guidance says not to ask while somebody is navigating, and
 * dismissing the log sheet IS navigating — a system modal sliding in over a
 * screen that is still sliding out is the version of this that gets
 * remembered as the app being broken. Long enough for the dismissal to
 * finish and for the saved row to land on the screen behind it, so the
 * prompt arrives over the thing it is asking about.
 */
export const REVIEW_SETTLE_MS = 1200;

/**
 * The one call site shape: record the signal, then maybe ask.
 *
 * Called as `void askAfterLogging(db)` from a save path and deliberately not
 * awaited — a rating prompt must never be able to delay or fail a write.
 * The timer outliving the screen that started it is fine and intended: it
 * touches no component state, only SQLite and the platform, so there is
 * nothing for an unmount to invalidate.
 *
 * The version comes from the manifest rather than being passed in, so a
 * caller cannot accidentally hand it a different string from the one the
 * cooldown is keyed on. The fallback matches `settings.tsx`'s own.
 */
export async function askAfterLogging(db: SQLiteDatabase): Promise<void> {
  await recordSignal(db);
  const version = Constants.expoConfig?.version ?? '1.0.0';
  await new Promise((resolve) => setTimeout(resolve, REVIEW_SETTLE_MS));
  await maybeAskForReview(db, version);
}
