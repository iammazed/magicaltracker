import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { PremiumTeaser } from '@/components/premium-gate';
import { SkyCard, Stars } from '@/components/sky-card';
import { PlaceOnDay, TripDays } from '@/components/trip-days';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TimeField } from '@/components/time-field';
import { TripStay } from '@/components/trip-stay';
import { AreaTone, Radius, Spacing } from '@/constants/theme';
import { usePremium } from '@/hooks/use-premium';
import { useResorts } from '@/hooks/use-resorts';
import { useTheme } from '@/hooks/use-theme';
import { daysUntil, tripStatus, useTrips } from '@/hooks/use-trips';
import { useVenues } from '@/hooks/use-venues';
import { useVisits } from '@/hooks/use-visits';
import { BOOKING_OPENS_AT, BOOKING_WINDOW_DAYS, bookingWindow, stayKind, type StayKind } from '@/lib/booking';
import { datesBetween, formatRange, formatShort, suggestedTripName } from '@/lib/calendar';
import { formatCuisine } from '@/lib/labels';
import { todayISO, type Trip } from '@/lib/local-db';
import { formatMoney, formatMoneyWhole } from '@/lib/money';
import { spendCaveat, spendWithin } from '@/lib/spend';

export default function TripScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();
  const { trips, plansFor, removePlan, toggleBooked, setReservationTime, deleteTrip, renameTrip } =
    useTrips();
  const { data: venues } = useVenues();
  const { data: resorts } = useResorts();
  const { byVenue, visits } = useVisits();

  const trip = trips.find((t) => t.id === id) ?? null;
  const venueById = useMemo(() => new Map(venues.map((v) => [v.id, v])), [venues]);

  /**
   * Above the guard, and this is the whole of the delete crash.
   *
   * These two sat below `if (!trip)` — so the screen ran ten hooks while
   * the trip existed and eight once it did not, and deleting a trip is
   * exactly the transition that flips the guard under a mounted screen.
   * `deleteTrip` refreshes the store, the store drops the row, this
   * component re-renders with the guard now true, and React throws
   * "Rendered more hooks than during the previous render" before
   * `router.back()` ever gets a turn. A full stack trace on a tap that
   * otherwise worked: the rows really were deleted.
   *
   * The comment on `spend` below names this fault and credits the layout
   * for avoiding it, which was true of everything except the two lines
   * that were already breaking it. **Nothing below that early return may
   * be a hook** — the rule is worth stating positively rather than as a
   * caution against adding one, because the violation was already there.
   */
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState('');

  if (!trip) {
    return (
      <ThemedView style={styles.center}>
        <ThemedText type="smallBold">Trip not found</ThemedText>
      </ThemedView>
    );
  }

  const plans = plansFor(trip.id);
  const status = tripStatus(trip);
  const booked = plans.filter((p) => p.booked).length;

  /**
   * Only the meals with no day, because the ones with a day are shown under
   * it in "Each day". Listing all of them here too put every restaurant on
   * the screen twice and left this section answering a question the day cards
   * already answer better.
   *
   * A `planned_on` outside the trip's own dates counts as unplaced, which is
   * what makes moving a trip's dates safe: the meal comes back here rather
   * than staying attached to a day that no longer exists.
   */
  const inRange = new Set(datesBetween(trip.start_date, trip.end_date));
  const unplaced = plans.filter((p) => !p.planned_on || !inRange.has(p.planned_on));

  /**
   * What the trip has cost so far.
   *
   * A plain call rather than a `useMemo`, deliberately: everything above the
   * early return for a missing trip is a hook and everything below it is not,
   * and a memo added here would be a CONDITIONAL hook — the exact fault that
   * had to be fixed on the home screen, where it throws "Rendered more hooks
   * than during the previous render" the moment the guard flips. This is a
   * single filter over a few hundred rows and is not worth the risk of
   * getting that wrong twice.
   */
  const spend = spendWithin(visits, trip.start_date, trip.end_date);

  /**
   * Which of Disney's two dining rules this trip falls under.
   *
   * Resolved once here and passed down, so the caption and the card cannot
   * disagree about it — the caption states the rule in words and the card
   * computes a date from it, and those reading differently would be worse
   * than either being absent. A plain `find` for `spend`'s reason: below the
   * early return, nothing may be a hook.
   */
  const kind = stayKind(
    trip,
    trip.resort_id ? resorts.find((r) => r.id === trip.resort_id) : undefined,
  );

  const confirmDelete = () =>
    Alert.alert('Delete this trip?', 'The dining list goes with it. Logged visits are kept.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        /* Back FIRST, then delete. The hoisted hooks above make the
           re-render survivable, but it still happens: `deleteTrip`
           refreshes the store, this screen renders "Trip not found",
           and only then does the navigation animation start — so the
           last thing you see of a trip you deleted is an error-ish
           message about it. Leaving first means the guard is never
           rendered. `id` is already captured, so the delete does not
           need the screen to still be mounted, and the store is a
           provider at the root rather than state here. */
        onPress: () => {
          router.back();
          /* Caught, because having navigated away there is nothing left to
             show a failure on — and a trip that is still there while the
             user believes it is gone is the one outcome worth a second
             alert. A bare floating promise would make it an unhandled
             rejection instead, which reaches nobody. */
          deleteTrip(trip.id).catch(() =>
            Alert.alert('Could not delete that trip', 'It is still in your list. Try again.'),
          );
        },
      },
    ]);

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen
        options={{
          /* Empty, because the name is now IN the hero card where it can be
             tapped. The working agreements settle this: if a screen and a
             card would both carry the same title, the card wins and the
             screen's goes — and here the card is also the only one of the two
             that can carry an affordance. `venue/[id]` and `resort/[id]`
             already head their own content the same way, and the back button
             is a bare chevron under `headerBackButtonDisplayMode: 'minimal'`,
             so nothing downstream reads this title. */
          title: '',
          /* In the header rather than down beside "Delete trip", which is
             where it would have been buried. Sharing a plan is something
             people do repeatedly while a trip is being organised, and the
             bottom of a long scroll is where one-off destructive actions
             go. */
          headerRight: () => (
            <Pressable
              onPress={() => router.push({ pathname: '/trip-share', params: { id: trip.id } })}
              accessibilityRole="button"
              accessibilityLabel="Share this trip"
              hitSlop={12}
            >
              <ThemedText type="smallBold" style={{ color: theme.accentText }}>
                Share
              </ThemedText>
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.scroll}>
        <SkyCard style={styles.hero}>
          <Stars />
          <View style={styles.heroInner}>
            <ThemedText style={styles.eyebrow}>
              {status === 'current' ? 'HAPPENING NOW' : status === 'past' ? 'PAST TRIP' : 'UPCOMING'}
            </ThemedText>
            {/* Renaming had no route at all before this: `name` was written
                by `addTrip` and by nothing else, so a trip called April 2027
                stayed called that for good. The word "Edit" is there rather
                than a bare tappable title for the monorail bar crawl's
                reason — a control with no affordance is reported as missing
                by people looking straight at it. */}
            <Pressable
              onPress={() => {
                setDraft(trip.name);
                setRenaming(true);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Trip name: ${trip.name}. Opens rename.`}
              hitSlop={6}
              style={({ pressed }) => [styles.nameRow, { opacity: pressed ? 0.7 : 1 }]}
            >
              <ThemedText numberOfLines={1} style={styles.name}>
                {trip.name}
              </ThemedText>
              <ThemedText style={styles.nameEdit}>Edit</ThemedText>
            </Pressable>
            {status === 'upcoming' ? (
              <View style={styles.countRow}>
                <ThemedText style={styles.count}>{daysUntil(trip.start_date)}</ThemedText>
                <ThemedText style={styles.countUnit}>
                  {daysUntil(trip.start_date) === 1 ? 'day to go' : 'days to go'}
                </ThemedText>
              </View>
            ) : (
              <ThemedText style={styles.count}>
                {status === 'current' ? `${daysUntil(trip.end_date)}d left` : 'Complete'}
              </ThemedText>
            )}
            <ThemedText style={styles.meta}>
              {formatRange(trip.start_date, trip.end_date)}
            </ThemedText>
          </View>
        </SkyCard>

        {/* ── Booking day ──────────────────────────────────────────
            Above the day planner, and only while there is still something to
            book. The sixty-day mark is the next DEADLINE on an upcoming trip
            — it arrives months before the trip does and the tables are gone
            in minutes — so it outranks the day-by-day shape of a week that is
            still a year away. It removes itself once the trip is over, where
            `BookingCard` returns null. */}
        {status === 'past' ? null : (
          <Section title="Booking day" caption={bookingCaption(kind)}>
            <BookingCard trip={trip} kind={kind} />
          </Section>
        )}

        {/* ── The recap ────────────────────────────────────────────
            Past trips only. A recap of a trip still in progress is a
            half-finished one, and its share button would be inviting somebody
            to post Tuesday. First on a finished trip, because it is the only
            thing anybody opens a finished trip to look at. */}
        {status === 'past' ? (
          <Section title="Trip recap">
            <Pressable
              onPress={() => router.push({ pathname: '/recap', params: { id: trip.id } })}
              accessibilityRole="button"
              accessibilityLabel="See your recap of this trip"
              style={({ pressed }) => [
                styles.cta,
                {
                  backgroundColor: pressed ? theme.backgroundSelected : theme.backgroundElement,
                  borderColor: theme.gold,
                },
              ]}
            >
              <View style={styles.ctaMain}>
                <ThemedText type="smallBold">See how the trip went</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  Everywhere you ate, your best meal, and a card you can post.
                </ThemedText>
              </View>
              <ThemedText type="small" style={{ color: theme.gold }}>
                Open
              </ThemedText>
            </Pressable>
          </Section>
        ) : null}

        {/* ── What it cost ─────────────────────────────────────────
            Only once there is a figure, which means it is absent on every
            upcoming trip and on a trip somebody logged meals for without
            recording what they paid. A card headed "What it cost" showing
            "$0" would read as a trip that cost nothing.

            Free, like the field that feeds it: recording what a meal cost is
            data entry, and charging to see the sum of figures somebody typed
            in themselves would be the worst version of a paywall. */}
        {spend.counted > 0 ? (
          <Section title="What it cost">
            <View
              style={[
                styles.cost,
                { backgroundColor: theme.backgroundElement, borderColor: theme.border },
              ]}
            >
              <View style={styles.costMain}>
                <ThemedText style={[styles.costTotal, { color: theme.accentText }]}>
                  {formatMoneyWhole(spend.cents)}
                </ThemedText>
                <ThemedText type="small" themeColor="textFaint">
                  {/* The caveat is not optional. "across 6 meals · 4 without
                      a figure" is the difference between a total and a floor,
                      and a number that quietly omits half the trip is one
                      somebody will check against their statement and
                      conclude the app cannot add up. */}
                  {spendCaveat(spend)}
                </ThemedText>
              </View>
              {spend.perMeal != null ? (
                <View style={styles.costSide}>
                  <ThemedText type="smallBold">{formatMoney(spend.perMeal)}</ThemedText>
                  <ThemedText type="small" themeColor="textFaint">
                    a meal
                  </ThemedText>
                </View>
              ) : null}
            </View>
          </Section>
        ) : null}

        {/* ── Resort ───────────────────────────────────────────── */}
        {/* Before "Staying at", because the day-by-day shape of the trip
            is what someone opens this screen to look at once the resort is
            settled. */}
        <Section title="Each day">
          <TripDays trip={trip} />
        </Section>

        <Section title="Staying at">
          <TripStay trip={trip} />
        </Section>

        {/* ── Dining plan ──────────────────────────────────────── */}
        <Section
          title={`Not on a day yet  ·  ${booked}/${plans.length} booked`}
          action="Add places"
          onAction={() => router.push({ pathname: '/dining', params: { addToTrip: trip.id } })}
        >
          {plans.length === 0 ? (
            <Pressable
              onPress={() => router.push({ pathname: '/dining', params: { addToTrip: trip.id } })}
              accessibilityRole="button"
              style={[styles.dashed, { borderColor: theme.border }]}
            >
              <ThemedText type="small" style={{ color: theme.accentText }}>
                + Add restaurants to this trip
              </ThemedText>
            </Pressable>
          ) : unplaced.length === 0 ? (
            /* Not an empty state so much as a finished one: every restaurant
               on the trip has a day, and saying so is better than an empty
               box that looks like something failed to load. */
            <ThemedText type="small" themeColor="textFaint" style={styles.allPlaced}>
              {plans.length === 1
                ? 'The one restaurant on this trip is on a day.'
                : `All ${plans.length} restaurants are on a day.`}
            </ThemedText>
          ) : (
            unplaced.map((p) => {
              const v = venueById.get(p.venue_id);
              const visited = byVenue.has(p.venue_id);
              return (
                <View
                  key={p.id}
                  style={[styles.planRow, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}
                >
                  <View
                    style={[
                      styles.bar,
                      { backgroundColor: theme[AreaTone[v?.area_id ?? ''] ?? 'brandTeal'] },
                    ]}
                  />
                  <View style={styles.planMain}>
                    <ThemedText type="smallBold" numberOfLines={1}>
                      {v?.name ?? p.venue_id}
                    </ThemedText>
                    {/* On the second line rather than the already-crowded
                        first one. A meal in the pool has no day, so a time on
                        it is unusual — but it happens when somebody takes a
                        booked meal off a day, and leaving no way to clear it
                        would strand the time where nothing could reach it. */}
                    <View style={styles.planMeta}>
                      <ThemedText
                        type="small"
                        themeColor="textFaint"
                        numberOfLines={1}
                        style={styles.planCuisine}
                      >
                        {visited ? 'Already visited' : formatCuisine(v?.cuisine)}
                      </ThemedText>
                      <TimeField
                        compact
                        value={p.reservation_time}
                        onChange={(t) => void setReservationTime(p.id, t)}
                      />
                    </View>
                  </View>
                  <PlaceOnDay trip={trip} plan={p} />
                  <Pressable
                    onPress={() => void toggleBooked(p.id, !p.booked)}
                    accessibilityRole="button"
                    accessibilityState={{ checked: !!p.booked }}
                    hitSlop={6}
                    style={[
                      styles.bookedPill,
                      p.booked
                        ? { backgroundColor: theme.gold, borderColor: theme.gold }
                        : { borderColor: theme.border },
                    ]}
                  >
                    <ThemedText
                      type="small"
                      style={{ color: p.booked ? theme.onGold : theme.textFaint, fontSize: 11 }}
                    >
                      {p.booked ? 'Booked' : 'Book'}
                    </ThemedText>
                  </Pressable>
                  <Pressable
                    onPress={() => void removePlan(trip.id, p.venue_id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${v?.name ?? 'venue'} from trip`}
                    hitSlop={6}
                  >
                    <ThemedText type="small" style={{ color: theme.textFaint }}>✕</ThemedText>
                  </Pressable>
                </View>
              );
            })
          )}
        </Section>

        <Pressable
          onPress={confirmDelete}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.delete,
            {
              borderColor: theme.danger,
              backgroundColor: pressed ? theme.backgroundSelected : 'transparent',
            },
          ]}
        >
          <ThemedText type="small" style={{ color: theme.danger, fontWeight: '600' }}>
            Delete trip
          </ThemedText>
        </Pressable>
      </ScrollView>

      {/* A sheet rather than `Alert.prompt`, which is iOS-only and would have
          to be replaced the day Android happens. The backdrop is a SIBLING
          painted behind the sheet, not a wrapper: wrapping would put a press
          responder above the text field and have the two negotiate every
          touch. Same shape as the day sheet in `trip-days.tsx`. */}
      {renaming ? (
        <Modal visible transparent animationType="slide" onRequestClose={() => setRenaming(false)}>
          {/* **`KeyboardAvoidingView`, because the sheet is pinned to the
              bottom and `autoFocus` opens the keyboard over it.** Reported
              from a device: "you cant see what you are typing or anything."
              Typing worked — the field had focus and the state updated — so
              it read as a rendering bug when it was a positioning one: the
              field, the hint and the Save button were all behind the
              keyboard. `backdrop` is `justifyContent: 'flex-end'`, so
              `padding` lifts the sheet by exactly the keyboard's height.

              No `keyboardVerticalOffset`: a Modal covers the whole screen,
              navigation header included, so this view's top IS the screen's
              top and there is nothing above it to subtract. An offset is
              what you need when the avoiding view starts below a header. */}
          <KeyboardAvoidingView
            style={styles.backdrop}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <Pressable
              style={styles.backdropFill}
              onPress={() => setRenaming(false)}
              accessibilityRole="button"
              accessibilityLabel="Close"
            />
            <View style={[styles.sheet, { backgroundColor: theme.background }]}>
              <View style={styles.sheetHead}>
                <ThemedText type="smallBold">Trip name</ThemedText>
                <Pressable
                  onPress={() => setRenaming(false)}
                  hitSlop={12}
                  accessibilityRole="button"
                >
                  <ThemedText type="small" themeColor="textSecondary">
                    Cancel
                  </ThemedText>
                </Pressable>
              </View>
              <TextInput
                value={draft}
                onChangeText={setDraft}
                placeholder={suggestedTripName(trip.start_date, trip.end_date)}
                placeholderTextColor={theme.textFaint}
                maxLength={60}
                autoFocus
                selectTextOnFocus
                returnKeyType="done"
                onSubmitEditing={() => {
                  void renameTrip(trip.id, draft);
                  setRenaming(false);
                }}
                /* A trip name is a proper noun somebody chose — "Mum's 60th"
                   — so autocorrect is off for `trip-planner`'s reason: it
                   "corrects" names nobody asked it to. Sentences-cased
                   rather than words, which would capitalise every word of
                   "the big one". */
                autoCorrect={false}
                autoCapitalize="sentences"
                style={[
                  styles.nameInput,
                  {
                    backgroundColor: theme.backgroundElement,
                    borderColor: theme.border,
                    color: theme.text,
                  },
                ]}
              />
              {/* Says what clearing it does, because the field is never
                  allowed to be empty and a save that silently renames the
                  trip back to the dates would read as the edit failing. */}
              <ThemedText type="small" themeColor="textFaint">
                Leave it blank to go back to {suggestedTripName(trip.start_date, trip.end_date)}
              </ThemedText>
              <Pressable
                onPress={() => {
                  void renameTrip(trip.id, draft);
                  setRenaming(false);
                }}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.saveName,
                  {
                    backgroundColor: pressed ? theme.accentPressed : theme.accent,
                  },
                ]}
              >
                <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
                  Save
                </ThemedText>
              </Pressable>
            </View>
          </KeyboardAvoidingView>
        </Modal>
      ) : null}
    </ThemedView>
  );
}

