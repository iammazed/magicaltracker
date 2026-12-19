import { useSQLiteContext } from 'expo-sqlite';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { cleanStayOther, onePlaceToSleep } from '@/lib/booking';
import { suggestedTripName } from '@/lib/calendar';
import {
  recordDeletion,
  todayISO,
  type DayKind,
  type Trip,
  type TripDay,
  type TripPlan,
} from '@/lib/local-db';

/**
 * The longest trip name the app's layouts survive.
 *
 * It lands in a navigation header title, on the widget at 15pt and on the
 * shared itinerary poster, none of which can show a paragraph. Capped at the
 * write so there is one rule instead of three different ellipses — and
 * generous enough that no plausible name hits it: "Christmas at the Grand
 * Floridian 2027" is 38.
 */
const MAX_TRIP_NAME = 60;

/**
 * Trips and the planning list.
 *
 * A trip is the spine of the app: it is what a countdown counts down to, what
 * a visit gets attributed to, and what someone opens the app for in the
 * eleven months when they are not at a park.
 *
 * `trip_plans` is deliberately separate from `visits`. A plan is somewhere you
 * INTEND to go; a visit is somewhere you went. Collapsing them would mean
 * either the passport counts places you never ate at, or the planning list
 * disappears the moment you log the meal.
 *
 * A provider rather than a plain hook, for the same reason as `useVisits`:
 * per-screen useState means adding a venue to a trip refreshes one copy and
 * leaves every other screen stale.
 */

function uuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** Whole days from today until `date`. Negative once it has passed. */
export function daysUntil(date: string): number {
  const today = new Date(`${todayISO()}T00:00:00`);
  const then = new Date(`${date}T00:00:00`);
  return Math.round((then.getTime() - today.getTime()) / 86_400_000);
}

export type TripStatus = 'upcoming' | 'current' | 'past';

export function tripStatus(t: Trip): TripStatus {
  const today = todayISO();
  if (today < t.start_date) return 'upcoming';
  if (today > t.end_date) return 'past';
  return 'current';
}

