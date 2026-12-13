const { withEntitlementsPlist } = require('expo/config-plugins');

/**
 * Removes the `aps-environment` entitlement that `expo-widgets` adds whether
 * or not the app asked for it.
 *
 * **This works around an upstream bug in `expo-widgets@57.0.28`, and it is
 * narrow on purpose.** `plugin/build/ios/withIosWidgets.js` puts
 * `withPushNotifications` in its plugin list unconditionally, and that
 * plugin's body does:
 *
 *     mod.modResults['aps-environment'] = 'development';
 *
 * without ever consulting the `enablePushNotifications` prop it is handed —
 * the prop is used only to set an Info.plist key further down. So merely
 * having a widget makes the app declare Apple Push capability.
 *
 * MagicalTracker sends no push of any kind. Reminders are local
 * notifications scheduled on the device from data already on the device, and
 * `enableBackgroundRemoteNotifications` is off; see Reminders in AGENTS.md
 * for why that is a privacy posture rather than a shortcut. A local
 * notification needs no APNs entitlement, so nothing here loses a feature.
 *
 * ## Why the entitlement is worth removing rather than ignoring
 *
 * It is the same shape as `expo-image-picker` asking for `RECORD_AUDIO` on
 * Android, which `android.blockedPermissions` strips for the same reason: an
 * app should not claim a capability it never exercises. Two concrete
 * consequences beyond the principle:
 *
 * 1. **EAS syncs capabilities from the entitlements**, so leaving it in would
 *    have EAS enable Push Notifications on the Apple App ID by itself — a
 *    change to the App ID, made silently, for a feature that does not exist.
 * 2. **`development` is the wrong value in a store build**, which wants
 *    `production`. Nobody has seen it fail yet because no build has been cut
 *    since the widget was added, and a signing surprise on a first App Store
 *    submission is an expensive way to find out.
 *
 * ## Two things that will not work, so do not try them first
 *
 * - **There is no `blockedEntitlements`.** The Android permission escape
 *   hatch has no iOS counterpart.
 * - **`ios.entitlements` in `app.json` cannot override it.** That object is
 *   the BASE the entitlement mods receive and mutate, not the last word, so a
 *   plugin that writes the key still wins.
 *
 * Which leaves running afterwards and deleting it. **Order is the whole
 * mechanism, and it runs BACKWARDS from what you would guess**: a plugin
 * EARLIER in the `plugins` array has its entitlements mod applied LATER, so
 * this one is listed FIRST in order to run last.
 *
 * That is measured, not assumed. Listed after `expo-widgets` — the obvious
 * place — the entitlement came back, and the giveaway was that
 * `aps-environment` had moved to the END of the entitlements object: deleted,
 * then written straight back. Listed first, it is gone. So the failure mode
 * of getting this wrong is silent and looks exactly like the plugin not
 * working, with no error anywhere.
 *
 * If another plugin is ever added that also writes entitlements, re-check
 * this rather than reasoning about it.
 *
 * Checked with `npx expo config --type introspect`, which is also how to
 * check it again: the app's `entitlements` should carry
 * `com.apple.security.application-groups` and
 * `com.apple.developer.applesignin` and no `aps-environment`. The widget
 * target's own entitlements are generated separately and only ever held the
 * app group, so they are untouched by this.
 *
 * **Delete this file when `expo-widgets` gates its own plugin.** Watch for it
 * on an SDK bump: a later version that respects `enablePushNotifications`
 * makes this a no-op, and a no-op plugin is one more fingerprint source and
 * one more thing to explain.
 */
const withNoApsEnvironment = (config) =>
  withEntitlementsPlist(config, (mod) => {
    delete mod.modResults['aps-environment'];
    return mod;
  });

module.exports = withNoApsEnvironment;
