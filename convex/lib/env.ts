// App env vars declared in convex.config.ts. shortcut: read from process.env because codegen against the
// self-hosted backend leaves them out of the typed `env`; switch to `env` from _generated/server once it includes them.
const read = (name: string) => process.env[name] ?? '';

export const env = {
  SITE_URL: read('SITE_URL') || 'http://localhost:8081',
  CONVEX_SITE_URL: read('CONVEX_SITE_URL'), // system var: where HTTP actions are served
  RESEND_API_KEY: read('RESEND_API_KEY'),
  AUTH_EMAIL_FROM: read('AUTH_EMAIL_FROM') || 'mitda <hallo@mitda.de>',
  IP_HASH_SALT: read('IP_HASH_SALT'),
  TRANSIT_URL: read('TRANSIT_URL'), // self-hosted MOTIS (docs/tech/TRANSIT.md); empty = transit lines hidden
};
