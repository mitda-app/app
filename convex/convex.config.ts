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
