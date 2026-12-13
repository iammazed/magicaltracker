import { useSQLiteContext } from 'expo-sqlite';
import { AppState } from 'react-native';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useResorts } from '@/hooks/use-resorts';
import { useTrips } from '@/hooks/use-trips';
import { getSetting, setSetting, todayISO } from '@/lib/local-db';
import {
  cancelReminders,
  getPermission,
  installHandler,
  requestPermission,
  syncReminders,
  type PermissionState,
} from '@/lib/notifications';
import { plannedReminders, type Reminder } from '@/lib/reminders';

/**
 * Trip reminders, behind a switch the user turns on themselves.
 *
 * **Off by default, and that is a permission decision rather than a
 * preference one.** iOS shows the notification prompt once; a denial sets
 * `canAskAgain` false and the only way back is the Settings app. An app that
 * asks at launch, before it has said what the notifications are for, gets
 * denied by people who would have said yes to "tell me when booking day is"
 * — and then cannot ask them again. So nothing is requested until somebody
 * flips the row in Settings, which makes the prompt the answer to a question
 * they just asked.
 *
 * This is the same shape `SYNC_ENABLED` and the motion permission already
 * use, for the same reason: the cost of being wrong is not symmetrical.
 *
 * ## What it schedules, and when it recomputes
 *
 * The decision is `plannedReminders`, which is pure and lives in
 * `src/lib/reminders.ts`. This provider is only the plumbing: read the
 * switch, hold the permission, and reconcile whenever the inputs move.
 *
 * It reconciles on a trips change and on returning to the foreground —
 * **never on a timer**, which is `use-sync`'s rule and right here for the
 * same reasons. The inputs are trips, plans and the resort catalog; all three
 * change a few times a day at most, and a background poll would spend
 * battery in a park where the signal is already bad.
 *
 * Foreground matters more than it looks. A reminder's body carries a count of
 * what is still to book, dates move, a sync pulls in a trip planned on
 * another phone, and the booking rule itself changes the moment a resort is
 * chosen. Reconciling on a cold start alone would leave all of that stale
 * until the app was killed — and iOS keeps the JS context alive across a
 * backgrounded app, so that is the uncommon case rather than the normal one.
 */

const ENABLED_KEY = 'reminders_enabled';

type RemindersValue = {
  /** The user's switch. False until they turn it on. */
  enabled: boolean;
  /** Whether the system will deliver anything, independent of the switch. */
  permission: PermissionState;
  /** True once the stored switch has been read, so the row does not flicker. */
  loaded: boolean;
  /**
   * What is currently scheduled, as this app computed it. For the Settings
   * row's summary line — a switch that says "On" and nothing else cannot be
   * told apart from one that is on and has nothing to send.
   */
  pending: Reminder[];
  /**
   * Turn reminders on or off. Returns the permission state afterwards, so the
   * caller can explain a denial rather than silently leaving the switch off.
   */
  setEnabled: (on: boolean) => Promise<PermissionState>;
};

const RemindersContext = createContext<RemindersValue | null>(null);

export function RemindersProvider({ children }: { children: React.ReactNode }) {
  const db = useSQLiteContext();
  const { trips, plans } = useTrips();
  const { data: resorts } = useResorts();

  const [enabled, setEnabledState] = useState(false);
  const [permission, setPermission] = useState<PermissionState>('undetermined');
  const [loaded, setLoaded] = useState(false);
  const [pending, setPending] = useState<Reminder[]>([]);

  // The handler decides how a reminder looks while the app is OPEN. Installed
  // once, here, rather than at module scope so that importing the library has
  // no side effect.
  useEffect(() => {
    installHandler();
  }, []);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const stored = await getSetting(db, ENABLED_KEY);
      const state = await getPermission();
      if (!alive) return;
      setPermission(state);
      /**
       * The switch is the stored value AND a permission that still holds.
       * Somebody can turn notifications off for the app in iOS Settings, and
       * a row reading "On" over a system that will deliver nothing is a lie
       * the app would be telling about itself.
       */
      setEnabledState(stored === '1' && state === 'granted');
      setLoaded(true);
    })();
    return () => {
      alive = false;
    };
  }, [db]);

  const ownershipById = useMemo(
    () => new Map(resorts.map((r) => [r.id, r.ownership])),
    [resorts],
  );

  const reconcile = useCallback(async () => {
    if (!enabled) return;
    const reminders = plannedReminders({ trips, plans, ownershipById }, todayISO());
    await syncReminders(reminders);
    setPending(reminders);
  }, [enabled, trips, plans, ownershipById]);

  useEffect(() => {
    void reconcile();
  }, [reconcile]);

  /**
   * Re-reconcile on foreground, and re-read the permission with it.
   *
   * The permission can change while the app is backgrounded — that is the
   * whole point of the Settings app — and this is the only moment the app can
   * notice. A user who revokes it and comes back should find the switch off
   * rather than a row claiming to send reminders that will never arrive.
   */
  const reconcileRef = useRef(reconcile);
  reconcileRef.current = reconcile;

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active') return;
      void (async () => {
        const state = await getPermission();
        setPermission(state);
        if (state !== 'granted') {
          setEnabledState(false);
          setPending([]);
          return;
        }
        await reconcileRef.current();
      })();
    });
    return () => sub.remove();
  }, []);

  const setEnabled = useCallback(
    async (on: boolean): Promise<PermissionState> => {
      if (!on) {
        await setSetting(db, ENABLED_KEY, '0');
        setEnabledState(false);
        setPending([]);
        // Cancel rather than leave them pending. "Off" has to mean the phone
        // will not buzz, not that it will stop being told to in future.
        await cancelReminders();
        return permission;
      }

      /**
       * Ask only when it has never been asked. A second
       * `requestPermissionsAsync` after a denial shows nothing and resolves
       * denied, so calling it blind turns a recoverable state into a switch
       * that appears broken — it would flick on and straight back off with
       * no prompt and no explanation.
       */
      const current = await getPermission();
      const state = current === 'undetermined' ? await requestPermission() : current;
      setPermission(state);

      if (state !== 'granted') return state;

      await setSetting(db, ENABLED_KEY, '1');
      setEnabledState(true);
      return state;
    },
    [db, permission],
  );

  const value = useMemo(
    () => ({ enabled, permission, loaded, pending, setEnabled }),
    [enabled, permission, loaded, pending, setEnabled],
  );

  return <RemindersContext.Provider value={value}>{children}</RemindersContext.Provider>;
}

export function useReminders(): RemindersValue {
  const ctx = useContext(RemindersContext);
  if (!ctx) throw new Error('useReminders must be used inside <RemindersProvider>');
  return ctx;
}
