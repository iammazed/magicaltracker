import { Image } from 'expo-image';
import { Stack, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, Pressable, SectionList, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { AreaTone, Radius, Spacing, TierTone } from '@/constants/theme';
import { useResorts } from '@/hooks/use-resorts';
import { useTheme } from '@/hooks/use-theme';
import { useTrips } from '@/hooks/use-trips';
import { useVenues } from '@/hooks/use-venues';
import { useVisits } from '@/hooks/use-visits';
import type { CatalogResort, CatalogVenue } from '@/lib/catalog-db';
import {
  buildJournal,
  gutterFor,
  type Journal,
  type JournalEntry,
  type JournalStay,
  type JournalVisit,
} from '@/lib/journal';
import { formatMoney, formatMoneyWhole } from '@/lib/money';
import { spendCaveat } from '@/lib/spend';

/**
 * The diary — every meal and every night, newest first.
 *
 * The third reading of the same log. Passport is the stamps, Stats is the
 * numbers, and neither answers "what did we actually do" — which is what
 * somebody wants when they are looking back rather than planning forward, and
 * is the reading that feels like a scrapbook. `src/lib/journal.ts` holds the
 * grouping and the reasoning behind it.
 *
 * **A pushed route rather than a sixth tab.** Five is iOS's maximum before
 * the rest collapse into "More", and the note in `app-tabs.tsx` already
 * records what happens if a sixth is wanted: Dining and Resorts merge behind
 * a segmented control. That is not a trade worth making for a screen somebody
 * opens to reminisce. It is reached from "Recently logged" on Home, which is
 * the four-row preview of exactly this list.
 *
 * **A `SectionList`, not a ScrollView.** A long-standing user has hundreds of
 * entries, each with up to six photos, and mounting all of them to show
 * twelve is the mistake `cluster.ts` exists to avoid on the map. Sticky month
 * headers come free and are what make a long scroll navigable.
 */

/** Three, where a visit may hold six. A row is a diary entry, not a gallery:
 *  the rest are one tap away on the venue, and six thumbnails is a band of
 *  pictures wide enough to push the note off the bottom of the row. */
const ROW_PHOTOS = 3;

export default function JournalScreen() {
  const theme = useTheme();
  const { visits, stays, loading } = useVisits();
  const { data: venues } = useVenues();
  const resorts = useResorts();
  const { trips } = useTrips();

  const venueById = useMemo(() => new Map(venues.map((v) => [v.id, v])), [venues]);
  const resortById = useMemo(
    () => new Map(resorts.data.map((r) => [r.id, r])),
    [resorts.data],
  );

  const journal = useMemo(
    () => buildJournal({ visits, stays, trips }),
    [visits, stays, trips],
  );

  /**
   * The undated backfills are a section like any other, with a label instead
   * of a month. Appending them as a final section rather than rendering them
   * under the list keeps the whole screen inside one virtualised list — a
   * footer holding twenty rows is twenty rows mounted at all times.
   */
  const sections = useMemo(() => {
    const out = journal.months.map((m) => ({
      key: m.key,
      title: m.label,
      caption: monthCaption(m.meals, m.nights, m.spend.cents, m.entries.length),
      data: m.entries,
    }));
    if (journal.undated.length) {
      out.push({
        key: 'undated',
        title: 'Date not set',
        caption: `${journal.undated.length} ${
          journal.undated.length === 1 ? 'place' : 'places'
        } · tap one to say when`,
        data: journal.undated as JournalEntry[],
      });
    }
    return out;
  }, [journal]);

  if (loading) {
    return (
      <ThemedView style={styles.center}>
        <Stack.Screen options={{ title: 'Journal' }} />
        <ActivityIndicator color={theme.accent} />
      </ThemedView>
    );
  }

  if (!visits.length && !stays.length) {
    return (
      <ThemedView style={styles.center}>
        <Stack.Screen options={{ title: 'Journal' }} />
        <ThemedText type="smallBold">Nothing in here yet</ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
          Log a meal or a stay and it starts filling in. Everything you log
          lands here in the order it happened.
        </ThemedText>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: 'Journal' }} />
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.scroll}
        stickySectionHeadersEnabled
        ListHeaderComponent={<JournalSummary journal={journal} />}
        renderSectionHeader={({ section }) => (
          <View style={[styles.monthHead, { backgroundColor: theme.background }]}>
            <ThemedText type="smallBold" style={styles.monthTitle}>
              {section.title}
            </ThemedText>
            <ThemedText type="small" themeColor="textFaint">
              {section.caption}
            </ThemedText>
          </View>
        )}
        renderItem={({ item }) =>
          item.kind === 'visit' ? (
            <VisitRow entry={item} venue={venueById.get(item.venueId)} />
          ) : (
            <StayRow entry={item} resort={resortById.get(item.resortId)} />
          )
        }
      />
    </ThemedView>
  );
}

