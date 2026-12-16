import { existsSync } from 'node:fs';
import type { ExpoConfig } from 'expo/config';

/**
 * A release build has no Metro server, so src/api/client.ts cannot infer the
 * API host from `hostUri` and falls through to localhost — i.e. the phone
 * itself. That failure is invisible in every dev test and total in the store
 * build, so it is caught here, at build time, instead of shipping.
 */
const RELEASE_PROFILES = ['preview', 'production'];
const isReleaseProfile = RELEASE_PROFILES.includes(process.env.EAS_BUILD_PROFILE ?? '');

if (isReleaseProfile && !process.env.EXPO_PUBLIC_API_URL?.trim()) {
  throw new Error(
    `EXPO_PUBLIC_API_URL must be set for the "${process.env.EAS_BUILD_PROFILE ?? ''}" build profile — ` +
      'without it the app would try to reach the API on the device itself.',
  );
}

if (isReleaseProfile && !process.env.EXPO_PUBLIC_MAPTILER_KEY?.trim()) {
  throw new Error(
    `EXPO_PUBLIC_MAPTILER_KEY must be set for the "${process.env.EAS_BUILD_PROFILE ?? ''}" build profile - ` +
      'release builds must not fall back to the OpenStreetMap public tile server.',
  );
}

if (isReleaseProfile && !process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim()) {
  throw new Error(
    `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID must be set for the "${process.env.EAS_BUILD_PROFILE ?? ''}" build profile.`,
  );
}

/**
 * Android push needs google-services.json for Firebase to initialise on the
 * device; without it expo-notifications cannot mint a token at all, so the
 * server never learns where to send anything.
 *
 * The file is committed (apps/mobile/google-services.json): it is Firebase
 * client configuration that ships inside every APK anyway, not a secret. It
 * is used first; an EAS file variable GOOGLE_SERVICES_JSON is only a
 * fallback. Builds before it was committed had no Firebase config, so
 * phones could never get a push token.
 *
 * Deliberately omitted rather than defaulted when neither exists. Pointing
 * `googleServicesFile` at a path that is not there fails the build outright,
 * which would break the working preview pipeline to fix a feature that is
 * merely absent — push stays silent until the credential is configured, and
 * everything else keeps shipping. See RAILWAY.md for the setup steps.
 */
const googleServicesFile = (() => {
  if (existsSync('./google-services.json')) return './google-services.json';
  const fromEas = process.env.GOOGLE_SERVICES_JSON?.trim();
  return fromEas && existsSync(fromEas) ? fromEas : undefined;
})();

/**
 * The API's public domain — same one apps/api/src/modules/app-links serves
 * the two Universal/App Link verification files from, and the domain a
 * shared provider-profile link's `https://` form points at (see
 * src/sharing/providerShareLink.ts, which derives the same host from
 * EXPO_PUBLIC_API_URL at runtime — deriving it from the same env var here
 * rather than hardcoding it a second time is what keeps the two incapable of
 * drifting apart).
 *
 * The fallback below only matters for a build that somehow reaches this file
 * with the env var unset — every real build profile already fails fast on a
 * missing EXPO_PUBLIC_API_URL a few lines up.
 */
const UNIVERSAL_LINK_HOST = (() => {
  const apiUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (!apiUrl) return 'api.stylistscenter.com';
  try {
    return new URL(apiUrl).host;
  } catch {
    return 'api.stylistscenter.com';
  }
})();

/**
 * The API's Railway subdomain, which was its public domain until it moved to
 * api.stylistscenter.com (Dec 2026). Provider-share and invite links sent
 * before then carry this host, and the API still answers on it, so the app
 * keeps claiming it: otherwise those links would open in the browser instead
 * of the app. Never remove the Railway domain from the `api` service while
 * this is here.
 */
const LEGACY_LINK_HOST = 'api-production-2b23.up.railway.app';
const LINK_HOSTS = [...new Set([UNIVERSAL_LINK_HOST, LEGACY_LINK_HOST])];

