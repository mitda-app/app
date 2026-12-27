// What became of a mail we sent (convex/mails.ts, docs/tech/MAIL.md "What became of a mail"). Pure: node --test loads it.

/** What a mail was for. `login`, `waitlist` and `receipt` go to an address somebody just typed, unproven. */
export const MAIL_KINDS = ['login', 'waitlist', 'receipt', 'request', 'notice', 'push', 'message', 'team', 'help', 'decision', 'terms', 'feedback', 'launch'] as const;
export type MailKind = (typeof MAIL_KINDS)[number];

/**
 * `queued`: ours, not handed over yet. `sent`: the sender took it. `delayed`: the other side makes it wait. `dropped`: the
 * day's share was used, it never left. `failed`: not sent. `suppressed`: the sender no longer writes to this address.
 * `bounced`: came back. `complained`: marked as spam.
 */
export const MAIL_STATES = ['queued', 'sent', 'delayed', 'dropped', 'failed', 'suppressed', 'delivered', 'bounced', 'complained'] as const;
export type MailState = (typeof MAIL_STATES)[number];

// The sender's events come in any order and more than once, so a mail only ever moves up. Delivered beats failed: our
// call can time out and the mail still arrive. A bounce can follow a delivery (the other side took it, then sent it back).
const RANK: Record<MailState, number> = { queued: 0, sent: 1, delayed: 2, dropped: 3, failed: 3, suppressed: 3, delivered: 4, bounced: 5, complained: 6 };
export const moves = (from: MailState, to: MailState) => RANK[to] > RANK[from];

export const isTrouble = (state: MailState) => state === 'dropped' || state === 'failed' || state === 'suppressed' || state === 'bounced' || state === 'complained';
const TYPED: readonly MailKind[] = ['login', 'waitlist', 'receipt'];
/** Whether an admin should look. A bounce at an address somebody mistyped into a form is nothing we can mend. */
export const needsLook = (kind: MailKind, state: MailState) => isTrouble(state) && !(state === 'bounced' && TYPED.includes(kind));

const EVENTS: Record<string, MailState> = {
  'email.sent': 'sent',
  'email.delivery_delayed': 'delayed',
  'email.delivered': 'delivered',
  'email.bounced': 'bounced',
  'email.failed': 'failed',
  'email.suppressed': 'suppressed',
  'email.complained': 'complained',
};
const REASON_MAX = 300;
const obj = (x: unknown) => (x && typeof x === 'object' ? (x as Record<string, unknown>) : {});
const words = (...parts: unknown[]) => parts.filter((p): p is string => typeof p === 'string' && !!p).join(': ').slice(0, REASON_MAX) || undefined;

/** The sender's webhook event as our state; null for one we do not follow or a mail without our tag. `soft`: a bounce that may pass (a full mailbox). */
export function readEvent(event: { type?: unknown; data?: unknown }): { tag: string; state: MailState; reason?: string; soft?: true } | null {
  const type = String(event.type);
  const data = obj(event.data);
  const tag = obj(data.tags)[MAIL_TAG];
  if (!Object.hasOwn(EVENTS, type) || typeof tag !== 'string') return null;
  const [bounce, failed, held] = [obj(data.bounce), obj(data.failed), obj(data.suppressed)];
  const reason = words(bounce.subType, bounce.message) ?? words(failed.reason) ?? words(held.type, held.message);
  return { tag, state: EVENTS[type], reason, ...(type === 'email.bounced' && bounce.type !== 'Permanent' && { soft: true as const }) };
}
/** The tag that carries our row's id to the sender and back with every event. */
export const MAIL_TAG = 'mail';

/** Why the sender did not take a mail, from its answer. */
export function refusal(status: number, body: string) {
  let said: Record<string, unknown> = {};
  try {
    said = obj(JSON.parse(body));
  } catch {
    // Not its JSON: a proxy's page or a network error, shown as it is.
  }
  return words(status ? String(status) : 'network', said.name, said.message ?? body)!;
}

/** Worth another try: no answer, too many at once, its own fault, or our first try with the same key is still running. */
export const retryable = (status: number, body: string) => status < 400 || status >= 500 || (status === 429 && !/quota_exceeded/.test(body)) || (status === 409 && /concurrent/.test(body));

/** A sign-in code that did not go out for a reason of ours: the admins hear of it at once. 422 is an address the sender cannot read. */
export const locksOut = (kind: MailKind, state: MailState, reason?: string) => kind === 'login' && (state === 'suppressed' || (state === 'failed' && !reason?.startsWith('422')));

/** What the person waiting for a sign-in code is told; null while nothing is wrong. */
export const codeProblem = (state: MailState, soft?: boolean) => (state === 'bounced' ? (soft ? 'full' : 'gone') : state === 'suppressed' || state === 'complained' ? 'blocked' : state === 'failed' ? 'failed' : null);

type Sent = { kind: MailKind; state: MailState; mailId?: string; fixed?: string };
/**
 * Whether an admin can send it once more: a mail that did not arrive, whose content is still there (`boxed`: in our
 * outbox; else at the sender, by its id). Never a sign-in or waitlist link, which has run out, never to someone who
 * reported us as spam. Changed terms only from the outbox: a copy from the sender would not start their 30 days.
 */
export const canAgain = (m: Sent, boxed: boolean) =>
  !m.fixed && m.kind !== 'login' && m.kind !== 'waitlist' && isTrouble(m.state) && m.state !== 'complained' && (boxed || (!!m.mailId && m.kind !== 'terms' && (m.state === 'bounced' || m.state === 'suppressed')));

/** A later mail to the same address arrived: what is settled by that. The address works now; a mail that never went out is still missing. */
export const settledByArrival = (state: MailState) => state === 'bounced' || state === 'suppressed';

/** Per kind: how many arrived, did not, were reported as spam (they did arrive) or are still on their way. Most first. */
export function ratesOf(rows: readonly { kind: MailKind; state: MailState }[]) {
  const by = new Map<MailKind, { kind: MailKind; there: number; lost: number; spam: number; way: number }>();
  for (const { kind, state } of rows) {
    const r = by.get(kind) ?? { kind, there: 0, lost: 0, spam: 0, way: 0 };
    by.set(kind, r);
    if (state === 'complained') r.spam += 1;
    if (state === 'delivered' || state === 'complained') r.there += 1;
    else if (isTrouble(state)) r.lost += 1;
    else r.way += 1;
  }
  return [...by.values()].sort((a, b) => b.there + b.lost + b.way - (a.there + a.lost + a.way));
}
