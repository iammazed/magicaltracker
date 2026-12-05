import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, StyleSheet } from 'react-native';

import { CatalogMap } from '@/components/catalog-map';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useNearby } from '@/hooks/use-nearby';
import { useResorts } from '@/hooks/use-resorts';
import { useTheme } from '@/hooks/use-theme';
import { useAreas, useVenues } from '@/hooks/use-venues';
import { useVisits } from '@/hooks/use-visits';
import { resortPlaces, venuePlaces } from '@/lib/map-places';

/**
 * One place on the app's own map, reached from its detail screen.
 *
 * This replaced handing the coordinates to Apple Maps. Apple Maps answers a
 * different question: it knows where the building is and nothing about
 * whether you have eaten there, what else is in walking distance, or which
 * of those you have not tried. Leaving the app to be told "Magic Kingdom
 * Park" was the worst of both — no directions worth having inside a park you
 * cannot drive through, and none of the context the catalog already holds.
 *
 * **The whole catalog is plotted, not the one place.** A single pin on an
 * empty map is a coordinate; the neighbours are the reason to look. Tapping
 * one opens it, so this doubles as "what else is near here".
 *
 * A pushed route rather than a map embedded in the detail screen: mounting a
 * `MapView` is not cheap, and every restaurant you open would pay for one
 * whether or not you looked at it.
 *
 * It is NOT the Dining or Resorts tab with a pin pre-selected. Jumping the
 * user into a tab rewrites which tab they were on, and the back gesture then
 * returns to that tab's list rather than to the restaurant they came from.
 *
 * ## "Where am I?" is as close to directions as this app should get
 *
 * Asked for as in-app directions, so that nobody has to swivel out to Apple
 * Maps. The honest answer is that the app cannot route and should not pretend
 * to, and the reasons are worth keeping because they will come up again:
 *
 * - **`react-native-maps` has no routing.** It draws `Polyline`, `Polygon`,
 *   `Circle` and `Geojson` — geometry you supply. There is no `MKDirections`
 *   binding anywhere in the package.
 * - **Every way to get one costs a binary or a bill.** The MKDirections
 *   wrappers are native modules, so a fingerprint change and a fortnight of
 *   TestFlight to ship a route line. The JS-only option is the Google
 *   Directions API: a billed key embedded in a shipped app, charged per
 *   request. OSM-backed routing is the cheap good one and is already ruled out
 *   here — ODbL share-alike into a paid app, detector only.
 * - **And the route would be wrong where it matters most.** There are no
 *   public roads inside a park, general routing engines have almost no
 *   pedestrian network on private land, and the way people actually move
 *   around is the monorail, the Skyliner, the boats and the buses — which no
 *   routing engine models and Disney's own app does. Paying for a worse answer
 *   than the button it replaces is the "compromise that reads as a bug" this
 *   codebase keeps running into.
 *
 * **A straight line was deliberately NOT drawn, for the same reason.** A
 * polyline from the Polynesian to Magic Kingdom crosses Seven Seas Lagoon and
 * reads as "walk this way". The distance and the compass point say the same
 * true thing without implying a path, and the aerial layer underneath already
 * shows where the water and the walkways are — which is more than Apple Maps
 * will tell you inside the berm.
 *
 * So the control answers the question somebody standing in a park actually
 * has: which way, and how far. `Directions ↗` stays on the detail screen for
 * the case it is genuinely good at, which is driving to the property.
 */

