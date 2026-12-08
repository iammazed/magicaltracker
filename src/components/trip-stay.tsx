import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { DateField } from '@/components/date-field';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing, TierTone } from '@/constants/theme';
import { TIER_LABEL, useResorts } from '@/hooks/use-resorts';
import { useTheme } from '@/hooks/use-theme';
import { useTrips } from '@/hooks/use-trips';
import { BOOKING_WINDOW_DAYS, STAY_OTHER_MAX, stayKind } from '@/lib/booking';
import { tapPicked, tapSaved } from '@/lib/haptics';
import type { Trip } from '@/lib/local-db';
import { foldForSearch } from '@/lib/search';

/**
 * Where you are sleeping — one resort, or two.
 *
 * ## Split stays
 *
 * A split stay is two hotels on one trip, and the pattern in practice is "a
 * few nights here, then there". The checkbox reveals a second resort and the
 * day you move, which is one more field than naming two hotels and is what
 * makes the shared itinerary able to say which bed you are in on a given
 * night — the main thing a travelling companion reads it for.
 *
 * The changeover is stored rather than two date ranges, so the halves cannot
 * contradict each other or leave a gap. See local `SCHEMA_VERSION 11`.
 *
 * ## Somewhere else
 *
 * Not every bed is one of our 35 rows. `resort_id` is a foreign key into the
 * catalog, so a trip to a rental or a non-Disney hotel could say nothing at
 * all — and "nothing" already means "not decided yet", so the two were
 * indistinguishable. `stay_other` is free text for exactly that case.
 *
 * **It is not a cosmetic choice, which is why the note appears.** Disney
 * grants the length-of-stay dining benefit to Disney Resort hotel guests
 * only: everybody else books one day at a time. Choosing a non-Disney stay
 * therefore changes the most time-critical thing the app tells anybody, and
 * it says so here rather than waiting for the booking screen — which is
 * premium, so a free user would never have been told.
 *
 * ## This screen can now change the resort at all
 *
 * It could not before. The resort was chosen once in `TripPlanner` and
 * `setResort` had no caller, so "Choose a resort" pushed to the resorts tab
 * and nothing there wrote back — a trip created without one could never get
 * one. Adding a second resort meant building the picker anyway, and the
 * first resort gets it for free.
 */
