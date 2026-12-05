/**
 * Grid clustering for the map.
 *
 * 394 markers is well past what a map renders smoothly, so nearby venues
 * collapse into one numbered pin until you zoom in far enough to separate
 * them.
 *
 * This is deliberately a hand-rolled grid rather than a clustering library.
 * The published options wrap the map component itself, which puts a
 * third-party package between us and `react-native-maps` on the new
 * architecture — and the real algorithms earn their complexity on tens of
 * thousands of points spread over a continent. Walt Disney World is four miles
 * across and holds 394 of them, where bucketing by a rounded coordinate is
 * both fast enough and easier to reason about.
 */

export type Positioned = { id: string; lat: number | null; lng: number | null };

export type MapPin<T> =
  | { kind: 'pin'; key: string; lat: number; lng: number; item: T }
  | { kind: 'cluster'; key: string; lat: number; lng: number; count: number };

export type Viewport = {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
};

/**
 * Roughly how many cells span the viewport. Higher means more, smaller
 * clusters. Seven is about where Magic Kingdom's lands start to separate from
 * each other before the pins inside any one land do.
 */
const CELLS_ACROSS = 7;

/**
 * Below this span, stop clustering entirely and draw every pin.
 *
 * ~0.004 degrees of latitude is about 450 m. Past that the user has clearly
 * zoomed in on one specific spot, and a cluster badge that refuses to open no
 * matter how far you zoom is the single most irritating thing a map can do.
 * Resorts genuinely stack several restaurants in one building, so without this
 * floor those venues would be permanently unreachable from the map.
 */
const MIN_CLUSTER_DELTA = 0.004;

/** Walt Disney World, framed so all four parks and the resort areas fit. */
export const WDW_REGION: Viewport = {
  latitude: 28.3685,
  longitude: -81.5565,
  latitudeDelta: 0.17,
  longitudeDelta: 0.17,
};

/**
 * How far outside the viewport to keep pins, as a multiple of its size.
 *
 * `react-native-maps` mounts every `<Marker>` child whether or not it is on
 * screen, so without this the deepest zoom mounts all 366 at once. The margin
 * stops pins popping in at the edge as you pan, and keeps clusters near the
 * edge counting their off-screen members.
 */
const VIEWPORT_MARGIN = 0.75;

function visible<T extends Positioned>(
  items: T[],
  v: Viewport,
): (T & { lat: number; lng: number })[] {
  const padLat = v.latitudeDelta * (0.5 + VIEWPORT_MARGIN);
  const padLng = v.longitudeDelta * (0.5 + VIEWPORT_MARGIN);
  return items.filter(
    (i): i is T & { lat: number; lng: number } =>
      i.lat != null &&
      i.lng != null &&
      Math.abs(i.lat - v.latitude) <= padLat &&
      Math.abs(i.lng - v.longitude) <= padLng,
  );
}

/**
 * Frames one place, at the tightest zoom the map ever reaches.
 *
 * `MIN_CLUSTER_DELTA / 2` is deliberately the same floor `zoomInto` stops at,
 * so arriving here from "show on map" looks identical to having tapped a
 * cluster open — about 225 m across, which is "which building is it" scale.
 *
 * Below `MIN_CLUSTER_DELTA` nothing clusters, so the place is its own pin on
 * the first frame. That is belt and braces rather than the guarantee: the map
 * widens the region to fit the view's aspect ratio and reports the adjusted
 * one back, which can land above the threshold. `clusterPins`' `keepId` is
 * what actually holds.
 */
export function regionAround(lat: number, lng: number): Viewport {
  return {
    latitude: lat,
    longitude: lng,
    latitudeDelta: MIN_CLUSTER_DELTA / 2,
    longitudeDelta: MIN_CLUSTER_DELTA / 2,
  };
}

/**
 * How much air to leave around a framed set, as a fraction of its own span.
 *
 * The pins are drawn at the edge of their own coordinates, so a frame with no
 * margin puts the outermost restaurant half under the bezel. A fifth each side
 * is enough that nothing in the set reads as cut off.
 */
const FRAME_PAD = 0.2;