export default function ShowOnMapScreen() {
  const { id, kind } = useLocalSearchParams<{ id: string; kind?: string }>();
  const router = useRouter();
  const theme = useTheme();
  const resort = kind === 'resort';

  const venues = useVenues();
  const resorts = useResorts();
  const { data: areas } = useAreas();
  const { byVenue, byResort } = useVisits();
  /**
   * Free, and that is a decision rather than an oversight.
   *
   * `useNearby` also backs the premium nearest-first sort, which is why it
   * exposes `located` and `sorting` separately — this screen calls `locate()`
   * and never touches `sorting`, so asking where you are cannot switch a
   * paid-for sort on over on the Dining tab. Orientation helps somebody find
   * the place they are about to log, and data entry is never paywalled here.
   */
  const nearby = useNearby();

  const locate = useCallback(() => {
    void (async () => {
      const ok = await nearby.locate();
      if (ok) return;
      // iOS will not show the system prompt a second time, so a denial is
      // final and a button that silently does nothing reads as broken. The
      // alert names the only place it can actually be changed.
      Alert.alert(
        'Location is off',
        'MagicalTracker needs location to show where you are on the map. You can turn it on in Settings.',
        [
          { text: 'Not now', style: 'cancel' },
          { text: 'Open Settings', onPress: () => void Linking.openSettings() },
        ],
      );
    })();
  }, [nearby]);

  const areaName = useMemo(
    () => Object.fromEntries(areas.map((a) => [a.id, a.name])),
    [areas],
  );

  const places = useMemo(
    () =>
      resort ? resortPlaces(resorts.data) : venuePlaces(venues.data, areaName),
    [resort, resorts.data, venues.data, areaName],
  );

  const doneIds = useMemo(
    () => new Set(resort ? byResort.keys() : byVenue.keys()),
    [resort, byResort, byVenue],
  );

  const here = places.find((p) => p.id === id);
  const loading = resort ? resorts.loading : venues.loading;

  /**
   * The map must not mount before the catalog has loaded.
   *
   * `CatalogMap` reads `focusId` out of `places` once, on its first render,
   * to frame the opening camera — the alternative, re-framing whenever
   * `places` changes, would yank the camera back from wherever the user had
   * panned to. So an empty first render is a map that opens on the whole of
   * Walt Disney World and never corrects itself.
   */
  if (loading && !here) {
    return (
      <ThemedView style={styles.center}>
        <Stack.Screen options={{ title: '' }} />
        <ActivityIndicator color={theme.accent} />
      </ThemedView>
    );
  }

  if (!here || here.lat == null || here.lng == null) {
    return (
      <ThemedView style={styles.center}>
        <Stack.Screen options={{ title: '' }} />
        <ThemedText type="smallBold">Not on the map</ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
          The catalog has no location for this place yet.
        </ThemedText>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen
        options={{
          title: here.name,
          /**
           * In the header rather than on the map.
           *
           * The map's own chrome is one centred column for a reason recorded
           * in `catalog-map.tsx` — two overlays whose widths depend on their
           * text collide on a phone — and the bottom of the map is where the
           * selected place's card sits, which on this screen is up from the
           * first frame. The header is empty, always visible, and is where a
           * screen-level action belongs.
           */
          headerRight: () => (
            <Pressable
              onPress={nearby.located ? () => void nearby.refresh() : locate}
              disabled={nearby.status === 'asking'}
              accessibilityRole="button"
              accessibilityLabel={
                nearby.located
                  ? 'Update where you are'
                  : 'Show where you are on the map'
              }
              hitSlop={8}
            >
              <ThemedText type="small" style={{ color: theme.accentText }}>
                {nearby.status === 'asking'
                  ? 'Locating…'
                  : nearby.located
                    ? 'Update'
                    : 'Where am I?'}
              </ThemedText>
            </Pressable>
          ),
        }}
      />
      <CatalogMap
        places={places}
        doneIds={doneIds}
        doneLabel={resort ? 'stayed at' : 'visited'}
        focusId={id}
        // Gated on the grant we already hold, never on intent: passing true
        // before permission makes the MAP ask, and the prompt has to come from
        // the button above so it arrives with a reason attached.
        showsUser={nearby.located}
        userAt={nearby.coords}
        // Opening the place you arrived from goes BACK, rather than pushing a
        // second copy of the screen that is already underneath this one.
        // Tapping a neighbour pushes, which is what makes the map a way to
        // find somewhere new rather than a dead end.
        onOpen={(p) => {
          if (p.id === id) {
            router.back();
            return;
          }
          router.push(
            resort
              ? { pathname: '/resort/[id]', params: { id: p.id } }
              : { pathname: '/venue/[id]', params: { id: p.id } },
          );
        }}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    padding: Spacing.four,
  },
  centerText: { textAlign: 'center', maxWidth: 320 },
});
