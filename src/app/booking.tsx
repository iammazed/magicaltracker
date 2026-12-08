import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { PremiumTeaser } from '@/components/premium-gate';
import { Section } from '@/components/section';
import { SkyCard, Stars } from '@/components/sky-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { useBottomInset } from '@/hooks/use-bottom-inset';
import { usePremium } from '@/hooks/use-premium';
import { useResorts } from '@/hooks/use-resorts';
import { useTheme } from '@/hooks/use-theme';
import { useTrips } from '@/hooks/use-trips';
import { useVenues } from '@/hooks/use-venues';
import { formatDate, formatShort } from '@/lib/calendar';
import { todayISO, type TripPlan } from '@/lib/local-db';
import {
  BOOKING_OPENS_AT,
  BOOKING_WINDOW_DAYS,
  RESORT_STAY_DAYS,
  bookingOrder,
  bookingWindow,
  stayKind,
  type RankedPlan,
} from '@/lib/booking';
import { isValidTime, formatTime } from '@/lib/clock';

/**
 * Booking day: the sixty-day mark, and the order to work it in.
 *
 * **The single most stressful date in planning a Walt Disney World trip, and
 * the app had no word for it.** Dining opens sixty days out at 6:00am
 * Eastern, every table worth having goes in the first few minutes, and until
 * this screen existed MagicalTracker knew the trip's start date and knew
 * which meals were booked without ever joining the two. The sum is trivial.
 * Not doing it was the gap.
 *
 * The maths is all in `src/lib/booking.ts`, tested headlessly, and the three
 * policy numbers live there as named constants so Disney changing the window
 * is one edit.
 *
 * ## It is an order, not a prediction
 *
 * There is no availability feed behind this and there is not going to be. The
 * ranking comes from columns the catalog already carries — signature,
 * character dining, whether reservations are recommended, price — which is
 * enough to say "go for Cinderella's Royal Table before Via Napoli" and not
 * enough to say whether either has a table at seven. The copy says as much,
 * because a priority list that reads as a promise is worse than no list.
 *
 * ## Premium, and exactly which part of it is premium
 *
 * The countdown and the order are the paid feature. **Ticking something as
 * booked is not** — `toggleBooked` has always been free on the trip screen,
 * and gating a screen that writes the same column would be paywalling data
 * entry somebody is already doing, which is the one thing this codebase's
 * premium rule forbids. The pill is here too because having to leave the list
 * to record what you just got would be absurd; a free user simply reaches it
 * on the trip screen instead, exactly as before.
 */
