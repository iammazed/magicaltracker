// FIRST, and the order is load-bearing: imports evaluate top-down, so this is
// what gets Sentry running before SQLiteProvider starts migrating. A crash in
// a migration is precisely the one nobody can reproduce by hand.
import '@/lib/sentry';

import * as Sentry from '@sentry/react-native';
import {
  DarkTheme,
  DefaultTheme,
  Stack,
  ThemeProvider,
  type ErrorBoundaryProps,
} from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import * as SplashScreen from 'expo-splash-screen';
import { Pressable, ScrollView, StyleSheet, Text, View, useColorScheme } from 'react-native';

import { AchievementBanner } from '@/components/achievement-banner';
import { UpdateBanner } from '@/components/update-banner';
import { WidgetSync } from '@/components/widget-sync';
import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { AchievementsProvider } from '@/hooks/use-achievements';
import { AuthProvider } from '@/hooks/use-auth';
import { BrandFontsProvider } from '@/hooks/use-brand-fonts';
import { CatalogProvider } from '@/hooks/use-catalog';
import { CatalogFiltersProvider } from '@/hooks/use-catalog-filters';
import { ChallengeMarksProvider } from '@/hooks/use-challenge-marks';
import { NearbyProvider } from '@/hooks/use-nearby';
import { PremiumProvider } from '@/hooks/use-premium';
import { RemindersProvider } from '@/hooks/use-reminders';
import { ProfileProvider } from '@/hooks/use-profile';
import { SyncProvider } from '@/hooks/use-sync';
import { TripsProvider } from '@/hooks/use-trips';
import { VisitsProvider } from '@/hooks/use-visits';
import { DATABASE_NAME, migrate } from '@/lib/local-db';

SplashScreen.preventAutoHideAsync();

/**
 * Anything that throws while rendering lands here.
 *
 * Expo Router picks this up from the named export. Without it a render error
 * in any screen shows a black screen once the splash has been dismissed,
 * which says nothing and sent me looking in the wrong place for an afternoon.
 * Deliberately styled with literals rather than tokens: this has to work even
 * when the thing that broke is the theme.
 */
function AppErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <View style={styles.errorRoot}>
      <ScrollView contentContainerStyle={styles.errorScroll}>
        <Text style={styles.errorTitle}>Something broke</Text>
        <Text style={styles.errorMessage}>{error.message}</Text>
        {error.stack ? <Text style={styles.errorStack}>{error.stack}</Text> : null}
        <Pressable onPress={() => void retry()} style={styles.errorButton}>
          <Text style={styles.errorButtonText}>Try again</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

/**
 * The boundary above, wrapped so Sentry actually hears about the error.
 *
 * This is not belt-and-braces. **A render error caught by a boundary does not
 * reach Sentry on its own** — React considers it handled the moment the
 * boundary renders, so it never reaches the global `ErrorUtils` handler the
 * SDK hooks. Every screen that threw would have shown "Something broke" to
 * the user and reported precisely nothing, which is the worst of both: the
 * failure is visible to the one person who cannot fix it and invisible to the
 * one who can.
 *
 * The wrapper captures the error with the route name, path and params
 * attached, and leaves the UI above exactly as it was.
 */
export const ErrorBoundary = Sentry.wrapExpoRouterErrorBoundary(AppErrorBoundary);


/**
 * Root navigator — a Stack, with the tab group as its first screen.
 *
 * NativeTabs alone cannot push screens, so anything that opens ON TOP of the
 * tabs (venue detail, log-visit sheet, /theme) must be declared here rather
 * than inside `(tabs)`.
 */
