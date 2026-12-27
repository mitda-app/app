import auth from '@convex-dev/auth/convex.config';
import authApple from '@convex-dev/auth/components/apple/convex.config';
import authEmail from '@convex-dev/auth/components/email/convex.config';
import authGoogle from '@convex-dev/auth/components/google/convex.config';
import { defineApp } from 'convex/server';
import { v } from 'convex/values';

// Auth: email magic link (Resend), Apple, Google. Setup steps: docs/tech/AUTH.md.
const app = defineApp({
  env: {
    SITE_URL: v.string(), // public web origin, e.g. https://mitda.de (dev: http://localhost:8081)
    RESEND_API_KEY: v.string(),
    AUTH_EMAIL_FROM: v.optional(v.string()),
    AUTH_APPLE_CLIENT_ID: v.string(),
    AUTH_APPLE_TEAM_ID: v.string(),
    AUTH_APPLE_KEY_ID: v.string(),
    AUTH_APPLE_PRIVATE_KEY: v.string(),
    AUTH_GOOGLE_CLIENT_ID: v.string(),
    AUTH_GOOGLE_CLIENT_SECRET: v.string(),
    IP_HASH_SALT: v.string(), // random secret; rate-limit keys never store raw IPs
    TRANSIT_URL: v.optional(v.string()), // MOTIS route planner, e.g. http://motis:8080 (docs/tech/TRANSIT.md)
    APNS_KEY_ID: v.optional(v.string()), // iOS pushes and Live Activity updates (convex/apns.ts, convex/pushNative.ts)
    APNS_TEAM_ID: v.optional(v.string()),
    APNS_KEY_P8: v.optional(v.string()),
    APNS_BUNDLE_ID: v.optional(v.string()),
    APNS_PRODUCTION: v.optional(v.string()),
    FCM_SERVICE_ACCOUNT: v.optional(v.string()), // service-account key JSON of the app's Firebase project: Android pushes (convex/pushNative.ts)
    // Device attestation (convex/attest.ts, docs/tech/SECURITY.md); unset = that platform stays unattested.
    ATTEST_IOS_APP_ID: v.optional(v.string()), // TEAMID.bundleId, e.g. ABCDE12345.de.mitda.app
    PLAY_INTEGRITY_SERVICE_ACCOUNT: v.optional(v.string()), // service-account key JSON of the Play-linked Cloud project
    PLAY_CLOUD_PROJECT_NUMBER: v.optional(v.string()), // that Cloud project's number (not its id)
    ANDROID_PACKAGE: v.optional(v.string()), // default de.mitda.app
    ANTHROPIC_API_KEY: v.optional(v.string()), // Claude: reads source pages without structured data, translates, drafts (docs/tech/FINDS.md)
    AI_BATCH: v.optional(v.string()), // 'off' = no Message Batches, every ask directly (docs/tech/AI.md "Batches")
    GEMINI_API_KEY: v.optional(v.string()), // Google AI Studio: place vectors only (convex/embed.ts)
    MAPS_URL: v.optional(v.string()), // our Google Maps browser service, e.g. http://maps:8080 (docs/tech/FINDS.md "Google Maps")
    INSTAGRAM_TOKEN: v.optional(v.string()), // Meta app system-user token: reads venues' public posts (docs/tech/FINDS.md "Instagram")
    INSTAGRAM_USER_ID: v.optional(v.string()), // our own Instagram account's id, the one the token belongs to
    ATTEST_ENFORCE: v.optional(v.string()), // '1' = deal claims from the app need an attested device
    // Mail replies into conversations (docs/tech/ADMIN.md "Setup after deploy"); unset = mails say "answer in the app".
    RESEND_WEBHOOK_SECRET: v.optional(v.string()), // whsec_… of the Resend webhook for email.received
    REPLY_DOMAIN: v.optional(v.string()), // receiving domain, e.g. reply.mitda.de
    OUTREACH_FROM: v.optional(v.string()), // e.g. Felix von mitda <felix@hey.mitda.de>: sender of Akquise's mails
    SENTRY_DSN: v.optional(v.string()), // our GlitchTip project: the backend's own errors (docs/tech/ERRORS.md "The backend")
    CONVEX_LOG_KEY: v.optional(v.string()), // the backend's admin key, only to read its function log
    DASHBOARD_URL: v.optional(v.string()), // the database dashboard's address, no slash at the end; default https://dashboard.serve.mitda.de (convex/database.ts)
    FEES_ANNOUNCED_AT: v.optional(v.string()), // ms since epoch: venues accepted after it are no founding partners (docs/PRODUCT.md §12.1); unset = not announced
  },
});

app.use(auth);
app.use(authEmail);
app.use(authApple, {
  httpPrefix: '/oauth/apple',
  env: {
    CLIENT_ID: app.env.AUTH_APPLE_CLIENT_ID,
    TEAM_ID: app.env.AUTH_APPLE_TEAM_ID,
    KEY_ID: app.env.AUTH_APPLE_KEY_ID,
    PRIVATE_KEY: app.env.AUTH_APPLE_PRIVATE_KEY,
  },
});
app.use(authGoogle, {
  httpPrefix: '/oauth/google',
  env: { CLIENT_ID: app.env.AUTH_GOOGLE_CLIENT_ID, CLIENT_SECRET: app.env.AUTH_GOOGLE_CLIENT_SECRET },
});

export default app;
