import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AreaTone, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useVenues } from '@/hooks/use-venues';
import { useVisits } from '@/hooks/use-visits';
import { formatDate } from '@/lib/calendar';
import { todayISO } from '@/lib/local-db';
import { onThisDay, yearsAgoLabel } from '@/lib/onthisday';

/**
 * "Three years ago today you ate at Be Our Guest."
 *
 * Renders nothing on an ordinary day, which is most days — the same shape as
 * `StepsSection`, and the reason `Section` can return null and take its own
 * heading with it. A card that appeared every day with a near-miss in it
 * would be wallpaper by the second week; see `onthisday.ts` for why the
 * anniversary is exact rather than a window.
 *
 * It reads the stores itself rather than taking props. Home already pulls
 * both of them and this is the only screen it appears on, so threading a
 * memory through as a prop would put the selection logic in the screen and
 * leave the component unable to decide whether it exists.
 */
export function OnThisDay() {
  const theme = useTheme();
  const router = useRouter();
  const { visits } = useVisits();
  const { data: venues } = useVenues();

  /**
   * `todayISO()` is read inside the memo, so the date is re-checked whenever
   * the visit store changes and on every mount. A day rolling over while the
   * app sits open in the foreground will not move it until something else
   * does, which is a few hours of staleness on a card that is decorative —
   * not worth an `AppState` listener of its own. `use-welcome-back` has one
   * because it writes a "last seen" day and getting that wrong costs a
   * greeting; this only costs a card appearing a little late.
   */
  const memory = useMemo(() => onThisDay(visits, todayISO()), [visits]);

  const venue = useMemo(
    () => (memory ? venues.find((v) => v.id === memory.venueId) ?? null : null),
    [memory, venues],
  );

  if (!memory) return null;

  /**
   * The catalog may not have loaded yet, and it may genuinely no longer hold
   * this venue — a row can be retired upstream while somebody's visit to it
   * stays in their log forever. Either way a card that cannot name the place
   * has nothing to say, so it waits or stays away rather than printing an id.
   */
  if (!venue) return null;

  const tone = theme[AreaTone[venue.area_id] ?? 'brandTeal'];

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/venue/[id]', params: { id: venue.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${yearsAgoLabel(memory.yearsAgo)}: ${venue.name}. Opens the restaurant.`}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: theme.backgroundElement,
          borderColor: theme.border,
          opacity: pressed ? 0.75 : 1,
        },
      ]}
    >
      {/* A wash of the park's own colour rather than a computed rgba, the
          same trick as the home screen's action tiles and the passport's
          area tiles. Deliberately NOT gold: gold means earned, and a memory
          is not an achievement. */}
      <View style={[styles.wash, { backgroundColor: tone, opacity: 0.1 }]} />

      {memory.photo ? (
        <Image source={{ uri: memory.photo }} style={styles.photo} contentFit="cover" />
      ) : (
        <View style={[styles.glyph, { borderColor: tone }]}>
          <SymbolView
            name="clock.arrow.circlepath"
            size={22}
            weight="semibold"
            tintColor={tone}
          />
        </View>
      )}

      <View style={styles.main}>
        <ThemedText type="small" style={[styles.eyebrow, { color: theme.accentText }]}>
          {yearsAgoLabel(memory.yearsAgo).toUpperCase()}
        </ThemedText>
        <ThemedText type="smallBold" numberOfLines={2}>
          {venue.name}
        </ThemedText>
        <ThemedText type="small" themeColor="textFaint" numberOfLines={1}>
          {formatDate(memory.on)}
          {memory.rating ? `  ·  ${'★'.repeat(memory.rating)}` : ''}
          {memory.alsoThatDay
            ? `  ·  and ${memory.alsoThatDay} more ${
                memory.alsoThatDay === 1 ? 'place' : 'places'
              } that day`
            : ''}
        </ThemedText>
      </View>

      <ThemedText style={[styles.chevron, { color: theme.textFaint }]}>›</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.large,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  wash: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  photo: { width: 54, height: 54, borderRadius: Radius.medium },
  glyph: {
    width: 54,
    height: 54,
    borderRadius: Radius.medium,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  main: { flex: 1, gap: 1 },
  eyebrow: { fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  chevron: { fontSize: 18, lineHeight: 22, fontWeight: '700' },
});