export default function BookingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();
  const bottomInset = useBottomInset();
  const { isPremium } = usePremium();
  const { trips, plansFor, toggleBooked } = useTrips();
  const { data: venues } = useVenues();
  const { data: resorts } = useResorts();

  const trip = trips.find((t) => t.id === id) ?? null;
  const venueById = useMemo(() => new Map(venues.map((v) => [v.id, v])), [venues]);

  const plans = trip ? plansFor(trip.id) : [];
  const order = useMemo(() => bookingOrder(plans, venueById), [plans, venueById]);

  if (!trip) {
    return (
      <ThemedView style={styles.center}>
        <Stack.Screen options={{ title: 'Booking day' }} />
        <ThemedText type="smallBold">Trip not found</ThemedText>
      </ThemedView>
    );
  }

  /**
   * Guarded as well as gated.
   *
   * Nothing routes here without premium — the trip screen shows a teaser that
   * opens the paywall instead — so this is the second lock the premium rules
   * ask for rather than the first. It renders the pitch rather than bouncing,
   * because a screen that closes itself is indistinguishable from a crash.
   */
  if (!isPremium) {
    return (
      <ThemedView style={styles.container}>
        <Stack.Screen options={{ title: 'Booking day' }} />
        <ScrollView contentContainerStyle={styles.scroll}>
          <PremiumTeaser feature="booking" />
        </ScrollView>
      </ThemedView>
    );
  }

  const today = todayISO();
  const w = bookingWindow(
    trip,
    today,
    stayKind(trip, trip.resort_id ? resorts.find((r) => r.id === trip.resort_id) : undefined),
  );

  const eyebrow =
    w.state === 'waiting'
      ? 'BOOKING OPENS'
      : w.state === 'open'
        ? 'BOOKING IS OPEN'
        : 'THIS TRIP IS OVER';

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: 'Booking day' }} />
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: bottomInset + Spacing.five }]}
      >
        <SkyCard style={styles.hero}>
          <Stars />
          <View style={styles.heroInner}>
            <ThemedText style={styles.heroEyebrow}>{eyebrow}</ThemedText>
            {w.state === 'waiting' ? (
              <View style={styles.countRow}>
                <ThemedText style={styles.count}>{w.inDays}</ThemedText>
                <ThemedText style={styles.countUnit}>
                  {w.inDays === 1 ? 'day away' : 'days away'}
                </ThemedText>
              </View>
            ) : (
              <ThemedText style={styles.count}>
                {w.state === 'open' ? 'Now' : 'Closed'}
              </ThemedText>
            )}
            <ThemedText style={styles.heroMeta}>
              {formatShort(w.opensOn)} · {BOOKING_OPENS_AT}
            </ThemedText>
            {/* Spelled out as well as shortened, because this is a date
                somebody is about to set an alarm for and "Tue, Feb 2" alone
                leaves the year to be inferred on a trip planned eighteen
                months out. */}
            <ThemedText style={styles.heroMeta}>{formatDate(w.opensOn)}</ThemedText>
          </View>
        </SkyCard>

        {/* ── The rule ─────────────────────────────────────────────
            Stated rather than assumed, and which one applies turns on
            `ownership` rather than on whether any hotel was named. Getting it
            wrong in either direction costs somebody their dining, and the two
            directions are not the same size: being told to come back daily
            when you need not is a nuisance, where being told the whole stay
            opens at once when it does not is nine days of counter service.
            `stayKind` leans to the nuisance for that reason. */}
        <View
          style={[
            styles.rule,
            { backgroundColor: theme.backgroundElement, borderColor: theme.border },
          ]}
        >
          {/* First, because it is the only line on the screen that is about
              TODAY. A rolling window has been "open" for weeks by the time
              anybody reads this, so "open" is not news — which date opens
              this morning is. */}
          {w.rollingToday ? (
            <ThemedText type="smallBold">
              Today is the morning {formatShort(w.rollingToday)} opens.
            </ThemedText>
          ) : null}
          <ThemedText type="small">
            {w.kind === 'disney-resort'
              ? `You are at a Disney Resort hotel, so the whole stay opens at once — ${BOOKING_WINDOW_DAYS} days before you check in.`
              : w.kind === 'other'
                ? `You are not at a Disney Resort hotel, so each day opens on its own — still ${BOOKING_WINDOW_DAYS} days ahead, one morning at a time.`
                : `No hotel on this trip yet. Until there is one, plan for each day opening on its own: ${BOOKING_WINDOW_DAYS} days ahead.`}
          </ThemedText>
          {w.tailFrom ? (
            <ThemedText type="small" themeColor="textSecondary">
              A resort stay books {RESORT_STAY_DAYS} days at a time, so this trip needs
              two mornings: everything up to {formatShort(w.tailFrom)} on{' '}
              {formatShort(w.opensOn)}, and the rest day by day through{' '}
              {formatShort(w.lastOpensOn)}.
            </ThemedText>
          ) : !w.wholeStay && w.lastOpensOn !== w.opensOn ? (
            <ThemedText type="small" themeColor="textSecondary">
              Your first day opens {formatShort(w.opensOn)} and your last opens{' '}
              {formatShort(w.lastOpensOn)}.
            </ThemedText>
          ) : null}
          {/* The honesty line. Everything above is arithmetic on Disney's
              published rules; everything below is a guess at difficulty, and
              the two should not be read in the same voice. */}
          <ThemedText type="small" themeColor="textFaint">
            The order below is how hard a table usually is to get, not what is
            available — nothing here can see Disney's availability.
          </ThemedText>
        </View>

        {plans.length === 0 ? (
          <Pressable
            onPress={() => router.push({ pathname: '/dining', params: { addToTrip: trip.id } })}
            accessibilityRole="button"
            style={[styles.dashed, { borderColor: theme.border }]}
          >
            <ThemedText type="small" style={{ color: theme.accentText }}>
              + Add restaurants to this trip first
            </ThemedText>
          </Pressable>
        ) : null}

        {order.book.length ? (
          <Section
            title="Book in this order"
            caption={
              order.book.length === 1
                ? 'One table to get.'
                : `${order.book.length} tables to get. Start at the top.`
            }
          >
            {order.book.map((row) => (
              <BookingRow
                key={row.plan.id}
                row={row}
                showRank
                onToggle={() => void toggleBooked(row.plan.id, !row.plan.booked)}
              />
            ))}
          </Section>
        ) : null}

        {order.walkUp.length ? (
          <Section
            title="No booking needed"
            caption="Walk up to these. Nothing to do at 6am."
          >
            {order.walkUp.map((row) => (
              <BookingRow
                key={row.plan.id}
                row={row}
                onToggle={() => void toggleBooked(row.plan.id, !row.plan.booked)}
              />
            ))}
          </Section>
        ) : null}

        {order.booked.length ? (
          <Section title={`Booked · ${order.booked.length}`}>
            {order.booked.map((row) => (
              <BookingRow
                key={row.plan.id}
                row={row}
                onToggle={() => void toggleBooked(row.plan.id, !row.plan.booked)}
              />
            ))}
          </Section>
        ) : null}
      </ScrollView>
    </ThemedView>
  );
}

