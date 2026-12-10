import { z } from 'zod';
import { payChannelSchema } from '@sc/shared';

/**
 * Boot-time environment validation. Fails fast with a clear error instead of
 * the app starting and failing mysteriously later (a missing JWT secret
 * surfacing as a cryptic 500 on the first login attempt, say).
 *
 * Firebase owns end-user credentials. These values initialise the Admin SDK
 * used to verify short-lived ID tokens before an app session is issued.
 */

/** OSRM's public demo server: fine for development, never for production. */
export const PUBLIC_OSRM_DEMO_URL = 'https://router.project-osrm.org';
export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    /**
     * Reverse proxies between the internet and this server: 1 on Railway (its
     * edge proxy). 0 when the API is exposed directly, so X-Forwarded-For is
     * ignored and can't be spoofed to dodge rate limits.
     */
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(1),

    DATABASE_URL: z.url(),
    REDIS_URL: z.url(),

    // Where uploads live. Postgres stores origin-relative /uploads/<name> URLs
    // either way; UploadsController serves them from the chosen backend.
    //  - local: files under UPLOAD_DIR (needs a persistent volume in prod).
    //  - s3:    a private S3-compatible bucket — Cloudflare R2, AWS S3, or a
    //           Railway bucket — downloaded via short-lived presigned links.
    STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
    UPLOAD_DIR: z.string().min(1).default('uploads'),
    /** R2: https://<account id>.r2.cloudflarestorage.com. Leave unset for AWS S3. */
    S3_ENDPOINT: z.url().optional(),
    /** R2 always uses "auto"; AWS needs the bucket's real region. */
    S3_REGION: z.string().min(1).default('auto'),
    S3_BUCKET: z.string().min(1).optional(),
    S3_ACCESS_KEY_ID: z.string().min(1).optional(),
    S3_SECRET_ACCESS_KEY: z.string().min(1).optional(),

    JWT_ACCESS_SECRET: z.string().min(32),
    JWT_REFRESH_PEPPER: z.string().min(32),

    // Deliberately separate secrets from the user-facing JWT above: an admin
    // token must never be verifiable (or forgeable) against the client/
    // provider token space, and vice versa.
    ADMIN_JWT_ACCESS_SECRET: z.string().min(32),
    ADMIN_JWT_REFRESH_PEPPER: z.string().min(32),
    // The one browser origin allowed to send credentialed (cookie-bearing)
    // requests to /v1/admin/* — CORS is tightened to just this origin rather
    // than the mobile app's app.enableCors() default, since only a browser
    // client needs the admin refresh cookie at all.
    ADMIN_WEB_ORIGIN: z.url().default('http://localhost:5173'),
    // First admin account, created on boot only while no enabled admin exists
    // (an empty or fully locked-out database). Ignored otherwise, so it never
    // overwrites a password changed later. See RAILWAY.md → "Admin access".
    /**
     * When true, admins without authenticator-app 2FA can only reach their
     * account page until they enrol. Off by default so turning it on is a
     * deliberate step once every admin knows it's coming.
     */
    ADMIN_MFA_REQUIRED: z.stringbool().default(false),
    ADMIN_BOOTSTRAP_EMAIL: z.email().optional(),
    ADMIN_BOOTSTRAP_PASSWORD: z.string().min(12).optional(),

    FIREBASE_PROJECT_ID: z.string().min(2).optional(),
    FIREBASE_CLIENT_EMAIL: z.email().optional(),
    FIREBASE_PRIVATE_KEY: z.string().min(20).optional(),

    // Which collection gateway is live. Credentials stay optional in
    // development so the fake adapter keeps local and integration tests free;
    // production requires the set belonging to whichever gateway is selected.
    PAYMENT_PROVIDER: z.enum(['fake', 'paynow', 'pesepay']).default('fake'),
    /**
     * Comma-separated allow-list of the channels to offer, e.g.
     * "ecocash,onemoney,card". Narrows what the live gateway supports to what
     * the merchant account actually has switched on, so a method Paynow has
     * not activated can be hidden without an app release. Unset offers every
     * channel the gateway supports.
     */
    PAYMENT_CHANNELS: z
      .string()
      .optional()
      .transform((value) =>
        value
          ?.split(',')
          .map((item) => item.trim())
          .filter(Boolean),
      )
      .pipe(z.array(payChannelSchema).min(1).optional()),
    PAYNOW_INTEGRATION_ID: z.string().min(1).optional(),
    PAYNOW_INTEGRATION_KEY: z.string().min(20).optional(),
    PAYNOW_RETURN_URL: z.url().optional(),
    PAYNOW_RESULT_URL: z.url().optional(),
    // Bookings push an EcoCash prompt straight to the client's phone (Paynow's
    // Express Checkout / "mobile transaction" API) instead of opening a
    // browser. That endpoint requires authemail — in test mode it must match
    // one of the merchant account's own login emails, not the customer's.
    PAYNOW_AUTH_EMAIL: z.email().optional(),

    // Pesepay. Unlike Paynow it signs nothing: every request and response body
    // is AES-256-CBC encrypted under PESEPAY_ENCRYPTION_KEY, whose first 16
    // bytes double as the IV — hence the exact 32-character length, which is
    // both what AES-256 needs and what Pesepay issues.
    PESEPAY_INTEGRATION_KEY: z.string().min(1).optional(),
    PESEPAY_ENCRYPTION_KEY: z.string().length(32).optional(),
    PESEPAY_RETURN_URL: z.url().optional(),
    PESEPAY_RESULT_URL: z.url().optional(),
    /** Point the adapter at api.test.sandbox.pesepay.com, where the test cards and numbers move no real money. */
    PESEPAY_SANDBOX: z.stringbool().default(false),
    /** The currency Pesepay transacts in. Must match how this app stores money (integer USD cents). */
    PESEPAY_CURRENCY_CODE: z.string().min(3).default('USD'),
    /** Payment method for the in-app phone prompt. PZW211 is EcoCash USD; PZW201 EcoCash ZWL, PZW212 Innbucks. */
    PESEPAY_MOBILE_METHOD_CODE: z.string().min(1).default('PZW211'),

    COIN_USD_CENTS: z.coerce.number().int().positive().default(20),
    /** Referral commission paid after a referred user's first completed booking. */
    REFERRAL_REWARD_COINS: z.coerce.number().int().positive().optional(),
    CASH_OUT_MIN_USD_CENTS: z.coerce.number().int().positive().default(500),

    // Expo's push service accepts unauthenticated sends, so this is optional
    // and everything works without it. Setting it (expo.dev → account settings
    // → Access Tokens) means only this server can push to the project's
    // devices — worth doing in production, where a leaked push token would
    // otherwise let anyone send notifications to your users.
    EXPO_ACCESS_TOKEN: z.string().min(1).optional(),
    /** Sentry project DSN for error and performance reporting; unset turns it off (src/instrument.ts). */
    SENTRY_DSN: z.string().optional(),
    /**
     * Google Play Billing (agent subscription). The service account JSON of a
     * Google Cloud account linked in Play Console with permission to view and
     * manage orders and subscriptions. Unset: store purchases are refused.
     */
    GOOGLE_PLAY_SERVICE_ACCOUNT_JSON: z.string().optional(),
    /** Defaults to the app's package, zw.co.stylistscenter.app. */
    GOOGLE_PLAY_PACKAGE_NAME: z.string().optional(),
    /** Shared secret in the Pub/Sub push URL (?token=) for Play's real-time notifications. */
    GOOGLE_PLAY_RTDN_TOKEN: z.string().optional(),
    /** App Store Server API key (In-App Purchase key from App Store Connect). Unset: iOS purchases are refused. */
    APPLE_IAP_ISSUER_ID: z.string().optional(),
    APPLE_IAP_KEY_ID: z.string().optional(),
    /** The .p8 key contents; literal \n sequences are accepted. */
    APPLE_IAP_PRIVATE_KEY: z.string().optional(),
    /** Defaults to the app's bundle id, zw.co.stylistscenter.app. */
    APPLE_BUNDLE_ID: z.string().optional(),
    // Where Expo's push API lives. A variable rather than a constant purely so
    // tests can point it at a local stub instead of the internet.
    EXPO_PUSH_API_URL: z.url().default('https://exp.host/--/api/v2/push/send'),

    // Road routing. The default is OSRM's free public demo server, for
    // development only: it receives every request's coordinates and its usage
    // policy forbids production use. Production runs our own server
    // (infra/docker/osrm, the Railway `osrm` service), reached privately.
    OSRM_BASE_URL: z.url().default(PUBLIC_OSRM_DEMO_URL),

    // Public support address shown on /delete-account, so people who can no
    // longer sign in can still ask for deletion (Google Play requires a way to
    // request it without the app). Unset: the page points to the app's Help page.
    SUPPORT_EMAIL: z.email().optional(),

    // Universal Links (iOS) / App Links (Android) for shared provider-profile
    // links — see app-links.controller.ts. Neither ID below is a secret in
    // the access-granting sense (both end up published, unauthenticated, in
    // the .well-known files the OS itself fetches) — they're env vars anyway
    // because that's this codebase's one convention for "external config the
    // server needs at boot," not because they need to be hidden.
    /** Apple Developer → Membership → Team ID. */
    APPLE_TEAM_ID: z.string().min(1).optional(),
    /**
     * SHA-256 signing-certificate fingerprints for assetlinks.json,
     * comma-separated: the EAS upload key and, once the app is on Google
     * Play, Play's app signing keys (Play Console → Protected with Play → App
     * signing). RAILWAY.md "Android signing keys" lists the current values.
     */
    ANDROID_SHA256_CERT_FINGERPRINT: z.string().min(1).optional(),
    /** Where /provider-share/:id redirects an iOS visitor who doesn't have the app installed. Unset until the app has an App Store listing. */
    IOS_APP_STORE_URL: z.url().optional(),
    /** Where /provider-share/:id redirects an Android visitor who doesn't have the app installed. */
    ANDROID_PLAY_STORE_URL: z
      .url()
      .default('https://play.google.com/store/apps/details?id=zw.co.stylistscenter.app'),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production') {
      for (const key of ['FIREBASE_PROJECT_ID'] as const) {
        if (!env[key]) {
          ctx.addIssue({
            code: 'custom',
            path: [key],
            message: `${key} is required in production for Firebase authentication.`,
          });
        }
      }
      // Client locations must not go to a third party with no agreement.
      if (new URL(env.OSRM_BASE_URL).hostname === new URL(PUBLIC_OSRM_DEMO_URL).hostname) {
        ctx.addIssue({
          code: 'custom',
          path: ['OSRM_BASE_URL'],
          message:
            'OSRM_BASE_URL must point at our own routing server in production, not the public demo.',
        });
      }
      if (env.PAYMENT_PROVIDER === 'fake') {
        ctx.addIssue({
          code: 'custom',
          path: ['PAYMENT_PROVIDER'],
          message: 'PAYMENT_PROVIDER must be paynow or pesepay in production.',
        });
      }
      // Only the selected gateway's credentials are demanded — requiring both
      // would make it impossible to deploy with an account for just one.
      const gatewayKeys =
        env.PAYMENT_PROVIDER === 'pesepay'
          ? ([
              'PESEPAY_INTEGRATION_KEY',
              'PESEPAY_ENCRYPTION_KEY',
              'PESEPAY_RETURN_URL',
              'PESEPAY_RESULT_URL',
            ] as const)
          : ([
              'PAYNOW_INTEGRATION_ID',
              'PAYNOW_INTEGRATION_KEY',
              'PAYNOW_RETURN_URL',
              'PAYNOW_RESULT_URL',
              'PAYNOW_AUTH_EMAIL',
            ] as const);
      for (const key of gatewayKeys) {
        if (!env[key]) {
          ctx.addIssue({
            code: 'custom',
            path: [key],
            message: `${key} is required in production for ${env.PAYMENT_PROVIDER}.`,
          });
        }
      }
    }
    if (env.STORAGE_DRIVER === 's3') {
      for (const key of ['S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY'] as const) {
        if (!env[key]) {
          ctx.addIssue({
            code: 'custom',
            path: [key],
            message: `${key} is required when STORAGE_DRIVER=s3.`,
          });
        }
      }
    }
    if (Boolean(env.ADMIN_BOOTSTRAP_EMAIL) !== Boolean(env.ADMIN_BOOTSTRAP_PASSWORD)) {
      ctx.addIssue({
        code: 'custom',
        path: [env.ADMIN_BOOTSTRAP_EMAIL ? 'ADMIN_BOOTSTRAP_PASSWORD' : 'ADMIN_BOOTSTRAP_EMAIL'],
        message: 'ADMIN_BOOTSTRAP_EMAIL and ADMIN_BOOTSTRAP_PASSWORD must be set together.',
      });
    }
    if (Boolean(env.FIREBASE_CLIENT_EMAIL) !== Boolean(env.FIREBASE_PRIVATE_KEY)) {
      ctx.addIssue({
        code: 'custom',
        path: [env.FIREBASE_CLIENT_EMAIL ? 'FIREBASE_PRIVATE_KEY' : 'FIREBASE_CLIENT_EMAIL'],
        message:
          'FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY must either both be set or both be omitted.',
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

/** Passed to @nestjs/config's `ConfigModule.forRoot({ validate })`. */
export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  return result.data;
}
