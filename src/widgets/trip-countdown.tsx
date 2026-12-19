import { Circle, HStack, ProgressView, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  multilineTextAlignment,
  offset,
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
  /**
   * Dark-mode `brandTeal` / `accentText`, copied here for the same reason the
   * gradient stops are: the widget cannot read `theme.ts`. The DARK value is
   * the right one unconditionally, because this surface is the sky gradient
   * and is dark in both schemes — the light-mode teal (#0A6E6B) would be a
   * near-black smudge on it.
   *
   * It lands on the gradient's upper middle, around #2B4063, at **4.1:1**.
   * That is under the 4.5:1 a paragraph needs and well over the 3:1 that text
   * this size is held to, which is the right trade for a date: it is a label
   * being glanced at, and the hue is doing as much of the work as the
   * luminance. It is drawn at FULL opacity for that reason — the white it
   * replaces was faded to 60%, and fading a saturated colour the same way
   * would have taken it to roughly 2:1 and made the change pointless.
   */
  const teal = '#2FB5AF';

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
   * The same night sky the share card and every `SkyCard` carry.
   *
   * **A fourth copied constant, under the standing obligation.** `STARS` in
   * `sky-card.tsx` is the original and this cannot import it, for the same
   * reason the gradient stops and the teal are copied: nothing declared
   * outside this function exists inside it. If the field moves there, it
   * has to move here, and nothing checks that.
   *
   * **Positions are percentages there and offsets from the CENTRE here**,
   * because a `ZStack` centres its children and SwiftUI has no percentage
   * unit — so `8%` of the width becomes `(0.08 - 0.5) * width`, a negative
   * number meaning "left of centre". The width is per family and the height
   * is not: both widgets are about 158pt tall and only the medium one is
   * wide, so a single vertical span serves both and the field stretches
   * horizontally rather than being cropped.
   *
   * Slightly larger and brighter than the card's, deliberately. The card is
   * looked at; a widget is glanced at from arm's length on a busy home
   * screen, and 1.5pt at 0.3 opacity does not survive that.
   *
   * `offset` reserves the view's original centred space rather than moving
   * it out of the layout, which is harmless for decoration sitting behind
   * everything and is why these are siblings of the content rather than
   * wrapped in a stack of their own — a NESTED stack is what emptied the
   * right third of this card for four rounds, and one is not needed here.
   */
  const spanX = wide ? 320 : 148;
  const spanY = 148;
  const starfield = [
    [8, 18, 2.5, 0.55],
    [22, 62, 2, 0.4],
    [35, 12, 3, 0.65],
    [48, 44, 2, 0.35],
    [61, 22, 2.5, 0.5],
    [74, 68, 2, 0.45],
    [83, 30, 3, 0.6],
    [92, 55, 2, 0.35],
    [15, 82, 2, 0.4],
    [68, 86, 2.5, 0.45],
  ].map((st, i) => (
    <Circle
      key={i}
      modifiers={[
        frame({ width: st[2], height: st[2] }),
        /* A Shape takes its fill from `foregroundStyle`; there is no `color`
           prop on it. White at a low opacity rather than a dimmed white
           literal, so the dots sit on the gradient the way the card's do. */
        foregroundStyle('#ffffff'),
        opacity(st[3]),
        offset({ x: (st[0] / 100 - 0.5) * spanX, y: (st[1] / 100 - 0.5) * spanY }),
      ]}
    />
  ));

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
  const headlineSize = empty ? (wide ? 28 : 22) : wide ? 64 : 56;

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
        font({ size: wide ? 23 : 17, weight: 'medium' }),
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
        font({ size: wide ? 21 : 15, weight: 'semibold' }),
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
        font({ size: wide ? 18 : 13, weight: 'medium' }),
        foregroundStyle(teal),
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
        font({ size: wide ? 21 : 14, weight: 'medium' }),
        foregroundStyle(white),
        opacity(0.85),
        lineLimit(1),
        minimumScaleFactor(0.85),
        textAlign,
        ...solo,
      ]}
    >
      {props.booking}
    </Text>
  );

  /**
   * **The dining bar, which is what spends the medium widget's width.**
   *
   * A screenshot settled what it does: the bar renders, and at 0 of 7 booked
   * a `ProgressView` draws nothing but its own track, which on this gradient
   * is a faint line. That is honest — nothing is booked — and it is quieter
   * than it should be.
   *
   * **A `ZStack` holding a `Capsule` behind it would give the track a visible
   * channel, and it was written and then taken back out.** Neither component
   * has ever rendered in this app's widget extension, the extension's JS
   * shell ships inside the BINARY rather than over the air, and a view type
   * the shell cannot build takes the whole layout down — a blank widget,
   * which is far worse than a quiet bar. The rule in AGENTS.md already says
   * to treat an unused `@expo/ui` component as build-shaped risk. Do it in a
   * round of its own, where a blank widget is the only thing that changed and
   * is therefore unambiguous.
   *
   * Tinted white rather than gold deliberately. Gold is load-bearing in this
   * app and marks reward; the trip name is already carrying it here, and a
   * second gold element on the same small surface spends the signal.
   */
  const ratio = props.total === 0 ? 0 : props.booked / props.total;
  const bar = (
    <ProgressView
      value={ratio}
      modifiers={[tint(white), frame({ maxWidth: 1000, height: 10 })]}
    />
  );

  /**
   * **The medium widget is THREE rows, and every one of them spans the card.**
   *
   * The screenshot is what made this fixable. Two faults were visible in it
   * and neither was guessable from the source:
   *
   * 1. **The type was being shrunk, and by a measurable amount.** The card is
   *    338pt across and the numeral's cap height worked out at about 35pt,
   *    which is a 49pt glyph from a 68pt font — `minimumScaleFactor`'s 0.75
   *    floor, almost exactly. Six rows did not fit in roughly 126pt of usable
   *    height, so every round of ENLARGING the fonts had rendered smaller
   *    than the round before it. The sizes in the source were never the sizes
   *    on the screen.
   * 2. **A `Spacer` in a NESTED stack did not spread.** The name and dates
   *    sat at opposite edges correctly, because that `HStack` is a direct
   *    child of the outer `VStack` and inherits its full width. The booking
   *    row was one level further in, inside a `VStack` wrapping it with the
   *    bar — and it hugged its content, leaving the right third of the card
   *    empty. That emptiness is what was reported four times.
   *
   * Hence: every row is a DIRECT child of the outer stack, so every `Spacer`
   * has the full 338pt to divide. Row one is the name and the dates at
   * opposite edges. Row two is the numeral, its unit on a shared baseline,
   * and the booking line pushed to the trailing edge — which is what finally
   * spends the width on something rather than on nothing. Row three is the
   * bar. Three rows at roughly 22 + 77 + 8 sit inside the height with room,
   * which is what lets 64pt actually be 64pt.
   *
   * The dropped row was "0 of 7 booked" sitting directly above "7 still to
   * book": one fact stated twice, costing a row the type needed. The bar
   * carries the proportion and the booking line carries the number.
   */
  if (wide) {
    return (
      /* The gradient moves from the column to the ZStack, because the
         container background belongs to whatever is now the root view.
         An explicit `frame` on it for the reason the bar has one: a ZStack
         sizes to its largest child, and its largest child here is a
         2.5pt circle unless the column is told to fill. 1000 rather than
         Infinity — `.frame(maxWidth:)` clamps to the offered size, and a
         finite number cannot be lost crossing into Swift. */
      <ZStack modifiers={[ground, frame({ maxWidth: 1000, maxHeight: 1000 })]}>
        {starfield}
        <VStack alignment="leading" spacing={2}>
          {props.trip === '' ? null : (
            <HStack spacing={8}>
              {name}
              <Spacer />
              {props.dates === '' ? null : dates}
            </HStack>
          )}
          <Spacer />
          {/* `firstTextBaseline`, so the unit and the booking line sit on the
              numeral's baseline rather than being centred against a 64pt line
              box, which would float them halfway up the digits. */}
          <HStack alignment="firstTextBaseline" spacing={8}>
            {headline}
            {caption}
            <Spacer />
            {props.booking === '' ? null : booking}
          </HStack>
          <Spacer />
          {props.total === 0 ? null : bar}
        </VStack>
      </ZStack>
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
    <ZStack modifiers={[ground, frame({ maxWidth: 1000, maxHeight: 1000 })]}>
      {starfield}
      <VStack alignment="center" spacing={0}>
        {props.trip === '' ? null : name}
        <Spacer />
        {headline}
        {caption}
        <Spacer />
        {props.booking === '' ? (props.dates === '' ? null : dates) : booking}
      </VStack>
    </ZStack>
  );
};

export default createWidget<CountdownProps>('TripCountdown', TripCountdown);
