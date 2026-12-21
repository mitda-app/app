import { hashString } from '@/utils/hash';
import { ConvexError } from 'convex/values';

import { CONVEX_HTTP as SITE } from '@/utils/origins';

if (!SITE) throw new Error('EXPO_PUBLIC_CONVEX_SITE_URL is not set (see .env.example)');

/** Native OAuth return (convex/http.ts /auth/app), which forwards to mitda://auth/app. */
export const appAuthReturnUrl = `${SITE}/auth/app`;

/** Share card PNG for a plan: link preview image and the option B image. */
export const cardUrl = (token: string) => `${SITE}/card?t=${encodeURIComponent(token)}`;

/** The two pictures of an Instagram story (convex/card.tsx `story`): an event (`e`) or an open round (`r`). `own`: the sentence its Place just put on the sticker (convex/posts.ts); only its hash goes along, so a new sentence is a new picture. */
export const storyUrl = (kind: 'e' | 'r', id: string, part: 'bg' | 'sticker', own?: string) => `${SITE}/story?k=${kind}&id=${encodeURIComponent(id)}&p=${part}${own ? `&own=${hashString(own)}` : ''}`;

// The backend's refusals (convex/plans.ts `vote`) the vote page has a line of its own for, the network, and the rest.
const REFUSALS = ['rate limited', 'plan closed', 'plan over', 'plan full', 'name 1–30 chars', 'bad words', 'no contact'] as const;
export type VoteError = (typeof REFUSALS)[number] | 'network' | 'other';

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
    return REFUSALS.find((refusal) => refusal === error) ?? 'other';
  } catch {
    return 'network';
  }
}

/** "Stimmt was nicht?" goes through an HTTP action too (per-IP rate limit). Throws the backend's reason, as a mutation would. */
export async function postReport(body: { kind: 'event' | 'place' | 'gathering'; id: string; reason: string; note?: string; email?: string; name?: string; goodFaith?: boolean }, accessToken: string | null) {
  const res = await fetch(`${SITE}/report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new ConvexError(((await res.json().catch(() => ({}))) as { error?: string }).error ?? 'server error');
}
