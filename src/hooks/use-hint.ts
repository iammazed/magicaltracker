import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';

import { getSetting, setSetting } from '@/lib/local-db';

/**
 * A one-off card that the user can send away for good.
 *
 * Stored rather than inferred, for `use-onboarding`'s reason: "has the thing
 * this card points at been done?" looks like the same question and is not.
 * The widget hint is the case in point — the app genuinely cannot see whether
 * a widget has been added to the home screen, so there is no state to read
 * and the dismissal is the only record that exists.
 *
 * Keyed rather than one hook per hint, because the second one costs a string
 * instead of a file. The keys are a union so a typo is a compile error: these
 * values are written into `app_settings`, where a misspelling would silently
 * dismiss nothing forever.
 */
export type HintKey = 'widget';

const PREFIX = 'hint_dismissed_';

export function useHint(key: HintKey) {
  const db = useSQLiteContext();
  const [dismissed, setDismissed] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const value = await getSetting(db, PREFIX + key);
      if (!cancelled) setDismissed(value === '1');
    })();
    return () => {
      cancelled = true;
    };
  }, [db, key]);

  /**
   * Optimistic. The write is a single-row upsert and the card is decorative,
   * so waiting on SQLite before it disappears would make a dismissal feel
   * like it had not registered. A failed write costs the card coming back
   * next launch, which is the harmless direction.
   */
  const dismiss = useCallback(() => {
    setDismissed(true);
    void setSetting(db, PREFIX + key, '1');
  }, [db, key]);

  const restore = useCallback(() => {
    setDismissed(false);
    void setSetting(db, PREFIX + key, '0');
  }, [db, key]);

  // `null` means "not read yet" and must never be treated as "not dismissed",
  // or a dismissed card flashes back onto the screen for a frame on every
  // single launch. Callers test `dismissed === false`.
  return { dismissed, loading: dismissed === null, dismiss, restore };
}
