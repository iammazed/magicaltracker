import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { DaySuggestions } from '@/components/day-suggestions';
import { PremiumGate, PremiumTeaser } from '@/components/premium-gate';
import { ThemedText } from '@/components/themed-text';
import { AreaTone, Radius, Spacing } from '@/constants/theme';
import { usePassport } from '@/hooks/use-passport';
import { usePremium } from '@/hooks/use-premium';
import { useResorts } from '@/hooks/use-resorts';
import { useTheme } from '@/hooks/use-theme';
import { useTrips } from '@/hooks/use-trips';
import { useAreas, useVenues } from '@/hooks/use-venues';
import { useVisits } from '@/hooks/use-visits';
import { TimeField } from '@/components/time-field';
import { datesBetween } from '@/lib/calendar';
import { isValidTime } from '@/lib/clock';
import { characterDiningAt, characterLabel, mealAt } from '@/lib/meals';
import {
  nudgesFrom,
  suggestFor,
  suggestWhere,
  type Seen,
  type Suggestion,
} from '@/lib/suggest';
import type { DayKind, Trip, TripDay, TripPlan } from '@/lib/local-db';

/**
 * What you plan to be doing on each day of a trip.
 *
 * **Structured, not a notes field, and that is the entire reason this exists
 * rather than exposing the `note` column the trip already has.** A park-per-
 * day can be read back: "you are at EPCOT tomorrow, here are twelve places
 * you have not eaten at" is the app's whole thesis, and it needs a park id,
 * not prose. Free text cannot be queried, cannot drive a notification, and
 * cannot feed the passport.
 *
 * Most days are a park, but not all of them are, so a day is either an area
 * or one of the `DAY_KINDS` — rest, resort or travel. Those are a column of their
 * own rather than entries in the area list, because `area_id` is a foreign
 * key into the catalog and resting is not a place: a sentinel area would
 * show up in every area filter, map and venue count in the app.
 *
 * A resort day reads back as well as a park day does — "you are at the resort
 * tomorrow, you have never been to Trader Sam's" — which is why it is a kind
 * and not simply the absence of one. Only `rest` means nothing to suggest.
 *
 * Each day also carries the meals planned for it. The dining list used to be
 * one flat block at the bottom of the trip screen, which told you five
 * restaurants were on the trip and nothing about when — the question the
 * screen is open to answer. A meal with no day stays in that block, which is
 * now explicitly the pool of things still to place.
 *
 * Deliberately capped at one choice per day, a note, and the meals. A day
 * planner is the single feature most likely to grow into a full itinerary app
 * — ride plans, reservation times, transport, travel party — and none of that
 * is worth building before anyone has used this. In particular there is no
 * TIME on a meal, so the day's list is in the order you added them: inventing
 * a 7pm would be inventing data the user never gave.
 *
 * **The day list is derived from the trip's own dates, never stored.** Rows
 * exist only for days something has been decided about, so an untouched trip
 * holds zero rows instead of seven empty ones, and moving a trip's dates
 * cannot strand a row outside the range it now covers.
 */

/** A trip long enough to hit this is a data-entry mistake, not a holiday. */
const MAX_ROWS = 60;

type ThemeToken = keyof ReturnType<typeof useTheme>;

/**
 * The non-park days, in the order they are offered.
 *
 * Resort first: it is a plan, and a plan the app can act on. A rest day is
 * the absence of one, and belongs last for the same reason "Not decided"
 * belongs first — it is what you pick when there is nothing to pick.
 *
 * **Travel day sits between them**, and it is the one every trip has. Day one
 * is a flight or a drive and so is the last day, and neither is a park day, a
 * resort day or a rest day — so until now the two days every single trip
 * contains were the two the picker had no word for, and they ended up marked
 * "Not decided" or wrongly as a resort day. It is a plan rather than an
 * absence, which is why it is above Rest, and it reads back differently from
 * a resort day: landing at four in the afternoon is one evening meal near the
 * hotel, not a day's worth of choices.
 *
 * `brandViolet` because it is the one ramp stop no park or resort tier claims
 * on a trip screen, so a travel day's bar cannot be mistaken for a park's.
 */
