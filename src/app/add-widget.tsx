import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { SkyCard } from '@/components/sky-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { useBottomInset } from '@/hooks/use-bottom-inset';
import { useResorts } from '@/hooks/use-resorts';
import { useTheme } from '@/hooks/use-theme';
import { useTrips } from '@/hooks/use-trips';
import { todayISO } from '@/lib/local-db';
import { widgetTimeline, type CountdownProps } from '@/lib/widget-data';

/**
 * How to put the widget on the home screen.
 *
 * **This screen exists because the control that adds a widget is not in this
 * app.** It is in the iOS widget gallery, which the app cannot open, cannot
 * link to and cannot point at. So the usual rule — suspect the affordance
 * before suspecting delivery, recorded in AGENTS.md against the monorail bar
 * crawl — has no affordance to fix: there is nothing on any screen that could
 * be made more tappable, because the tap happens outside the app entirely.
 * Instructions are the only remaining option.
 *
 * It was reported in the first round of beta: the widget shipped in build 11
 * and the first tester could not find it, having looked on the Lock Screen
 * (where it does not exist) and in the app (where it never will).
 *
 * **The preview is the point of the page.** Somebody scrolling a gallery of
 * eighty widgets is matching a picture, not reading a name, so the page opens
 * with the thing they are looking for drawn at close to its real size and
 * fed with their own trip. Everything below it is the six taps.
 */
/** SF Symbol on iOS, Material name elsewhere — the Settings screen's helper. */
const g = (ios: string, md: string): SymbolViewProps['name'] =>
  ({ ios, android: md, web: md }) as SymbolViewProps['name'];

export default function AddWidgetScreen() {
  const theme = useTheme();
  const { trips, plans } = useTrips();
  const { data: resorts } = useResorts();
  const bottomInset = useBottomInset();

  const ownershipById = useMemo(
    () => new Map(resorts.map((r) => [r.id, r.ownership])),
    [resorts],
  );

  /**
   * The first timeline entry is dated midnight this morning, so its props are
   * exactly what the widget is drawing right now — see `widgetTimeline`. Read
   * through the same function the widget is fed by rather than recomputed
   * here, or the preview becomes a second implementation of the countdown
   * that can disagree with the real one.
   */
  const preview: CountdownProps | null = useMemo(() => {
    const entries = widgetTimeline({ trips, plans, ownershipById }, todayISO());
    return entries.length ? entries[0].props : null;
  }, [trips, plans, ownershipById]);

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: bottomInset + Spacing.five },
        ]}
      >
        <View style={styles.previewBlock}>
          {preview ? <SmallWidgetPreview props={preview} /> : null}
          <ThemedText type="small" themeColor="textFaint" style={styles.previewCaption}>
            Look for this
          </ThemedText>
        </View>

        <View style={styles.steps}>
          <Step n={1} text="Press and hold an empty part of your home screen until the icons wiggle." />
          <Step n={2} text="Tap the + in the top-left corner. On some versions it is Edit, then Add Widget." />
          <Step n={3} text="Type MagicalTracker into the search box at the top." />
          <Step n={4} text="Tap it. The widget is called Trip Countdown." />
          <Step n={5} text="Swipe sideways to choose the small or the medium size." />
          <Step n={6} text="Tap Add Widget, then Done." />
        </View>

        <Callout
          glyph={g('iphone', 'smartphone')}
          title="Home screen only"
          body="There is no Lock Screen version yet, so it will not show up there."
        />
        <Callout
          glyph={g('magnifyingglass', 'search')}
          title="Not in the list?"
          body="Restart your phone and look again. If it is still missing, the app needs updating in TestFlight."
        />
      </ScrollView>
    </ThemedView>
  );
}

/**
 * A still of the small widget at roughly its real size.
 *
 * Deliberately a separate, hand-built copy of the layout rather than an import
 * of `trip-countdown.tsx`: that file's body is replaced at build time by a
 * string of its own source and cannot be rendered by React Native at all. So
 * this mirrors it by hand and carries the same standing obligation the widget
 * itself does — **if the widget's layout changes, this changes with it, and
 * nothing checks that.** The PROPS come from the shared timeline, so only the
 * arrangement can drift, never the numbers.
 *
 * Colour literals are correct here for `SkyCard`'s reason: the gradient is
 * dark in both schemes, so a theme token would invert and leave white type on
 * a near-white card in light mode.
 */
function SmallWidgetPreview({ props }: { props: CountdownProps }) {
  const last = props.booking === '' ? props.dates : props.booking;
  return (
    <SkyCard radius={Radius.large} style={styles.tile}>
      <View style={styles.tileInner}>
        {props.trip === '' ? null : (
          <ThemedText numberOfLines={1} style={styles.tileName}>
            {props.trip}
          </ThemedText>
        )}
        <View style={styles.tileSpacer} />
        <ThemedText
          numberOfLines={1}
          style={[
            styles.tileHeadline,
            // An empty state's headline is words rather than a numeral, and
            // 42pt wraps "No trip yet" onto three lines. Same branch, and the
            // same two sizes, as the widget itself.
            props.phase === 'empty' ? styles.tileHeadlineWords : null,
          ]}
        >
          {props.headline}
        </ThemedText>
        <ThemedText numberOfLines={1} style={styles.tileCaption}>
          {props.caption}
        </ThemedText>
        <View style={styles.tileSpacer} />
        {last === '' ? null : (
          <ThemedText numberOfLines={1} style={styles.tileFoot}>
            {last}
          </ThemedText>
        )}
      </View>
    </SkyCard>
  );
}

function Step({ n, text }: { n: number; text: string }) {
  const theme = useTheme();
  return (
    <View style={styles.step}>
      <View style={[styles.stepNum, { backgroundColor: theme.accent }]}>
        <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
          {n}
        </ThemedText>
      </View>
      <ThemedText style={styles.stepText}>{text}</ThemedText>
    </View>
  );
}

function Callout({
  glyph,
  title,
  body,
}: {
  glyph: SymbolViewProps['name'];
  title: string;
  body: string;
}) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.callout,
        { backgroundColor: theme.backgroundElement, borderColor: theme.border },
      ]}
    >
      <SymbolView
        name={glyph}
        size={18}
        weight="semibold"
        tintColor={theme.accentText}
      />
      <View style={styles.calloutMain}>
        <ThemedText type="smallBold">{title}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {body}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: Spacing.four, gap: Spacing.four },

  previewBlock: { alignItems: 'center', gap: Spacing.two },
  previewCaption: { textAlign: 'center' },

  // 158 is about what a systemSmall widget measures on a modern iPhone, so
  // the type sizes below are the widget's own numbers rather than scaled
  // approximations of them.
  tile: { width: 158, height: 158 },
  tileInner: { flex: 1, padding: Spacing.three },
  tileSpacer: { flex: 1 },
  tileName: { fontSize: 12, lineHeight: 16, fontWeight: '600', color: '#E5B45F' },
  tileHeadline: { fontSize: 42, lineHeight: 48, fontWeight: '700', color: '#FFFFFF' },
  tileHeadlineWords: { fontSize: 22, lineHeight: 28 },
  tileCaption: { fontSize: 12, lineHeight: 16, fontWeight: '500', color: '#FFFFFF', opacity: 0.75 },
  tileFoot: { fontSize: 11, lineHeight: 15, fontWeight: '500', color: '#FFFFFF', opacity: 0.85 },

  steps: { gap: Spacing.three },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.three },
  stepNum: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { flex: 1 },

  callout: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.large,
    borderWidth: StyleSheet.hairlineWidth,
  },
  calloutMain: { flex: 1, gap: 2 },
});