/**
 * The countdown to the sixty-day mark, and the way in to the list.
 *
 * **Premium sells the window; the tick does not change hands.** A free user
 * sees the teaser here and nothing else moves — `toggleBooked` is still on
 * every row of the pool below, exactly as it has always been, because a
 * booking tick is data entry and this codebase does not paywall that. What is
 * behind the gate is knowing WHICH MORNING and in WHAT ORDER.
 *
 * Returns null once the trip is over. The parent already hides this for a
 * past trip, so this is the same guard twice on purpose: a trip that ends
 * today is "current" until midnight and there is nothing left to book on it.
 */
/**
 * The rule, in words, free to everybody.
 *
 * **This is the discoverability half of the feature and it is deliberately
 * not behind the gate.** A free user used to see a gold teaser headed
 * "Booking day" and had no way to learn what a booking day IS — which makes
 * it a worse advert as well as worse information, since the reason to want
 * the countdown is knowing there is a morning worth counting to. Stating
 * Disney's published rule costs nothing: every planning blog says it.
 *
 * What stays premium is what this app does with it — the exact morning, the
 * countdown, the two-mornings tail on a long stay, and the order to work the
 * list in at 6am.
 *
 * No full stop: it is a caption under a heading, not a sentence. See the
 * note in AGENTS.md.
 */
