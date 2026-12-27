// App env vars declared in convex.config.ts. shortcut: read from process.env because codegen against the
// self-hosted backend leaves them out of the typed `env`; switch to `env` from _generated/server once it includes them.
const read = (name: string) => process.env[name] ?? '';

export const env = {
  SITE_URL: read('SITE_URL') || 'http://localhost:8081',
  CONVEX_SITE_URL: read('CONVEX_SITE_URL'), // system var: where HTTP actions are served
  RESEND_API_KEY: read('RESEND_API_KEY'),
  AUTH_EMAIL_FROM: read('AUTH_EMAIL_FROM') || 'mitda <hallo@mitda.de>',
  IP_HASH_SALT: read('IP_HASH_SALT'),
  AUTH_GOOGLE_CLIENT_ID: read('AUTH_GOOGLE_CLIENT_ID'), // the web client: also the audience of the Android sheet's ID tokens (auth.ts)
  TRANSIT_URL: read('TRANSIT_URL'), // self-hosted MOTIS (docs/tech/TRANSIT.md); empty = transit lines hidden
  // APNs: iOS Live Activity pushes (docs/tech/TRANSIT.md) and the app's pushes to iOS devices (pushNative.ts); any missing = neither.
  APNS_KEY_ID: read('APNS_KEY_ID'),
  APNS_TEAM_ID: read('APNS_TEAM_ID'),
  APNS_KEY_P8: read('APNS_KEY_P8'), // PEM text of the .p8 key
  APNS_BUNDLE_ID: read('APNS_BUNDLE_ID'),
  APNS_PRODUCTION: read('APNS_PRODUCTION'), // '1' = api.push.apple.com, else the sandbox (dev builds)
  // The app's pushes to Android devices that registered their FCM token (convex/pushNative.ts); empty = those are not sent.
  FCM_SERVICE_ACCOUNT: read('FCM_SERVICE_ACCOUNT'), // service-account key JSON of the app's Firebase project
  // Device attestation (convex/attest.ts); empty = that platform's devices stay unattested.
  ATTEST_IOS_APP_ID: read('ATTEST_IOS_APP_ID'), // TEAMID.bundleId
  PLAY_INTEGRITY_SERVICE_ACCOUNT: read('PLAY_INTEGRITY_SERVICE_ACCOUNT'), // service-account key JSON
  PLAY_CLOUD_PROJECT_NUMBER: read('PLAY_CLOUD_PROJECT_NUMBER'),
  ANDROID_PACKAGE: read('ANDROID_PACKAGE') || 'de.mitda.app',
  // Finder (docs/tech/FINDS.md): Claude reads source pages that have no structured data; empty = those sources fail.
  ANTHROPIC_API_KEY: read('ANTHROPIC_API_KEY'),
  AI_BATCH: read('AI_BATCH'), // 'off' = every ask goes directly, at full price (docs/tech/AI.md "Batches")
  GEMINI_API_KEY: read('GEMINI_API_KEY'), // Google AI Studio: place vectors only (convex/embed.ts)
  MAPS_URL: read('MAPS_URL'), // our Google Maps browser service (scripts/maps-browser.mjs), internal network; empty = Maps sources fail with 'maps off'
  // Instagram sources (docs/tech/FINDS.md "Instagram"): a system-user token of our Meta app and our own account's id; empty = those sources fail.
  INSTAGRAM_TOKEN: read('INSTAGRAM_TOKEN'),
  INSTAGRAM_USER_ID: read('INSTAGRAM_USER_ID'),
  ATTEST_ENFORCE: read('ATTEST_ENFORCE'), // '1' = deal claims from the app need an attested device
  // Mail replies into conversations (docs/tech/ADMIN.md): no secret = /resend/inbound answers 503; no domain = no reply_to.
  RESEND_WEBHOOK_SECRET: read('RESEND_WEBHOOK_SECRET'),
  REPLY_DOMAIN: read('REPLY_DOMAIN').toLowerCase(),
  OUTREACH_FROM: read('OUTREACH_FROM'), // sender of Akquise's mails, on a subdomain of its own (docs/tech/MAIL.md "Akquise's own sender"); empty = AUTH_EMAIL_FROM
  // Backend errors to GlitchTip (convex/serverErrors.ts, docs/tech/ERRORS.md); either missing = none are sent.
  SENTRY_DSN: read('SENTRY_DSN'), // the project's DSN, as in the app
  CONVEX_LOG_KEY: read('CONVEX_LOG_KEY'), // the backend's admin key: its function log answers to nothing less
  DASHBOARD_URL: read('DASHBOARD_URL') || 'https://dashboard.serve.mitda.de', // the database dashboard behind its gate (convex/database.ts)
  CONVEX_CLOUD_URL: read('CONVEX_CLOUD_URL'), // system var: the backend's own address
  FEES_ANNOUNCED_AT: read('FEES_ANNOUNCED_AT'), // ms; unset = fees not announced, every accepted venue is a founding partner
};