/**
 * app.config.ts instead of app.json: the MapLibre config plugin (§5 of the
 * plan) and future EAS build profiles need conditional logic that a static
 * JSON file can't express.
 */
const config: ExpoConfig = {
  name: 'Stylists Center',
  slug: 'style-center',
  runtimeVersion: { policy: 'appVersion' },
  updates: {
    url: 'https://u.expo.dev/8afff97c-d6e3-4ecf-a62d-4ea0d3c98e1f',
  },
  // The EAS account that owns the builds. Stated rather than inferred because
  // the credentials used here own more than one account, and eas-cli refuses
  // to guess which of them to bill. Both this and the project id below must
  // agree with the account being built under, and — the part that is easy to
  // get wrong — they are read again on the build server, which does not see
  // whatever env vars the local CLI was given. Overriding either one for a
  // build therefore means setting it in eas.json's `env`, not just the shell.
  owner: process.env.EAS_PROJECT_OWNER ?? 'liam_jose',
  scheme: 'stylistscenter',
  version: '0.2.1',
  orientation: 'portrait',
  icon: './assets/icon.png',
  // Keep native surfaces (dialogs, inputs and the status/navigation bars) in
  // sync with the in-app appearance setting instead of forcing light mode.
  userInterfaceStyle: 'automatic',
  // No newArchEnabled flag: SDK 57 / RN 0.86 ship the New Architecture only,
  // so the config option was removed rather than defaulted.
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'zw.co.stylistscenter.app',
    // Lets a tapped https://<host>/provider-share/<id> link open this app
    // directly instead of Safari, once apple-app-site-association verifies
    // (see UNIVERSAL_LINK_HOST above and app-links.controller.ts).
    associatedDomains: LINK_HOSTS.map((host) => `applinks:${host}`),
  },
  android: {
    package: 'zw.co.stylistscenter.app',
    // Play requires a monotonically increasing integer that is independent of
    // the user-facing `version`. Bump on every upload; Play rejects a reused
    // value outright, so this cannot be left implicit.
    //
    // Bumping is manual on purpose. eas.json's production profile used to set
    // `autoIncrement: true`, which cannot work here: with
    // `appVersionSource: "local"` EAS increments by writing the value back into
    // the app config, and it refuses to write to a dynamic one — this project
    // has app.config.ts and no app.json, so eas-cli threw "autoIncrement option
    // is not supported when using app.config.js" before the build started.
    // Switching `appVersionSource` to "remote" would let EAS own the number
    // instead, which is the alternative if bumping this by hand ever gets missed.
    versionCode: 4,
    adaptiveIcon: {
      backgroundColor: '#000000',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
    // Keep cached chats, wallet and profile data (react-query's persisted
    // cache in AsyncStorage) out of the user's Google Drive backup. Sign-in
    // tokens are in SecureStore, which Android never backs up anyway.
    allowBackup: false,
    ...(googleServicesFile ? { googleServicesFile } : {}),
    // Live location is scoped to a single trip and terminates on check-in
    // (plan risk R8) — foreground-only, deliberately, so the app never
    // declares Play Store's background-location policy at all.
    permissions: ['ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION'],
    // Added by libraries but never used: photos come from the system picker
    // (no camera), nothing records audio, and nothing draws over other apps.
    // Play review asks for a reason for each of these, and the Data safety
    // form would have to declare them, so they are removed from the manifest.
    blockedPermissions: [
      'android.permission.CAMERA',
      'android.permission.RECORD_AUDIO',
      'android.permission.SYSTEM_ALERT_WINDOW',
    ],
    // App Links counterpart to ios.associatedDomains above — same shared
    // links (a provider profile, a referral invite), verified against
    // assetlinks.json instead of apple-app-site-association. autoVerify is
    // what makes the OS actually check that file rather than just
    // registering the app as one of several apps willing to handle the
    // link (which would show a picker).
    intentFilters: [
      {
        action: 'VIEW',
        autoVerify: true,
        data: LINK_HOSTS.flatMap((host) => [
          { scheme: 'https', host, pathPrefix: '/provider-share' },
          { scheme: 'https', host, pathPrefix: '/invite' },
        ]),
        category: ['BROWSABLE', 'DEFAULT'],
      },
    ],
  },
  web: {
    favicon: './assets/favicon.png',
    bundler: 'metro',
  },
  plugins: [
    'expo-router',
    'expo-updates',
    // R8 shrinking and obfuscation for release builds. Play flagged the 0.2.1
    // bundle's DEX optimisation as below its threshold (obfuscation 1%, fix by
    // Feb 2027). Libraries ship their own keep rules; if a release build
    // crashes on a missing class, add a -keep rule in extraProguardRules
    // rather than turning this off.
    [
      'expo-build-properties',
      {
        android: {
          enableMinifyInReleaseBuilds: true,
          enableShrinkResourcesInReleaseBuilds: true,
        },
      },
    ],
    // Crash and error reporting. The native part ships in the next build;
    // on builds without it the JS side still reports JS errors. Source-map
    // upload is off for now (SENTRY_DISABLE_AUTO_UPLOAD in eas.json), so a
    // build never fails for want of a Sentry token.
    [
      '@sentry/react-native/expo',
      {
        organization: process.env.SENTRY_ORG ?? 'stylistscenter',
        project: process.env.SENTRY_PROJECT ?? 'style-center-mobile',
      },
    ],
    [
      'expo-splash-screen',
      {
        image: './assets/splash-mark.png',
        imageWidth: 280,
        resizeMode: 'contain',
        backgroundColor: '#000000',
        dark: {
          image: './assets/splash-mark.png',
          backgroundColor: '#000000',
        },
      },
    ],
    '@react-native-google-signin/google-signin',
    'expo-secure-store',
    [
      'expo-notifications',
      {
        // Android status-bar icon: white on transparent, the "C" badge from the
        // logo (assets/notification-icon.png). Without it Android shows a grey
        // square. The colour tints the icon and app name in the shade.
        icon: './assets/notification-icon.png',
        color: '#ec3013',
        defaultChannel: 'default',
      },
    ],
    'expo-web-browser',
    // Google Play Billing / StoreKit for the agent subscription (store app only;
    // see src/billing/storeBilling.ts). Native: ships in the next build.
    ['expo-iap', { android: { store: 'play' } }],
    [
      'expo-image-picker',
      {
        photosPermission: 'Allow Stylists Center to choose photos for your profile and shop items.',
        cameraPermission: false,
        microphonePermission: false,
      },
    ],
    [
      'expo-font',
      {
        // Resolved rather than written as './node_modules/...': .npmrc pins
        // node-linker=hoisted, so these live in the workspace root's
        // node_modules, not apps/mobile's, and a relative literal makes
        // `expo prebuild` fail with "Cannot find module".
        fonts: [
          require.resolve('@expo-google-fonts/archivo/400Regular/Archivo_400Regular.ttf'),
          require.resolve('@expo-google-fonts/archivo/600SemiBold/Archivo_600SemiBold.ttf'),
          require.resolve('@expo-google-fonts/archivo/800ExtraBold/Archivo_800ExtraBold.ttf'),
        ],
      },
    ],
    // MapLibre is native code (§5 of the plan) — this is what requires a
    // dev-client build instead of Expo Go from day one.
    '@maplibre/maplibre-react-native',
  ],
  extra: {
    router: {},
    eas: {
      // @liam_jose/style-center — the account the shipped builds are actually
      // made from, and the one holding the keystore they are signed with.
      projectId: process.env.EXPO_PUBLIC_EAS_PROJECT_ID ?? '8afff97c-d6e3-4ecf-a62d-4ea0d3c98e1f',
    },
  },
  experiments: {
    typedRoutes: true,
  },
};

export default config;