function bookingCaption(kind: StayKind): string {
  if (kind === 'disney-resort') {
    return `Dining opens ${BOOKING_WINDOW_DAYS} days before you check in`;
  }
  if (kind === 'other') {
    return `Dining opens ${BOOKING_WINDOW_DAYS} days ahead, one day at a time`;
  }
  // Undecided. Named as the reason rather than stated as a rule, because
  // which rule applies is genuinely not known yet and picking one would be
  // telling somebody something that may be wrong.
  return `Dining opens ${BOOKING_WINDOW_DAYS} days ahead — add your hotel for the exact rule`;
}

function BookingCard({ trip, kind }: { trip: Trip; kind: StayKind }) {
  const theme = useTheme();
  const router = useRouter();
  const { isPremium } = usePremium();
  const { plansFor } = useTrips();

  const w = bookingWindow(trip, todayISO(), kind);
  if (w.state === 'over') return null;
  if (!isPremium) return <PremiumTeaser feature="booking" />;

  const plans = plansFor(trip.id);
  const left = plans.filter((p) => !p.booked).length;

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/booking', params: { id: trip.id } })}
      accessibilityRole="button"
      accessibilityLabel={
        w.state === 'waiting'
          ? `Booking opens in ${w.inDays} days. Opens the booking list.`
          : 'Booking is open. Opens the booking list.'
      }
      style={({ pressed }) => [
        styles.cta,
        {
          backgroundColor: pressed ? theme.backgroundSelected : theme.backgroundElement,
          borderColor: theme.gold,
        },
      ]}
    >
      <View style={styles.ctaMain}>
        <ThemedText type="smallBold">
          {w.state === 'waiting'
            ? `Dining opens in ${w.inDays} ${w.inDays === 1 ? 'day' : 'days'}`
            : 'Dining is open to book'}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {formatShort(w.opensOn)} · {BOOKING_OPENS_AT}
          {left ? `  ·  ${left} still to get` : plans.length ? '  ·  all booked' : ''}
        </ThemedText>
      </View>
      <ThemedText type="small" style={{ color: theme.gold }}>
        {left ? 'Plan it' : 'Open'}
      </ThemedText>
    </Pressable>
  );
}

