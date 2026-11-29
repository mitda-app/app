// Where links and requests go, from the env (.env.example). No imports: runs under node:test.

/** The public web origin, no trailing slash. Unset in dev: each caller falls back (app link, request origin). */
export const WEB_ORIGIN = process.env.EXPO_PUBLIC_WEB_URL?.replace(/\/$/, '');

/**
 * Convex HTTP actions (convex/http.ts). `npx convex dev` rewrites EXPO_PUBLIC_CONVEX_SITE_URL from what the backend
 * reports, so a proxy that serves them elsewhere (e.g. https://backend/http) sets EXPO_PUBLIC_CONVEX_HTTP_URL instead.
 */
export const CONVEX_HTTP = (process.env.EXPO_PUBLIC_CONVEX_HTTP_URL || process.env.EXPO_PUBLIC_CONVEX_SITE_URL)?.replace(/\/$/, '');