/**
 * Frames everything in `items` — what the map should show once a filter has
 * narrowed the set.
 *
 * Selecting EPCOT used to leave the camera wherever it was, so the answer to
 * "where are these" was two gestures away: zoom out, find the park, zoom back
 * in. The filter already knows which places it kept, and their bounding box is
 * a better frame than any hardcoded per-area region would be — it needs no
 * table to keep in step with the catalog, it is right for a filter that is not
 * an area at all ("no reservations needed", a search), and it is right for
 * both callers without this file learning what a park or a resort tier is.
 *
 * Floored at `MIN_CLUSTER_DELTA` rather than fitted exactly. Several venues
 * genuinely share one building, so a tight fit on two of them would open at a
 * zoom where the imagery has no tiles and the two pins overlap anyway. At the
 * floor nothing clusters, which is the right behaviour for a set that small.
 *
 * `fallback` is what an empty set gets: there is nothing to frame, and moving
 * the camera to nowhere is worse than leaving it over the whole resort.
 */
export function regionFor(
  items: Positioned[],
  fallback: Viewport = WDW_REGION,
): Viewport {
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  let placed = 0;

  for (const item of items) {
    if (item.lat == null || item.lng == null) continue;
    placed += 1;
    if (item.lat < minLat) minLat = item.lat;
    if (item.lat > maxLat) maxLat = item.lat;
    if (item.lng < minLng) minLng = item.lng;
    if (item.lng > maxLng) maxLng = item.lng;
  }

  if (placed === 0) return fallback;
  // One place has no span of its own, so it gets the same frame "show on map"
  // uses rather than a box of zero size padded out to the floor.
  if (placed === 1) return regionAround(minLat, minLng);

  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max((maxLat - minLat) * (1 + 2 * FRAME_PAD), MIN_CLUSTER_DELTA),
    longitudeDelta: Math.max((maxLng - minLng) * (1 + 2 * FRAME_PAD), MIN_CLUSTER_DELTA),
  };
}

/**
 * `keepId` is never folded into a cluster.
 *
 * Used by the focused map, where the whole point is to show one specific
 * place: a screen you opened to see where Cinderella's Royal Table is, that
 * answers with a circle reading "4", has failed at the one job it has.
 */
export function clusterPins<T extends Positioned>(
  items: T[],
  viewport: Viewport,
  keepId?: string | null,
): MapPin<T>[] {
  const placed = visible(items, viewport);

  if (viewport.latitudeDelta <= MIN_CLUSTER_DELTA) {
    return placed.map((item) => ({
      kind: 'pin',
      key: item.id,
      lat: item.lat,
      lng: item.lng,
      item,
    }));
  }

  const cellLat = viewport.latitudeDelta / CELLS_ACROSS;
  const cellLng = viewport.longitudeDelta / CELLS_ACROSS;

  const buckets = new Map<string, (T & { lat: number; lng: number })[]>();
  const pins: MapPin<T>[] = [];

  for (const item of placed) {
    if (item.id === keepId) {
      pins.push({ kind: 'pin', key: item.id, lat: item.lat, lng: item.lng, item });
      continue;
    }
    const key = `${Math.floor(item.lat / cellLat)}:${Math.floor(item.lng / cellLng)}`;
    const bucket = buckets.get(key);
    if (bucket) bucket.push(item);
    else buckets.set(key, [item]);
  }

  for (const [key, bucket] of buckets) {
    if (bucket.length === 1) {
      const item = bucket[0];
      pins.push({ kind: 'pin', key: item.id, lat: item.lat, lng: item.lng, item });
      continue;
    }
    // Centroid, not cell centre — a cluster pin should sit on top of the
    // places it represents rather than on an arbitrary grid line.
    let lat = 0;
    let lng = 0;
    for (const item of bucket) {
      lat += item.lat;
      lng += item.lng;
    }
    pins.push({
      kind: 'cluster',
      key: `c${key}`,
      lat: lat / bucket.length,
      lng: lng / bucket.length,
      count: bucket.length,
    });
  }
  return pins;
}

/** Where to move the camera when someone taps a cluster. Thirds rather than
 *  halves, so one tap makes visible progress instead of needing four. */
export function zoomInto(viewport: Viewport, lat: number, lng: number): Viewport {
  return {
    latitude: lat,
    longitude: lng,
    latitudeDelta: Math.max(viewport.latitudeDelta / 3, MIN_CLUSTER_DELTA / 2),
    longitudeDelta: Math.max(viewport.longitudeDelta / 3, MIN_CLUSTER_DELTA / 2),
  };
}

/* ── Distance ─────────────────────────────────────────────────────────── */