function useTripsStore() {
  const db = useSQLiteContext();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [plans, setPlans] = useState<TripPlan[]>([]);
  const [days, setDays] = useState<TripDay[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const [t, p, d] = await Promise.all([
      db.getAllAsync<Trip>('SELECT * FROM trips ORDER BY start_date ASC'),
      db.getAllAsync<TripPlan>('SELECT * FROM trip_plans ORDER BY created_at ASC'),
      db.getAllAsync<TripDay>('SELECT * FROM trip_days ORDER BY day ASC'),
    ]);
    setTrips(t);
    setPlans(p);
    setDays(d);
    setLoading(false);
  }, [db]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const addTrip = useCallback(
    async (input: {
      name: string;
      startDate: string;
      endDate: string;
      resortId?: string | null;
      /**
       * Somewhere the catalog has never heard of — an off-property hotel, a
       * rental, a spare room. Mutually exclusive with `resortId`; see the
       * guard below, which enforces that here rather than trusting the form.
       */
      stayOther?: string | null;
    }) => {
      const now = new Date().toISOString();
      const id = uuid();
      // One shared rule rather than a branch repeated at each write; see
       // `onePlaceToSleep`, which the headless guard imports too.
      const { resortId, stayOther } = onePlaceToSleep(input);
      await db.runAsync(
        `INSERT INTO trips (id, name, start_date, end_date, resort_id, stay_other, note,
                            created_at, updated_at, synced_at)
         VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, NULL)`,
        id,
        input.name,
        input.startDate,
        input.endDate,
        resortId,
        stayOther,
        now,
        now,
      );
      await refresh();
      return id;
    },
    [db, refresh],
  );

  /**
   * Delete a trip and everything hanging off it.
   *
   * **`trip_days` was missing, and nothing locally would ever have said
   * so.** Local SQLite declares no foreign keys at all and sets no
   * `PRAGMA foreign_keys`, so a child row is orphaned silently rather
   * than refused — the day rows for a deleted trip simply stayed in the
   * table forever, invisible because every reader scopes by `trip_id`.
   * The server side DOES constrain it, which is the trap: the schema
   * that would have caught this is the one the app never talks to
   * directly. Any table added that references `trips` has to be added
   * here by hand.
   *
   * Children before the parent, matching `push()`'s order, so a failure
   * part-way through leaves orphans rather than a trip whose days are
   * gone — and orphans are what the next delete would clear anyway.
   */
  const deleteTrip = useCallback(
    async (id: string) => {
      /* ONE tombstone, for the trip itself, because the server cascades.
         `trip_plans` and `trip_days` both declare
         `ON DELETE cascade` against `trips` in Postgres, so deleting the
         parent there takes the children with it — and a tombstone per
         child would be three DELETEs to accomplish what one already did.
         Local SQLite is the opposite and declares no foreign keys at all,
         which is why the three statements below are all still needed. */
      const row = await db.getFirstAsync<{ synced_at: string | null }>(
        'SELECT synced_at FROM trips WHERE id = ?',
        id,
      );
      await db.withTransactionAsync(async () => {
        await db.runAsync('DELETE FROM trip_plans WHERE trip_id = ?', id);
        await db.runAsync('DELETE FROM trip_days WHERE trip_id = ?', id);
        await db.runAsync('DELETE FROM trips WHERE id = ?', id);
        await recordDeletion(db, 'trips', id, row?.synced_at != null);
      });
      await refresh();
    },
    [db, refresh],
  );

  /**
   * Rename a trip.
   *
   * **This did not exist, and the working agreements claimed it did** — "the
   * trip name is derived from the dates, not asked for. It stays editable"
   * was true of the field in `TripPlanner` and of nothing afterwards. `name`
   * was written by `addTrip` and by no other statement in the app, so a trip
   * called `April 2027` stayed called that forever. Same family as `setResort`
   * having had no caller for months: a capability described in prose, with no
   * code path and nothing failing.
   *
   * **Blank falls back to the derived name rather than being stored.** Every
   * screen prints `trip.name` directly and the navigation header takes it as
   * a title, so an empty string is a trip with no name anywhere — and the
   * answer to "what should it be called then" is already written down: it is
   * what creating it would have produced. `suggestedTripName` is shared with
   * the planner for exactly that reason.
   *
   * Trimmed, and capped at a length the layouts survive. The name lands in a
   * header title, on a widget at 15pt and on a shared poster, none of which
   * can show a paragraph; truncation at the write beats three different
   * ellipses.
   */
  const renameTrip = useCallback(
    async (tripId: string, name: string) => {
      const trip = trips.find((t) => t.id === tripId);
      const typed = name.trim().slice(0, MAX_TRIP_NAME);
      const clean =
        typed || (trip ? suggestedTripName(trip.start_date, trip.end_date) : '');
      // Nothing to write, and nothing sensible to fall back to either. Keeping
      // the existing name beats blanking it.
      if (!clean) return;
      await db.runAsync(
        `UPDATE trips SET name = ?, updated_at = ?, synced_at = NULL WHERE id = ?`,
        clean,
        new Date().toISOString(),
        tripId,
      );
      await refresh();
    },
    [db, refresh, trips],
  );

  const setResort = useCallback(
    async (tripId: string, resortId: string | null) => {
      /**
       * Clearing the first resort clears the split with it.
       *
       * The server has a CHECK saying a second resort needs a first, so
       * leaving `resort_id_2` behind would produce a row that syncs forever
       * and fails every time. It is also the right behaviour on its own
       * terms: "we are not staying anywhere yet" cannot be true of the first
       * half of a trip and false of the second.
       */
      const now = new Date().toISOString();
      if (resortId === null) {
        await db.runAsync(
          `UPDATE trips
              SET resort_id = NULL, resort_id_2 = NULL, resort_switch_on = NULL,
                  updated_at = ?, synced_at = NULL
            WHERE id = ?`,
          now,
          tripId,
        );
      } else {
        /**
         * `stay_other` goes with it. The server CHECK
         * `trips_one_place_to_sleep` refuses a row holding both, so leaving
         * a typed hotel behind would produce exactly the failure the split
         * columns taught us about: a row that looks saved on the phone and
         * is rejected on every push for the rest of its life. It is also
         * right on its own terms — picking Poly means you are not at the
         * Airbnb any more.
         */
        await db.runAsync(
          `UPDATE trips
              SET resort_id = ?, stay_other = NULL,
                  updated_at = ?, synced_at = NULL
            WHERE id = ?`,
          resortId,
          now,
          tripId,
        );
      }
      await refresh();
    },
    [db, refresh],
  );

  /**
   * Somewhere that is not in the catalog: a non-Disney hotel, a rental, a
   * spare room.
   *
   * **This is the only way a trip can say where somebody is sleeping when
   * the answer is not one of our 35 rows.** `resort_id` is a foreign key, so
   * before this the choices were a catalog resort or nothing — and nothing
   * already means "not decided yet", so the app could not tell an Airbnb
   * from an undecided trip. They are different facts and only one of them
   * changes the dining window.
   *
   * Clears `resort_id` and the whole split with it, for `setResort`'s
   * reasons doubled: `trips_one_place_to_sleep` refuses a row naming two
   * places, and `trips_split_needs_first` refuses a second resort without a
   * first. Both would be a row that syncs forever and fails every time.
   *
   * Stores NULL for anything blank rather than an empty string. `''` and
   * NULL would be two spellings of "nowhere recorded", and the one thing
   * every reader of this column does is test it for truthiness.
   */
  const setStayOther = useCallback(
    async (tripId: string, name: string | null) => {
      const clean = cleanStayOther(name);
      const now = new Date().toISOString();
      await db.runAsync(
        `UPDATE trips
            SET stay_other = ?, resort_id = NULL, resort_id_2 = NULL,
                resort_switch_on = NULL, updated_at = ?, synced_at = NULL
          WHERE id = ?`,
        clean,
        now,
        tripId,
      );
      await refresh();
    },
    [db, refresh],
  );

  /**
   * The second half of a split stay, set or cleared as one act.
   *
   * Both columns always move together, because the server CHECK requires it
   * — `(resort_id_2 is null) = (resort_switch_on is null)` — and because
   * either one alone is meaningless. A second resort with no changeover
   * leaves every night ambiguous; a changeover with no second resort says
   * you moved somewhere unnamed.
   */
  const setSplitStay = useCallback(
    async (
      tripId: string,
      split: { resortId: string; switchOn: string } | null,
    ) => {
      await db.runAsync(
        `UPDATE trips
            SET resort_id_2 = ?, resort_switch_on = ?, updated_at = ?, synced_at = NULL
          WHERE id = ?`,
        split?.resortId ?? null,
        split?.switchOn ?? null,
        new Date().toISOString(),
        tripId,
      );
      await refresh();
    },
    [db, refresh],
  );

  /** Idempotent — tapping "add to trip" twice should not create two rows. */
  /**
   * Puts a venue on a trip's list, optionally on a given day.
   *
   * `day` is why this is an upsert rather than the `INSERT OR IGNORE` it was.
   * Adding a restaurant from a specific day has to place one that is already
   * on the list but unplaced — and OR IGNORE would silently do nothing,
   * which reads as a tap that failed.
   *
   * Without a `day` it still does nothing on conflict: re-adding a venue
   * must not clear the day somebody already gave it.
   */
  const addPlan = useCallback(
    async (tripId: string, venueId: string, day?: string | null) => {
      await db.runAsync(
        `INSERT INTO trip_plans (id, trip_id, venue_id, booked, note,
                                 planned_on, created_at, synced_at)
         VALUES (?, ?, ?, 0, NULL, ?, ?, NULL)
         ON CONFLICT (trip_id, venue_id) ${
           day
             ? 'DO UPDATE SET planned_on = excluded.planned_on, synced_at = NULL'
             : 'DO NOTHING'
         }`,
        uuid(),
        tripId,
        venueId,
        day ?? null,
        new Date().toISOString(),
      );
      await refresh();
    },
    [db, refresh],
  );

  /** Moves a planned meal onto a day, or back to the pool with `null`. */
  const setPlanDay = useCallback(
    async (id: string, day: string | null) => {
      await db.runAsync(
        'UPDATE trip_plans SET planned_on = ?, synced_at = NULL WHERE id = ?',
        day,
        id,
      );
      await refresh();
    },
    [db, refresh],
  );

  /** 'HH:MM' in 24-hour park-local time, or null to clear it. */
  const setReservationTime = useCallback(
    async (id: string, time: string | null) => {
      await db.runAsync(
        'UPDATE trip_plans SET reservation_time = ?, synced_at = NULL WHERE id = ?',
        time,
        id,
      );
      await refresh();
    },
    [db, refresh],
  );

  const removePlan = useCallback(
    async (tripId: string, venueId: string) => {
      /* Identified by the pair, deleted by the pair, but tombstoned by ID,
         because the server is told `id in (...)` and nothing else. */
      const row = await db.getFirstAsync<{ id: string; synced_at: string | null }>(
        'SELECT id, synced_at FROM trip_plans WHERE trip_id = ? AND venue_id = ?',
        tripId,
        venueId,
      );
      await db.withTransactionAsync(async () => {
        await db.runAsync(
          'DELETE FROM trip_plans WHERE trip_id = ? AND venue_id = ?',
          tripId,
          venueId,
        );
        if (row) await recordDeletion(db, 'trip_plans', row.id, row.synced_at != null);
      });
      await refresh();
    },
    [db, refresh],
  );

  const toggleBooked = useCallback(
    async (id: string, booked: boolean) => {
      await db.runAsync(
        'UPDATE trip_plans SET booked = ?, synced_at = NULL WHERE id = ?',
        booked ? 1 : 0,
        id,
      );
      await refresh();
    },
    [db, refresh],
  );

  /** The trip the home screen leads with: one in progress beats the next one. */
  const activeTrip = useMemo(() => {
    const current = trips.find((t) => tripStatus(t) === 'current');
    if (current) return current;
    return trips.find((t) => tripStatus(t) === 'upcoming') ?? null;
  }, [trips]);

  const plansFor = useCallback(
    (tripId: string) => plans.filter((p) => p.trip_id === tripId),
    [plans],
  );

  /** Stored days for a trip, keyed by date for the screen to merge against
   *  the full range. Days with nothing decided have no row. */
  const daysFor = useCallback(
    (tripId: string) => {
      const map = new Map<string, TripDay>();
      for (const d of days) if (d.trip_id === tripId) map.set(d.day, d);
      return map;
    },
    [days],
  );

  /**
   * Writes one field of one day, creating the row if this is the first thing
   * decided about it.
   *
   * An upsert on `(trip_id, day)` rather than a read-then-insert-or-update:
   * two taps in quick succession on the same day would otherwise race, both
   * see no row, and both insert — which the unique index would reject and the
   * user would see as a tap that did nothing.
   *
   * `COALESCE(excluded.x, trip_days.x)` is wrong here and worth saying why:
   * clearing a park back to "not decided" is a real action, so a null has to
   * overwrite. Only the field being set is passed; the other keeps its stored
   * value through the explicit reference below.
   *
   * `areaId` and `kind` are mutually exclusive and enforced here rather than
   * trusted from the caller: a rest day is not in a park, and the server has
   * a CHECK constraint that will reject a row claiming both. Catching it at
   * the write means a bad combination fails now, in front of the person who
   * caused it, instead of silently never syncing.
   */
  const setDay = useCallback(
    async (
      tripId: string,
      day: string,
      patch: { areaId?: string | null; kind?: DayKind | null; note?: string | null },
    ) => {
      const now = new Date().toISOString();
      // Setting one side clears the other, so either field alone is enough to
      // change what a day is.
      const area = patch.areaId ?? null;
      const kind = area ? null : patch.kind ?? null;
      const hasArea = 'areaId' in patch || !!kind;
      const hasKind = 'kind' in patch || !!area;
      const hasNote = 'note' in patch;
      await db.runAsync(
        `INSERT INTO trip_days
           (id, trip_id, day, area_id, kind, note, created_at, updated_at, synced_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)
         ON CONFLICT (trip_id, day) DO UPDATE SET
           area_id    = ${hasArea ? 'excluded.area_id' : 'trip_days.area_id'},
           kind       = ${hasKind ? 'excluded.kind' : 'trip_days.kind'},
           note       = ${hasNote ? 'excluded.note' : 'trip_days.note'},
           updated_at = excluded.updated_at,
           -- Back to unsynced, so the next push sends the change. Forgetting
           -- this is the bug where an edit looks saved and never leaves.
           synced_at  = NULL`,
        uuid(),
        tripId,
        day,
        hasArea ? area : null,
        hasKind ? kind : null,
        hasNote ? patch.note ?? null : null,
        now,
        now,
      );
      await refresh();
    },
    [db, refresh],
  );

  return {
    trips,
    plans,
    days,
    loading,
    activeTrip,
    plansFor,
    daysFor,
    setDay,
    addTrip,
    deleteTrip,
    renameTrip,
    setResort,
    setStayOther,
    setSplitStay,
    addPlan,
    setPlanDay,
    setReservationTime,
    removePlan,
    toggleBooked,
    refresh,
  };
}


type TripsValue = ReturnType<typeof useTripsStore>;

const TripsContext = createContext<TripsValue | null>(null);

export function TripsProvider({ children }: { children: React.ReactNode }) {
  const value = useTripsStore();
  return <TripsContext.Provider value={value}>{children}</TripsContext.Provider>;
}

export function useTrips(): TripsValue {
  const ctx = useContext(TripsContext);
  if (!ctx) throw new Error('useTrips must be used inside <TripsProvider>');
  return ctx;
}
