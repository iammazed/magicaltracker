import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { SkyCard } from '@/components/sky-card';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useHint } from '@/hooks/use-hint';
import { useTheme } from '@/hooks/use-theme';
import { daysUntil, tripStatus, useTrips } from '@/hooks/use-trips';
import { widgetAvailable } from '@/lib/widgets';

/**
 * "Put your countdown on the home screen."
 *
 * Renders nothing most of the time, the shape `OnThisDay` and `StepsSection`
 * establish: a card that can decide it does not exist, rather than a screen
 * deciding for it.
 *
 * **Four gates, and each one rules out a different wrong appearance.**
 *
 * 1. `widgetAvailable()` — on a binary without the native module there is no
 *    widget to add, so this would be instructions for something that is not
 *    there. That covers Expo Go and every build up to 9, and it is the gate
 *    that matters most: build 11 was the first binary to contain a widget at
 *    all, and the first tester to go looking was on an older one.
 * 2. iOS only. Android has no build yet and its widget story is different
 *    enough that these six steps would be wrong rather than approximate.
 * 3. No trip, no card. The widget would read "No trip yet", so suggesting it
 *    before there is anything to count down to sells an empty box.
 * 4. Dismissed, or not yet read from the database — `dismissed === false` and
 *    not `!dismissed`, so the card cannot flash onto the screen for a frame
 *    during the read.
 *
 * It does NOT gate on whether a widget has already been added, because the
 * app has no way to ask. The dismiss button is the whole of that signal,
 * which is why it is a button and not an inference.
 */
export function WidgetHint() {
  const theme = useTheme();
  const router = useRouter();
  const { activeTrip } = useTrips();
  const { dismissed, dismiss } = useHint('widget');

  if (Platform.OS !== 'ios') return null;
  if (!widgetAvailable()) return null;
  if (!activeTrip) return null;
  if (dismissed !== false) return null;

  const current = tripStatus(activeTrip) === 'current';
  const days = daysUntil(activeTrip.start_date);

  return (
    <Pressable
      onPress={() => router.push('/add-widget')}
      accessibilityRole="button"
      accessibilityLabel="How to add the trip countdown widget to your home screen"
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: theme.backgroundElement,
          borderColor: theme.border,
          opacity: pressed ? 0.75 : 1,
        },
      ]}
    >
      {/* A miniature of the thing being offered, in the gradient it actually
          wears. Somebody matching a picture in a gallery of eighty widgets is
          better served by one than by the word "widget" — and the literals
          are correct on a SkyCard, which is dark in both schemes. */}
      <SkyCard radius={Radius.medium} style={styles.tile}>
        <ThemedText numberOfLines={1} style={styles.tileNum}>
          {current ? 'Now' : String(days)}
        </ThemedText>
      </SkyCard>

      <View style={styles.main}>
        <ThemedText type="small" style={[styles.eyebrow, { color: theme.accentText }]}>
          HOME SCREEN
        </ThemedText>
        <ThemedText type="smallBold" numberOfLines={2}>
          Put your countdown on the home screen
        </ThemedText>
        <ThemedText type="small" themeColor="textFaint" numberOfLines={1}>
          Six taps, and it counts down on its own
        </ThemedText>
      </View>

      {/* Nested inside the card's own Pressable. React Native gives the touch
          to the innermost responder, so this takes its own taps without
          opening the screen behind it; the hit slop is because 13pt of glyph
          is well under the 44pt a thumb needs. */}
      <Pressable
        onPress={dismiss}
        accessibilityRole="button"
        accessibilityLabel="Dismiss"
        hitSlop={14}
        style={styles.close}
      >
        <SymbolView
          name="xmark"
          size={12}
          weight="semibold"
          tintColor={theme.textFaint}
        />
      </Pressable>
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
  tile: {
    width: 54,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileNum: {
    fontSize: 20,
    lineHeight: 24,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  main: { flex: 1, gap: 1 },
  eyebrow: { fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  close: { alignSelf: 'flex-start' },
});
