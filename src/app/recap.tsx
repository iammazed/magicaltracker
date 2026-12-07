import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';

import { RecapCard } from '@/components/recap-card';
import { Section } from '@/components/section';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { useBottomInset } from '@/hooks/use-bottom-inset';
import { PARKS } from '@/hooks/use-passport';
import { useResorts } from '@/hooks/use-resorts';
import { useSteps } from '@/hooks/use-steps';
import { useTheme } from '@/hooks/use-theme';
import { useTrips } from '@/hooks/use-trips';
import { useVenues } from '@/hooks/use-venues';
import { useVisits } from '@/hooks/use-visits';
import { formatRange, formatShort } from '@/lib/calendar';
import { tapSaved } from '@/lib/haptics';
import { formatMoney, formatMoneyWhole } from '@/lib/money';
import { recapFigures, recapFor, shortCount } from '@/lib/recap';
import { spendCaveat, spendWithin } from '@/lib/spend';
import { shareViewAsPng } from '@/lib/share-image';

/**
 * What the trip came to.
 *
 * **The app marked the beginning of a trip and not the end of one.** There is
 * a countdown, a day planner and now a booking list, and then the last day
 * passes and the trip card says "Complete" — at precisely the moment somebody
 * is on a plane home with a week's worth of meals logged and something to say
 * about it. That moment is also the one time in the year people post about
 * Disney, and the share card is this app's only organic acquisition channel.
 *
 * **Free, permanently.** Not generosity — arithmetic. `share.tsx` records the
 * reasoning for the passport card and it holds here unchanged: a card behind
 * the paywall is only ever posted by people who already paid, which is the
 * one place a gate costs more than it earns. The two features shipped
 * alongside this one are both premium because both sell PLANNING; a keepsake
 * is not planning.
 *
 * ## Past trips only
 *
 * A recap of a trip that is still happening is a half-finished one, and the
 * share button would be inviting somebody to post Tuesday. The trip screen
 * only offers this once the end date has passed, and this screen says so
 * rather than rendering a partial card, so a hand-typed URL cannot produce a
 * misleading image either.
 *
 * ## Named things stay on the screen; the image is counts
 *
 * The best meal and the first-timers are below, where the only person reading
 * them is the person who ate them. `recap-card.tsx` carries the trip's name,
 * its dates and up to four numbers and nothing else — see that file for why
 * the name and dates are the one place this card says more than the passport
 * card does.
 */
