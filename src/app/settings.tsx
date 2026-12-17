import * as Sentry from '@sentry/react-native';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import * as Updates from 'expo-updates';
import { Children, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { PremiumBadge } from '@/components/premium-gate';
import { Section } from '@/components/section';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Wordmark } from '@/components/wordmark';
import { PRIVACY_URL, SUPPORT_URL, TERMS_URL } from '@/constants/links';
import { Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useCatalog } from '@/hooks/use-catalog';
import { useOnboarding } from '@/hooks/use-onboarding';
import { usePremium } from '@/hooks/use-premium';
import { useProfile } from '@/hooks/use-profile';
import { useReminders } from '@/hooks/use-reminders';
import { useSync } from '@/hooks/use-sync';
import { useTheme } from '@/hooks/use-theme';
import { useVisits } from '@/hooks/use-visits';
import { describeBuild } from '@/lib/build-info';
import { exportFilename, shareCsv, staysCsv, visitsCsv } from '@/lib/export-csv';
import { SENTRY_ENABLED } from '@/lib/sentry';
import { widgetAvailable } from '@/lib/widgets';

/** SF Symbol on iOS, Material name elsewhere — the venue screen's helper. */
const g = (ios: string, md: string): SymbolViewProps['name'] =>
  ({ ios, android: md, web: md }) as SymbolViewProps['name'];

/**
 * The glyph column's width, which is also what the row dividers are inset by.
 *
 * Fixed rather than intrinsic so every label in a group starts at the same x
 * — a 19pt symbol's drawn width varies with the glyph, and a column that
 * shifts by two points per row is a column that reads as crooked.
 */
const GLYPH_SLOT = 26;

/**
 * Settings, export, and the About block.
 *
 * The non-affiliation disclaimer lives here and is not optional — it also has
 * to appear in the App Store description and in the website footer.
 *
 * ## Why this screen is a grouped list and not a stack of cards
 *
 * It was thirteen separately bordered cards at an 8pt gap, every one of them
 * the same size, in two tiers of 14pt text that differed only by weight. There
 * was nothing for an eye to land on: no icon, no size step between a label and
 * its explanation, and a section heading in `textFaint` — the quietest colour
 * in the app on the one element whose whole job is to be found first. Thirteen
 * hairline borders also compete with the grouping they sit inside, so the
 * sections stopped reading as sections.
 *
 * So: one card per section with hairline dividers inside it (thirteen borders
 * down to seven), a leading glyph per row as a non-text scan target, a real
 * 16/14 size step between label and explanation, and the shared `Section`
 * heading in teal. Trailing chevrons replaced the word "Open" three times over
 * — a right-hand verb on every row is thirteen more words competing with the
 * labels, and it earns its place only where it names a format ("CSV") or a
 * state ("Checking…").
 *
 * Two rows were also called almost the same thing in different sections:
 * "Check for updates" under Catalog refreshed the restaurant list, while
 * "Check for an update" under This build fetched new app code. They are now
 * "Refresh places" and "Check for app update".
 */
