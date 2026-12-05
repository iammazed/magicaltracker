import { isValidTime } from '@/lib/clock';

/**
 * Which meal a reservation time falls in, and whether the characters are out
 * for it.
 *
 * **Character dining is not an all-day fact and the app was printing it as
 * one.** Every screen showed one "Character dining" badge whenever either
 * flag was set, so 'Ohana read as a character meal at 7pm — it is a character
 * BREAKFAST, and by dinner the characters have gone. The catalog has carried
 * the two flags since the first import; nothing read them separately.
 *
 * Pure, and in `lib/` for `calendar.ts`'s reason: `trip-share.ts` formats an
 * itinerary outside React and must not pull React Native in to decide whether
 * a pill belongs on a row.
 */

export type Meal = 'breakfast' | 'lunch' | 'dinner';

/**
 * The windows, as wall-clock strings so they compare the way a stored
 * `reservation_time` does — zero-padded 24-hour times sort lexicographically,
 * so nothing here parses an hour.
 *
 * The boundaries are drawn where a character MEAL turns over rather than where
 * a restaurant changes menu. Disney's character breakfasts finish late morning
 * and the dinners start late afternoon, so 11:00 and 16:00 are the two edges
 * either side of which the answer is definitely no — which is what this is
 * being asked.
 */
const LUNCH_FROM = '11:00';
const DINNER_FROM = '16:00';

/** Null for a meal with no time on it yet, which is most of them. */
export function mealAt(time: string | null | undefined): Meal | null {
  if (!isValidTime(time)) return null;
  if (time < LUNCH_FROM) return 'breakfast';
  if (time < DINNER_FROM) return 'lunch';
  return 'dinner';
}

/** Only the two columns the catalog actually has. Deliberately structural
 *  rather than taking a whole `CatalogVenue`, so `trip-share.ts` and the
 *  passport can pass whatever row they are holding. */
export type CharacterFlags = {
  is_character_breakfast_dining: boolean;
  is_character_dinner_dining: boolean;
};

/** Is this a character-dining venue at all, at any meal. */
export function hasCharacterDining(v: CharacterFlags): boolean {
  return v.is_character_breakfast_dining || v.is_character_dinner_dining;
}

/**
 * Are the characters out at `meal`?
 *
 * `null` means no time has been chosen, so the honest answer is "at some meal,
 * yes" — the badge shows and says which meals rather than claiming one.
 *
 * **Lunch is inferred, because the catalog has no lunch column.** There are
 * only `is_character_breakfast_dining` and `is_character_dinner_dining`, and
 * adding a third would mean reading thirteen pages on disneyworld.com and
 * typing the answers, which is the catalog's own rule and not something to
 * guess at. Until that happens, the two flags still settle lunch at both
 * edges: a breakfast-only venue has demonstrably finished by noon, and a
 * dinner-only one has demonstrably not started. Characters at both bookends
 * is the only evidence in the catalog that they are there in between, so that
 * is the case this answers yes to.
 *
 * It errs toward showing rather than hiding on purpose. A pill that appears
 * when it should not is something a user can check; one that vanishes is a
 * character meal they never find out about.
 */
export function characterDiningAt(v: CharacterFlags, meal: Meal | null): boolean {
  if (!hasCharacterDining(v)) return false;
  if (!meal) return true;
  if (meal === 'breakfast') return v.is_character_breakfast_dining;
  if (meal === 'dinner') return v.is_character_dinner_dining;
  return v.is_character_breakfast_dining && v.is_character_dinner_dining;
}

/**
 * The detail screen's badge: "Character breakfast and dinner".
 *
 * Spelled out, because this is the one screen with room for it and the one
 * place somebody goes to find out. Null when it is not a character venue, so
 * the caller renders nothing rather than an empty badge.
 */
export function characterLabel(v: CharacterFlags): string | null {
  const breakfast = v.is_character_breakfast_dining;
  const dinner = v.is_character_dinner_dining;
  if (breakfast && dinner) return 'Character breakfast and dinner';
  if (breakfast) return 'Character breakfast';
  if (dinner) return 'Character dinner';
  return null;
}

/**
 * The list row's badge: `CHARACTERS`, `CHARACTERS AM`, `CHARACTERS PM`.
 *
 * A row's title line holds the name, a SIGNATURE badge and this one on one
 * line, with the name the only thing allowed to shrink — so
 * "CHARACTER BREAKFAST" at 9pt would eat about 120pt of a long restaurant
 * name. `AM` and `PM` are exact for the two meals the catalog knows about and
 * cost four points. The spelled-out version goes in the accessibility label,
 * where there is no width to run out of.
 */
export function characterShort(v: CharacterFlags): string | null {
  const breakfast = v.is_character_breakfast_dining;
  const dinner = v.is_character_dinner_dining;
  if (breakfast && dinner) return 'CHARACTERS';
  if (breakfast) return 'CHARACTERS AM';
  if (dinner) return 'CHARACTERS PM';
  return null;
}