const KINDS: { kind: DayKind; label: string; tone: ThemeToken }[] = [
  { kind: 'resort', label: 'Resort day', tone: 'gold' },
  { kind: 'travel', label: 'Travel day', tone: 'brandViolet' },
  { kind: 'rest', label: 'Rest day', tone: 'textFaint' },
];

const kindSpec = (k: DayKind) => KINDS.find((s) => s.kind === k);

/** What a day is: an area, a kind, or neither. Never both — `setDay`
 *  enforces it on write and the server has a CHECK constraint for it. */
type Choice = { area: string | null; kind: DayKind | null };

const sameChoice = (a: Choice, b: Choice) => a.area === b.area && a.kind === b.kind;

/**
 * Where you can spend a day, which is NOT every area in the catalog.
 *
 * The five `resort_area` areas — "Magic Kingdom Resort Area" and the rest —
 * are a grouping for the dining list, not an answer to "what are we doing
 * today". Offering them put five near-identical options in a picker that
 * already has a "Resort day" meaning exactly that, and reading "EPCOT" two
 * rows above "EPCOT Resort Area" is a choice nobody should have to make.
 *
 * Districts stay: a Disney Springs day is a real plan.
 */
const dayAreas = <T extends { kind: string }>(areas: T[]) =>
  areas.filter((a) => a.kind !== 'resort_area');

