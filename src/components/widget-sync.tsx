import { useCallback, useEffect, useMemo, useRef } from 'react';
import { AppState } from 'react-native';

import { useResorts } from '@/hooks/use-resorts';
import { useTrips } from '@/hooks/use-trips';
import { todayISO } from '@/lib/local-db';
import { widgetTimeline } from '@/lib/widget-data';
import { syncWidget, widgetAvailable } from '@/lib/widgets';

/**
 * Keeps the home screen widget's timeline in step with the trips on the
 * device. Renders nothing.
 *
 * **A component rather than a provider, because nothing consumes it.** There
 * is no permission to request, no switch to show and no state any screen
 * needs — a widget is added by the user from the home screen gallery, not
 * turned on in Settings. A provider wrapping the app to supply an empty
 * context would be a lie about what this does, and a bare hook that must be
 * called exactly once is a rule nothing enforces. A mounted component that
 * returns null is the honest shape, and `StepsSection` establishes that a
 * component rendering nothing is normal here.
 *
 * **Free and ungated, deliberately.** It is not in `PremiumFeature` and must
 * not be added to it. Three reasons, in order of weight: a widget is the
 * strongest retention surface an app has, because it puts the product on the
 * home screen of somebody who has not opened it — gating that means only
 * people who already pay are reminded the app exists. Second, it is a readout
 * of a countdown the free tier already shows, so charging for it would be
 * charging for the same number in a second place. Third, there is no decent
 * way to gate it: iOS lists every widget in the gallery whether the app likes
 * it or not, so a locked one is an advert sitting on a home screen, which is
 * worse than not shipping it. This follows the share card and trip sharing,
 * which are free for the same family of reasons.
 *
 * ## When it recomputes
 *
 * On a change to trips, plans or the resort catalog, and on returning to the
 * foreground — **never on a timer**, which is `use-sync`'s rule and
 * `use-reminders`' rule and is right here too.
 *
 * Foreground matters more than it looks, even though the timeline already
 * carries one entry per day and so counts down on its own. The entries encode
 * the facts as they were when written: a booking line goes stale the moment a
 * plan is booked, a resort being chosen changes which of Disney's two rules
 * the trip falls under, dates move, and a sync can pull in a trip planned on
 * another phone. Reconciling on a cold start alone would leave all of that
 * until the app was killed — and iOS keeps the JS context alive across a
 * backgrounded app, so that is the rare case rather than the normal one.
 */
export function WidgetSync() {
  const { trips, plans } = useTrips();
  const { data: resorts } = useResorts();

  const ownershipById = useMemo(
    () => new Map(resorts.map((r) => [r.id, r.ownership])),
    [resorts],
  );

  const reconcile = useCallback(() => {
    // Checked before the timeline is built rather than after: on a build
    // without the native module there is nobody to hand 64 entries to, and
    // this runs on every foreground for the life of the install.
    if (!widgetAvailable()) return;
    syncWidget(widgetTimeline({ trips, plans, ownershipById }, todayISO()));
  }, [trips, plans, ownershipById]);

  useEffect(() => {
    reconcile();
  }, [reconcile]);

  // Held in a ref so the listener is installed once and still calls the
  // current closure. Re-subscribing on every trip change would add and remove
  // a native listener for no reason; capturing the first closure would pin
  // the timeline to the trips that existed at mount.
  const reconcileRef = useRef(reconcile);
  reconcileRef.current = reconcile;

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active') return;
      reconcileRef.current();
    });
    return () => sub.remove();
  }, []);

  return null;
}
