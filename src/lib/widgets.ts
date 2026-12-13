import type { CountdownEntry } from '@/lib/widget-data';

/**
 * Handing the widget's timeline to iOS.
 *
 * **Everything here fails soft**, the same posture as `notifications.ts` and
 * for a sharper version of the same reason: `expo-widgets` resolves its
 * native module with the NON-optional `requireNativeModule`, so on a binary
 * that does not contain it — Expo Go, and every build up to 9 — importing it
 * **throws**. And `src/widgets/trip-countdown.tsx` calls `createWidget` at
 * module scope, so merely importing that file is enough to throw.
 *
 * Which is why the widget module is reached through a `require` inside a
 * `try` rather than an `import` at the top of this file. A static import here
 * would be hoisted into the app's startup path and would take the whole app
 * down on launch in Expo Go — turning a missing home screen widget into a
 * blank screen, which is the sort of trade that is never worth making for a
 * feature nobody has asked to see yet.
 *
 * `@expo/ui` is pulled in for the first time in this app's history by that
 * same module, and whether IT tolerates a binary without its native code is
 * not documented either. The `try` covers both, so neither has to be answered
 * to ship this safely.
 *
 * The result is cached, failure included: a module that threw once will throw
 * every time, and retrying it on every reconcile would mean a thrown
 * exception on every foreground for the lifetime of the install.
 */

type WidgetHandle = {
  updateTimeline: (entries: CountdownEntry[]) => void;
  reload: () => void;
};

/** `undefined` means not yet tried; `null` means tried and unavailable. */
let handle: WidgetHandle | null | undefined;

function resolveWidget(): WidgetHandle | null {
  if (handle !== undefined) return handle;
  try {
    /**
     * **Verified to actually reach the bundle, which is not obvious here.**
     * Metro treats a `require` inside a `try` as an OPTIONAL dependency, so a
     * path it cannot resolve is left as a literal rather than failing the
     * build — exactly the shape where a typo ships green and the widget
     * simply never registers. This one does resolve: `npx expo export` and a
     * search of the Hermes bundle for a string that exists only inside the
     * compiled layout finds it.
     *
     * **Search the bundle as UTF-16, not ASCII.** The compiled layout is one
     * long string literal, and a single non-ASCII character anywhere in it —
     * an em dash in one of the comments below is enough — makes Hermes store
     * the whole thing as two-byte characters. An ASCII grep then reports the
     * widget missing from a bundle that contains it, which cost a wrong
     * diagnosis once already.
     */
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('@/widgets/trip-countdown') as { default?: WidgetHandle };
    handle = mod.default ?? null;
  } catch {
    handle = null;
  }
  return handle;
}

/**
 * True when there is a widget to talk to at all.
 *
 * Exposed so a caller can skip the work of building a timeline on a build
 * that cannot use one, not so anything can report it to the user. There is
 * nothing for a person to do about it and nothing in Settings says a word:
 * a widget is added from the home screen, so the honest UI for "this build
 * has no widget support" is the widget simply not appearing in the gallery.
 */
export function widgetAvailable(): boolean {
  return resolveWidget() !== null;
}

/**
 * Replace the widget's timeline wholesale.
 *
 * **Reconciliation, never incremental** — the same call as `syncReminders`
 * makes. `updateTimeline` replaces what is pending, so recomputing the whole
 * list is one native call and cannot drift, where tracking which entries
 * changed would be a cache that has to be right about dates, trips, booking
 * rules and a sync that can introduce a trip planned on another phone.
 *
 * Returns whether iOS was actually told, so a caller can avoid claiming a
 * state it does not have.
 */
export function syncWidget(entries: CountdownEntry[]): boolean {
  const widget = resolveWidget();
  if (!widget) return false;
  // An empty timeline is not worth sending: iOS would have nothing to draw
  // and would hold the previous entries anyway, so the call is pure cost.
  if (entries.length === 0) return false;
  try {
    widget.updateTimeline(entries);
    return true;
  } catch {
    return false;
  }
}