export function TripDays({ trip }: { trip: Trip }) {
  const theme = useTheme();
  const router = useRouter();
  const { days, plansFor, setDay, setPlanDay, setReservationTime, addPlan, toggleBooked } =
    useTrips();
  const { data: areas } = useAreas();
  const { data: venues } = useVenues();
  const { data: resorts } = useResorts();
  const { byVenue } = useVisits();
  const { challenges } = usePassport();
  const { isPremium } = usePremium();
  const [editing, setEditing] = useState<string | null>(null);

  // Memoised so it is one stable array: `mealsByDay` depends on it, and a
  // fresh array every render would make that memo do nothing.
  const dates = useMemo(
    () => datesBetween(trip.start_date, trip.end_date).slice(0, MAX_ROWS),
    [trip.start_date, trip.end_date],
  );
  /**
   * Memoised, where it used to be a fresh `daysFor(trip.id)` Map on every
   * render. `suggestionsByDay` below depends on it, and an unstable Map as a
   * dependency means that memo recomputes a trip's worth of suggestions on
   * every keystroke in the note field.
   */
  const stored = useMemo(() => {
    const map = new Map<string, TripDay>();
    for (const d of days) if (d.trip_id === trip.id) map.set(d.day, d);
    return map;
  }, [days, trip.id]);
  // Every area, not just the offerable ones: a day stored against a resort
  // area before they were withdrawn still has to render with its name.
  const areaName = new Map(areas.map((a) => [a.id, a.name]));
  /**
   * The whole row rather than the name alone, because the meal line now has
   * to ask about the character-dining flags as well as print a name.
   */
  const venueById = useMemo(
    () => new Map(venues.map((v) => [v.id, v])),
    [venues],
  );
  const nameOf = (id: string) => venueById.get(id)?.name ?? id;

  /** Meals by day. Only the dates this trip actually covers, so moving a
   *  trip's dates returns a stranded meal to the pool rather than keeping it
   *  attached to a day nobody can reach. */
  const mealsByDay = useMemo(() => {
    const inRange = new Set(dates);
    const map = new Map<string, TripPlan[]>();
    for (const p of plansFor(trip.id)) {
      if (!p.planned_on || !inRange.has(p.planned_on)) continue;
      const list = map.get(p.planned_on);
      if (list) list.push(p);
      else map.set(p.planned_on, [p]);
    }
    /**
     * A day's meals read as a schedule, so they sort by the clock: timed
     * ones in order, then the untimed gathered at the bottom as "also, some
     * time today". Sorting the loose ones to the top would put the least
     * settled thing at the hour somebody is checking.
     */
    for (const list of map.values()) {
      list.sort((a, b) => {
        const at = isValidTime(a.reservation_time) ? a.reservation_time : null;
        const bt = isValidTime(b.reservation_time) ? b.reservation_time : null;
        if (at && bt && at !== bt) return at < bt ? -1 : 1;
        if (at && !bt) return -1;
        if (!at && bt) return 1;
        return 0;
      });
    }
    return map;
  }, [plansFor, trip.id, dates]);

  /**
   * Which resort you are sleeping at on a given night.
   *
   * A split stay means the answer changes mid-trip, and the changeover date is
   * the day you check IN to the second resort — so `>=` rather than `>`. It
   * matters for suggestions because a resort day at the Polynesian and a
   * resort day at Animal Kingdom Lodge have nothing in common.
   */
  const resortOn = useCallback(
    (date: string) => {
      if (trip.resort_id_2 && trip.resort_switch_on && date >= trip.resort_switch_on) {
        return trip.resort_id_2;
      }
      return trip.resort_id;
    },
    [trip.resort_id, trip.resort_id_2, trip.resort_switch_on],
  );

  const resortAreaById = useMemo(
    () => new Map(resorts.map((r) => [r.id, r.area_id])),
    [resorts],
  );

  const whereFor = useCallback(
    (date: string) => {
      const row = stored.get(date);
      const resortId = resortOn(date);
      return suggestWhere({
        areaId: row?.area_id ?? null,
        kind: row?.kind ?? null,
        resortId,
        resortAreaId: resortId ? resortAreaById.get(resortId) ?? null : null,
      });
    },
    [stored, resortOn, resortAreaById],
  );

  /**
   * Three ideas for each day that has none, computed for the whole trip at
   * once.
   *
   * **In one pass, because the days have to see each other.** Suggesting a day
   * at a time would offer the same restaurant on Monday, Tuesday and
   * Wednesday — every one of them is the best answer to the same question, and
   * three identical cards read as the app being broken rather than confident.
   * Walking the dates in order and feeding each day's picks into the next
   * day's exclusion set gives a trip's worth of distinct ideas, and does it in
   * the order somebody reads them.
   *
   * `meal` is null throughout: suggestions only appear on a day with no meals
   * on it, so there is never a reservation time to read one off. It stays a
   * parameter of `suggestFor` for the day a single empty SLOT gets its own.
   *
   * Skipped entirely for a free user — the paid path is the only one that
   * renders this, and computing it anyway would cost a scan of 401 venues per
   * day on every render of the screen.
   */
  const suggestionsByDay = useMemo(() => {
    const map = new Map<string, Suggestion[]>();
    if (!isPremium) return map;

    const nudges = nudgesFrom(challenges);
    const visited = new Map<string, Seen>();
    for (const [id, summary] of byVenue) {
      visited.set(id, { rating: summary.latest?.rating ?? null });
    }
    // Everything already on the trip, so nothing is suggested twice and
    // nothing already planned for Friday turns up as an idea for Tuesday.
    const exclude = new Set(plansFor(trip.id).map((p) => p.venue_id));

    for (const date of dates) {
      if ((mealsByDay.get(date) ?? []).length > 0) continue;
      const picks = suggestFor({
        venues,
        where: whereFor(date),
        meal: null,
        visited,
        exclude,
        nudges,
      });
      if (picks.length === 0) continue;
      for (const p of picks) exclude.add(p.venue.id);
      map.set(date, picks);
    }
    return map;
  }, [
    isPremium,
    challenges,
    byVenue,
    plansFor,
    trip.id,
    dates,
    mealsByDay,
    venues,
    whereFor,
  ]);

  /**
   * Whether a free user is shown the pitch, and it is asked of the trip
   * rather than of a day.
   *
   * One teaser above the list, never one per day card: ten identical gold
   * boxes down a trip screen is not an upgrade prompt, it is a wall. And only
   * when the trip has somewhere the feature would actually have spoken —
   * teasing a feature on a trip with no days filled in would promise
   * suggestions that premium would not produce either.
   */
  const teaseSuggestions = useMemo(() => {
    if (isPremium) return false;
    return dates.some(
      (date) => (mealsByDay.get(date) ?? []).length === 0 && whereFor(date) !== null,
    );
  }, [isPremium, dates, mealsByDay, whereFor]);

  return (
    <View style={styles.list}>
      {teaseSuggestions ? <PremiumTeaser feature="suggestions" /> : null}
      {dates.map((date, i) => {
        const row = stored.get(date);
        const spec = row?.kind ? kindSpec(row.kind) : undefined;
        const tone = row?.area_id
          ? theme[AreaTone[row.area_id] ?? 'brandTeal']
          : spec
            ? (theme[spec.tone] as string)
            : null;
        const label = row?.area_id
          ? areaName.get(row.area_id) ?? row.area_id
          : spec?.label ?? 'Not decided';
        const decided = !!(row?.area_id || spec);
        const meals = mealsByDay.get(date) ?? [];
        return (
          /* A card, not a single Pressable, since the day gained meals: the
             header opens the editor and each meal is its own target. Nesting
             those inside one outer Pressable would make every meal tap also
             count as a tap on the day. */
          <View
            key={date}
            style={[
              styles.card,
              { backgroundColor: theme.backgroundElement, borderColor: theme.border },
            ]}
          >
            <View style={[styles.bar, { backgroundColor: tone ?? theme.borderSoft }]} />
            <View style={styles.cardBody}>
              <Pressable
                onPress={() => setEditing(date)}
                accessibilityRole="button"
                accessibilityLabel={`Day ${i + 1}, ${weekday(date)}. ${
                  decided ? label : 'Nothing chosen'
                }. Tap to change.`}
                style={({ pressed }) => [
                  styles.head,
                  pressed ? { backgroundColor: theme.backgroundSelected } : null,
                ]}
              >
                <View style={styles.rowMain}>
                  <ThemedText type="small" themeColor="textFaint" style={styles.dayNum}>
                    DAY {i + 1} · {weekday(date)}
                  </ThemedText>
                  <ThemedText type="smallBold" numberOfLines={1}>
                    {label}
                  </ThemedText>
                  {row?.note ? (
                    <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                      {row.note}
                    </ThemedText>
                  ) : null}
                </View>
                <ThemedText type="small" style={{ color: theme.accentText }}>
                  {decided ? 'Change' : 'Choose'}
                </ThemedText>
              </Pressable>

              <View style={[styles.meals, { borderTopColor: theme.borderSoft }]}>
                {meals.map((p) => {
                  const venue = venueById.get(p.venue_id);
                  /**
                   * The characters are out for a MEAL, so the pill follows
                   * the time on this row rather than the venue alone.
                   *
                   * It used to show on every character venue whatever time
                   * was against it, which told somebody with a 7pm booking at
                   * 'Ohana that they had a character dinner — 'Ohana's
                   * characters are at breakfast. Gone once the time rules the
                   * meal out; still there on an untimed row, where no meal
                   * has been claimed yet and the honest answer is "at some
                   * meal, yes". See `characterDiningAt` for lunch, which the
                   * catalog has no column for.
                   */
                  const characters =
                    venue && characterDiningAt(venue, mealAt(p.reservation_time));
                  return (
                  <View key={p.id} style={styles.meal}>
                    {/* Leading the row, so the times form a column down the
                        left and the day reads as a schedule. A meal with no
                        time still shows the control, because an empty slot
                        you can tap is how anyone discovers the feature. */}
                    <TimeField
                      compact
                      value={p.reservation_time}
                      onChange={(t) => void setReservationTime(p.id, t)}
                    />
                    <Pressable
                      onPress={() =>
                        router.push({
                          pathname: '/venue/[id]',
                          params: { id: p.venue_id },
                        })
                      }
                      accessibilityRole="button"
                      style={styles.mealMain}
                    >
                      <ThemedText type="small" numberOfLines={1}>
                        {nameOf(p.venue_id)}
                      </ThemedText>
                    </Pressable>
                    {characters ? (
                      <View
                        style={[styles.pill, { backgroundColor: theme.goldSurface }]}
                      >
                        <ThemedText
                          type="small"
                          style={[styles.pillText, { color: theme.gold }]}
                          accessibilityLabel={characterLabel(venue) ?? undefined}
                        >
                          CHARACTERS
                        </ThemedText>
                      </View>
                    ) : null}
                    {/* The same tappable pill the unplaced pool rows carry,
                        and it has to be here rather than only there.
                        `toggleBooked` was reachable on a plan ONLY while it
                        sat in the pool: placing a meal on a day moved it out
                        of that list and took the control with it, leaving a
                        static word that appeared once something was already
                        booked and no way to get it into that state. The day
                        card is also precisely where somebody looks, because
                        it is where they just put the reservation time.

                        A free user had no route at all — `/booking` carries
                        the same pill and opens the paywall instead, which is
                        fine as long as a free one exists somewhere, and for
                        a trip with every meal placed on a day there was
                        none. Ticking a reservation as made is data entry,
                        which this codebase never paywalls. */}
                    <Pressable
                      onPress={() => void toggleBooked(p.id, !p.booked)}
                      accessibilityRole="button"
                      accessibilityState={{ checked: !!p.booked }}
                      accessibilityLabel={`${nameOf(p.venue_id)}, ${
                        p.booked ? 'booked' : 'not booked yet'
                      }`}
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
                        style={{
                          color: p.booked ? theme.onGold : theme.textFaint,
                          fontSize: 11,
                        }}
                      >
                        {p.booked ? 'Booked' : 'Book'}
                      </ThemedText>
                    </Pressable>
                    {/* Takes the meal off the DAY, not off the trip — it goes
                        back to the pool below, where removing it entirely is
                        the ✕. One destructive action per scope, and the
                        recoverable one is the one on the crowded row. */}
                    <Pressable
                      onPress={() => void setPlanDay(p.id, null)}
                      accessibilityRole="button"
                      accessibilityLabel={`Take ${
                        nameOf(p.venue_id)
                      } off day ${i + 1}`}
                      hitSlop={8}
                    >
                      <ThemedText type="small" themeColor="textFaint">
                        ✕
                      </ThemedText>
                    </Pressable>
                  </View>
                  );
                })}
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: '/dining',
                      params: { addToTrip: trip.id, planDay: date },
                    })
                  }
                  accessibilityRole="button"
                  style={styles.addMeal}
                >
                  <ThemedText type="small" style={{ color: theme.accentText }}>
                    {meals.length ? '+ Add another restaurant' : '+ Add a restaurant'}
                  </ThemedText>
                </Pressable>
              </View>

              {/* Below "+ Add a restaurant" rather than above it. The full
                  list is the thing somebody came here for and has to stay in
                  the same place on every card; the ideas are the shortcut,
                  and a shortcut belongs after the road it skips. */}
              <DaySuggestions
                suggestions={suggestionsByDay.get(date) ?? []}
                onAdd={(venueId) => void addPlan(trip.id, venueId, date)}
              />
            </View>
          </View>
        );
      })}

      {editing ? (
        <DayEditor
          date={editing}
          index={dates.indexOf(editing)}
          areaId={stored.get(editing)?.area_id ?? null}
          kind={stored.get(editing)?.kind ?? null}
          note={stored.get(editing)?.note ?? null}
          onClose={() => setEditing(null)}
          onSave={({ area, kind, note }) => {
            void setDay(trip.id, editing, { areaId: area, kind, note });
            setEditing(null);
          }}
        />
      ) : null}
    </View>
  );
}

