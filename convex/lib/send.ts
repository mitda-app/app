// Delivery plumbing shared by every push and mail sender: one push loop, one mail scheduler.
import { internal } from '../_generated/api';
import type { Id } from '../_generated/dataModel';
import type { ActionCtx, MutationCtx } from '../_generated/server';
import { env } from './env';
import { render, type Mail } from './mail';
import type { MailKind } from './mailState';
import { isNativeToken, nativeRequest, type NativeRequest, type PushMessage } from './pushWire';

export { isExpoToken, isPushToken } from './pushWire';

export const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const CHUNK = 100; // Expo's limit per request

type Ticket = { status: string; message?: string; details?: { error?: string } };

/**
 * Sends push messages (Expo's message format) to each device the way it registered: the device's own token straight to
 * APNs or FCM (convex/pushNative.ts), an Expo token from an older build through Expo's relay. Never throws. Returns the
 * tokens that are gone.
 */
export async function pushSend(ctx: Pick<ActionCtx, 'runAction'>, messages: readonly PushMessage[]): Promise<string[]> {
  const requests = messages.filter((m) => isNativeToken(m.to)).map(nativeRequest) as NativeRequest[];
  const [expoDead, nativeDead] = await Promise.all([
    expoSend(messages.filter((m) => !isNativeToken(m.to))),
    requests.length
      ? ctx.runAction(internal.pushNative.send, { requests }).catch((e: unknown) => (console.error('pushNative.send failed', e), [] as string[]))
      : [],
  ]);
  return [...expoDead, ...nativeDead];
}

/** Sends Expo push messages in chunks. Never throws. Returns the tokens Expo says are gone (DeviceNotRegistered). */
async function expoSend(messages: readonly PushMessage[]): Promise<string[]> {
  const dead: string[] = [];
  for (let i = 0; i < messages.length; i += CHUNK) {
    const chunk = messages.slice(i, i + CHUNK);
    try {
      const res = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(chunk),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) {
        console.error(`Expo push failed (${res.status}): ${await res.text()}`);
        continue;
      }
      const { data } = (await res.json()) as { data?: Ticket[] }; // tickets come back in request order
      chunk.forEach((m, j) => data?.[j]?.details?.error === 'DeviceNotRegistered' && dead.push(m.to));
      const failed = data?.filter((t) => t.status !== 'ok' && t.details?.error !== 'DeviceNotRegistered') ?? [];
      if (failed.length) console.error(`Expo push: ${failed.length} tickets failed, first: ${failed[0].message}`);
    } catch (e) {
      console.error('Expo push failed', (e as Error).message);
    }
  }
  return dead;
}

/** What the sender allows in a UTC day, shared by every mail out and in (docs/tech/MAIL.md "The daily limit"). */
export const MAIL_DAY = 100;
/** Kept free for the mails someone waits for (the sign-in code first): a mail that only stands in for a push stops once MAIL_DAY - MAIL_KEPT went out. */
export const MAIL_KEPT = 40;
/** The counter of a UTC day's mails (`rateLimits`). */
export const mailDayKey = (now: number) => `mailOut:${new Date(now).toISOString().slice(0, 10)}`;

/** Whether a `standIn` mail still goes out today: for a form whose answer promises one. */
export async function mailShareLeft(ctx: MutationCtx) {
  const day = await ctx.db.query('rateLimits').withIndex('by_key', (q) => q.eq('key', mailDayKey(Date.now()))).unique();
  return (day?.count ?? 0) < MAIL_DAY - MAIL_KEPT;
}

/**
 * One branded mail, delivered after the mutation commits (counted by email.out, retried by email.deliver). No key set
 * (dev): nothing is sent. `standIn`: the mail only stands in for a push (a venue's activity, a moved event, a first
 * vote): it is dropped once the day's share for such mails is used, so sign-in codes never starve. `kind`: what the
 * admin page "Mails" calls it; `messageId`: our message it carries, whose conversation shows whether it arrived. `off`: the reader's proof for the
 * unsubscribe link (lib/mailOff.ts). `from`: another sender than the usual one.
 */
export async function mailTo(
  ctx: Pick<MutationCtx, 'scheduler'>,
  kind: MailKind,
  to: string,
  subject: string,
  mail: Mail,
  backoffMs = 2000,
  { standIn, off, from, ...extra }: { from?: string; off?: string; replyTo?: string; headers?: Record<string, string>; standIn?: boolean; messageId?: Id<'messages'>; termsNotice?: { who: Id<'organizers'> | Id<'users'>; version: string } } = {},
) {
  if (!env.RESEND_API_KEY) return;
  await ctx.scheduler.runAfter(0, internal.email.out, {
    kind,
    from: from ?? env.AUTH_EMAIL_FROM,
    to: [to],
    subject,
    ...render(off ? { ...mail, off: `${env.SITE_URL}/mail-off?t=${off}` } : mail),
    ...extra,
    // The mail program's own "unsubscribe" button (RFC 8058): it posts to us, no page in between.
    ...(off && { headers: { ...extra.headers, 'List-Unsubscribe': `<${env.CONVEX_SITE_URL}/mail-off?t=${off}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } }),
    attempt: 0,
    maxAttempts: 3,
    backoffMs,
    standIn,
  });
}
