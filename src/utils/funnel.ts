import { pickStep } from '@convex/lib/picks';
import type { FUNNEL_STEPS } from '@convex/lib/plan';
import type { UseStep } from '@convex/lib/pulse';
import { savedCity } from '@/hooks/use-city';
import { CONVEX_HTTP as SITE } from '@/utils/origins';

export type FunnelStep = (typeof FUNNEL_STEPS)[number];


/**
 * One anonymous count for a step of the vote page's funnel (docs/tech/CONVERSION.md). Fire and forget: never throws,
 * nothing to await. `keepalive` lets it finish when the page is left right after (the way to a store). `city`: a region's
 * slug, for the steps counted per region (`trackUse`).
 */
export function track(step: FunnelStep, city?: string): void {
  try {
    fetch(`${SITE}/funnel`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ step, city }), keepalive: true }).catch(() => {});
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

const used = new Set<UseStep>();

/**
 * Something people do that writes nothing (docs/tech/NUMBERS.md, `USE_STEPS`): one anonymous count per step and app
 * session, with the region being browsed (this device's, unless given). Call from a handler or an effect. Never throws.
 */
export function trackUse(step: UseStep, city?: string): void {
  if (used.has(step)) return;
  used.add(step);
  try {
    track(`use_${step}`, city ?? savedCity());
  } catch {
    // No storage to read the region from: a missing count is fine.
  }
}