/**
 * "Place" on a meal that has no day yet, with the picker behind it.
 *
 * Exported so the pool on the trip screen can use it. Without this the pool
 * was a list you could only delete from: the day cards can pull a restaurant
 * onto a day, but only by going out to the dining list and finding it again,
 * which is a long way round for something already on the trip.
 *
 * It lives here rather than on the trip screen because it needs the derived
 * date list and `weekday`, and a second copy of either is a second place for
 * the UTC date handling to be got wrong.
 */
export function PlaceOnDay({ trip, plan }: { trip: Trip; plan: TripPlan }) {
  const theme = useTheme();
  const { daysFor, setPlanDay } = useTrips();
  const { data: areas } = useAreas();
  const [open, setOpen] = useState(false);

  const dates = useMemo(
    () => datesBetween(trip.start_date, trip.end_date).slice(0, MAX_ROWS),
    [trip.start_date, trip.end_date],
  );
  const stored = daysFor(trip.id);
  const areaName = new Map(areas.map((a) => [a.id, a.name]));

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Put this on a day"
        hitSlop={6}
      >
        <ThemedText type="small" style={{ color: theme.accentText, fontSize: 11 }}>
          Place
        </ThemedText>
      </Pressable>

      {open ? (
        <Modal visible transparent animationType="slide" onRequestClose={() => setOpen(false)}>
          <View style={styles.backdrop}>
            <Pressable
              style={styles.backdropFill}
              onPress={() => setOpen(false)}
              accessibilityRole="button"
              accessibilityLabel="Close"
            />
            <View style={[styles.sheet, { backgroundColor: theme.background }]}>
              <View style={styles.sheetHead}>
                <ThemedText type="smallBold">Which day?</ThemedText>
                <Pressable onPress={() => setOpen(false)} hitSlop={12} accessibilityRole="button">
                  <ThemedText type="small" style={{ color: theme.textSecondary }}>
                    Cancel
                  </ThemedText>
                </Pressable>
              </View>
              <ScrollView style={styles.areaScroll} contentContainerStyle={styles.areaList}>
                {dates.map((date, i) => {
                  const row = stored.get(date);
                  const spec = row?.kind ? kindSpec(row.kind) : undefined;
                  // What the day already is, so you are placing dinner against
                  // "EPCOT" rather than against a bare date.
                  const what = row?.area_id
                    ? areaName.get(row.area_id) ?? row.area_id
                    : spec?.label ?? 'Not decided';
                  return (
                    <AreaOption
                      key={date}
                      label={`Day ${i + 1} · ${weekday(date)}  —  ${what}`}
                      tone={
                        row?.area_id
                          ? AreaTone[row.area_id] ?? 'brandTeal'
                          : spec?.tone ?? undefined
                      }
                      selected={plan.planned_on === date}
                      onPress={() => {
                        void setPlanDay(plan.id, date);
                        setOpen(false);
                      }}
                    />
                  );
                })}
              </ScrollView>
            </View>
          </View>
        </Modal>
      ) : null}
    </>
  );
}

