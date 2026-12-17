import { useRouter } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ProgressBar } from '@/components/progress-bar';
import { SkyCard, Stars } from '@/components/sky-card';
import { Stamp } from '@/components/stamp';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TripPlanner } from '@/components/trip-planner';
import { WidgetHint } from '@/components/widget-hint';
import { OnThisDay } from '@/components/on-this-day';
import { Wordmark } from '@/components/wordmark';
import { AreaTone, Radius, Spacing } from '@/constants/theme';
import { useBottomInset } from '@/hooks/use-bottom-inset';
import { useOnboarding } from '@/hooks/use-onboarding';
import { usePassport } from '@/hooks/use-passport';
import { useProfile } from '@/hooks/use-profile';
import { useResorts } from '@/hooks/use-resorts';
import { useScrollToTopOnTabPress } from '@/hooks/use-scroll-to-top';
import { useTheme } from '@/hooks/use-theme';
import { daysUntil, tripStatus, useTrips } from '@/hooks/use-trips';
import type { Trip } from '@/lib/local-db';
import { formatRange } from '@/lib/calendar';
import { useVenues } from '@/hooks/use-venues';
import { useVisits } from '@/hooks/use-visits';
import { useWelcomeBack } from '@/hooks/use-welcome-back';

/**
 * Home leads with the trip, not with statistics.
 *
 * Someone opens a travel app to plan or to count down, and for the eleven
 * months between visits the countdown is the only thing giving them a reason
 * to open it at all. Progress goes underneath.
 */
