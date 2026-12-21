// Akquise's rules that need no screen (docs/tech/OUTREACH.md "The admin: Akquise"). Pure, tested. The stage, `due`
// and "Heute dran" come from the server (convex/lib/outreach.ts); here is only what the screens make of them.
import type { FunctionReturnType } from 'convex/server';

import type { api } from '@convex/_generated/api';

export type OutreachList = FunctionReturnType<typeof api.outreach.list>;
export type OutreachPlace = OutreachList['places'][number];
export type OutreachDetail = NonNullable<FunctionReturnType<typeof api.outreach.detail>>;
export type Stage = OutreachPlace['stage'];
/** The ways we approach a Place (`CHANNELS` in convex/lib/outreach.ts). 'mail' is written and sent from the sheet. */
export type Way = 'visit' | 'post' | 'reply' | 'mail';

export const STAGES = ['open', 'asked', 'yes', 'account', 'no'] as const satisfies readonly Stage[];
export const WAYS = ['visit', 'post', 'reply', 'mail'] as const satisfies readonly Way[];

/** The rows of the list. No stage picked: "Heute dran", in the server's order. A stage: anchors first, then by events. */
export function rowsOf<P extends { placeId: string; stage: Stage; anchor: boolean; events: number }>(places: readonly P[], today: readonly string[], stage?: Stage): P[] {
  if (!stage) return today.map((id) => places.find((p) => p.placeId === id)).filter((p): p is P => !!p);
  return places.filter((p) => p.stage === stage).sort((a, b) => Number(b.anchor) - Number(a.anchor) || b.events - a.events);
}

type Tone = 'default' | 'muted' | 'live' | 'wait' | 'alert';
/** The one badge of a row, as its key under `manage.outreach.badge` and its tone. */
export function badgeOf({ stage, due }: { stage: Stage; due: boolean }): { key: 'open' | 'waiting' | 'due' | 'noAccount' | 'account' | 'no'; tone: Tone } {
  if (stage === 'open') return { key: 'open', tone: 'muted' };
  if (stage === 'asked') return due ? { key: 'due', tone: 'alert' } : { key: 'waiting', tone: 'wait' };
  if (stage === 'yes') return { key: 'noAccount', tone: 'wait' };
  return stage === 'account' ? { key: 'account', tone: 'live' } : { key: 'no', tone: 'default' };
}

/** The blue button's name by the stage (key under `manage.outreach.action`); none once there is an account or a no. */
export const actionOf = (stage: Stage) => (stage === 'open' ? 'approach' : stage === 'asked' ? 'followUp' : stage === 'yes' ? 'invite' : null);

/**
 * Which text the sheet shows (key under `manage.outreach.text`): a yes gets the invitation to the account, a second
 * try its own short text, both whatever the way; the first time each way has its words (a mail starts from the
 * card's). With a coming event the text names it.
 */
export function textKey(stage: Stage, way: Way, hasEvent: boolean) {
  if (stage === 'yes') return 'invite';
  return `${stage === 'asked' ? 'again' : way === 'mail' ? 'post' : way}.${hasEvent ? 'event' : 'none'}`;
}

/** `record`'s rules (convex/outreach.ts), checked before the call so the sheet says it in its own words. */
export const noteOk = (note: string) => note.trim().length >= 3 && note.trim().length <= 300;
export const signerOk = (signer: string) => signer.trim().length >= 2 && signer.trim().length <= 80;
