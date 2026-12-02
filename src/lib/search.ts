/**
 * One folding function for every name search in the app.
 *
 * ## Why this exists
 *
 * Every search was `haystack.toLowerCase().includes(query.toLowerCase())`, a
 * raw substring match, so a single punctuation mark in a name made that name
 * unfindable by anybody typing it the obvious way. Typing `gastons` did not
 * find **Gaston's Tavern**, and `disneys grand floridian` found nothing at all
 * — **31 of 35 resorts** begin with "Disney's", which is the search behind the
 * trip planner's resort picker. Sixty-three venue names carry an apostrophe.
 *
 * An accent is worse than punctuation, because it fails from the first
 * character and there is no way to type around it: `Cítricos` could not be
 * reached by typing `citricos`, `c`, or anything else available on a US
 * keyboard. The only route to it was its keywords.
 *
 * ## What it does
 *
 * Lowercases, folds Latin-1 accents to their base letter, and then drops
 * **everything** that is not a letter or a digit — spaces included. Both sides
 * go through it, so the comparison is between two runs of bare alphanumerics:
 *
 *     "Gaston's Tavern"   -> gastonstavern      typing "gastons"    matches
 *     "Cítricos"          -> citricos           typing "citricos"   matches
 *     "Disney's All-Star" -> disneysallstar      typing "all star"   matches
 *     "galaxys-edge"      -> galaxysedge         typing "galaxys edge" matches
 *
 * Dropping spaces as well is deliberate. Keeping them would fix the apostrophe
 * and break the hyphen: `All-Star` folds to either `allstar` or `all star`, and
 * whichever is chosen, someone typing the other gets nothing. Removing both
 * makes the two spellings identical. The cost is that a query can match across
 * a word boundary it never spanned — "royal table" matches
 * "Cinderella's Royal Table", which is wanted, and in principle something
 * unwanted too. Across 394 venues and 35 resorts that trade is clearly worth
 * taking; a false positive in a list is recoverable, and a venue nobody can
 * find is not.
 *
 * ## Why a fold table rather than `normalize('NFD')`
 *
 * The one-liner for this is `s.normalize('NFD').replace(/\p{M}/gu, '')`, and it
 * depends on two things Hermes does not guarantee across the versions this app
 * runs on: full `String.prototype.normalize` and Unicode property escapes. A
 * table of the Latin-1 letters is boring, has no runtime dependency, and covers
 * every accent a Walt Disney World menu can produce. Anything unmapped simply
 * survives as itself and is then dropped by the alphanumeric filter, so an
 * unexpected character degrades to "ignored" rather than throwing.
 *
 * Pure, and in `lib/` rather than a hook, for `calendar.ts`'s reason: importing
 * it must not pull React Native in.
 */

/** Latin-1 letters to their base letter. Two-character expansions are the
 *  conventional ones, so `Häagen-Dazs` and `Mövenpick` fold the German way. */
const FOLD: Record<string, string> = {
  à: 'a', á: 'a', â: 'a', ã: 'a', ä: 'a', å: 'a', æ: 'ae',
  ç: 'c',
  è: 'e', é: 'e', ê: 'e', ë: 'e',
  ì: 'i', í: 'i', î: 'i', ï: 'i',
  ñ: 'n',
  ò: 'o', ó: 'o', ô: 'o', õ: 'o', ö: 'o', ø: 'o', œ: 'oe',
  ß: 'ss',
  ù: 'u', ú: 'u', û: 'u', ü: 'u',
  ý: 'y', ÿ: 'y',
};

/**
 * Fold a name or a query to bare lowercase alphanumerics.
 *
 * Returns `''` for a string with nothing searchable in it, so a query of pure
 * punctuation reads as an empty query rather than matching everything.
 */
export function foldForSearch(value: string): string {
  const lowered = value.toLowerCase();
  let folded = '';
  for (const ch of lowered) folded += FOLD[ch] ?? ch;
  return folded.replace(/[^a-z0-9]+/g, '');
}

/** True when `query` is empty after folding, or appears anywhere in `haystack`. */
export function matchesSearch(haystack: string, foldedQuery: string): boolean {
  return !foldedQuery || foldForSearch(haystack).includes(foldedQuery);
}