export function TripStay({ trip }: { trip: Trip }) {
  const theme = useTheme();
  const router = useRouter();
  const { data: resorts } = useResorts();
  const { setResort, setStayOther, setSplitStay } = useTrips();

  const [picking, setPicking] = useState<null | 'first' | 'second'>(null);

  const byId = useMemo(() => new Map(resorts.map((r) => [r.id, r])), [resorts]);
  const first = trip.resort_id ? byId.get(trip.resort_id) ?? null : null;
  const second = trip.resort_id_2 ? byId.get(trip.resort_id_2) ?? null : null;
  const split = !!trip.resort_id_2;

  /** The rule this trip falls under, resolved in the one place that knows
   *  it. `other` covers a typed stay AND the four partner hotels. */
  const kind = stayKind(trip, first ?? undefined);

  /**
   * The changeover cannot be the first day or the last.
   *
   * Moving on arrival day means you are not staying at the first resort at
   * all, and moving on departure day means you are not staying at the
   * second — both are a single stay entered wrongly, and allowing them would
   * print a zero-night range in the itinerary.
   */
  const dates = {
    min: addDay(trip.start_date, 1),
    max: addDay(trip.end_date, -1),
  };
  const roomToSplit = dates.min <= dates.max;

  const toggleSplit = async () => {
    if (split) {
      await setSplitStay(trip.id, null);
      tapPicked();
    } else {
      // Opening the picker rather than writing anything: both columns move
      // together, so there is nothing valid to store until a resort AND a
      // date are known.
      setPicking('second');
    }
  };

  return (
    <View style={styles.wrap}>
      {first ? (
        <ResortCard
          name={first.name}
          meta={TIER_LABEL[first.tier] ?? first.tier}
          tone={theme[TierTone[first.tier] ?? 'brandTeal']}
          range={split && trip.resort_switch_on ? nights(trip.start_date, trip.resort_switch_on) : null}
          onPress={() => router.push({ pathname: '/resort/[id]', params: { id: first.id } })}
          onChange={() => setPicking('first')}
        />
      ) : trip.stay_other ? (
        /* No `onPress`: there is no resort screen to open, because the whole
           point of this row is that the catalog has never heard of it. The
           meta line carries the fact that matters instead of a tier — it is
           what decides the booking rule below. */
        <ResortCard
          name={trip.stay_other}
          meta="Not a Disney Resort hotel"
          tone={theme.textFaint}
          range={null}
          onChange={() => setPicking('first')}
        />
      ) : (
        <Pressable
          onPress={() => setPicking('first')}
          accessibilityRole="button"
          style={[styles.dashed, { borderColor: theme.border }]}
        >
          <ThemedText type="small" style={{ color: theme.accentText }}>
            Choose where you are staying
          </ThemedText>
        </Pressable>
      )}

      {/* ── The rule, stated where the choice is made ──────────────────
          Free and ungated, deliberately. The booking SCREEN is premium, so
          a free user who picks a non-Disney hotel would otherwise never
          learn that their window works differently — and that is the one
          fact about this choice with a consequence attached. What stays
          premium is the date and the order, not the rule. */}
      {kind === 'other' ? (
        <View
          style={[
            styles.note,
            { backgroundColor: theme.backgroundElement, borderColor: theme.border },
          ]}
        >
          <ThemedText type="small" themeColor="textSecondary">
            Dining still opens {BOOKING_WINDOW_DAYS} days ahead, but one day at a time
            — only Disney Resort hotel guests can book a whole stay at once.
          </ThemedText>
        </View>
      ) : null}

      {/* Only once there is a first resort: a split stay is a second hotel,
          and offering it before the first is named is offering to fill in
          the end of a sentence that has no beginning. */}
      {first && roomToSplit ? (
        <Pressable
          onPress={() => void toggleSplit()}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: split }}
          accessibilityLabel="Split stay — two resorts on this trip"
          style={({ pressed }) => [styles.splitRow, { opacity: pressed ? 0.6 : 1 }]}
        >
          <View
            style={[
              styles.tick,
              split
                ? { backgroundColor: theme.accent }
                : { borderColor: theme.border, borderWidth: StyleSheet.hairlineWidth },
            ]}
          >
            {split ? (
              <ThemedText style={[styles.tickMark, { color: theme.onAccent }]}>✓</ThemedText>
            ) : null}
          </View>
          <ThemedText type="small" themeColor={split ? 'text' : 'textSecondary'}>
            Split stay — we move to a second resort
          </ThemedText>
        </Pressable>
      ) : null}

      {split ? (
        <>
          {second ? (
            <ResortCard
              name={second.name}
              meta={TIER_LABEL[second.tier] ?? second.tier}
              tone={theme[TierTone[second.tier] ?? 'brandTeal']}
              range={trip.resort_switch_on ? nights(trip.resort_switch_on, trip.end_date) : null}
              onPress={() => router.push({ pathname: '/resort/[id]', params: { id: second.id } })}
              onChange={() => setPicking('second')}
            />
          ) : null}

          <DateField
            label="Moving on"
            value={trip.resort_switch_on}
            placeholder="Pick a day"
            minISO={dates.min}
            maxISO={dates.max}
            openOn={trip.start_date}
            onChange={(iso) => {
              if (!trip.resort_id_2) return;
              void setSplitStay(trip.id, { resortId: trip.resort_id_2, switchOn: iso });
              tapSaved();
            }}
          />
        </>
      ) : null}

      <ResortSheet
        visible={picking !== null}
        title={picking === 'second' ? 'Second resort' : 'Where are you staying?'}
        /* A split stay is two CATALOG resorts — the two columns and both
           server CHECKs are built on `resort_id`, and a typed second hotel
           would have nowhere to go. So the way out of the catalog is offered
           on the first stay only. */
        allowOther={picking === 'first'}
        onPickOther={async (name) => {
          setPicking(null);
          await setStayOther(trip.id, name);
          tapSaved();
        }}
        /* The first resort cannot also be the second: the whole point is
           that it is a different hotel, and allowing it would print a move
           to the place you are already in. */
        excludeId={picking === 'second' ? trip.resort_id : trip.resort_id_2}
        onClose={() => setPicking(null)}
        onPick={async (id) => {
          const which = picking;
          setPicking(null);
          if (which === 'first') {
            await setResort(trip.id, id);
          } else {
            // A date already chosen survives changing which hotel it is; a
            // first-time split has none yet and the DateField below is the
            // next thing on screen.
            await setSplitStay(trip.id, {
              resortId: id,
              switchOn: trip.resort_switch_on ?? dates.min,
            });
          }
          tapSaved();
        }}
      />
    </View>
  );
}