/**
 * `6 meals · 3 nights · $412`.
 *
 * Nights only when somebody logged a stay that month, spend only when
 * somebody recorded one. A caption that always carried every field would
 * print "0 nights" under a month of day trips, and a zero where a number
 * belongs reads as a failure rather than an absence — the same rule the recap
 * card's figures follow.
 */
function monthCaption(
  meals: number,
  nights: number,
  cents: number,
  entries: number,
): string {
  const parts: string[] = [];
  if (meals) parts.push(`${meals} ${meals === 1 ? 'meal' : 'meals'}`);
  if (nights) parts.push(`${nights} ${nights === 1 ? 'night' : 'nights'}`);
  if (cents) parts.push(formatMoneyWhole(cents));
  // A month holding nothing but a stay somebody has not checked out of has no
  // meals and no nights yet, and every clause above drops out. The section
  // exists, so it needs a caption: an empty one would print a blank line
  // under the heading, which reads as something that failed to load.
  if (!parts.length) return `${entries} ${entries === 1 ? 'entry' : 'entries'}`;
  return parts.join('  ·  ');
}

/**
 * The lifetime figures, above the first month.
 *
 * This is where the spend total earns its keep: "Disney dining is expensive"
 * is the whole reason the column exists, and a diary is the one screen where
 * the question "what has all this cost me" is being asked on purpose rather
 * than sprung on somebody.
 *
 * It is NOT on the share card, and that is a privacy decision of the same
 * kind as the one `share-card.tsx` records. The card shows totals and nothing
 * else because it is designed to be posted publicly; what somebody spends on
 * holiday is the single most personal number this app holds, and it is not
 * going on an image headed for Instagram.
 */
