import { StyleSheet, View } from 'react-native';

import { SkyCard, Stars } from '@/components/sky-card';
import { ThemedText } from '@/components/themed-text';
import { Wordmark } from '@/components/wordmark';
import { Radius } from '@/constants/theme';
import type { RecapFigure } from '@/lib/recap';

/**
 * One trip, finished, as a square image.
 *
 * The sibling of `share-card.tsx` and it inherits every constraint recorded
 * there: square so it survives a feed post, a story, a text message and
 * Facebook uncropped; every size derived from `width` because the same
 * component is both the preview and the thing rasterised; and every colour a
 * literal, because the card IS the sky gradient — dark in both schemes — and
 * a theme token would invert to near-black in light mode and ship an
 * unreadable image to half the people who share it.
 *
 * ## What it says, and the one place it says more than the passport card does
 *
 * The lifetime card shows totals and nothing else — "no place, no date, no
 * rating" — because it is designed to be posted publicly and that is a
 * privacy decision rather than a layout one. This one carries the trip's NAME
 * and DATES, and that is a deliberate exception with a narrow reason: the name
 * is a string the person typed themselves, the dates are the trip they are
 * posting about, and a recap of an unnamed week in no particular month is not
 * a recap.
 *
 * It still carries **no venue names, no ratings and no photographs.** "Best
 * meal of the trip: Space 220" belongs on the screen, where the person
 * reading it is the person who ate there. The image is counts.
 *
 * ## Figures rather than a ring
 *
 * The passport card's ring is a fraction of a fixed whole — 401 places, and
 * the point is how much of it you have eaten. A trip has no denominator:
 * nineteen meals in five nights is not nineteen out of anything. So the
 * middle is the trip itself and the numbers sit under it, two by two, which
 * is the shape that fills a square without any of them shrinking.
 */
export function RecapCard({
  width,
  title,
  range,
  figures,
}: {
  width: number;
  /** The trip's own name. */
  title: string;
  /** Pre-formatted, from `formatRange`. */
  range: string;
  /** Two to four, from `recapFigures`. More than four is sliced. */
  figures: RecapFigure[];
}) {
  const pad = Math.round(width * 0.075);
  const titleSize = Math.round(width * (title.length > 22 ? 0.075 : 0.095));
  const shown = figures.slice(0, 4);

  // Rows of two. Three figures then leave one centred on the second row,
  // which reads as a deliberate shape; three across a square card do not.
  const rows: RecapFigure[][] = [];
  for (let at = 0; at < shown.length; at += 2) rows.push(shown.slice(at, at + 2));

  return (
    <SkyCard
      style={{ width, height: width, padding: pad, justifyContent: 'space-between' }}
      radius={Radius.large}
    >
      <Stars />

      <View style={styles.head}>
        <Wordmark size="md" scriptColor="#E5B45F" restColor="#ffffff" />
        <ThemedText style={styles.eyebrow}>THE TRIP</ThemedText>
      </View>

      <View style={styles.middle}>
        {/*
          `lineHeight` is required wherever `fontSize` goes above the inherited
          24 — `ThemedText` defaults to the `default` type and a style that
          sets only `fontSize` leaves that 24 in place, which crops the text
          top and bottom. Same trap as the percentage on the passport card.
        */}
        <ThemedText
          numberOfLines={2}
          style={[
            styles.title,
            { fontSize: titleSize, lineHeight: Math.round(titleSize * 1.2) },
          ]}
        >
          {title}
        </ThemedText>
        <ThemedText style={styles.range}>{range}</ThemedText>
      </View>

      <View style={styles.foot}>
        {rows.map((row, at) => (
          <View key={at} style={styles.figureRow}>
            {row.map((f) => (
              <View key={f.id} style={styles.figure}>
                <ThemedText style={styles.value}>{f.value}</ThemedText>
                <ThemedText style={styles.label}>{f.label}</ThemedText>
              </View>
            ))}
          </View>
        ))}
      </View>
    </SkyCard>
  );
}

const styles = StyleSheet.create({
  head: { alignItems: 'center', gap: 4 },
  eyebrow: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.4,
  },
  middle: { alignItems: 'center', gap: 6, paddingHorizontal: 8 },
  title: { color: '#ffffff', fontWeight: '700', textAlign: 'center' },
  range: { color: '#E5B45F', fontSize: 13, fontWeight: '600' },
  foot: {
    gap: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.18)',
    paddingTop: 14,
  },
  // `space-around` rather than `space-between`, for the share card's reason:
  // a row holding one figure gets pinned to the left edge by `space-between`
  // and reads as a layout that failed.
  figureRow: { flexDirection: 'row', justifyContent: 'space-around' },
  figure: { alignItems: 'center', gap: 2 },
  /** Below the inherited line height of 24, so no `lineHeight` needed — the
   *  rule is only that a size ABOVE it must set its own. */
  value: { color: '#ffffff', fontSize: 20, fontWeight: '700' },
  label: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
  },
});