function ResortCard({
  name,
  meta,
  tone,
  range,
  onPress,
  onChange,
}: {
  name: string;
  meta: string;
  tone: string;
  /** "3 nights", when the stay is split and the dates are known. */
  range: string | null;
  /** Omitted when there is nothing to open — a typed stay has no screen.
   *  A Pressable that navigates nowhere is worse than plain text. */
  onPress?: () => void;
  onChange: () => void;
}) {
  const theme = useTheme();
  const body = (
    <>
      <ThemedText type="smallBold" numberOfLines={1}>
        {name}
      </ThemedText>
      <ThemedText type="small" themeColor="textFaint" numberOfLines={1}>
        {range ? `${meta} · ${range}` : meta}
      </ThemedText>
    </>
  );
  return (
    <View
      style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}
    >
      <View style={[styles.bar, { backgroundColor: tone }]} />
      {onPress ? (
        <Pressable onPress={onPress} accessibilityRole="button" style={styles.cardText}>
          {body}
        </Pressable>
      ) : (
        <View style={styles.cardText}>{body}</View>
      )}
      {/* A separate target from the card. Tapping the resort should open the
          resort — that is what it looks like it does — so changing it needs
          its own word rather than stealing the obvious tap. */}
      <Pressable onPress={onChange} accessibilityRole="button" hitSlop={10} style={styles.change}>
        <ThemedText type="small" style={{ color: theme.accentText }}>
          Change
        </ThemedText>
      </Pressable>
    </View>
  );
}

/**
 * The picker, with a way out of the catalog at the bottom of it.
 *
 * One sheet rather than two entry points on the screen behind it. "Where are
 * you staying" is one question with 36 answers, and splitting it into a
 * resort button and an Other button makes the caller choose a shape of
 * answer before giving one.
 *
 * The typed half is a MODE of this sheet, not a second modal: a modal opened
 * from a modal is a stack iOS animates badly and the back gesture handles
 * worse, and the note under `trip-days.tsx`'s day sheet about the dim being
 * a sibling applies twice over at two layers deep.
 */
