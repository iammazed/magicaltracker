import { HStack, ProgressView, Spacer, Text, VStack } from '@expo/ui/swift-ui';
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
  tint,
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
   * **The small widget is CENTRED and the medium one is leading**, and that
   * difference is the whole of this round's fix.
   *
   * "Off-centre" was reported three times and was read twice as "crooked",
   * which produced a layout pinned deliberately to the leading edge — the
   * exact opposite of what was being asked for. The third report said it
   * plainly: "it may be left aligned as there is a lot of open space on the
   * right." It was left aligned. On purpose. By me.
   *
   * **A square widget centres and a wide one does not**, which is why this is
   * a per-family value rather than one choice for both. At 158x158 the
   * content is a numeral and three short lines, so a centred column reads as
   * a card and a leading one reads as text that fell to one side. At 338pt
   * wide, centring four short lines would put four different-width ragged
   * blocks down the middle, which is worse than any edge.
   *
   * The crooked-glyph artefact that the leading alignment was chasing is
   * real and is handled by the scale floors below, not by the alignment: a
   * `Text` that shrinks keeps the width it was offered and centres the
   * scaled glyphs in it, so two lines shrinking by different amounts sit at
   * different indents. A line that never shrinks cannot drift.
   *
   * `maxWidth` is a large finite number rather than Infinity on purpose.
   * `.frame(maxWidth:)` clamps to whatever width is actually offered, so
   * inside a 158pt widget 1000 and infinity are the same layout — and a
   * finite number cannot be lost or turned into null crossing into Swift,
   * which is not a thing worth discovering on a home screen.
   */
  const align = wide ? 'leading' : 'center';
  const fill = frame({ maxWidth: 1000, alignment: align });
  const textAlign = multilineTextAlignment(align);

  /**
   * **`fill` is applied per layout, not once per element.** In the medium
   * widget the name shares a row with the dates and the headline shares one
   * with its unit, and a line that expands to the full width would shove its
   * neighbour off the edge. `solo` spreads it into the single-column layout
   * only.
   */
  const solo = wide ? [] : [fill];

  // An empty state's headline is words, not a numeral, so it cannot take the
  // numeral's size. 54pt would wrap "No trip yet" onto three lines.
  const empty = props.phase === 'empty';
  const headlineSize = empty ? (wide ? 26 : 22) : wide ? 62 : 54;

  /**
   * `monospacedDigit` so the number does not twitch sideways as it counts
   * down. Proportional digits change width — a 1 is narrower than a 4 — so
   * "11 days to go" and "14 days to go" would sit at visibly different
   * widths on consecutive mornings, on a view whose whole job is to be
   * glanced at in the same place every day.
   */
  const headline = (
    <Text
      modifiers={[
        font({ size: headlineSize, weight: 'bold' }),
        foregroundStyle(white),
        lineLimit(1),
        minimumScaleFactor(0.85),
        monospacedDigit(),
        textAlign,
        ...solo,
      ]}
    >
      {props.headline}
    </Text>
  );

  const caption = (
    <Text
      modifiers={[
        font({ size: wide ? 19 : 14, weight: 'medium' }),
        foregroundStyle(white),
        opacity(0.75),
        lineLimit(1),
        minimumScaleFactor(0.9),
        textAlign,
        ...solo,
      ]}
    >
      {props.caption}
    </Text>
  );

  const name = (
    <Text
      modifiers={[
        font({ size: wide ? 17 : 14, weight: 'semibold' }),
        foregroundStyle(gold),
        lineLimit(1),
        minimumScaleFactor(0.85),
        textAlign,
        ...solo,
      ]}
    >
      {props.trip}
    </Text>
  );

  const dates = (
    <Text
      modifiers={[
        font({ size: wide ? 14 : 12, weight: 'regular' }),
        foregroundStyle(white),
        opacity(0.6),
        lineLimit(1),
        minimumScaleFactor(0.85),
        textAlign,
        ...solo,
      ]}
    >
      {props.dates}
    </Text>
  );

  const booking = (
    <Text
      modifiers={[
        font({ size: wide ? 15 : 12, weight: 'medium' }),
        foregroundStyle(white),
        opacity(0.85),
        lineLimit(1),
        minimumScaleFactor(0.85),
        textAlign,
        fill,
      ]}
    >
      {props.booking}
    </Text>
  );

  /**
   * **The dining bar, which is what stops the medium widget reading as empty.**
   *
   * A `Spacer` spends width on NOTHING, so a layout whose widest element is a
   * short phrase has nothing to fill 338pt with. A bar is information that
   * happens to be shaped like the space available.
   *
   * It is tinted white rather than gold deliberately. Gold is load-bearing in
   * this app and marks reward; the trip name is already carrying it here, and
   * a second gold element on the same small surface spends the signal. The
   * track is the system's own and cannot be coloured, which is the one thing
   * about this that is unverified until it is on a screen.
   *
   * **No count is printed beside it any more.** It used to read "1 of 7
   * booked" above a `props.booking` saying "6 still to book" — two true
   * statements about the same fact, costing a whole row. The bar carries the
   * proportion and the booking line carries the number, which is the split
   * that needs no second label.
   */
  const ratio = props.total === 0 ? 0 : props.booked / props.total;
  const progress = (
    <ProgressView
      value={ratio}
      modifiers={[tint(white), frame({ maxWidth: 1000, height: 6 })]}
    />
  );

  /**
   * **The medium widget is FOUR rows, and the row count is the fix.**
   *
   * The previous attempt had six — name, dates, numeral, unit, a count, a bar
   * and a booking line — inside roughly 126pt of usable height. SwiftUI
   * resolves an overflowing stack by letting `minimumScaleFactor` shrink the
   * text, so raising every font size produced a layout that rendered SMALLER
   * than the one before it. "The fonts are still small" was not a
   * disagreement about taste; it was overflow, and the type sizes in the
   * source were never what reached the screen.
   *
   * So: name and dates share row one at opposite edges, the numeral and its
   * unit share row two on a common baseline, the booking line is row three,
   * and the bar spans row four. Four rows at roughly 21 + 74 + 19 + 10 leave
   * the stack inside its height, which is what lets 62pt actually be 62pt.
   *
   * There is exactly ONE vertical `Spacer`, above the booking line, so the
   * numeral sits under the title and the bar is anchored to the bottom edge.
   * A `Spacer` earns its place when it holds two REAL things apart.
   */
  if (wide) {
    return (
      <VStack modifiers={[ground]} alignment="leading" spacing={2}>
        {props.trip === '' ? null : (
          <HStack spacing={8}>
            {name}
            <Spacer />
            {props.dates === '' ? null : dates}
          </HStack>
        )}
        {/* `firstTextBaseline`, so the unit sits on the numeral's baseline
            rather than being centred against a 62pt line box, which would
            float it halfway up the digits. */}
        <HStack alignment="firstTextBaseline" spacing={8}>
          {headline}
          {caption}
        </HStack>
        <Spacer />
        {props.booking === '' ? null : booking}
        {props.total === 0 ? null : progress}
      </VStack>
    );
  }

  /**
   * The small widget is a centred column: the trip name, the numeral and its
   * unit as the middle block, and whichever single line is worth the last row
   * — the booking line when there is one, the dates otherwise. Two rows of
   * small print at this size is a paragraph, and the booking line is the fact
   * that is actually changing.
   *
   * **No bar here.** 158pt of height is already carrying a 54pt numeral, and
   * adding a row would make the numeral smaller, which is the opposite of the
   * fix.
   */
  return (
    <VStack modifiers={[ground]} alignment="center" spacing={0}>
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
