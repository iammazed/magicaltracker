import { useMemo } from 'react';

import { useCatalog } from '@/hooks/use-catalog';
import type { CatalogArea, CatalogVenue } from '@/lib/catalog-db';
import { foldForSearch } from '@/lib/search';

/**
 * The venue half of the catalog.
 *
 * This used to query Supabase on every mount. It now reads from the in-memory
 * catalog that `CatalogProvider` loaded out of SQLite, which is what makes the
 * app work in a dead zone — and the screens never knew the difference, which
 * is exactly what this indirection was for.
 */

export type VenueListItem = CatalogVenue;
export type Area = CatalogArea;

/** Kinds that are not a place you sit down to eat. Kept here because both the
 *  list filters and the map legend need the same answer. */
export const EVENT_KIND = 'event';

export function useVenues() {
  const { venues, loading, refreshing, refreshError, refresh, destinationId } =
    useCatalog();

  // Two filters, for two different reasons. Permanently-closed venues stay in
  // the catalog because the passport needs to know they existed, but nobody
  // browsing dinner wants to see them. The destination filter is what keeps
  // Disneyland out of a Walt Disney World list when it arrives.
  const data = useMemo(
    () =>
      venues.filter(
        (v) => v.status !== 'permanently-closed' && v.destination_id === destinationId,
      ),
    [venues, destinationId],
  );

  // Same rule as `useResorts`: a refresh failure is only an error when there
  // is nothing to show. See the note there.
  return {
    data,
    loading,
    refreshing,
    error: data.length === 0 ? refreshError : null,
    reload: refresh,
  };
}

export function useAreas() {
  const { areas, loading, destinationId } = useCatalog();
  const data = useMemo(
    () => areas.filter((a) => a.destination_id === destinationId),
    [areas, destinationId],
  );
  return { data, loading, error: null as string | null };
}

export type VenueFilters = {
  search: string;
  areaId: string | null;
  /**
   * Empty means every kind. `'event'` is how events are reached at all.
   *
   * A list rather than one value because "quick service or a lounge" is a
   * question people ask out loud, the same way "$ or $$" is — and price was
   * already multi-select, so a single-value kind was an inconsistency rather
   * than a decision. Within a facet the values are OR'd; across facets they
   * are AND'd.
   */
  kinds: string[];
  serviceTypes: string[];
  priceTiers: number[];
  /**
   * One question with two answers, not two independent flags.
   *
   * `'recommended'` is the planner's filter — what has to be booked sixty days
   * out. `'walk-up'` is the opposite question and the more useful one on the
   * day: standing in a park at one o'clock, the thing worth knowing is where
   * you can simply turn up. Modelled as one value because the two cannot both
   * be true, and two booleans would let them be: a user who ticked both would
   * get an empty list with nothing on screen explaining why, and some caller
   * would eventually have to pick a winner.
   */
  reservations: 'recommended' | 'walk-up' | null;
  characterOnly: boolean;
  signatureOnly: boolean;
  unvisitedOnly: boolean;
};

export const NO_FILTERS: VenueFilters = {
  search: '',
  areaId: null,
  kinds: [],
  serviceTypes: [],
  priceTiers: [],
  reservations: null,
  characterOnly: false,
  signatureOnly: false,
  unvisitedOnly: false,
};

/** How many refinements are on, for the "Filters · 3" badge. Search and area
 *  are excluded: both have their own visible control on the screen. */
export function activeFilterCount(f: VenueFilters): number {
  return (
    (f.kinds.length ? 1 : 0) +
    (f.serviceTypes.length ? 1 : 0) +
    (f.priceTiers.length ? 1 : 0) +
    (f.reservations ? 1 : 0) +
    (f.characterOnly ? 1 : 0) +
    (f.signatureOnly ? 1 : 0) +
    (f.unvisitedOnly ? 1 : 0)
  );
}

/**
 * A string that changes whenever the SET of matching venues could change.
 *
 * `CatalogMap` re-frames its camera when this changes, and it has to include
 * `areaId` and `search` even though `activeFilterCount` deliberately excludes
 * them: that count is about how many refinements to badge, and this is about
 * whether the user is looking at different places than they were a moment ago.
 * Typing in the search field narrows the map exactly as a chip does.
 *
 * Here rather than in the screen so the Dining tab cannot drift from the
 * filter shape — a facet added to `VenueFilters` and forgotten here would stop
 * the map following that facet, silently and only on one screen.
 */
export function filterSignature(f: VenueFilters): string {
  return [
    f.search.trim().toLowerCase(),
    f.areaId ?? '',
    f.kinds.join('+'),
    f.serviceTypes.join('+'),
    f.priceTiers.join('+'),
    f.reservations ?? '',
    f.characterOnly ? 'c' : '',
    f.signatureOnly ? 's' : '',
    f.unvisitedOnly ? 'u' : '',
  ].join('|');
}

/**
 * Filters in memory rather than re-querying.
 *
 * The whole catalog is ~400 rows and already loaded, so a round trip per
 * keystroke would be slower and would break the moment the device is offline.
 */
export function useFilteredVenues(
  venues: VenueListItem[],
  filters: Partial<VenueFilters>,
  /** Venue ids the user has already logged. Only needed for `unvisitedOnly`. */
  visited?: Set<string> | Map<string, unknown>,
) {
  const f = { ...NO_FILTERS, ...filters };

  return useMemo(() => {
    // Folded, not just lowercased: a raw substring match meant an apostrophe
    // or an accent in a name made that name unfindable by anybody typing it
    // the obvious way. See `lib/search.ts`.
    const q = foldForSearch(f.search);

    return venues.filter((v) => {
      if (f.areaId && v.area_id !== f.areaId) return false;

      // With no kind chosen, events are hidden. They are ticketed parties and
      // festivals, not somewhere you eat, so mixing 26 of them into a dinner
      // list is noise — but they are one chip away rather than unreachable.
      if (f.kinds.length) {
        if (!f.kinds.includes(v.venue_kind)) return false;
      } else if (v.venue_kind === EVENT_KIND) return false;

      // `some`, not `every`: a venue carries several service types, and
      // picking "quick" and "lounge" means either will do.
      if (
        f.serviceTypes.length &&
        !f.serviceTypes.some((t) => v.service_type.includes(t))
      ) {
        return false;
      }
      if (f.priceTiers.length && !f.priceTiers.includes(v.price_tier)) return false;
      if (f.reservations === 'recommended' && !v.reservations_recommended) return false;
      if (f.reservations === 'walk-up' && v.reservations_recommended) return false;
      if (
        f.characterOnly &&
        !v.is_character_dinner_dining &&
        !v.is_character_breakfast_dining
      ) {
        return false;
      }
      if (f.signatureOnly && !v.is_signature) return false;
      if (f.unvisitedOnly && visited && hasVisit(visited, v.id)) return false;

      if (!q) return true;
      // Keywords are free-form search fodder — 'alcohol', 'bakery', a resort
      // nickname — so they are searchable but never read by the badge engine.
      return (
        foldForSearch(v.name).includes(q) ||
        foldForSearch(v.cuisine ?? '').includes(q) ||
        foldForSearch(v.sub_area ?? '').includes(q) ||
        v.keywords.some((k) => foldForSearch(k).includes(q))
      );
    });
  }, [
    venues,
    visited,
    f.search,
    f.areaId,
    f.kinds,
    f.serviceTypes,
    f.priceTiers,
    f.reservations,
    f.characterOnly,
    f.signatureOnly,
    f.unvisitedOnly,
  ]);
}

function hasVisit(visited: Set<string> | Map<string, unknown>, id: string) {
  return visited.has(id);
}
