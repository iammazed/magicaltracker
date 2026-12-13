import * as Notifications from 'expo-notifications';

import { REMINDER_PREFIX, reminderDate, type Reminder } from '@/lib/reminders';

/**
 * The only file that imports `expo-notifications`.
 *
 * Same rule as `supabase.ts`, `purchases.ts` and `use-catalog.tsx`: one
 * importer, so the rest of the app asks "remind me about this trip" and
 * never knows who answers. It is what let the day-planner comments two years
 * of decisions ago say a structured day "could drive a notification" without
 * anything having to be rewritten when one finally did.
 *
 * ## Everything here fails soft, and that is not defensiveness for its own sake
 *
 * **This is a NATIVE module, and adding it moved the runtime fingerprint.**
 * So every binary already in TestFlight is a binary in which these calls
 * cannot work — see the EAS Update section in AGENTS.md, which is not a
 * theoretical warning in this repo. Expo Go is the same story for anything
 * the SDK does not bundle. A reminder that cannot be scheduled is a feature
 * somebody does not have; a reminder that throws on a cold start is a black
 * screen before the first render, which is the bug the catalog DDL already
 * paid for once.
 *
 * So each call resolves to a value meaning "no" rather than rejecting, and
 * `available` is the one thing callers branch on. Nothing in the UI is
 * allowed to assume a notification was scheduled.
 *
 * ## Local only. There is no push here and there is no server
 *
 * Every notification this app sends is scheduled on the device from data
 * already on the device. No token is registered, no push credential exists,
 * nothing is sent to Apple, and `enableBackgroundRemoteNotifications` stays
 * off. That is worth stating plainly because the alternative — a server that
 * knows everybody's trip dates and pushes to them — is a different privacy
 * posture, a different App Privacy questionnaire answer, and a different
 * thing to disclose. A trip log does not need it.
 */

/**
 * How an arriving reminder is presented while the app is OPEN.
 *
 * Without a handler the documented default is not to show the notification
 * at all, so a user looking at the app at 7pm on booking eve would get
 * nothing — which reads as the reminder having failed. Banner and list, no
 * sound and no badge: the app is already in front of them, so a noise would
 * be startling and a badge would be a count on an icon they are looking at.
 *
 * Called once from the provider rather than at module scope, so importing
 * this file has no side effect.
 */
export function installHandler() {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });
  } catch {
    // An older binary without the native module. Nothing to present.
  }
}

export type PermissionState = 'granted' | 'denied' | 'undetermined' | 'unavailable';

/**
 * Read the permission without asking for it.
 *
 * **`ios.status` is the field to trust, not the root `status`.** Provisional
 * authorization — iOS's quiet delivery, which this app never requests — is
 * reported as granted-ish there and not at the top level, and the documented
 * recipe checks both. Treating provisional as denied would hide the settings
 * row from somebody whose reminders are in fact arriving.
 */
export async function getPermission(): Promise<PermissionState> {
  try {
    const settings = await Notifications.getPermissionsAsync();
    if (
      settings.granted ||
      settings.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
    ) {
      return 'granted';
    }
    return settings.canAskAgain ? 'undetermined' : 'denied';
  } catch {
    return 'unavailable';
  }
}

/**
 * Ask, once, at the moment the user turns reminders on.
 *
 * **Never at launch.** iOS shows this prompt once and a denial is effectively
 * permanent — `canAskAgain` goes false and the only route back is the
 * Settings app. An app that asks before it has said what for gets denied by
 * people who would have said yes later, and then cannot ask again. So the
 * switch in Settings is the trigger: the user has read the row, and the
 * prompt arrives as the answer to something they just did.
 *
 * This is the same shape as the motion permission in `use-steps`, and the
 * denied state is handled the same way: it is final, so the UI names the
 * Settings path instead of offering a button that would do nothing.
 */
export async function requestPermission(): Promise<PermissionState> {
  try {
    const settings = await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowBadge: false, allowSound: true },
    });
    if (
      settings.granted ||
      settings.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
    ) {
      return 'granted';
    }
    return settings.canAskAgain ? 'undetermined' : 'denied';
  } catch {
    return 'unavailable';
  }
}

/** Our own pending notifications, by identifier. */
async function ours(): Promise<string[]> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  return scheduled
    .map((n) => n.identifier)
    .filter((id) => id.startsWith(REMINDER_PREFIX));
}

/**
 * Cancel everything this app scheduled, and nothing else.
 *
 * **Not `cancelAllScheduledNotificationsAsync`**, which would also take out
 * anything scheduled by another part of the app or by a library — true today
 * and the sort of thing that stops being true quietly. Filtering on the
 * `mt-` prefix costs one extra call and cannot develop that bug.
 */
export async function cancelReminders(): Promise<void> {
  try {
    for (const id of await ours()) {
      await Notifications.cancelScheduledNotificationAsync(id);
    }
  } catch {
    // Nothing scheduled, or no native module to ask.
  }
}

export type SyncOutcome = { scheduled: number; cancelled: number };

/**
 * Make the system's pending set match `reminders` exactly.
 *
 * Reconciliation rather than incremental updates, because the inputs change
 * for reasons this module cannot see — a trip's dates move, a resort is
 * chosen and the booking rule changes underneath it, a plan is booked and
 * the body's count is stale, a sync pulls in trips made on another phone.
 * Tracking those individually means a cache that has to be right; recomputing
 * the whole set from the trips table and overwriting is a few native calls
 * and cannot drift.
 *
 * **A reminder whose moment has passed is dropped, not scheduled.**
 * `plannedReminders` is pure and emits anything from today onward, which
 * leaves exactly one question needing a clock — is 7pm today already behind
 * us — and this is where it is answered. Scheduling a past date is how an
 * app delivers a notification the instant it launches.
 */
export async function syncReminders(reminders: Reminder[]): Promise<SyncOutcome> {
  try {
    const now = Date.now();
    const due = reminders.filter((r) => reminderDate(r).getTime() > now);
    const wanted = new Map(due.map((r) => [r.id, r]));
    const pending = await ours();

    let cancelled = 0;
    for (const id of pending) {
      if (!wanted.has(id)) {
        await Notifications.cancelScheduledNotificationAsync(id);
        cancelled += 1;
      }
    }

    /**
     * Re-scheduling an identifier that is already pending replaces it, so
     * every wanted reminder is written rather than only the new ones. That
     * is deliberate: the identifier is stable but the BODY is not — "3
     * places are on your list" has to become "1 place is on your list" when
     * two get booked, and a reminder that is already pending is exactly the
     * one carrying the stale sentence.
     */
    let scheduled = 0;
    for (const r of due) {
      await Notifications.scheduleNotificationAsync({
        identifier: r.id,
        content: { title: r.title, body: r.body, sound: true },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: reminderDate(r),
        },
      });
      scheduled += 1;
    }

    return { scheduled, cancelled };
  } catch {
    return { scheduled: 0, cancelled: 0 };
  }
}
