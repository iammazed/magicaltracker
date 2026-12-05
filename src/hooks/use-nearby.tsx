import * as Location from 'expo-location';
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';

/**
 * Where the user is standing.
 *
 * Nothing here runs until the user asks for it. Location is the permission
 * Apple scrutinises hardest under guideline 5.1.1 — every data type requested
 * has to be justified — so it is requested at the point of use, never on
 * launch, and a single foreground reading is taken rather than a watch. The
 * app has no reason to know where someone is while it is closed, and asking
 * for background location would mean a second, much harder permission.
 *
 * **Two things use a position and only one of them is premium**, which is why
 * `located` and `sorting` are separate flags. They were one flag called
 * `enabled`, and that was a latent bug rather than a tidy shortcut: the
 * nearest-first sort on the Dining tab read it, so the moment anything ELSE
 * asked for a reading — the orientation readout on `show-on-map` — every free
 * user would have had the premium sort switched on for them, on another screen,
 * with nothing saying why.
 *
 * - `located` is "we have a reading". FREE. It answers "which way is it and
 *   how far", which is orientation, and orientation helps somebody find the
 *   place they are about to log. Data entry is never paywalled here.
 * - `sorting` is "the user asked for nearest-first". PREMIUM. It reorders a
 *   list, which is the convenience being sold.
 *
 * A reading is held in memory for the session only. It is never written to
 * SQLite, never synced, and dropped when the app is killed — so turning the
 * sort off does not have to forget it, and `forget()` exists for the case
 * where somebody genuinely wants it gone.
 */

export type NearbyStatus =
  | 'off'
  | 'asking'
  | 'on'
  | 'denied'
  /** Location services are off device-wide, which the user fixes in Settings
   *  rather than in our permission prompt. */
  | 'unavailable';

export type Coords = { latitude: number; longitude: number };

type NearbyValue = {
  status: NearbyStatus;
  coords: Coords | null;
  /** We have a usable reading. Free — see the note above. */
  located: boolean;
  /** The user asked for nearest-first. Premium — see the note above. */
  sorting: boolean;
  /** Asks for permission if needed and takes a reading. Does NOT start
   *  sorting: a caller that wants a position is not asking for the list to be
   *  reordered underneath it. */
  locate: () => Promise<boolean>;
  /** Turns the nearest-first sort on or off, locating first if it has to.
   *  Resolves false when it could not be turned on, so the caller does not
   *  have to read `status` to find out. */
  setSorting: (on: boolean) => Promise<boolean>;
  /** Drops the reading and stops sorting. */
  forget: () => void;
  /** Takes a fresh reading. No-op unless already located. */
  refresh: () => Promise<void>;
};

const NearbyContext = createContext<NearbyValue | null>(null);

export function NearbyProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<NearbyStatus>('off');
  const [coords, setCoords] = useState<Coords | null>(null);
  const [sorting, setSortingOn] = useState(false);

  const read = useCallback(async () => {
    const position = await Location.getCurrentPositionAsync({
      // Balanced, not Highest. Sorting a restaurant list needs tens of metres,
      // not centimetres, and Highest spins the GPS far harder on a phone
      // someone is carrying around a theme park all day.
      accuracy: Location.Accuracy.Balanced,
    });
    setCoords({
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
    });
  }, []);

  const locate = useCallback(async () => {
    setStatus('asking');
    try {
      if (!(await Location.hasServicesEnabledAsync())) {
        setStatus('unavailable');
        return false;
      }
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) {
        setStatus('denied');
        return false;
      }
      await read();
      setStatus('on');
      return true;
    } catch {
      setStatus('unavailable');
      return false;
    }
  }, [read]);

  /**
   * Sorting needs a position, so turning it on locates first — but locating
   * does not turn sorting on. The asymmetry is the whole point of the split.
   */
  const setSorting = useCallback(
    async (on: boolean) => {
      if (!on) {
        setSortingOn(false);
        return false;
      }
      // Already located: no second permission round trip and no second GPS
      // spin for a switch that only reorders a list.
      if (status === 'on' && coords != null) {
        setSortingOn(true);
        return true;
      }
      const ok = await locate();
      setSortingOn(ok);
      return ok;
    },
    [status, coords, locate],
  );

  const forget = useCallback(() => {
    setStatus('off');
    setCoords(null);
    setSortingOn(false);
  }, []);

  const refresh = useCallback(async () => {
    if (status !== 'on') return;
    try {
      await read();
    } catch {
      // A failed re-read keeps the last known position, which is far more
      // useful than dropping back to an unsorted list.
    }
  }, [status, read]);

  const located = status === 'on' && coords != null;

  const value = useMemo<NearbyValue>(
    () => ({
      status,
      coords,
      located,
      // A reading is required, not just the user's intent: without it there is
      // nothing to sort by, and a flag claiming otherwise would have every
      // reader write the same `&& coords` guard.
      sorting: sorting && located,
      locate,
      setSorting,
      forget,
      refresh,
    }),
    [status, coords, located, sorting, locate, setSorting, forget, refresh],
  );

  return <NearbyContext.Provider value={value}>{children}</NearbyContext.Provider>;
}

export function useNearby(): NearbyValue {
  const ctx = useContext(NearbyContext);
  if (!ctx) throw new Error('useNearby must be used inside <NearbyProvider>');
  return ctx;
}
