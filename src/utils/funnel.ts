import { pickStep } from '@convex/lib/picks';
import type { FUNNEL_STEPS } from '@convex/lib/plan';

export type FunnelStep = (typeof FUNNEL_STEPS)[number];

// Same base as src/utils/site.ts (which throws when it is missing; counting never does).
const SITE = (process.env.EXPO_PUBLIC_CONVEX_HTTP_URL || process.env.EXPO_PUBLIC_CONVEX_SITE_URL)?.replace(/\/$/, '');

/**
 * One anonymous count for a step of the vote page's funnel (docs/tech/CONVERSION.md). Fire and forget: never throws,
 * nothing to await. `keepalive` lets it finish when the page is left right after (the way to a store).
 */
export function track(step: FunnelStep): void {
  try {
    fetch(`${SITE}/funnel`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ step }), keepalive: true }).catch(() => {});
  } catch {
    // No fetch, no base URL: a missing count is fine.
  }
}

// Per app session (a page load on web). Module state: call both from an effect or a handler, never while rendering.
const shown = new Set<string>();
let opens = 0;
/** With the six showings a session posts 18 counts at most; the server allows 60 in 10 minutes (convex/funnel.ts). */
const MAX_OPENS = 12;

/**
 * The "Für dich" rail showed picks with these reason kinds (`reason.kind` of convex/lib/rank.ts, `none` without one):
 * one anonymous "shown" per distinct kind, once per kind and session. Unknown kinds are ignored. Never throws.
 */
export function trackPicksShown(kinds: readonly string[]): void {
  for (const kind of new Set(kinds)) {
    const step = pickStep('shown', kind);
    if (!step || shown.has(kind)) continue;
    shown.add(kind);
    track(step);
  }
}

/** A pick was opened: one anonymous "open" for its reason kind (`undefined`: `none`). Unknown kinds are ignored. Never throws. */
export function trackPickOpen(kind: string | undefined): void {
  const step = pickStep('open', kind ?? 'none');
  if (!step || opens >= MAX_OPENS) return;
  opens += 1;
  track(step);
}