function ResortSheet({
  visible,
  title,
  excludeId,
  allowOther,
  onClose,
  onPick,
  onPickOther,
}: {
  visible: boolean;
  title: string;
  excludeId: string | null;
  allowOther: boolean;
  onClose: () => void;
  onPick: (id: string) => void;
  onPickOther: (name: string) => void;
}) {
  const theme = useTheme();
  const { data: resorts } = useResorts();
  const [search, setSearch] = useState('');
  /**
   * The half-finished name lives in the sheet, never in the row.
   *
   * Same rule as `TimeField`: writing on every keystroke would leave a
   * partial hotel name on the trip every time somebody opened this and
   * thought better of it, and "Disn" is a worse record than nothing.
   */
  const [typing, setTyping] = useState(false);
  const [other, setOther] = useState('');

  const closeSheet = () => {
    setTyping(false);
    setOther('');
    setSearch('');
    onClose();
  };

  const saveOther = () => {
    const clean = other.trim();
    if (!clean) return;
    setTyping(false);
    setOther('');
    setSearch('');
    onPickOther(clean);
  };

  const matches = useMemo(() => {
    // See `lib/search.ts` — "Disney's" is untypeable against a raw substring.
    const q = foldForSearch(search);
    return resorts
      .filter((r) => r.id !== excludeId)
      .filter((r) => (q ? foldForSearch(r.name).includes(q) : true));
  }, [resorts, search, excludeId]);

  const field = {
    color: theme.text,
    borderColor: theme.border,
    backgroundColor: theme.backgroundElement,
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={closeSheet}>
      <Pressable style={styles.backdrop} onPress={closeSheet}>
        <Pressable
          style={[styles.sheet, { backgroundColor: theme.background, borderColor: theme.border }]}
          onPress={() => {}}
        >
          <View style={styles.sheetHead}>
            <ThemedText type="smallBold">{typing ? 'Somewhere else' : title}</ThemedText>
            <Pressable
              onPress={typing ? () => setTyping(false) : closeSheet}
              accessibilityRole="button"
              hitSlop={10}
            >
              <ThemedText type="small" style={{ color: theme.accentText }}>
                {typing ? 'Back' : 'Close'}
              </ThemedText>
            </Pressable>
          </View>

          {typing ? (
            <>
              <TextInput
                value={other}
                onChangeText={setOther}
                placeholder="Hotel, rental or house"
                placeholderTextColor={theme.textFaint}
                maxLength={STAY_OTHER_MAX}
                autoFocus
                // No autocorrect and no autocapitalise override: a hotel name
                // is a proper noun the keyboard gets right, and correcting
                // "Bonnet" to "Bonnie" on a name somebody typed on purpose is
                // the kind of silent edit nobody checks for.
                autoCorrect={false}
                returnKeyType="done"
                onSubmitEditing={saveOther}
                style={[styles.search, field]}
              />
              <ThemedText type="small" themeColor="textFaint">
                Dining opens {BOOKING_WINDOW_DAYS} days ahead for everyone, but only
                Disney Resort hotel guests can book a whole stay in one go.
              </ThemedText>
              <Pressable
                onPress={saveOther}
                accessibilityRole="button"
                disabled={!other.trim()}
                style={[
                  styles.save,
                  {
                    backgroundColor: other.trim() ? theme.accent : theme.backgroundSelected,
                  },
                ]}
              >
                <ThemedText
                  type="smallBold"
                  style={{ color: other.trim() ? theme.onAccent : theme.textFaint }}
                >
                  Save
                </ThemedText>
              </Pressable>
            </>
          ) : (
            <>
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search resorts"
            placeholderTextColor={theme.textFaint}
            autoCorrect={false}
            style={[styles.search, field]}
          />

          <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
            {matches.length === 0 ? (
              <ThemedText type="small" themeColor="textFaint" style={styles.empty}>
                Nothing matches that.
              </ThemedText>
            ) : (
              matches.map((r) => (
                <Pressable
                  key={r.id}
                  onPress={() => {
                    setSearch('');
                    onPick(r.id);
                  }}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.option,
                    {
                      borderColor: theme.borderSoft,
                      backgroundColor: pressed ? theme.backgroundSelected : 'transparent',
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.optionBar,
                      { backgroundColor: theme[TierTone[r.tier] ?? 'brandTeal'] },
                    ]}
                  />
                  <View style={styles.optionText}>
                    <ThemedText type="small" numberOfLines={1}>
                      {r.name}
                    </ThemedText>
                    <ThemedText type="small" themeColor="textFaint" numberOfLines={1}>
                      {TIER_LABEL[r.tier] ?? r.tier}
                    </ThemedText>
                  </View>
                </Pressable>
              ))
            )}
          </ScrollView>

          {/* Below the list, not above it. The catalog is the answer for all
              but a few trips, and an "it's not on here" row at the top is
              the first thing read by everybody who did not need it. */}
          {allowOther ? (
            <Pressable
              onPress={() => setTyping(true)}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.otherRow,
                {
                  borderColor: theme.border,
                  backgroundColor: pressed ? theme.backgroundSelected : 'transparent',
                },
              ]}
            >
              <ThemedText type="small" style={{ color: theme.accentText }}>
                Somewhere else
              </ThemedText>
              <ThemedText type="small" themeColor="textFaint">
                A hotel, rental or house that is not on this list
              </ThemedText>
            </Pressable>
          ) : null}
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/** `'2027-03-14'` + 1 → `'2027-03-15'`. UTC, like everything else that does
 *  date arithmetic here. */
function addDay(iso: string, delta: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d) + delta * 86_400_000);
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(
    t.getUTCDate(),
  ).padStart(2, '0')}`;
}

/** Nights between two dates, as a phrase. */
function nights(from: string, to: string): string {
  const [y1, m1, d1] = from.split('-').map(Number);
  const [y2, m2, d2] = to.split('-').map(Number);
  const n = Math.round(
    (Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000,
  );
  return n === 1 ? '1 night' : `${n} nights`;
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.two },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.medium,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  bar: { width: 4, alignSelf: 'stretch' },
  cardText: { flex: 1, padding: Spacing.three, gap: 1 },
  change: { paddingHorizontal: Spacing.three },
  dashed: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: Radius.medium,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },

  splitRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingVertical: 2 },
  tick: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  tickMark: { fontSize: 12, fontWeight: '700', lineHeight: 16 },

  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  sheet: {
    width: '100%',
    maxWidth: 380,
    maxHeight: '75%',
    padding: Spacing.three,
    borderRadius: Radius.large,
    borderWidth: StyleSheet.hairlineWidth,
    gap: Spacing.two,
  },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  search: {
    height: 44,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.medium,
    borderWidth: StyleSheet.hairlineWidth,
    fontSize: 15,
  },
  list: { flexGrow: 0 },
  empty: { paddingVertical: Spacing.three, textAlign: 'center' },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  optionBar: { width: 3, alignSelf: 'stretch' },
  optionText: { flex: 1, paddingVertical: Spacing.two + 2, paddingHorizontal: Spacing.three, gap: 1 },
  otherRow: {
    gap: 1,
    paddingVertical: Spacing.two + 2,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.medium,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  save: {
    alignItems: 'center',
    paddingVertical: Spacing.three,
    borderRadius: Radius.medium,
  },

  note: {
    padding: Spacing.three,
    borderRadius: Radius.medium,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
