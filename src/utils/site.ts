import { ConvexError } from 'convex/values';

// Convex HTTP actions (convex/http.ts). `npx convex dev` rewrites EXPO_PUBLIC_CONVEX_SITE_URL from what the backend
// reports, so a proxy that serves them elsewhere (e.g. https://backend/http) sets EXPO_PUBLIC_CONVEX_HTTP_URL instead.
const SITE = (process.env.EXPO_PUBLIC_CONVEX_HTTP_URL || process.env.EXPO_PUBLIC_CONVEX_SITE_URL)?.replace(/\/$/, '');
if (!SITE) throw new Error('EXPO_PUBLIC_CONVEX_SITE_URL is not set (see .env.example)');

/** Native OAuth return (convex/http.ts /auth/app), which forwards to mitda://auth/app. */
export const appAuthReturnUrl = `${SITE}/auth/app`;

/** Share card PNG for a plan: link preview image and the option B image. */
export const cardUrl = (token: string) => `${SITE}/card?t=${encodeURIComponent(token)}`;

export type VoteError = 'rate limited' | 'plan closed' | 'network' | 'other';

/**
 * Votes go through an HTTP action, which can see the IP for the rate limit. The access token links the vote to an account.
 * `out` with no `eventIds`: "I can't come". Picks clear it; no picks and no `out` takes everything back.
 * `eventIds` are the picked options' ids, events and places alike (the name is from before places could be options).
 */
export async function postVote(
  body: { token: string; guestToken: string; displayName: string; eventIds: string[]; out?: boolean },
  accessToken: string | null,
): Promise<VoteError | null> {
  try {
    const res = await fetch(`${SITE}/vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
      body: JSON.stringify(body),
    });
    if (res.ok) return null;
    const { error } = (await res.json().catch(() => ({}))) as { error?: string };
    return error === 'rate limited' || error === 'plan closed' ? error : 'other';
  } catch {
    return 'network';
  }
}

/** "Stimmt was nicht?" goes through an HTTP action too (per-IP rate limit). Throws the backend's reason, as a mutation would. */
export async function postReport(body: { kind: 'event' | 'place'; id: string; reason: string; note?: string; email?: string }, accessToken: string | null) {
  const res = await fetch(`${SITE}/report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new ConvexError(((await res.json().catch(() => ({}))) as { error?: string }).error ?? 'server error');
}