export default function RecapScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();
  const bottomInset = useBottomInset();
  const { width } = useWindowDimensions();

  const { trips } = useTrips();
  const { visits, stays, loading } = useVisits();
  const { data: venues } = useVenues();
  const { data: resorts } = useResorts();
  const steps = useSteps();

  const cardRef = useRef<View>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trip = trips.find((t) => t.id === id) ?? null;
  const venueById = useMemo(() => new Map(venues.map((v) => [v.id, v])), [venues]);
  const resortName = useMemo(
    () => new Map(resorts.map((r) => [r.id, r.name])),
    [resorts],
  );

  /**
   * Steps are read as a total across the trip's dates, and come back zero
   * whenever they cannot be known — no pedometer, motion access declined, or
   * simply a different phone, since `step_days` is local-only on purpose.
   * `recapFigures` drops the figure at zero rather than printing it.
   */
  const walked = trip ? steps.totalBetween(trip.start_date, trip.end_date) : 0;

  /**
   * What the trip cost.
   *
   * **On the screen and never on the card**, which is the same kind of
   * decision `share-card.tsx` records about what a public image may carry.
   * The card holds the trip's name, its dates and counts; what somebody
   * spent on holiday is the most personal number this app stores, and the
   * one thing on here that would be actively unwelcome in a feed. It is also
   * why it is not in `recapFigures` — a figure in that list is a candidate
   * for the card by construction.
   */
  const spend = trip ? spendWithin(visits, trip.start_date, trip.end_date) : null;

  const recap = useMemo(
    () =>
      trip
        ? recapFor({ trip, visits, stays, venueById, parkIds: PARKS, steps: walked })
        : null,
    [trip, visits, stays, venueById, walked],
  );

  if (loading) {
    return (
      <ThemedView style={styles.center}>
        <Stack.Screen options={{ title: '' }} />
        <ActivityIndicator color={theme.accent} />
      </ThemedView>
    );
  }

  if (!trip || !recap) {
    return (
      <ThemedView style={styles.center}>
        <Stack.Screen options={{ title: 'Trip recap' }} />
        <ThemedText type="smallBold">Trip not found</ThemedText>
      </ThemedView>
    );
  }

  const cardWidth = Math.min(width - Spacing.three * 2, 380);
  const figures = recapFigures(recap);

  const onShare = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await shareViewAsPng(cardRef, `${trip.name} — your trip recap`);
      tapSaved();
    } catch (e) {
      // A cancelled share sheet does not reject on iOS, so anything landing
      // here is a capture that genuinely failed and has to be said — the
      // alternative is a button that silently does nothing.
      setError(e instanceof Error ? e.message : 'Could not create the image.');
    } finally {
      setBusy(false);
    }
  };

  const best = recap.best;
  const bestName = best ? venueById.get(best.venueId)?.name ?? best.venueId : null;

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: 'Trip recap' }} />
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: bottomInset + Spacing.five },
        ]}
      >
        {/*
          `collapsable={false}` is required: React Native flattens a view with
          no styling of its own out of the native hierarchy, and a view that
          does not exist natively cannot be snapshotted. The failure is a null
          ref that looks like a bug in view-shot.
        */}
        <View ref={cardRef} collapsable={false} style={styles.cardHolder}>
          <RecapCard
            width={cardWidth}
            title={trip.name}
            range={formatRange(trip.start_date, trip.end_date)}
            figures={figures}
          />
        </View>

        <Pressable
          onPress={onShare}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel="Share this trip recap as an image"
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: theme.gold, opacity: pressed || busy ? 0.75 : 1 },
          ]}
        >
          {busy ? (
            <ActivityIndicator color={theme.onGold} />
          ) : (
            <ThemedText style={[styles.buttonText, { color: theme.onGold }]}>
              Share this card
            </ThemedText>
          )}
        </Pressable>

        {error ? (
          <ThemedText type="small" style={{ color: theme.danger, textAlign: 'center' }}>
            {error}
          </ThemedText>
        ) : null}

        {/* ── Everything the card deliberately leaves off ───────── */}
        {recap.meals === 0 ? (
          <ThemedText type="small" themeColor="textFaint" style={styles.empty}>
            Nothing was logged on these dates, so the card has the trip and not
            the meals. Anything you log against a day inside the trip turns up
            here.
          </ThemedText>
        ) : (
          /* The scroll container centres its children so the square card
             sits in the middle of the page, which leaves every section
             shrink-wrapped to its own text unless it is told to stretch. */
          <View style={styles.sections}>
            {best && bestName ? (
              <Section title="Best meal of the trip">
                <Pressable
                  onPress={() =>
                    router.push({ pathname: '/venue/[id]', params: { id: best.venueId } })
                  }
                  accessibilityRole="button"
                  style={[
                    styles.row,
                    { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                  ]}
                >
                  <View style={styles.rowMain}>
                    <ThemedText type="smallBold" numberOfLines={1}>
                      {bestName}
                    </ThemedText>
                    <ThemedText type="small" themeColor="textFaint">
                      {formatShort(best.on)}
                    </ThemedText>
                  </View>
                  <ThemedText type="small" style={{ color: theme.goldText }}>
                    {'★'.repeat(best.rating)}
                  </ThemedText>
                </Pressable>
              </Section>
            ) : null}

            {recap.firsts.length ? (
              <Section
                title={`First time · ${recap.firsts.length}`}
                caption="Places this trip was your first."
              >
                {recap.firsts.map((venueId) => (
                  <Pressable
                    key={venueId}
                    onPress={() =>
                      router.push({ pathname: '/venue/[id]', params: { id: venueId } })
                    }
                    accessibilityRole="button"
                    style={[
                      styles.row,
                      { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                    ]}
                  >
                    <ThemedText type="small" numberOfLines={1} style={styles.rowMain}>
                      {venueById.get(venueId)?.name ?? venueId}
                    </ThemedText>
                  </Pressable>
                ))}
              </Section>
            ) : null}

            {spend && spend.counted > 0 ? (
              <Section
                title="What it cost"
                caption="Only on this screen — never on the card"
              >
                <View
                  style={[
                    styles.row,
                    { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                  ]}
                >
                  <View style={styles.rowMain}>
                    <ThemedText type="smallBold">
                      {formatMoneyWhole(spend.cents)}
                    </ThemedText>
                    <ThemedText type="small" themeColor="textFaint">
                      {spendCaveat(spend)}
                    </ThemedText>
                  </View>
                  {spend.perMeal != null ? (
                    <ThemedText type="small" themeColor="textFaint">
                      {formatMoney(spend.perMeal)} a meal
                    </ThemedText>
                  ) : null}
                </View>
              </Section>
            ) : null}

            {recap.resorts.length ? (
              <Section title="Where you slept">
                {recap.resorts.map((resortId) => (
                  <Pressable
                    key={resortId}
                    onPress={() =>
                      router.push({ pathname: '/resort/[id]', params: { id: resortId } })
                    }
                    accessibilityRole="button"
                    style={[
                      styles.row,
                      { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                    ]}
                  >
                    <ThemedText type="small" numberOfLines={1} style={styles.rowMain}>
                      {resortName.get(resortId) ?? resortId}
                    </ThemedText>
                  </Pressable>
                ))}
              </Section>
            ) : null}
          </View>
        )}

        {/* Steps as a sentence rather than a section, because it is one
            number and it is only sometimes there. Steps and NOT miles — see
            `recap.ts` and the Steps section of AGENTS.md: a stride estimate
            guessed from height is wrong by a wide margin for most people, and
            a distance on an image somebody posts invites an argument the app
            cannot win. */}
        {recap.steps ? (
          <ThemedText type="small" themeColor="textSecondary" style={styles.note}>
            You walked {shortCount(recap.steps)} steps on this trip.
          </ThemedText>
        ) : null}

        <ThemedText type="small" themeColor="textFaint" style={styles.note}>
          The image is made on your phone and is not uploaded anywhere. It
          carries the trip&apos;s name, its dates and the counts above it —
          never a restaurant, a rating or a photo.
        </ThemedText>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: {
    padding: Spacing.three,
    paddingTop: Spacing.four,
    gap: Spacing.four,
    alignItems: 'center',
  },
  cardHolder: { borderRadius: Radius.large, overflow: 'hidden' },
  button: {
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
    borderRadius: Radius.medium,
  },
  buttonText: { fontSize: 16, fontWeight: '700' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.medium,
    borderWidth: StyleSheet.hairlineWidth,
  },
  rowMain: { flex: 1, gap: 1 },
  sections: { alignSelf: 'stretch', gap: Spacing.four },
  empty: { textAlign: 'center', lineHeight: 18, alignSelf: 'stretch' },
  note: { textAlign: 'center', lineHeight: 18, alignSelf: 'stretch' },
});