export default function SettingsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { visits, stays } = useVisits();
  const { venues, resorts, areas, version, source, refresh, refreshing } = useCatalog();
  const { isPremium, simulated } = usePremium();
  const { status, user } = useAuth();
  const { active: syncActive, devEnabled, setDevEnabled, pending } = useSync();
  const { reset } = useOnboarding();
  const { name, loading: nameLoading, save: saveName } = useProfile();
  const {
    enabled: remindersOn,
    permission: remindersPermission,
    loaded: remindersLoaded,
    pending: pendingReminders,
    setEnabled: setRemindersEnabled,
  } = useReminders();
  const [busy, setBusy] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [updateNote, setUpdateNote] = useState<string | null>(null);

  /**
   * A draft, because the field is edited and the store is authoritative.
   *
   * Seeded once the first read lands — binding the input straight to `name`
   * would make it uneditable the moment you cleared it, since `save` turns
   * an empty string back into `null`. Re-running when `name` changes is what
   * pulls the trimmed, clipped version back into the box after a save.
   */
  const [nameDraft, setNameDraft] = useState('');
  useEffect(() => {
    if (!nameLoading) setNameDraft(name ?? '');
  }, [nameLoading, name]);

  const commitName = () => {
    if (nameDraft.trim() === (name ?? '')) return;
    void saveName(nameDraft);
  };

  /**
   * The reminders row, which has four states and not two.
   *
   * On, off, off-because-iOS-says-so, and "there is no trip to remind you
   * about" — and the last one matters most. A switch reading "On" above
   * nothing scheduled is the row somebody reports as broken, because they
   * turned it on and never heard anything. Naming the count is what makes
   * "on and quiet" legible as correct.
   */
  const remindersSub = !remindersLoaded
    ? 'Checking…'
    : remindersPermission === 'unavailable'
      ? 'Not available in this build.'
      : remindersPermission === 'denied'
        ? 'Turned off in iOS Settings'
        : !remindersOn
          ? 'Booking day and the day you travel'
          : pendingReminders.length === 0
            ? 'On · nothing to send yet — plan a trip'
            : `On · ${pendingReminders.length} scheduled`;

  const toggleReminders = async () => {
    const next = !remindersOn;
    const state = await setRemindersEnabled(next);
    /**
     * Only a denial needs explaining, and only when the user asked for ON.
     * A granted permission is self-evident from the row, and iOS has already
     * shown its own prompt — a second confirmation of something the system
     * just confirmed is noise.
     */
    if (next && state !== 'granted') {
      Alert.alert(
        'Reminders are off for MagicalTracker',
        state === 'unavailable'
          ? 'This build cannot schedule reminders. Install the newest TestFlight build.'
          : 'iOS is blocking notifications for this app. Open Settings → Notifications → MagicalTracker to allow them.',
      );
    }
  };

  // Both reads come from the binary rather than the manifest, deliberately:
  // `platform.ios.buildNumber` is the embedded Info.plist value and
  // `Updates.runtimeVersion` is what this binary will accept. Neither can be
  // rewritten by the very update whose presence is the thing in question.
  const buildLines = useMemo(
    () =>
      describeBuild({
        version: Constants.expoConfig?.version ?? '1.0.0',
        build: Constants.platform?.ios?.buildNumber ?? null,
        runtime: Updates.runtimeVersion,
        updateId: Updates.updateId,
        publishedAt: Updates.createdAt,
        embedded: Updates.isEmbeddedLaunch,
      }),
    [],
  );

  const checkForUpdate = async () => {
    // Off in a dev build, where JS comes from Metro — calling through would
    // throw rather than report anything a person could act on.
    if (!Updates.isEnabled) {
      setUpdateNote('Updates are off in this build.');
      return;
    }
    setChecking(true);
    setUpdateNote(null);
    try {
      const result = await Updates.checkForUpdateAsync();
      if (!result.isAvailable) {
        // The server filters by runtime version before it answers, so "no
        // update" and "no update THIS binary can run" arrive as the same
        // reply. Telling a phone that can never be updated again that it is
        // up to date is the one genuinely harmful answer here, so say only
        // what is certain and point at the thing that would fix it.
        setUpdateNote(
          Updates.isEmbeddedLaunch
            ? 'Nothing for this build. If TestFlight offers a higher build than the one below, install it.'
            : 'You have the newest changes.',
        );
        return;
      }
      await Updates.fetchUpdateAsync();
      Alert.alert('Update ready', 'Restart MagicalTracker to use it?', [
        { text: 'Later', style: 'cancel' },
        { text: 'Restart', onPress: () => void Updates.reloadAsync() },
      ]);
    } catch (e) {
      setUpdateNote(e instanceof Error ? e.message : String(e));
    } finally {
      setChecking(false);
    }
  };

  const areaName = useMemo(() => {
    const map = new Map(areas.map((a) => [a.id, a.name]));
    return (id: string) => map.get(id) ?? id;
  }, [areas]);

  const resortName = useMemo(() => {
    const map = new Map(resorts.map((r) => [r.id, r.name]));
    return (id: string) => map.get(id) ?? id;
  }, [resorts]);

  const exportVisits = async () => {
    if (!visits.length) {
      Alert.alert('Nothing to export', 'Log a visit first and it will appear here.');
      return;
    }
    setBusy('visits');
    try {
      await shareCsv(
        exportFilename('visits'),
        visitsCsv(visits, venues, areaName, resortName),
      );
    } catch (e) {
      Alert.alert('Could not export', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const exportStays = async () => {
    if (!stays.length) {
      Alert.alert('Nothing to export', 'Log a resort stay first and it will appear here.');
      return;
    }
    setBusy('stays');
    try {
      await shareCsv(exportFilename('stays'), staysCsv(stays, resorts, areaName));
    } catch (e) {
      Alert.alert('Could not export', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const rerunOnboarding = () =>
    Alert.alert(
      'Run the quick start again?',
      'It will offer the same well-known places. Anything you have already logged is left alone, not duplicated.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Run it',
          onPress: async () => {
            await reset();
            router.push('/onboarding');
          },
        },
      ],
    );

  const paywall = (feature?: string) =>
    router.push(feature ? { pathname: '/paywall', params: { feature } } : '/paywall');

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* ── Account ──────────────────────────────────────────────── */}
        <Section title="Account">
          <Group>
            {/* Above the sign-in row, not below it, because it is the only
                thing in this section that works without an account — and it
                is the only place the name can be changed once onboarding is
                behind you. Committed on blur rather than with a Save button:
                there is nothing to validate and nothing to undo. */}
            <View style={styles.nameRow}>
              <Glyph name={g('person.crop.circle', 'account_circle')} />
              <View style={styles.nameRowMain}>
                <ThemedText>What we call you</ThemedText>
                <TextInput
                  value={nameDraft}
                  onChangeText={setNameDraft}
                  onBlur={commitName}
                  onSubmitEditing={commitName}
                  placeholder="First name"
                  placeholderTextColor={theme.textFaint}
                  autoCapitalize="words"
                  autoCorrect={false}
                  returnKeyType="done"
                  maxLength={24}
                  textContentType="givenName"
                  accessibilityLabel="What we call you"
                  style={[
                    styles.nameInput,
                    {
                      backgroundColor: theme.background,
                      borderColor: theme.border,
                      color: theme.text,
                    },
                  ]}
                />
                <ThemedText type="small" themeColor="textFaint">
                  Shown in your greeting on Home. Stays on this phone.
                </ThemedText>
              </View>
            </View>

            <Row
              glyph={g('icloud', 'cloud')}
              label={status === 'signed-in' ? (user?.email ?? 'Signed in') : 'Sign in'}
              sub={
                status === 'signed-in'
                  ? 'Backed up, and it follows you to a new phone.'
                  : 'Optional — but it is what makes your log survive a reinstall.'
              }
              onPress={() => router.push('/sign-in')}
            />
          </Group>
        </Section>

        {/* ── Premium ──────────────────────────────────────────────── */}
        <Section title="Premium">
          {/* Gold surface rather than the card colour, the one row on the
              screen that gets to shout. It is a single-row group, so the
              whole card carries it. */}
          <Group tone={isPremium ? 'gold' : undefined}>
            <Row
              glyph={g('sparkles', 'auto_awesome')}
              tone={isPremium ? 'gold' : undefined}
              label={
                isPremium
                  ? simulated
                    ? 'Premium simulated (developer)'
                    : 'Premium is active'
                  : 'Upgrade to Premium'
              }
              sub={
                isPremium && simulated
                  ? 'Nothing purchased. Development only.'
                  : 'Notes, dishes, photos, unlimited trips, near me and export.'
              }
              // "Manage" and "See plans" both say what the tap is FOR, which a
              // chevron cannot. The sign-in row's old "Manage" was dropped
              // instead, because the label there is already the email address.
              action={isPremium ? 'Manage' : 'See plans'}
              onPress={() => paywall()}
            />
          </Group>
        </Section>

        {/* ── Reminders ────────────────────────────────────────────── */}
        <Section title="Reminders">
          <Group>
            <Row
              glyph={g('bell', 'notifications')}
              label="Trip reminders"
              sub={remindersSub}
              action={remindersLoaded ? (remindersOn ? 'On' : 'Off') : '…'}
              onPress={() => void toggleReminders()}
            />
          </Group>
          <Note>
            {remindersPermission === 'denied'
              ? 'Notifications are turned off for MagicalTracker in iOS Settings → Notifications. Turn them back on there and this switch will work.'
              : 'Two a trip, both the day before: the evening before your dining opens, and the morning before you travel. Nothing is sent to a server — they are scheduled on this phone from your own trips.'}
          </Note>
        </Section>

        {/* ── Home screen ──────────────────────────────────────────
            Only on a build that actually has the widget. `widgetAvailable()`
            is false in Expo Go and in every binary before build 11, where a
            row offering instructions would point at something absent. */}
        {widgetAvailable() ? (
          <Section title="Home screen">
            <Group>
              <Row
                glyph={g('apps.iphone', 'widgets')}
                label="Trip countdown widget"
                sub="How to add it to your home screen"
                onPress={() => router.push('/add-widget')}
              />
            </Group>
            <Note>
              Widgets are added from the home screen itself rather than from an
              app, which is why this is instructions rather than a switch.
            </Note>
          </Section>
        ) : null}

        {/* ── Export ───────────────────────────────────────────────── */}
        <Section title="Your data">
          <Group>
            <Row
              glyph={g('square.and.arrow.up', 'ios_share')}
              label="Export visits"
              sub={`${visits.length} logged`}
              action={busy === 'visits' ? 'Working…' : 'CSV'}
              premium={!isPremium}
              onPress={isPremium ? exportVisits : () => paywall('export')}
            />
            <Row
              glyph={g('bed.double', 'hotel')}
              label="Export resort stays"
              sub={`${stays.length} logged`}
              action={busy === 'stays' ? 'Working…' : 'CSV'}
              premium={!isPremium}
              onPress={isPremium ? exportStays : () => paywall('export')}
            />
          </Group>
          <Note>
            {status === 'signed-in'
              ? 'Your log is backed up to your account. Exporting is for taking a copy somewhere else.'
              : 'Everything you log is stored on this device only, so a reinstall loses it. Sign in to back it up, or export to keep a copy.'}
          </Note>
        </Section>

        {/* ── Catalog ──────────────────────────────────────────────── */}
        <Section title="Places">
          <Group>
            <Row
              glyph={g('arrow.clockwise', 'refresh')}
              label="Refresh places"
              sub={`${venues.length} places · ${resorts.length} resorts`}
              action={refreshing ? 'Checking…' : undefined}
              onPress={() => void refresh()}
            />
            <Row
              glyph={g('wand.and.stars', 'auto_fix_high')}
              label="Quick start"
              sub="Tap through the best-known places again"
              onPress={rerunOnboarding}
            />
          </Group>
          <Note>
            Catalog {version}
            {source === 'remote' ? ', updated from the server' : ', as shipped'}.
          </Note>
        </Section>

        {/* ── About ────────────────────────────────────────────────── */}
        <Section title="About">
          <View
            style={[
              styles.about,
              { backgroundColor: theme.backgroundElement, borderColor: theme.border },
            ]}
          >
            <Wordmark size="md" />
            <ThemedText type="small" themeColor="textSecondary" style={styles.disclaimer}>
              MagicalTracker is an independent app from Grey Fox Creations LLC.
              It is not affiliated with, endorsed by, sponsored by, or in any way
              officially connected to The Walt Disney Company or any of its
              subsidiaries or affiliates. Walt Disney World, EPCOT and all
              related names are trademarks of their respective owners.
            </ThemedText>
          </View>
          <Group>
            <Row
              glyph={g('hand.raised', 'privacy_tip')}
              label="Privacy policy"
              onPress={() => void Linking.openURL(PRIVACY_URL)}
            />
            <Row
              glyph={g('doc.text', 'description')}
              label="Terms of use"
              onPress={() => void Linking.openURL(TERMS_URL)}
            />
            <Row
              glyph={g('questionmark.circle', 'help_outline')}
              label="Support"
              onPress={() => void Linking.openURL(SUPPORT_URL)}
            />
          </Group>
          {/* Stated in every build, not just dev, because the failure this
              catches is a RELEASE one: if EXPO_PUBLIC_SENTRY_DSN is missing
              from an EAS environment, crash reporting is off and absolutely
              nothing else says so — an empty Sentry dashboard reads exactly
              like a stable app. Same lesson as the heartbeat workflow that
              exited 0 and showed green ticks while pinging nothing. */}
          <Note>
            {SENTRY_ENABLED
              ? 'Crash reports are sent anonymously to help fix problems.'
              : 'Crash reporting is not configured in this build.'}
          </Note>
        </Section>

        {/* ── This build ───────────────────────────────────────────────── */}
        {/* Here because of what it cost not to have it: three "the feature is
            missing" reports in a week, all of them a tester on an older
            binary that the fingerprint runtime policy had cut off from every
            update, with nothing on screen able to tell that apart from a bug.
            See `build-info.ts`. Kept visible rather than folded away for the
            same reason — a diagnostic nobody can find is a diagnostic that
            does not exist. */}
        <Section title="This build">
          <Group>
            <Row
              glyph={g('arrow.down.circle', 'system_update')}
              label="Check for app update"
              sub={updateNote ?? 'Fetch the newest changes now instead of waiting'}
              action={checking ? 'Checking…' : undefined}
              onPress={() => void checkForUpdate()}
            />
            <Row
              glyph={g('paperplane', 'send')}
              label="Send these details"
              sub="For when something looks wrong and I ask which build you are on"
              onPress={() => void Share.share({ message: buildLines.join('\n') }).catch(() => {})}
            />
          </Group>
          {/* Selectable as well as shareable — the fastest answer to "which
              build are you on" is a long-press and a paste. */}
          <ThemedText type="small" themeColor="textFaint" style={styles.note} selectable>
            {buildLines.join('\n')}
          </ThemedText>
        </Section>

        {__DEV__ ? (
          <Section title="Developer">
            <Group>
              <Row
                glyph={g('paintpalette', 'palette')}
                label="Design tokens"
                onPress={() => router.push('/theme')}
              />
              <Row
                glyph={g('arrow.triangle.2.circlepath', 'sync')}
                label={devEnabled ? 'Sync: ON (dev override)' : 'Sync: off'}
                sub={
                  syncActive
                    ? `${pending} row${pending === 1 ? '' : 's'} pending`
                    : 'Turn on to exercise push/pull before the master switch'
                }
                action={devEnabled ? 'Turn off' : 'Turn on'}
                onPress={() => void setDevEnabled(!devEnabled)}
              />
              {/* Proves the whole chain in one tap: SDK initialised, DSN
                  reachable, event accepted. `captureException` rather than a
                  real throw, so verifying crash reporting does not require
                  crashing the app you are standing in. */}
              <Row
                glyph={g('ladybug', 'bug_report')}
                label="Send a test event to Sentry"
                sub={
                  SENTRY_ENABLED
                    ? 'Appears in the Sentry dashboard within a minute'
                    : 'No DSN in this build — nothing would be sent'
                }
                action={SENTRY_ENABLED ? 'Send' : 'Off'}
                onPress={() => {
                  if (!SENTRY_ENABLED) {
                    Alert.alert(
                      'Crash reporting is off',
                      'EXPO_PUBLIC_SENTRY_DSN is not set in this build.',
                    );
                    return;
                  }
                  const id = Sentry.captureException(
                    new Error('MagicalTracker test event from Settings'),
                  );
                  Alert.alert('Sent to Sentry', `Event ${id.slice(0, 8)}…`);
                }}
              />
            </Group>
          </Section>
        ) : null}
      </ScrollView>
    </ThemedView>
  );
}

/**
 * One card holding a section's rows, with hairline dividers between them.
 *
 * The dividers are inset to where the labels start, so the glyph column reads
 * as a column instead of being chopped up by six full-width lines.
 */
function Group({
  tone,
  children,
}: {
  tone?: 'gold';
  children: React.ReactNode;
}) {
  const theme = useTheme();
  const rows = Children.toArray(children).filter(Boolean);
  return (
    <View
      style={[
        styles.group,
        tone === 'gold'
          ? { backgroundColor: theme.goldSurface, borderColor: theme.gold }
          : { backgroundColor: theme.backgroundElement, borderColor: theme.border },
      ]}
    >
      {/* `Children.map` rather than `rows.map`, because it assigns the keys
          itself — the rows are static JSX with no id to key on. */}
      {Children.map(rows, (row, i) => (
        <View>
          {i > 0 ? (
            <View
              style={[
                styles.divider,
                { backgroundColor: tone === 'gold' ? theme.gold : theme.border },
              ]}
            />
          ) : null}
          {row}
        </View>
      ))}
    </View>
  );
}

/** The leading glyph, in a fixed-width slot so every label starts at the same x. */
function Glyph({ name, tone }: { name: SymbolViewProps['name']; tone?: 'gold' }) {
  const theme = useTheme();
  return (
    <View style={styles.glyph}>
      <SymbolView
        name={name}
        size={19}
        weight="medium"
        tintColor={tone === 'gold' ? theme.goldText : theme.accentText}
      />
    </View>
  );
}

function Row({
  glyph,
  label,
  sub,
  action,
  premium,
  tone,
  onPress,
}: {
  glyph: SymbolViewProps['name'];
  label: string;
  sub?: string;
  /**
   * A trailing word, for the rows where one says something a chevron cannot:
   * a format (`CSV`), a state (`Checking…`) or a toggle (`Turn off`). Leave it
   * off and the row gets a chevron, which is what "this opens something"
   * should cost in text: nothing.
   */
  action?: string;
  premium?: boolean;
  tone?: 'gold';
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.row,
        pressed && tone !== 'gold' ? { backgroundColor: theme.backgroundSelected } : null,
      ]}
    >
      <Glyph name={glyph} tone={tone} />
      <View style={styles.rowMain}>
        <View style={styles.rowTitle}>
          <ThemedText>{label}</ThemedText>
          {premium ? <PremiumBadge /> : null}
        </View>
        {sub ? (
          <ThemedText type="small" themeColor="textFaint">
            {sub}
          </ThemedText>
        ) : null}
      </View>
      {action ? (
        <ThemedText type="small" style={{ color: theme.accentText }}>
          {action}
        </ThemedText>
      ) : (
        <SymbolView
          name={g('chevron.right', 'chevron_right')}
          size={13}
          weight="semibold"
          tintColor={theme.textFaint}
        />
      )}
    </Pressable>
  );
}