const EARTH_RADIUS_M = 6_371_000;
const toRad = (deg: number) => (deg * Math.PI) / 180;

/**
 * Metres between two points, by the haversine formula.
 *
 * Exact enough at Walt Disney World scale — the error against a proper
 * ellipsoidal calculation over four miles is centimetres, and the answer is
 * being used to order a restaurant list.
 */
export function metresBetween(a: Coords, b: Coords): number {
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export type Coords = { latitude: number; longitude: number };

/**
 * "450 ft" / "0.8 mi".
 *
 * Imperial, with no locale switch. Walt Disney World is in Florida and the
 * overwhelming majority of its guests think in feet and miles; a metric
 * reading would be the surprising one. Feet below a quarter mile, because
 * "0.04 mi" tells nobody anything.
 */
export function formatDistance(metres: number): string {
  const feet = metres * 3.28084;
  if (feet < 1_320) return `${Math.round(feet / 10) * 10} ft`;
  return `${(metres / 1609.344).toFixed(1)} mi`;
}

/**
 * Initial bearing from `from` to `to`, in degrees clockwise from true north.
 *
 * The forward azimuth, not the angle of a line drawn on the map. Over four
 * miles the difference is far below the resolution of the word this feeds
 * ("northeast"), but the formula is the same length either way and this one is
 * correct at any scale.
 *
 * TRUE north, not magnetic. Florida's declination is about 7 degrees west,
 * which is a quarter of a 45-degree compass sector — so it can shift the word
 * by one sector near a boundary. That is acceptable here because the number is
 * never shown and the word is read alongside the map; it would NOT be
 * acceptable for an arrow the user holds up and follows, which would need the
 * device heading rather than this.
 */
export function bearingBetween(from: Coords, to: Coords): number {
  const lat1 = toRad(from.latitude);
  const lat2 = toRad(to.latitude);
  const dLng = toRad(to.longitude - from.longitude);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  // atan2 returns -180..180; the modulo brings it to 0..360 in one step and
  // handles the negative half without a branch.
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

const POINTS = [
  'north',
  'northeast',
  'east',
  'southeast',
  'south',
  'southwest',
  'west',
  'northwest',
] as const;

/**
 * `'northeast'` — eight points, which is as precise as the words deserve.
 *
 * Sixteen points means "north-northeast", which nobody uses to orient
 * themselves and which implies a precision a Balanced-accuracy GPS reading
 * does not have. Four is too coarse: half the property is "east" of the Magic
 * Kingdom resorts.
 *
 * The 22.5-degree offset is what makes north a SECTOR rather than a boundary.
 * Flooring the raw bearing would put 350 degrees in the last bucket and 10
 * degrees in the first, so two directions a person would both call north
 * would come out as "northwest" and "north".
 */
export function compassPoint(bearing: number): string {
  const sector = Math.floor((((bearing % 360) + 360 + 22.5) % 360) / 45);
  return POINTS[sector % 8];
}

/**
 * How close is close enough that a direction is noise.
 *
 * `Accuracy.Balanced` is tens of metres, so inside that radius the bearing is
 * mostly reporting the error in the reading — and "90 ft southwest" while
 * standing at the door is worse than useless, because it sends somebody
 * looking. 40 m is about the footprint of a restaurant plus its queue.
 */
export const HERE_RADIUS_M = 40;

/**
 * "450 ft northeast" / "You are here".
 *
 * One function because the distance and the direction are read as one phrase
 * and the near case has to suppress BOTH — a caller that formatted them
 * separately would have to know about `HERE_RADIUS_M` to do that.
 */
export function formatHeading(from: Coords, to: Coords): string {
  const metres = metresBetween(from, to);
  if (metres <= HERE_RADIUS_M) return 'You are here';
  return `${formatDistance(metres)} ${compassPoint(bearingBetween(from, to))}`;
}

/** Sorts a copy by distance from `from`, with un-placed items last. */
export function sortByDistance<T extends Positioned>(items: T[], from: Coords): T[] {
  return [...items].sort((a, b) => {
    if (a.lat == null || a.lng == null) return 1;
    if (b.lat == null || b.lng == null) return -1;
    return (
      metresBetween(from, { latitude: a.lat, longitude: a.lng }) -
      metresBetween(from, { latitude: b.lat, longitude: b.lng })
    );
  });
}
