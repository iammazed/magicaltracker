import { HStack, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  multilineTextAlignment,
  opacity,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import type { CountdownProps } from '@/lib/widget-data';

/**
 * The home screen countdown widget.
 *
 * **This file is the only importer of `expo-widgets`** — the same rule
 * `supabase.ts`, `purchases.ts` and `notifications.ts` follow. `widgets.ts`
 * talks to the instance this exports and never to the library, so the one
 * module that can throw on a binary without the native code is the one module
 * that is required behind a `try`.
 *
 * ## Read this before changing anything below the directive
 *
 * The `'widget'` directive is not a hint. `babel-preset-expo` finds it and
 * **replaces the whole function with a string of its own source code**, which
 * `createWidget` hands to the native side to be evaluated in a separate JS
 * runtime inside the widget extension. Three consequences, and all three are
 * the kind that fail at runtime on a device rather than at compile time here:
 *
 * 1. **It cannot reference anything declared outside itself** — not an import,
 *    not a top-level `const` in this very file, not `SkyGradient`. Identifiers
 *    inside resolve against the extension's own global scope, which holds
 *    `@expo/ui/swift-ui` and nothing else. Every value it needs is declared
 *    inside the function or arrives as a prop. The imports at the top of this
 *    file exist for typechecking and for the names to match the globals; they
 *    are gone from the app bundle by the time it runs.
 * 2. **No hooks, no state, no context, no `await`, no imports.** It is a pure
 *    function of `(props, environment)` and must return synchronously.
 * 3. **No React Native components.** `View` and `Text` from `react-native` do
 *    not exist here; these are SwiftUI views with a JSX surface.
 *
 * ## So the colours are literals, and that is sanctioned rather than sloppy
 *
 * This is the share card's rule and the splash overlay's rule: a surface that
 * is the sky gradient is dark in BOTH schemes, so a theme token would invert
 * and leave white text on near-white. The widget could not read `theme.ts`
 * even if it wanted to. The cost is a copy of the gradient's four stops that
 * nothing checks — **if `SkyGradient` in `theme.ts` ever moves, this file has
 * to move with it**, the same standing obligation the share card carries.
 *
 * The face is the system one. Pacifico and Berkshire Swash are loaded at
 * runtime by `BrandFontsProvider` and so do not exist in the extension at all
 * — which agrees with the brand rule anyway, since those two faces are for
 * the wordmark and never for UI.
 *
 * ## What ships over the air and what needs a binary
 *
 * Everything in this function does ship over the air, which is the opposite of
 * what was assumed for six builds. The layout reaches the extension as that
 * source string, written into the shared App Group store every time the app
 * constructs the widget — so a published update changes the design on the next
 * app launch. The widget's NAME, its sizes and its existence are in the Xcode
 * target that the config plugin generates, and those still need a build. The
 * full reasoning is under Widgets in AGENTS.md.
 */
const TripCountdown = (props: CountdownProps, environment: WidgetEnvironment) => {
  'widget';

  // Declared in here because the directive forbids reaching outside. These
  // four are SkyGradient, in order; see the note above about keeping them in
  // step with theme.ts.
  const sky = ['#1A596E', '#2B4063', '#342758', '#23133A'];
  const white = '#FFFFFF';
  const gold = '#E5B45F';

  // Diagonal, matching SkyCard rather than the splash — this is a card on a
  // home screen, not a full-bleed launch image.
  const ground = containerBackground(
    {
      type: 'linearGradient',
      colors: sky,
      startPoint: { x: 0, y: 0 },
      endPoint: { x: 1, y: 1 },
    },
    'widget',
  );

  const wide = environment.widgetFamily !== 'systemSmall';

  /**
   * **Every line is given the full width and told to align leading**, rather
   * than leaning on the stack's own alignment.
   *
   * Reported from a device: "the top text is farther to the right and then
   * the date is a little left. It just looks off." Both were true and the
   * cause is `minimumScaleFactor`. A `Text` that has to shrink keeps the
   * width it was offered and centres the scaled glyphs inside it, so two
   * lines shrinking by different amounts end up indented by different
   * amounts — which reads as a crooked layout rather than as text fitting
   * itself. A VStack `alignment` cannot fix it, because that aligns the
   * FRAMES and the frames were already flush; it is the glyphs inside them
   * that moved.
   *
   * `maxWidth` is a large finite number rather than Infinity on purpose.
   * `.frame(maxWidth:)` clamps to whatever width is actually offered, so
   * inside a 158pt widget 1000 and infinity are the same layout — and a
   * finite number cannot be lost or turned into null crossing into Swift,
   * which is not a thing worth discovering on a home screen.
   */
  const fill = frame({ maxWidth: 1000, alignment: 'leading' });
  const leading = multilineTextAlignment('leading');

  // An empty state's headline is words, not a numeral, so it cannot take the
  // numeral's size. 46pt would wrap "No trip yet" onto three lines.
  const empty = props.phase === 'empty';
  const headlineSize = empty ? (wide ? 26 : 22) : wide ? 62 : 46;

  /**
   * `monospacedDigit` so the number does not twitch sideways as it counts
   * down. Proportional digits change width — a 1 is narrower than a 4 — so
   * "11 days to go" and "14 days to go" would sit at visibly different
   * widths on consecutive mornings, on a view whose whole job is to be
   * glanced at in the same place every day.
   *
   * No `fill` in the wide layout: there the headline shares an HStack with
   * the caption, and a line that expands to the full width would shove the
   * caption off the edge.
   */
  const headline = (
    <Text
      modifiers={[
        font({ size: headlineSize, weight: 'bold' }),
        foregroundStyle(white),
        lineLimit(1),
        minimumScaleFactor(0.6),
        monospacedDigit(),
        leading,
        ...(wide ? [] : [fill]),
      ]}
    >
      {props.headline}
    </Text>
  );

  const caption = (
    <Text
      modifiers={[
        font({ size: wide ? 15 : 12, weight: 'medium' }),
        foregroundStyle(white),
        opacity(0.75),
        lineLimit(1),
        leading,
        ...(wide ? [] : [fill]),
      ]}
    >
      {props.caption}
    </Text>
  );

  const name = (
    <Text
      modifiers={[
        font({ size: wide ? 15 : 12, weight: 'semibold' }),
        foregroundStyle(gold),
        lineLimit(1),
        minimumScaleFactor(0.7),
        leading,
        fill,
      ]}
    >
      {props.trip}
    </Text>
  );

  const dates = (
    <Text
      modifiers={[
        font({ size: wide ? 12 : 11, weight: 'regular' }),
        foregroundStyle(white),
        opacity(0.6),
        lineLimit(1),
        minimumScaleFactor(0.8),
        leading,
        fill,
      ]}
    >
      {props.dates}
    </Text>
  );

  const booking = (
    <Text
      modifiers={[
        font({ size: wide ? 12 : 11, weight: 'medium' }),
        foregroundStyle(white),
        opacity(0.85),
        lineLimit(1),
        minimumScaleFactor(0.8),
        leading,
        fill,
      ]}
    >
      {props.booking}
    </Text>
  );

  /**
   * **The medium widget is one column, not two.**
   *
   * It was an HStack of two VStacks with a `Spacer` between them, which is
   * what put the number hard against the left edge and the trip against the
   * right with a hole in the middle — reported as "a lot of open space in
   * the middle. Text is small." Both halves of that came from the same
   * decision: a Spacer spends the extra width on nothing, so the only way
   * to fill 338pt was to make everything small enough to look deliberate,
   * and it still read as two unrelated columns.
   *
   * One column spends the width on TYPE instead. The number and its unit sit
   * on a shared text baseline so they read as the phrase somebody would
   * say — "47 days to go" — at 62pt rather than 52, with the trip above it
   * and the detail beneath. Nothing is pushed to an edge, so there is no
   * middle left to be empty.
   */
  if (wide) {
    return (
      <VStack modifiers={[ground]} alignment="leading" spacing={0}>
        {props.trip === '' ? null : name}
        <Spacer />
        {/* `firstTextBaseline`, so the unit sits on the numeral's baseline
            rather than being centred against a 62pt line box, which would
            float it halfway up the digits. */}
        <HStack alignment="firstTextBaseline" spacing={8}>
          {headline}
          {caption}
        </HStack>
        <Spacer />
        {props.dates === '' ? null : dates}
        {props.booking === '' ? null : booking}
      </VStack>
    );
  }

  /**
   * The small widget leads with the trip name and ends with whichever single
   * line is worth the last row — the booking line when there is one, the
   * dates otherwise. Two rows of small print at this size is a paragraph, and
   * the booking line is the fact that is actually changing.
   */
  return (
    <VStack modifiers={[ground]} alignment="leading" spacing={0}>
      {props.trip === '' ? null : name}
      <Spacer />
      {headline}
      {caption}
      <Spacer />
      {props.booking === '' ? (props.dates === '' ? null : dates) : booking}
    </VStack>
  );
};

export default createWidget<CountdownProps>('TripCountdown', TripCountdown);