/** A footnote under a group. Inset to the group's text column, so it reads as
 *  commentary on the card above rather than as one more row. */
function Note({ children }: { children: React.ReactNode }) {
  return (
    <ThemedText type="small" themeColor="textFaint" style={styles.note}>
      {children}
    </ThemedText>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: Spacing.three, gap: Spacing.four, paddingBottom: Spacing.six },

  group: {
    borderRadius: Radius.large,
    borderWidth: StyleSheet.hairlineWidth,
    // So a pressed first or last row cannot paint over the rounded corner.
    overflow: 'hidden',
  },
  // Starts where the labels start: the row's padding, the glyph slot and the
  // gap after it.
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: Spacing.three + GLYPH_SLOT + Spacing.three,
  },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
  },
  rowMain: { flex: 1, gap: Spacing.half },
  rowTitle: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  glyph: { width: GLYPH_SLOT, alignItems: 'center' },

  // Stacked rather than side by side: the explanation runs to two lines, and
  // a 50pt input next to it left the text squeezed into a third. The label
  // sits above the field and the explanation below it, so the field is
  // between the thing it is called and the thing that qualifies it.
  nameRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.three,
    padding: Spacing.three,
  },
  // Not `rowMain`: that carries `flex: 1`, which means nothing in a column
  // of auto height and would start stretching the moment one got a height.
  nameRowMain: { flex: 1, gap: Spacing.two },
  nameInput: {
    paddingHorizontal: Spacing.three,
    height: 44,
    borderRadius: Radius.medium,
    borderWidth: StyleSheet.hairlineWidth,
    fontSize: 16,
  },

  about: {
    padding: Spacing.three,
    borderRadius: Radius.large,
    borderWidth: StyleSheet.hairlineWidth,
    gap: Spacing.three,
  },
  disclaimer: { lineHeight: 18 },
  note: { paddingHorizontal: Spacing.three },
});
