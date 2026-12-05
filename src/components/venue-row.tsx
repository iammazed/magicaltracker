import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AreaTone, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { VenueListItem } from '@/hooks/use-venues';
import { formatCuisine, formatSubArea } from '@/lib/labels';
import { characterLabel, characterShort } from '@/lib/meals';

/** Shorthand a Disney guest already reads fluently. */
const SERVICE_LABEL: Record<string, string> = {
  quick: 'Quick service',
  table: 'Table service',
  lounge: 'Lounge',
  snack: 'Snack',
};

export function VenueRow({
  venue,
  areaName,
  visitCount = 0,
  distance,
  planned,
  onPress,
}: {
  venue: VenueListItem;
  areaName: string;
  /** How many times the user has logged this place. 0 = not visited. */
  visitCount?: number;
  /** Pre-formatted, e.g. "450 ft". Only set while nearest-first is on. */
  distance?: string;
  /** Undefined outside trip-planning mode; true/false while choosing. */
  planned?: boolean;
  onPress?: () => void;
}) {
  const theme = useTheme();
  const tone = theme[AreaTone[venue.area_id] ?? 'brandTeal'];
  const visited = visitCount > 0;
  // The badge text names the meals when there is only one of them — see
  // `characterShort` for why the row gets `AM`/`PM` where the detail screen
  // spells it out.
  const character = characterShort(venue);

  const service = venue.service_type.map((s) => SERVICE_LABEL[s] ?? s).join(', ');

  // price_tier is 1–4, shown the way Disney shows it.
  const price = '$'.repeat(Math.max(1, Math.min(4, venue.price_tier)));

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={
        `${venue.name}, ${areaName}` +
        // Spelled out here, where there is no column width to run out of:
        // "character breakfast" rather than the badge's "CHARACTERS AM".
        (character ? `, ${characterLabel(venue)?.toLowerCase()}` : '') +
        (visitCount ? `, visited ${visitCount} time${visitCount > 1 ? 's' : ''}` : '')
      }
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: pressed ? theme.backgroundSelected : theme.backgroundElement,
          borderColor: visited ? tone : theme.border,
        },
      ]}
    >
      {/* A wash of the area's colour, on EVERY row rather than only the
          visited ones.

          The first version washed the visited rows alone, on the grounds
          that 366 tinted rows would be a wall. What that actually produced
          was a list with no colour in it at all until you had eaten
          somewhere — and a long list of restaurants is most of what this app
          shows anybody on their first run, so most of the app was white.

          Two opacities rather than one, so the wash still says something:
          0.05 is a tint you read as "this is an EPCOT row" without noticing
          that you read it, and 0.10 keeps a visited row the same distance
          ahead of its neighbours that it had over a bare card before. */}
      <View
        style={[styles.wash, { backgroundColor: tone, opacity: visited ? 0.1 : 0.05 }]}
      />
      <View style={[styles.stripe, { backgroundColor: tone }]} />
      <View style={styles.main}>
        <View style={styles.titleLine}>
          {visited ? (
            <View style={[styles.tick, { backgroundColor: tone }]}>
              <ThemedText style={[styles.tickMark, { color: theme.onAccent }]}>
                {visitCount > 1 ? visitCount : '✓'}
              </ThemedText>
            </View>
          ) : null}
          {/* Gold once you have eaten there. The lists are long walls of white
              text, and the tick alone is a small target for the eye; the name
              changing colour makes a visited row legible from the scroll. */}
          <ThemedText
            type="smallBold"
            numberOfLines={1}
            style={[styles.name, visited ? { color: theme.goldText } : null]}
          >
            {venue.name}
          </ThemedText>
          {venue.is_signature ? (
            <View style={[styles.badge, { backgroundColor: theme.goldSurface }]}>
              <ThemedText type="small" style={[styles.badgeText, { color: theme.gold }]}>
                SIGNATURE
              </ThemedText>
            </View>
          ) : null}
          {/* The detail screen has said "Character dining" all along; the list
              said nothing, so the only way to find a character meal was to
              know which ones they are and open each. Gold, matching the badge
              on the detail screen, because a row that marks it one colour and
              a screen that marks it another reads as two different facts.

              It used to read `CHARACTERS` on every one of the thirteen, which
              is wrong on six of them: four are breakfast only and two are
              dinner only, so the row promised characters at a meal they are
              not out for. */}
          {character ? (
            <View style={[styles.badge, { backgroundColor: theme.goldSurface }]}>
              <ThemedText type="small" style={[styles.badgeText, { color: theme.gold }]}>
                {character}
              </ThemedText>
            </View>
          ) : null}
        </View>

        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
          {areaName}
          {venue.sub_area ? ` · ${formatSubArea(venue.sub_area)}` : ''}
        </ThemedText>

        {distance ? (
          <ThemedText type="small" style={{ color: theme.accentText, fontSize: 12 }}>
            {distance} away
          </ThemedText>
        ) : null}

        <ThemedText type="small" themeColor="textFaint" numberOfLines={1}>
          {[formatCuisine(venue.cuisine), service, price]
            .filter(Boolean)
            .join('  ·  ')}
        </ThemedText>
      </View>

      {planned !== undefined ? (
        <View
          style={[
            styles.pick,
            planned
              ? { backgroundColor: theme.gold, borderColor: theme.gold }
              : { borderColor: theme.border },
          ]}
        >
          <ThemedText style={[styles.pickMark, { color: planned ? theme.onGold : theme.textFaint }]}>
            {planned ? '✓' : '+'}
          </ThemedText>
        </View>
      ) : null}
      {venue.status !== 'open' ? (
        <View style={[styles.status, { borderColor: theme.warning }]}>
          <ThemedText type="small" style={{ color: theme.warning }}>
            {venue.status === 'seasonal' ? 'Seasonal' : 'Closed'}
          </ThemedText>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingRight: Spacing.three,
    paddingVertical: Spacing.three,
    borderRadius: Radius.large,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  wash: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  // A colour per area, so a park reads the same here as on the passport.
  stripe: { width: 5, alignSelf: 'stretch', marginVertical: -Spacing.three },
  main: { flex: 1, gap: 3 },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  name: { flexShrink: 1 },
  badge: {
    paddingHorizontal: Spacing.one + 2,
    paddingVertical: 1,
    borderRadius: Radius.small,
  },
  badgeText: { fontSize: 9, fontWeight: '700', letterSpacing: 0.6 },
  tick: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tickMark: { fontSize: 11, fontWeight: '700', lineHeight: 14 },
  pick: {
    width: 28, height: 28, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  pickMark: { fontSize: 14, fontWeight: '700', lineHeight: 18 },
  status: {
    paddingHorizontal: Spacing.two,
    paddingVertical: 2,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