function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <SQLiteProvider
      databaseName={DATABASE_NAME}
      onInit={migrate}
      // A migration or seed that throws otherwise fails silently and leaves
      // the children unmounted, which looks identical to a hang.
      onError={(e) => console.error('[local-db] init failed:', e)}
    >
      <BrandFontsProvider>
      <AuthProvider>
      {/* Above everything that greets by name, and outside the catalog and
          visit stores because it depends on neither — it is one settings
          row, read once. */}
      <ProfileProvider>
      <PremiumProvider>
      <NearbyProvider>
      <CatalogProvider>
        <CatalogFiltersProvider>
        <VisitsProvider>
          {/* Sync is innermost on purpose: it has to be able to refresh EVERY
              store after a pull or a wipe. Mounted above TripsProvider it
              could only refresh visits, so pulled trips stayed invisible and
              a wiped account's trips stayed on screen. Manual quest marks
              sync too, so they sit above it for the same reason. */}
          <ChallengeMarksProvider>
          <TripsProvider>
            <SyncProvider>
            {/* Below TripsProvider and the catalog, which are its two inputs
                — it schedules from trip dates and needs a resort's
                `ownership` to know which of Disney's two booking rules
                applies. Below SyncProvider too, so a trip pulled from
                another phone is reminded about: the reconcile is keyed on
                the trips array, which a pull refreshes. */}
            <RemindersProvider>
            {/* Inside the catalog and visit stores, because it derives
                milestones from both. */}
            <AchievementsProvider>
        <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
          <AnimatedSplashOverlay />
          {/* Renders nothing; it keeps the home screen widget's timeline in
              step with the trips on the device. Sits here because it needs
              TripsProvider and the resort catalog above it, and SyncProvider
              too — a trip pulled from another phone has to reach the widget,
              and the reconcile is keyed on the trips array a pull refreshes.
              Exactly the placement RemindersProvider needs, for the same
              reasons. */}
          <WidgetSync />
            <Stack
              screenOptions={{
                /**
                 * Chevron only, no back label.
                 *
                 * iOS defaults to labelling the back button with the PREVIOUS
                 * screen's title, and the previous screen here is the tab
                 * group — which has no title, so navigation fell back to the
                 * route name and the button read "< (tabs)".
                 *
                 * Giving `(tabs)` a title would not fix it either: one title
                 * has to serve four tabs, so opening a restaurant from Dining
                 * would show "< Home". A bare chevron is both correct and
                 * what Apple falls back to when a label will not fit.
                 */
                headerBackButtonDisplayMode: 'minimal',
              }}
            >
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="venue/[id]" options={{ title: '' }} />
              <Stack.Screen name="resort/[id]" options={{ title: '' }} />
              <Stack.Screen name="trip/[id]" options={{ title: '' }} />
              {/* Titled from the screen, which knows the challenge's name. */}
              <Stack.Screen name="challenge/[id]" />
              {/* Title comes from the screen, which knows the place's name. */}
              <Stack.Screen name="show-on-map" />
              <Stack.Screen
                name="new-trip"
                // No title: TripPlanner carries its own heading inside the
                // card, and a header saying the same thing above it was the
                // duplication that made the heading look bolted on.
                options={{ title: '', presentation: 'modal' }}
              />
              <Stack.Screen
                name="log-visit"
                options={{ title: 'Log a visit', presentation: 'modal' }}
              />
              <Stack.Screen
                name="log-stay"
                options={{ title: 'Log a stay', presentation: 'modal' }}
              />
              <Stack.Screen
                name="filters"
                options={{ title: 'Filters', presentation: 'modal' }}
              />
              <Stack.Screen
                name="paywall"
                options={{ title: '', presentation: 'modal' }}
              />
              <Stack.Screen
                name="share"
                options={{ title: 'Share', presentation: 'modal' }}
              />
              {/* A separate route from "share" rather than a mode of it. The
                  passport card is one number about you and this is a list
                  about one trip; they have different props, different shapes
                  and different buttons, and the only thing they share is the
                  capture helper. */}
              <Stack.Screen
                name="trip-share"
                options={{ title: 'Share', presentation: 'modal' }}
              />
              {/* The diary. A pushed route rather than a sixth tab: five is
                  iOS's maximum before the rest collapse into "More", and the
                  way in is "Recently logged" on Home, which is a four-row
                  preview of this exact list. */}
              <Stack.Screen name="journal" options={{ title: 'Journal' }} />
              <Stack.Screen name="settings" options={{ title: 'Settings' }} />
              {/* How to add the widget. A pushed screen rather than a modal
                  because it is reference, not a task: somebody reads a step,
                  leaves to do it on the home screen, and comes back. The
                  control it describes is in iOS, so this is the only place
                  the app can explain it at all. */}
              <Stack.Screen
                name="add-widget"
                options={{ title: 'Home screen widget' }}
              />
              <Stack.Screen
                name="sign-in"
                options={{ title: '', presentation: 'modal' }}
              />
              {/* Where the magic link lands. A route has to exist for the
                  deep link's path or expo-router renders Unmatched Route over
                  a session that actually succeeded. No header and no back
                  gesture: it is an interstitial that redirects itself. */}
              <Stack.Screen
                name="auth"
                options={{ headerShown: false, gestureEnabled: false }}
              />
              {/* Full screen, no header, not dismissable by a swipe: it is the
                  first thing a new install shows and backing out of it halfway
                  would leave the passport half-seeded with no way back in. */}
              <Stack.Screen
                name="onboarding"
                options={{
                  headerShown: false,
                  presentation: 'fullScreenModal',
                  gestureEnabled: false,
                }}
              />
              <Stack.Screen
                name="theme"
                options={{ title: 'Design tokens', presentation: 'modal' }}
              />
            </Stack>
            {/* After the Stack, so it draws over every screen including the
                modals. The visit that completes a challenge is logged in one
                of those modals, and a celebration confined to the Passport
                tab would fire where nobody is standing. */}
            <AchievementBanner />
            {/* Bottom, so it cannot collide with the achievement banner, and
                outside the Stack for the same reason that one is: an update
                lands whenever it lands, including while a modal is open. */}
            <UpdateBanner />
        </ThemeProvider>
            </AchievementsProvider>
            </RemindersProvider>
            </SyncProvider>
          </TripsProvider>
          </ChallengeMarksProvider>
        </VisitsProvider>
        </CatalogFiltersProvider>
      </CatalogProvider>
      </NearbyProvider>
      </PremiumProvider>
      </ProfileProvider>
      </AuthProvider>
      </BrandFontsProvider>
    </SQLiteProvider>
  );
}

/**
 * `Sentry.wrap` adds the touch-event breadcrumbs and the app-start timings.
 * It has to go on the ROOT component — wrapping anything lower would only see
 * part of the tree, and app start would already be over by the time it mounted.
 */
export default Sentry.wrap(RootLayout);

const styles = StyleSheet.create({
  errorRoot: { flex: 1, backgroundColor: '#0C1418' },
  errorScroll: { padding: 24, paddingTop: 72, gap: 12 },
  errorTitle: { color: '#E6EEEE', fontSize: 22, fontWeight: '700' },
  errorMessage: { color: '#E58A78', fontSize: 15, lineHeight: 21 },
  errorStack: { color: '#6E858D', fontSize: 11, lineHeight: 16 },
  errorButton: {
    marginTop: 12,
    alignSelf: 'flex-start',
    backgroundColor: '#2FB5AF',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 999,
  },
  errorButtonText: { color: '#052322', fontWeight: '700' },
});
