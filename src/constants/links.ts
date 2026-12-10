/**
 * Where the app points people on the web.
 *
 * One copy of the domain. It was hardcoded in five places across `settings`
 * and `paywall` before the shared itinerary needed a sixth, and a domain
 * spelled out at six call sites is one that moves at five of them.
 *
 * **No imports, deliberately.** `src/constants/theme.ts` pulls in
 * `react-native`, so it cannot be read by anything that has to run outside
 * the app — and `src/lib/trip-share.ts`, which formats the itinerary and is
 * tested headlessly with `tsx`, is exactly that. Same rule as `calendar.ts`
 * and `clock.ts`: keep a pure thing pure and it stays testable.
 *
 * `SITE_DOMAIN` is bare on purpose. The itinerary is plain text that lands in
 * Messages, WhatsApp and Mail, and all three autolink a bare domain with a
 * known TLD — while a visible `https://` is noise in a message somebody is
 * reading for the restaurant names. Anything handed to `Linking.openURL`
 * needs the scheme, so those get the full URLs below.
 */
export const SITE_DOMAIN = 'magicaltracker.com';

export const SITE_URL = `https://${SITE_DOMAIN}`;
export const TERMS_URL = `${SITE_URL}/terms`;
export const PRIVACY_URL = `${SITE_URL}/privacy`;
export const SUPPORT_URL = `${SITE_URL}/support`;
