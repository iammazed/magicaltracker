import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { tapSaved } from '@/lib/haptics';
import type { Suggestion } from '@/lib/suggest';

/**
 * Three ideas for a day with nothing on it.
 *
 * The ranking is in `src/lib/suggest.ts`; this is only the rendering of it.
 *
 * ## Only on an empty day, and that is the feature rather than a limitation
 *
 * A ten-night trip showing three suggestions under every day card is thirty
 * rows of restaurant nobody asked for, and it would push the day planner —
 * which exists to show the shape of a trip — off the screen. Shown only where
 * a day has no meals at all, the block appears exactly where the gap is and
 * disappears as the trip fills in. The trip screen then reads as a list of
 * things to do with one open question on it, which is the state somebody
 * opens it in.
 *
 * It does not try to work out WHICH meal is missing. Without a time on every
 * row there is no way to know that lunch is spoken for and dinner is not, and
 * guessing would put "ideas" under a day that is already settled.
 *
 * ## The reason is the row
 *
 * Each name carries the one phrase that earned it its place — "2 to go ·
 * Drinking Around the World", "you rated this 5", "never tried · signature".
 * A bare list of three names is three things to go and research; the phrase
 * is the whole difference between a suggestion and a directory.
 *
 * Tapping the name opens the restaurant, because a suggestion you cannot
 * check is a suggestion you cannot act on. `Add` is separate and puts it
 * straight on this day — one tap from idea to plan, which is the shortest the
 * path can be.
 */
export function DaySuggestions({
  suggestions,
  onAdd,
}: {
  suggestions: Suggestion[];
  /** Puts the venue on this day. */
  onAdd: (venueId: string) => void;
}) {
  const theme = useTheme();
  const router = useRouter();

  if (suggestions.length === 0) return null;

  return (
    <View style={[styles.block, { borderTopColor: theme.borderSoft }]}>
      <ThemedText type="small" style={[styles.label, { color: theme.accentText }]}>
        IDEAS FOR THIS DAY
      </ThemedText>
      {suggestions.map((s) => (
        <View key={s.venue.id} style={styles.row}>
          <Pressable
            onPress={() =>
              router.push({ pathname: '/venue/[id]', params: { id: s.venue.id } })
            }
            accessibilityRole="button"
            accessibilityLabel={`${s.venue.name}, ${s.why}. Opens the restaurant.`}
            style={styles.main}
          >
            <ThemedText type="small" numberOfLines={1}>
              {s.venue.name}
            </ThemedText>
            <ThemedText
              type="small"
              themeColor="textFaint"
              numberOfLines={1}
              style={styles.why}
            >
              {s.why}
            </ThemedText>
          </Pressable>
          <Pressable
            onPress={() => {
              tapSaved();
              onAdd(s.venue.id);
            }}
            accessibilityRole="button"
            accessibilityLabel={`Put ${s.venue.name} on this day`}
            hitSlop={8}
            style={({ pressed }) => [
              styles.add,
              {
                borderColor: theme.accent,
                backgroundColor: pressed ? theme.backgroundSelected : 'transparent',
              },
            ]}
          >
            <ThemedText type="small" style={[styles.addText, { color: theme.accentText }]}>
              Add
            </ThemedText>
          </Pressable>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.two,
    paddingRight: Spacing.three,
    paddingBottom: Spacing.two,
    gap: Spacing.one,
  },
  label: { letterSpacing: 1, fontSize: 10, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  main: { flex: 1, paddingVertical: Spacing.one, gap: 1 },
  why: { fontSize: 11 },
  add: {
    paddingHorizontal: Spacing.two + 2,
    paddingVertical: 3,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  addText: { fontSize: 11, fontWeight: '600' },
});