export default function HomeScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { data: venues } = useVenues();
  const { data: resorts } = useResorts();
  const { visits, stays } = useVisits();
  const { activeTrip, trips, plansFor, loading: tripsLoading } = useTrips();
  const { loading, overall, byArea, resortCoverage, challenges } = usePassport();
  const { done: onboarded, loading: onboardingLoading } = useOnboarding();
  const { name } = useProfile();
  const bottomInset = useBottomInset();

  /**
   * "Welcome back" belongs here and nowhere else.
   *
   * Not a floating banner: `AchievementBanner` owns the top of the screen
   * over every route, and `UpdateBanner` was pushed to the bottom
   * specifically so the two could not meet. A third thing in that space
   * collides on exactly the launch this one is for — the first of the day,
   * which is also when a sync lands the medals earned on another device.
   *
   * It stays out of the countdown's way too. The trip card eight lines below
   * already sets "47 / days to go" at 60pt, so repeating the number up here
   * would be the app telling you the same thing twice before you had
   * finished reading it once.
   */
  const welcomeBack = useWelcomeBack();

  /**
   * Tapping Home while already on Home returns to the top.
   *
   * Registered before the early returns below, because a hook cannot be
   * conditional — and the loading state renders no ScrollView at all, so the
   * ref is simply null then and the handler is a no-op.
   */
  const scrollRef = useRef<ScrollView>(null);
  useScrollToTopOnTabPress(scrollRef);

  /**
   * First run goes to the quick-start pass.
   *
   * `replace`, not `push`: onboarding is not somewhere you go back to. Guarded
   * on `onboarded === false` rather than on falsiness, because the hook returns
   * null until it has read the setting and a null would redirect on the first
   * frame of every single launch.
   */
  useEffect(() => {
    if (!onboardingLoading && onboarded === false) router.replace('/onboarding');
  }, [onboardingLoading, onboarded, router]);

  /**
   * Free users get one trip. Not a hard stop on a feature they have already
   * used — an existing trip stays fully editable — just a limit on starting
   * another, which is the moment the upgrade is actually worth something.
   */
  /**
   * Open when there is nothing to count down to, collapsed when there is.
   *
   * `useState` with an initialiser rather than an effect: this is the initial
   * value, not a reaction to one, and an effect would flash the wrong state
   * for a frame on every mount. The trip-limit case is handled inside
   * `TripPlanner`, which shows the upgrade instead of the form.
   */
  const [plannerOpen, setPlannerOpen] = useState(!activeTrip);

  const resortName = useMemo(
    () => Object.fromEntries(resorts.map((r) => [r.id, r.name])),
    [resorts],
  );
  const venueName = useMemo(
    () => Object.fromEntries(venues.map((v) => [v.id, v.name])),
    [venues],
  );

  const recent = useMemo(() => {
    const items = [
      ...visits.map((v) => ({
        key: v.id, date: v.visited_on, title: venueName[v.venue_id] ?? v.venue_id,
        kind: 'Dining' as const, rating: v.rating,
        // Onboarding backfills carry today's date as a placeholder. Sorting by
        // it is fine; printing it is not.
        dateKnown: !!v.date_exact,
      })),
      ...stays.map((s) => ({
        key: s.id, date: s.check_in, title: resortName[s.resort_id] ?? s.resort_id,
        kind: 'Resort' as const, rating: s.rating, dateKnown: true,
      })),
    ];
    return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
  }, [visits, stays, venueName, resortName]);

  /**
   * The trophy case first, then the near misses.
   *
   * This replaced a single "closest challenge" card, which named one thing
   * and showed nothing you had already done. A row of stamps is the one place
   * on Home that is pictures rather than text, and it is the same stamp the
   * passport is made of — so the home screen previews the keepsake instead of
   * describing it.
   */
  const stampStrip = useMemo(() => {
    const done = challenges.filter((c) => c.complete);
    const close = challenges
      .filter((c) => !c.complete && c.earned > 0)
      .sort((a, b) => b.earned / b.target - a.earned / a.target);
    return [...done, ...close].slice(0, 10);
  }, [challenges]);

  /**
   * Every trip except the one already filling the hero.
   *
   * Without this there was no way to see a second trip at all: `activeTrip`
   * returns exactly one — current, else the earliest upcoming — and nothing
   * else in the app listed trips. Planning a second one appeared to do
   * nothing, because the new trip started later than the first and so never
   * became the active one.
   *
   * Upcoming first in date order, then past ones most-recent first, because
   * a finished trip is a record and an upcoming one is a plan.
   *
   * **Above the loading gate, which is not a style preference.** It sat below
   * it, which made it a conditional hook: the first render returns the spinner
   * after eight hooks and the next one asks for nine, and "Rendered more hooks
   * than during the previous render" is a thrown error rather than a warning.
   * Every hook in a component has to run on every render of it, so anything
   * that returns early goes last.
   */
  const otherTrips = useMemo(() => {
    const rest = trips.filter((t) => t.id !== activeTrip?.id);
    const upcoming = rest
      .filter((t) => tripStatus(t) !== 'past')
      .sort((a, b) => a.start_date.localeCompare(b.start_date));
    const past = rest
      .filter((t) => tripStatus(t) === 'past')
      .sort((a, b) => b.start_date.localeCompare(a.start_date));
    return { upcoming, past };
  }, [trips, activeTrip]);

  if (loading || tripsLoading || onboardingLoading) {
    return (
      <ThemedView style={styles.center}>
        <ActivityIndicator color={theme.accent} />
      </ThemedView>
    );
  }

  const planned = activeTrip ? plansFor(activeTrip.id) : [];
  const booked = planned.filter((p) => p.booked).length;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView edges={['top']} style={styles.safe}>
        <ScrollView
          ref={scrollRef}
          automaticallyAdjustKeyboardInsets
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.scroll,
            { paddingBottom: bottomInset + Spacing.five },
          ]}
        >
          {/* ── Wordmark ─────────────────────────────────────────── */}
          <View style={styles.mastheadBlock}>
            <View style={styles.masthead}>
              <Wordmark size="md" />
              <Pressable
                onPress={() => router.push('/settings')}
                accessibilityRole="button"
                accessibilityLabel="Settings"
                hitSlop={10}
              >
                <ThemedText type="small" themeColor="textFaint">
                  Settings
                </ThemedText>
              </Pressable>
            </View>
            {welcomeBack ? (
              // Faded in rather than simply present, because it arrives a
              // beat after the screen does — the day check is a database
              // read — and a line that blinks into existence at full
              // strength reads as a glitch.
              <Animated.View entering={FadeIn.duration(400)}>
                <ThemedText type="small" themeColor="textSecondary">
                  {name ? `Welcome back, ${name}` : 'Welcome back'}
                </ThemedText>
              </Animated.View>
            ) : null}
          </View>

          {/* ── The trip, or the absence of one ──────────────────── */}
          {activeTrip ? (
            <Pressable
              onPress={() =>
                router.push({ pathname: '/trip/[id]', params: { id: activeTrip.id } })
              }
              accessibilityRole="button"
            >
              <SkyCard style={styles.hero}>
                <Stars />
                <View style={styles.heroInner}>
                  <ThemedText style={styles.heroEyebrow}>
                    {tripStatus(activeTrip) === 'current'
                      ? 'YOU ARE THERE NOW'
                      : 'NEXT TRIP'}
                  </ThemedText>
                  <ThemedText style={styles.heroTitle}>{activeTrip.name}</ThemedText>

                  {tripStatus(activeTrip) === 'current' ? (
                    <ThemedText style={styles.heroCount}>
                      Home {daysUntil(activeTrip.end_date)}d
                    </ThemedText>
                  ) : (
                    <View style={styles.countRow}>
                      <ThemedText style={styles.heroCount}>
                        {daysUntil(activeTrip.start_date)}
                      </ThemedText>
                      <ThemedText style={styles.heroCountUnit}>
                        {daysUntil(activeTrip.start_date) === 1 ? 'day to go' : 'days to go'}
                      </ThemedText>
                    </View>
                  )}

                  <ThemedText style={styles.heroMeta}>
                    {formatRange(activeTrip.start_date, activeTrip.end_date)}
                  </ThemedText>
                  {/* Three states, not two. A trip can name one of our 35
                      resorts, name somewhere the catalog has never heard of,
                      or have nowhere decided yet — and reading only
                      `resort_id` collapsed the middle one into the last, so a
                      trip with a typed hotel on it said "No resort chosen
                      yet" on the first screen of the app. Same precedence as
                      `trip-share.ts`: the catalog row wins, the typed name is
                      the fallback, and undecided says so. The word is "hotel"
                      rather than "resort" because the answer need not be
                      one. */}
                  <ThemedText style={styles.heroMeta}>
                    {activeTrip.resort_id
                      ? resortName[activeTrip.resort_id] ?? 'Resort chosen'
                      : activeTrip.stay_other ?? 'No hotel chosen yet'}
                    {planned.length
                      ? `  ·  ${booked}/${planned.length} dining booked`
                      : '  ·  nothing planned yet'}
                  </ThemedText>
                </View>
              </SkyCard>
            </Pressable>
          ) : null}

          {/* ── The planner ─────────────────────────────────────────
              Planning is the app's main job, so it is on the first screen —
              the same reason Expedia and Trivago put the search box on theirs
              rather than behind a tap. With no trip it IS the hero and
              carries its own heading; with a trip the countdown above is what
              someone opened the app for, so this collapses to one row. */}
          {plannerOpen ? (
            <TripPlanner
              title={activeTrip ? 'Plan another trip' : 'Plan your trip'}
              subtitle={
                activeTrip
                  ? undefined
                  : `Pick your dates, then build a dining list from ${venues.length} places.`
              }
              onCreated={(id) => {
                if (activeTrip) setPlannerOpen(false);
                router.push({ pathname: '/trip/[id]', params: { id } });
              }}
            />
          ) : (
            <Pressable
              onPress={() => setPlannerOpen(true)}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.plannerCollapsed,
                {
                  backgroundColor: pressed ? theme.backgroundSelected : theme.backgroundElement,
                  borderColor: theme.gold,
                },
              ]}
            >
              <View style={[styles.plannerDot, { backgroundColor: theme.gold }]} />
              <ThemedText type="smallBold" style={styles.plannerCollapsedText}>
                Plan another trip
              </ThemedText>
              <ThemedText type="small" style={{ color: theme.gold }}>
                Open
              </ThemedText>
            </Pressable>
          )}

          {/* ── The same day, some years ago ──────────────────────
              Renders nothing on an ordinary day, which is most of them. It
              sits below the countdown because a trip you are about to take
              beats one you already took — but above everything else, because
              for the eleven months when there is no countdown this is the
              only thing on the screen that changed since last time.

              See `onthisday.ts`: the anniversary is exact, so this is a
              dozen days a year rather than a permanent fixture. */}
          <OnThisDay />

          {/* ── The widget nobody can find ─────────────────────────
              Gated on the native module, on there being a trip, and on not
              having been dismissed, so for most launches it is nothing. It
              sits here because the card it points at IS the countdown above
              — and below OnThisDay, which is rarer and therefore worth the
              higher slot on the days it appears. */}
          <WidgetHint />

          {/* ── Every other trip ───────────────────────────────────
              The hero shows one. This is the only place the rest exist. */}
          {otherTrips.upcoming.length > 0 || otherTrips.past.length > 0 ? (
            <Section title="Your trips">
              {otherTrips.upcoming.map((t) => (
                <TripRow
                  key={t.id}
                  trip={t}
                  plannedCount={plansFor(t.id).length}
                  onPress={() =>
                    router.push({ pathname: '/trip/[id]', params: { id: t.id } })
                  }
                />
              ))}
              {otherTrips.past.map((t) => (
                <TripRow
                  key={t.id}
                  trip={t}
                  plannedCount={plansFor(t.id).length}
                  onPress={() =>
                    router.push({ pathname: '/trip/[id]', params: { id: t.id } })
                  }
                />
              ))}
            </Section>
          ) : null}

          {/* ── Quick actions ────────────────────────────────────── */}
          <View style={styles.actions}>
            <Action
              label="Places to eat"
              sub={String(venues.length)}
              tone={theme.brandTeal}
              glyph={{ ios: 'fork.knife', android: 'restaurant', web: 'restaurant' }}
              onPress={() => router.push('/dining')}
            />
            <Action
              label="Resorts to stay"
              sub={String(resorts.length)}
              tone={theme.brandViolet}
              glyph={{ ios: 'bed.double.fill', android: 'hotel', web: 'hotel' }}
              onPress={() => router.push('/resorts')}
            />
          </View>

          {/* ── Progress ─────────────────────────────────────────── */}
          {visits.length > 0 || stays.length > 0 ? (
            <>
              <Section title="Your progress" action="Stats" onAction={() => router.push('/stats')}>
                <View style={styles.statRow}>
                  <Stat value={overall.visited} total={overall.total} label="Eaten" tone={theme.brandTeal} />
                  <Stat value={resortCoverage.visited} total={resortCoverage.total} label="Stayed" tone={theme.brandViolet} />
                  <Stat
                    value={challenges.filter((c) => c.complete).length}
                    total={challenges.length}
                    label="Challenges"
                    tone={theme.gold}
                  />
                </View>
                {byArea.slice(0, 3).map((a) => (
                  <ProgressBar
                    key={a.id}
                    label={a.label}
                    visited={a.visited}
                    total={a.total}
                    tone={AreaTone[a.id] ?? 'brandTeal'}
                  />
                ))}
              </Section>

              {stampStrip.length ? (
                <Section
                  title="Your passport"
                  action="See all"
                  onAction={() => router.push('/passport')}
                >
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.strip}
                    // A horizontal list inside a vertical one has no intrinsic
                    // height and will fight the sections below it for space.
                    style={styles.stripOuter}
                  >
                    {stampStrip.map((c) => (
                      <Stamp key={c.id} challenge={c} width={84} />
                    ))}
                  </ScrollView>
                </Section>
              ) : null}

              {/* The four most recent entries, and the way into the full
                  diary. This section WAS the only backward-looking thing in
                  the app and it stopped at four rows with nothing saying
                  there were more — so a year of logging had no reading at
                  all beyond the stamps and the percentages. */}
              <Section
                title="Recently logged"
                action="Journal"
                onAction={() => router.push('/journal')}
              >
                {recent.map((r) => (
                  <View key={r.key} style={[styles.recentRow, { borderColor: theme.borderSoft }]}>
                    <View style={styles.recentMain}>
                      <ThemedText type="small" numberOfLines={1}>{r.title}</ThemedText>
                      <ThemedText type="small" themeColor="textFaint">
                        {r.kind} · {r.dateKnown ? r.date : 'date not set'}
                      </ThemedText>
                    </View>
                    {r.rating ? (
                      <ThemedText type="small" style={{ color: theme.gold }}>
                        {'★'.repeat(r.rating)}
                      </ThemedText>
                    ) : null}
                  </View>
                ))}
              </Section>
            </>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

function TripRow({
  trip,
  plannedCount,
  onPress,
}: {
  trip: Trip;
  plannedCount: number;
  onPress: () => void;
}) {
  const theme = useTheme();
  const status = tripStatus(trip);
  const days = daysUntil(trip.start_date);

  // Past trips are deliberately quieter: tier colour on the spine, faded
  // text. They are a record to look back at, not something to act on.
  const tone =
    status === 'current' ? theme.gold : status === 'past' ? theme.textFaint : theme.accent;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${trip.name}, ${formatRange(trip.start_date, trip.end_date)}`}
      style={({ pressed }) => [
        styles.tripRow,
        {
          backgroundColor: pressed ? theme.backgroundSelected : theme.backgroundElement,
          borderColor: theme.border,
        },
      ]}
    >
      <View style={[styles.tripBar, { backgroundColor: tone }]} />
      <View style={styles.tripMain}>
        <ThemedText type="smallBold" numberOfLines={1}>
          {trip.name}
        </ThemedText>
        <ThemedText type="small" themeColor="textFaint" numberOfLines={1}>
          {formatRange(trip.start_date, trip.end_date)}
          {plannedCount > 0
            ? `  ·  ${plannedCount} ${plannedCount === 1 ? 'place' : 'places'}`
            : ''}
        </ThemedText>
      </View>
      <ThemedText type="small" style={{ color: tone }}>
        {status === 'current' ? 'Now' : status === 'past' ? 'Past' : `${days}d`}
      </ThemedText>
    </Pressable>
  );
}

function Action({
  label, sub, tone, glyph, onPress,
}: {
  label: string;
  sub: string;
  tone: string;
  /** The tiles were two numbers over two labels and read as a table. A glyph
   *  is what makes each one recognisable before it is read. */
  glyph: SymbolViewProps['name'];
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.action,
        { backgroundColor: theme.backgroundElement, borderColor: theme.border, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      {/* A wash of the tone behind the text rather than a computed rgba:
          `tone` is a theme hex, and an absolutely-positioned fill at low
          opacity gets the tint without any colour maths. Same trick as the
          passport's area tiles. */}
      <View style={[styles.actionWash, { backgroundColor: tone, opacity: 0.14 }]} />
      <View style={[styles.actionBar, { backgroundColor: tone }]} />
      <SymbolView name={glyph} size={22} weight="semibold" tintColor={tone} />
      <View style={styles.actionText}>
        <ThemedText style={[styles.actionCount, { color: tone }]}>{sub}</ThemedText>
        <ThemedText type="smallBold">{label}</ThemedText>
      </View>
    </Pressable>
  );
}

function Stat({
  value, total, label, tone,
}: { value: number; total: number; label: string; tone: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
      <View style={[styles.actionWash, { backgroundColor: tone, opacity: 0.14 }]} />
      <ThemedText style={[styles.statValue, { color: tone }]}>{value}</ThemedText>
      <ThemedText type="small" themeColor="textFaint">of {total}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">{label}</ThemedText>
    </View>
  );
}

function Section({
  title, action, onAction, children,
}: { title: string; action?: string; onAction?: () => void; children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <ThemedText type="small" themeColor="textFaint" style={styles.sectionTitle}>
          {title.toUpperCase()}
        </ThemedText>
        {action && onAction ? (
          <Pressable onPress={onAction} accessibilityRole="button" hitSlop={8}>
            <ThemedText type="small" style={{ color: theme.accentText }}>{action}</ThemedText>
          </Pressable>
        ) : null}
      </View>
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safe: { flex: 1 },
  // The negative margin lives on the block, not the row, so the greeting
  // tucks under the wordmark instead of being pushed a full scroll gap away
  // from it. With no greeting the block renders exactly as the row used to.
  mastheadBlock: { gap: Spacing.one, marginBottom: -Spacing.two },
  masthead: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between',
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    gap: Spacing.four,
  },
  hero: { minHeight: 168 },
  heroInner: { padding: Spacing.four, gap: Spacing.one },
  heroEyebrow: { color: 'rgba(255,255,255,0.7)', fontSize: 11, fontWeight: '700', letterSpacing: 1.4 },
  heroTitle: { color: '#ffffff', fontSize: 26, lineHeight: 32, fontWeight: '700' },
  countRow: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.two, marginTop: Spacing.one },
  heroCount: { color: '#E5B45F', fontSize: 52, lineHeight: 56, fontWeight: '700' },
  heroCountUnit: { color: 'rgba(255,255,255,0.75)', fontSize: 15 },
  heroMeta: { color: 'rgba(255,255,255,0.72)', fontSize: 13, lineHeight: 19 },
  tripRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingRight: Spacing.three,
    borderRadius: Radius.large,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  tripBar: { width: 5, alignSelf: 'stretch' },
  tripMain: { flex: 1, paddingVertical: Spacing.three, gap: 1 },
  plannerCollapsed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.large,
    borderWidth: 1,
  },
  plannerDot: { width: 8, height: 8, borderRadius: 4 },
  plannerCollapsedText: { flex: 1 },
  actions: { flexDirection: 'row', gap: Spacing.two },
  action: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.three,
    borderRadius: Radius.large, borderWidth: StyleSheet.hairlineWidth,
    paddingRight: Spacing.three, overflow: 'hidden',
  },
  actionBar: { width: 5, alignSelf: 'stretch' },
  actionWash: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  actionText: { paddingVertical: Spacing.three, gap: 1, flexShrink: 1 },
  actionCount: { fontSize: 26, lineHeight: 30, fontWeight: '700' },
  strip: { gap: Spacing.three, paddingVertical: Spacing.one, paddingRight: Spacing.three },
  stripOuter: { flexGrow: 0, flexShrink: 0 },
  statRow: { flexDirection: 'row', gap: Spacing.two },
  stat: {
    flex: 1, alignItems: 'center', paddingVertical: Spacing.three,
    borderRadius: Radius.large, borderWidth: StyleSheet.hairlineWidth, gap: 1,
    overflow: 'hidden',
  },
  statValue: { fontSize: 30, lineHeight: 34, fontWeight: '700' },
  section: { gap: Spacing.two },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { letterSpacing: 1, fontSize: 11, fontWeight: '700' },
  sectionBody: { gap: Spacing.three },
  card: {
    padding: Spacing.three, borderRadius: Radius.large,
    borderWidth: StyleSheet.hairlineWidth, gap: Spacing.two,
  },
  recentRow: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.two,
    paddingBottom: Spacing.two, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  recentMain: { flex: 1, gap: 1 },
});