function DayEditor({
  date,
  index,
  areaId,
  kind,
  note,
  onClose,
  onSave,
}: {
  date: string;
  index: number;
  areaId: string | null;
  kind: DayKind | null;
  note: string | null;
  onClose: () => void;
  onSave: (patch: Choice & { note: string | null }) => void;
}) {
  const theme = useTheme();
  const { data: areas } = useAreas();
  // One piece of state, not an area and a kind kept in step: picking either
  // is picking the whole day, and two useStates is how they drift apart.
  const [picked, setPicked] = useState<Choice>({ area: areaId, kind });
  const [text, setText] = useState(note ?? '');

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      {/* `KeyboardAvoidingView` for the note field, which sits near the
          bottom of a sheet that is itself pinned to the bottom. The rename
          sheet in `trip/[id].tsx` was reported as impossible to type into
          for exactly this reason — the keyboard covered the field, the hint
          and the Save button — and this sheet has the same shape. It had not
          been reported because the note is behind `dayNotes` and premium is
          currently false for everyone, so nobody can reach the field yet.
          Fixed alongside rather than left as a trap for whoever first buys
          a subscription. */}
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Tapping the dimmed area closes the sheet.
            It was a plain View, so the only way out was Save — and the thing
            people reach for first is the back chevron, which sits UNDER this
            backdrop: a Modal renders above the navigation header, so that tap
            landed here and did nothing at all. A sheet you cannot leave
            without committing is a sheet that makes you commit.

            A sibling behind the sheet rather than a Pressable wrapping it.
            Wrapping would put a press responder above the ScrollView and the
            note field and have them negotiate for every touch; this way the
            sheet is simply painted on top and nothing competes. */}
        <Pressable
          style={styles.backdropFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close"
        />
        <View style={[styles.sheet, { backgroundColor: theme.background }]}>
          <View style={styles.sheetHead}>
            <ThemedText type="smallBold">
              Day {index + 1} · {weekday(date)}
            </ThemedText>
            <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button">
              <ThemedText type="small" style={{ color: theme.textSecondary }}>
                Cancel
              </ThemedText>
            </Pressable>
          </View>

          <ScrollView style={styles.areaScroll} contentContainerStyle={styles.areaList}>
            {/* Clearing back to undecided is a real action, so it is an
                option rather than something you reach by deselecting. */}
            <AreaOption
              label="Not decided"
              selected={sameChoice(picked, { area: null, kind: null })}
              onPress={() => setPicked({ area: null, kind: null })}
            />
            {/* Above the parks, not buried under fifteen of them: plenty of
                trips have more resort days than park days, and a list that
                makes you scroll past every park to say "we are staying in"
                reads as though not going is the unusual choice. */}
            {KINDS.map((k) => (
              <AreaOption
                key={k.kind}
                label={k.label}
                tone={k.tone}
                selected={sameChoice(picked, { area: null, kind: k.kind })}
                onPress={() => setPicked({ area: null, kind: k.kind })}
              />
            ))}
            <View style={[styles.rule, { backgroundColor: theme.border }]} />
            {dayAreas(areas).map((a) => (
              <AreaOption
                key={a.id}
                label={a.name}
                tone={AreaTone[a.id] ?? 'brandTeal'}
                selected={sameChoice(picked, { area: a.id, kind: null })}
                onPress={() => setPicked({ area: a.id, kind: null })}
              />
            ))}
          </ScrollView>

          <View style={styles.noteBlock}>
            <ThemedText type="small" themeColor="textFaint" style={styles.noteLabel}>
              NOTE
            </ThemedText>
            {/* Premium, for consistency rather than for revenue: a visit note
                is already premium, and a day note being free would be the
                kind of inconsistency people notice and resent. Choosing the
                park stays free — it is data entry, and it is what makes the
                clever features possible later.

                `dayNotes`, not `notes`: same implementation, different thing.
                A visit note is written afterwards about a meal you ate, and
                that copy on a day you have not had yet reads as a bug. */}
            <PremiumGate feature="dayNotes">
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder="Rope drop, dinner at 7, early night…"
                placeholderTextColor={theme.textFaint}
                multiline
                style={[
                  styles.noteInput,
                  {
                    backgroundColor: theme.backgroundElement,
                    borderColor: theme.border,
                    color: theme.text,
                  },
                ]}
              />
            </PremiumGate>
          </View>

          <Pressable
            onPress={() =>
              onSave({ area: picked.area, kind: picked.kind, note: text.trim() || null })
            }
            accessibilityRole="button"
            style={[styles.save, { backgroundColor: theme.accent }]}
          >
            <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
              Save
            </ThemedText>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function AreaOption({
  label,
  tone,
  selected,
  onPress,
}: {
  label: string;
  tone?: ThemeToken;
  selected: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const color = tone ? (theme[tone] as string) : theme.textFaint;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={[
        styles.areaOption,
        {
          borderColor: selected ? theme.accent : theme.border,
          backgroundColor: selected ? theme.backgroundSelected : theme.backgroundElement,
        },
      ]}
    >
      <View style={[styles.dot, { backgroundColor: color }]} />
      <ThemedText type="small" numberOfLines={1} style={styles.areaLabel}>
        {label}
      </ThemedText>
      {selected ? (
        <ThemedText type="small" style={{ color: theme.accentText }}>
          ✓
        </ThemedText>
      ) : null}
    </Pressable>
  );
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

/** "Mon 2 Nov". Built with `Date.UTC`, so the label cannot slip a day west
 *  of Greenwich the way a parsed `new Date('2027-04-03')` would. */
function weekday(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return `${WEEKDAYS[dt.getUTCDay()]} ${d} ${MONTHS[m - 1]}`;
}

const styles = StyleSheet.create({
  list: { gap: Spacing.two },
  card: {
    flexDirection: 'row',
    borderRadius: Radius.large,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  /** The colour bar is a sibling now, so the inset that used to be the row's
   *  `gap` lives here and every child inherits it. */
  cardBody: { flex: 1, paddingLeft: Spacing.three },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingRight: Spacing.three,
  },
  bar: { width: 5, alignSelf: 'stretch' },
  rowMain: { flex: 1, paddingVertical: Spacing.three, gap: 1 },

  meals: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingRight: Spacing.three,
    paddingBottom: Spacing.one,
  },
  meal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
  },
  mealMain: { flex: 1 },
  /** Identical to the pool row's pill on the trip screen, deliberately: the
   *  same control doing the same thing must not look like two controls. */
  bookedPill: {
    paddingHorizontal: Spacing.two,
    paddingVertical: 3,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  /** The same 9pt gold chip the dining list and the detail screen use, so a
   *  character meal is marked one way wherever it appears. */
  pill: {
    paddingHorizontal: Spacing.one + 2,
    paddingVertical: 1,
    borderRadius: Radius.small,
  },
  pillText: { fontSize: 9, fontWeight: '700', letterSpacing: 0.6 },
  addMeal: { paddingVertical: Spacing.two },
  dayNum: { fontSize: 10, fontWeight: '700', letterSpacing: 1 },

  backdrop: { flex: 1, justifyContent: 'flex-end' },
  /** The dim itself, behind the sheet. `StyleSheet.absoluteFillObject` is not
   *  in the RN 0.86 types, hence the explicit offsets. */
  backdropFill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  sheet: {
    maxHeight: '85%',
    padding: Spacing.three,
    gap: Spacing.three,
    borderTopLeftRadius: Radius.large + 8,
    borderTopRightRadius: Radius.large + 8,
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  areaScroll: { flexGrow: 0 },
  areaList: { gap: Spacing.one + 2 },
  areaOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + 2,
    borderRadius: Radius.medium,
    borderWidth: StyleSheet.hairlineWidth,
  },
  rule: { height: StyleSheet.hairlineWidth, marginVertical: Spacing.one },
  dot: { width: 10, height: 10, borderRadius: 5 },
  areaLabel: { flex: 1 },
  noteBlock: { gap: Spacing.one },
  noteLabel: { letterSpacing: 1, fontSize: 10, fontWeight: '700' },
  noteInput: {
    minHeight: 72,
    padding: Spacing.three,
    borderRadius: Radius.medium,
    borderWidth: StyleSheet.hairlineWidth,
    fontSize: 15,
    textAlignVertical: 'top',
  },
  save: {
    alignItems: 'center',
    paddingVertical: Spacing.three,
    borderRadius: Radius.medium,
  },
});