function JournalSummary({ journal }: { journal: Journal }) {
  const theme = useTheme();
  const caveat = spendCaveat(journal.spend);

  return (
    <View style={[styles.summary, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
      <View style={styles.summaryRow}>
        <Figure value={String(journal.meals)} label={journal.meals === 1 ? 'MEAL' : 'MEALS'} />
        <Figure value={String(journal.nights)} label={journal.nights === 1 ? 'NIGHT' : 'NIGHTS'} />
        {journal.spend.counted ? (
          <Figure value={formatMoneyWhole(journal.spend.cents)} label="SPENT" />
        ) : null}
      </View>
      {journal.spend.counted ? (
        <ThemedText type="small" themeColor="textFaint">
          {/* The caveat is not optional. "across 14 meals · 31 without a
              figure" is the difference between a total and a floor, and a
              number that quietly omits half the log is one somebody will
              check against a statement and conclude the app cannot add up. */}
          Spending {caveat}
        </ThemedText>
      ) : (
        <ThemedText type="small" themeColor="textFaint">
          Add what a meal cost when you log it and a total appears here.
        </ThemedText>
      )}
    </View>
  );
}

function Figure({ value, label }: { value: string; label: string }) {
  const theme = useTheme();
  return (
    <View style={styles.figure}>
      <ThemedText style={[styles.figureValue, { color: theme.accentText }]}>{value}</ThemedText>
      <ThemedText type="small" themeColor="textFaint" style={styles.figureLabel}>
        {label}
      </ThemedText>
    </View>
  );
}

/**
 * The diary's left margin: the day of the month over the weekday.
 *
 * The month is the section heading, so repeating it on every row would be the
 * third time that word appeared on screen. The weekday is the half people
 * orient by — "that was the Saturday" is how a holiday is remembered — and it
 * is the thing an ISO date withholds.
 *
 * Blank, not absent, for an undated entry: the gutter is what keeps every row
 * on the same left edge, and a row that loses it would sit out of line with
 * the ones above it.
 */
function Gutter({ date, known }: { date: string; known: boolean }) {
  const theme = useTheme();
  const { day, weekday } = gutterFor(date);
  if (!known) {
    return (
      <View style={styles.gutter}>
        <ThemedText style={[styles.gutterDay, { color: theme.textFaint }]}>–</ThemedText>
      </View>
    );
  }
  return (
    <View style={styles.gutter}>
      <ThemedText style={styles.gutterDay}>{day}</ThemedText>
      <ThemedText type="small" themeColor="textFaint" style={styles.gutterWeekday}>
        {weekday}
      </ThemedText>
    </View>
  );
}

function VisitRow({
  entry,
  venue,
}: {
  entry: JournalVisit;
  venue: CatalogVenue | undefined;
}) {
  const theme = useTheme();
  const router = useRouter();
  const tone = theme[AreaTone[venue?.area_id ?? ''] ?? 'brandTeal'];

  return (
    <Pressable
      onPress={() =>
        venue
          ? router.push({ pathname: '/venue/[id]', params: { id: venue.id } })
          : undefined
      }
      accessibilityRole="button"
      accessibilityLabel={`${venue?.name ?? entry.venueId}. Opens the restaurant.`}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
    >
      <Gutter date={entry.date} known={entry.dateKnown} />
      {/* The same 5pt stripe in the area's colour that a dining row and a
          venue detail screen carry, so a park is one colour everywhere. */}
      <View style={[styles.spine, { backgroundColor: tone }]} />
      <View style={styles.body}>
        <ThemedText type="smallBold" numberOfLines={2}>
          {venue?.name ?? entry.venueId}
        </ThemedText>
        <ThemedText type="small" themeColor="textFaint" numberOfLines={1}>
          {entry.rating ? '★'.repeat(entry.rating) : 'Not rated'}
          {entry.spendCents != null ? `  ·  ${formatMoney(entry.spendCents)}` : ''}
          {entry.tripName ? `  ·  ${entry.tripName}` : ''}
        </ThemedText>
        {entry.dishes.length ? (
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
            {entry.dishes.join(', ')}
          </ThemedText>
        ) : null}
        {/* Premium content, rendered whenever it exists rather than behind a
            second check — a lapsed subscriber must still be able to read what
            they wrote. Same rule as the venue screen. */}
        {entry.note ? (
          <ThemedText type="small" themeColor="textSecondary" style={styles.note}>
            {entry.note}
          </ThemedText>
        ) : null}
        {entry.photos.length ? (
          <View style={styles.photos}>
            {entry.photos.slice(0, ROW_PHOTOS).map((uri) => (
              <Image key={uri} source={{ uri }} style={styles.photo} contentFit="cover" />
            ))}
            {entry.photos.length > ROW_PHOTOS ? (
              <View style={[styles.more, { borderColor: theme.border }]}>
                <ThemedText type="small" themeColor="textFaint">
                  +{entry.photos.length - ROW_PHOTOS}
                </ThemedText>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

function StayRow({
  entry,
  resort,
}: {
  entry: JournalStay;
  resort: CatalogResort | undefined;
}) {
  const theme = useTheme();
  const router = useRouter();
  const tone = theme[TierTone[resort?.tier ?? ''] ?? 'brandViolet'];

  return (
    <Pressable
      onPress={() =>
        resort
          ? router.push({ pathname: '/resort/[id]', params: { id: resort.id } })
          : undefined
      }
      accessibilityRole="button"
      accessibilityLabel={`Stayed at ${resort?.name ?? entry.resortId}. Opens the resort.`}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
    >
      <Gutter date={entry.date} known />
      <View style={[styles.spine, { backgroundColor: tone }]} />
      <View style={styles.body}>
        <ThemedText type="smallBold" numberOfLines={2}>
          {resort?.name ?? entry.resortId}
        </ThemedText>
        <ThemedText type="small" themeColor="textFaint" numberOfLines={1}>
          {/* A stay with no check-out is one somebody is still on, which is a
              normal state rather than missing data — so it says so instead of
              printing "0 nights". */}
          {entry.checkOut
            ? `Checked in · ${entry.nights} ${entry.nights === 1 ? 'night' : 'nights'}`
            : 'Checked in · still here'}
          {entry.rating ? `  ·  ${'★'.repeat(entry.rating)}` : ''}
          {entry.tripName ? `  ·  ${entry.tripName}` : ''}
        </ThemedText>
        {entry.roomType ? (
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            {entry.roomType}
          </ThemedText>
        ) : null}
        {entry.note ? (
          <ThemedText type="small" themeColor="textSecondary" style={styles.note}>
            {entry.note}
          </ThemedText>
        ) : null}
      </View>
    </Pressable>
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
  centerText: { textAlign: 'center', maxWidth: 320, lineHeight: 20 },
  scroll: { padding: Spacing.three, paddingBottom: Spacing.six, gap: Spacing.two },
  summary: {
    gap: Spacing.two,
    padding: Spacing.three,
    marginBottom: Spacing.two,
    borderRadius: Radius.large,
    borderWidth: StyleSheet.hairlineWidth,
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-around' },
  figure: { alignItems: 'center', gap: 1 },
  // Above the inherited 24, so it sets its own line height or the glyphs are
  // cropped top and bottom. See the note in AGENTS.md.
  figureValue: { fontSize: 26, lineHeight: 30, fontWeight: '700' },
  figureLabel: { fontSize: 9, fontWeight: '700', letterSpacing: 1 },
  // Opaque, because it is sticky and the rows scroll underneath it.
  monthHead: {
    paddingTop: Spacing.three,
    paddingBottom: Spacing.two,
    gap: 1,
  },
  monthTitle: { fontSize: 15 },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
  },
  gutter: { width: 30, alignItems: 'center' },
  gutterDay: { fontSize: 17, lineHeight: 21, fontWeight: '700' },
  gutterWeekday: { fontSize: 10 },
  spine: { width: 5, alignSelf: 'stretch', borderRadius: 3, minHeight: 34 },
  body: { flex: 1, gap: 2 },
  note: { lineHeight: 19 },
  photos: { flexDirection: 'row', gap: Spacing.two, paddingTop: Spacing.one },
  photo: { width: 62, height: 62, borderRadius: Radius.medium },
  more: {
    width: 62,
    height: 62,
    borderRadius: Radius.medium,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