/** When this meal is, if it has been placed on a day. */
function whenOf(plan: TripPlan): string | null {
  if (!plan.planned_on) return null;
  const day = formatShort(plan.planned_on);
  return isValidTime(plan.reservation_time)
    ? `${day} · ${formatTime(plan.reservation_time)}`
    : day;
}

function BookingRow({
  row,
  showRank,
  onToggle,
}: {
  row: RankedPlan;
  showRank?: boolean;
  onToggle: () => void;
}) {
  const theme = useTheme();
  const router = useRouter();
  const booked = !!row.plan.booked;
  const name = row.venue?.name ?? row.plan.venue_id;
  const when = whenOf(row.plan);

  return (
    <View
      style={[
        styles.row,
        { backgroundColor: theme.backgroundElement, borderColor: theme.border },
      ]}
    >
      {showRank ? (
        /* A number, not a stripe. The whole screen is one ordered list and
           the order IS the information, so it is spelled out rather than
           implied by position — somebody working down this list at 6am is
           being interrupted constantly and has to find their place again. */
        <View style={[styles.rank, { backgroundColor: theme.accent }]}>
          <ThemedText style={[styles.rankText, { color: theme.onAccent }]}>
            {row.rank}
          </ThemedText>
        </View>
      ) : null}
      <Pressable
        onPress={() =>
          router.push({ pathname: '/venue/[id]', params: { id: row.plan.venue_id } })
        }
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${row.why}${when ? `, ${when}` : ''}`}
        style={styles.rowMain}
      >
        <ThemedText type="smallBold" numberOfLines={1}>
          {name}
        </ThemedText>
        <ThemedText type="small" themeColor="textFaint" numberOfLines={1}>
          {row.why}
          {when ? ` · ${when}` : ''}
        </ThemedText>
      </Pressable>
      {/* Free, like every other copy of this control in the app. See the
          screen's own note: the window is the premium feature, the tick is
          data entry. */}
      <Pressable
        onPress={onToggle}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: booked }}
        accessibilityLabel={`${name}, ${booked ? 'booked' : 'not booked yet'}`}
        hitSlop={6}
        style={[
          styles.pill,
          booked
            ? { backgroundColor: theme.gold, borderColor: theme.gold }
            : { borderColor: theme.border },
        ]}
      >
        <ThemedText
          type="small"
          style={{ color: booked ? theme.onGold : theme.textFaint, fontSize: 11 }}
        >
          {booked ? 'Booked' : 'Book'}
        </ThemedText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: Spacing.three, gap: Spacing.four },
  hero: { minHeight: 150 },
  heroInner: { padding: Spacing.four, gap: Spacing.one },
  // Literals, like every other `SkyCard`: the gradient is dark in both
  // schemes, so a theme token would invert to near-black in light mode.
  heroEyebrow: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
  },
  countRow: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.two },
  count: { color: '#E5B45F', fontSize: 46, lineHeight: 50, fontWeight: '700' },
  countUnit: { color: 'rgba(255,255,255,0.75)', fontSize: 15 },
  heroMeta: { color: 'rgba(255,255,255,0.72)', fontSize: 13 },
  rule: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.medium,
    borderWidth: StyleSheet.hairlineWidth,
  },
  dashed: {
    alignItems: 'center',
    paddingVertical: Spacing.three,
    borderRadius: Radius.medium,
    borderWidth: StyleSheet.hairlineWidth,
    borderStyle: 'dashed',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.medium,
    borderWidth: StyleSheet.hairlineWidth,
  },
  rank: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankText: { fontSize: 11, fontWeight: '700', lineHeight: 14 },
  rowMain: { flex: 1, gap: 1 },
  pill: {
    paddingHorizontal: Spacing.two,
    paddingVertical: 3,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