/**
 * This screen's own Section, which takes an `action` where the shared one in
 * `src/components/section.tsx` takes a `caption`. They have diverged and this
 * adds the missing half rather than merging them — the shared one has no
 * action button and sets its title in `accentText`, so swapping would restyle
 * every heading on this screen as a side effect of adding one line of copy.
 */
function Section({
  title, caption, action, onAction, children,
}: {
  title: string;
  /** One line under the heading, read as part of it — so no full stop. */
  caption?: string;
  action?: string;
  onAction?: () => void;
  children: React.ReactNode;
}) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <ThemedText type="small" themeColor="textFaint" style={styles.sectionTitle}>
          {title.toUpperCase()}
        </ThemedText>
        {action && onAction ? (
          <Pressable
            onPress={onAction}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.sectionAction,
              {
                backgroundColor: pressed ? theme.accentPressed : theme.accent,
              },
            ]}
          >
            <ThemedText type="small" style={{ color: theme.onAccent, fontWeight: '600' }}>
              {action}
            </ThemedText>
          </Pressable>
        ) : null}
      </View>
      {caption ? (
        <ThemedText type="small" themeColor="textFaint">
          {caption}
        </ThemedText>
      ) : null}
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  cost: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.large,
    borderWidth: StyleSheet.hairlineWidth,
  },
  costMain: { flex: 1, gap: 1 },
  // Above the inherited 24, so it sets its own line height or the digits are
  // cropped top and bottom.
  costTotal: { fontSize: 28, lineHeight: 32, fontWeight: '700' },
  costSide: { alignItems: 'flex-end', gap: 1 },
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: Spacing.three, gap: Spacing.four, paddingBottom: Spacing.six },
  hero: { minHeight: 140 },
  heroInner: { padding: Spacing.four, gap: Spacing.one },
  eyebrow: { color: 'rgba(255,255,255,0.7)', fontSize: 11, fontWeight: '700', letterSpacing: 1.4 },
  /* Literals, because this sits on the sky gradient, which is dark in both
     schemes — a theme token would invert and vanish. Same rule as the rest of
     this card. 20pt is under the inherited 24 line height, so it is not the
     cropping trap the share card's ring hit, but it is set anyway. */
  nameRow: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.two },
  name: { color: '#FFFFFF', fontSize: 20, lineHeight: 26, fontWeight: '700', flexShrink: 1 },
  nameEdit: { color: '#E5B45F', fontSize: 12, fontWeight: '600' },
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  /* `StyleSheet.absoluteFillObject` is not in the RN 0.86 types, hence the
     explicit offsets — the same note as `trip-days.tsx`. */
  backdropFill: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  sheet: {
    padding: Spacing.four,
    paddingBottom: Spacing.six,
    gap: Spacing.three,
    borderTopLeftRadius: Radius.large,
    borderTopRightRadius: Radius.large,
  },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  nameInput: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.medium,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    fontSize: 16,
  },
  saveName: {
    alignItems: 'center',
    paddingVertical: Spacing.three,
    borderRadius: Radius.medium,
  },
  countRow: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.two },
  count: { color: '#E5B45F', fontSize: 46, lineHeight: 50, fontWeight: '700' },
  countUnit: { color: 'rgba(255,255,255,0.75)', fontSize: 15 },
  meta: { color: 'rgba(255,255,255,0.72)', fontSize: 13 },
  section: { gap: Spacing.two },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.two },
  sectionTitle: { letterSpacing: 1, fontSize: 11, fontWeight: '700', flexShrink: 1 },
  sectionBody: { gap: Spacing.two },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.three,
    borderRadius: Radius.large, borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden', paddingRight: Spacing.three,
  },
  cardText: { paddingVertical: Spacing.three, gap: 1, flexShrink: 1 },
  bar: { width: 5, alignSelf: 'stretch' },
  dashed: {
    alignItems: 'center', paddingVertical: Spacing.three,
    borderRadius: Radius.medium, borderWidth: StyleSheet.hairlineWidth, borderStyle: 'dashed',
  },
  planRow: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.two,
    borderRadius: Radius.medium, borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden', paddingRight: Spacing.three,
  },
  planMain: { flex: 1, paddingVertical: Spacing.three, gap: 1 },
  planMeta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  planCuisine: { flexShrink: 1 },
  bookedPill: {
    paddingHorizontal: Spacing.two, paddingVertical: 3,
    borderRadius: Radius.pill, borderWidth: StyleSheet.hairlineWidth,
  },
  /** The same shape as the collapsed planner row on Home — gold-bordered,
   *  text on the left, one word on the right — so "there is something to do
   *  here" looks the same wherever it appears. */
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.medium,
    borderWidth: StyleSheet.hairlineWidth,
  },
  ctaMain: { flex: 1, gap: 2 },
  sectionAction: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one + 2,
    borderRadius: Radius.pill,
  },
  // Outlined rather than filled: destructive, and not the thing anyone came
  // to this screen to do.
  allPlaced: { paddingVertical: Spacing.two },
  delete: {
    marginTop: Spacing.four,
    alignItems: 'center',
    paddingVertical: Spacing.three,
    borderRadius: Radius.medium,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
