import { makeFunctionReference } from 'convex/server';

import type { Id } from '../_generated/dataModel';
import type { MutationCtx } from '../_generated/server';

/** What can land in a venue member's activity list. The client builds the copy from kind + title + detail. */
export type NotifyKind =
  | 'item.approved' // event, deal or series went live
  | 'item.rejected' // detail = reason
  | 'item.hidden' // an admin took it out of the feed; detail = reason
  | 'place.changeApproved'
  | 'place.changeRejected'
  | 'request.approved'
  | 'request.rejected'
  | 'awareness.approved' // awareness signals of a place or event (convex/awareness.ts)
  | 'awareness.rejected' // detail = reason
  // Push only, to people involved in an event (convex/changes.ts): never an activity row.
  | 'event.cancelled' // title = event and place, detail = the venue's reason
  | 'event.moved' // detail = the new time (and place)
  | 'event.newPlace'; // detail = the new place

export type Notice = { kind: NotifyKind; target?: string; targetKind?: 'event' | 'deal' | 'series' | 'place' | 'request'; title?: string; detail?: string };

// By name, not `internal.notify.deliver`: keeps this file free of runtime imports from _generated (node:test loads it)
// and out of the api type cycle.
const deliver = makeFunctionReference<'action', { notificationId: Id<'notifications'> }>('notify:deliver');

/** One activity row for one user; push and email are sent right after the mutation commits (convex/notify.ts). */
export async function notifyUser(ctx: MutationCtx, userId: Id<'users'>, n: Notice, organizerId?: Id<'organizers'>) {
  const notificationId = await ctx.db.insert('notifications', { userId, organizerId, ...n });
  await ctx.scheduler.runAfter(0, deliver, { notificationId });
}

/** Tells every owner and manager of the venue. */
export async function notifyOrganizer(ctx: MutationCtx, organizerId: Id<'organizers'>, n: Notice) {
  const members = await ctx.db
    .query('memberships')
    .withIndex('by_organizer', (q) => q.eq('organizerId', organizerId))
    .take(200); // a team's cap (lib/team.ts)
  await Promise.all(members.filter((m) => m.role !== 'staff').map((m) => notifyUser(ctx, m.userId, n, organizerId)));
}

export type Lang = 'de'; // users have no stored language yet; add 'en' here when they do

type Copy = { title: string; body: string };
const COPY: Record<Lang, Record<NotifyKind, (title: string | undefined, detail: string | undefined) => Copy>> = {
  de: {
    'item.approved': (t) => ({ title: `${t ?? 'Dein Eintrag'} ist live`, body: 'Ab jetzt sehen es alle in mitda.' }),
    'item.rejected': (t, d) => ({
      title: `${t ?? 'Dein Eintrag'} braucht noch eine Änderung`,
      body: d ?? 'Schau im Dashboard nach, was noch fehlt.',
    }),
    'item.hidden': (t, d) => ({
      title: `${t ?? 'Dein Eintrag'} ist nicht mehr im Feed`,
      body: d ?? 'Wir haben es rausgenommen. Meld dich bei uns, wenn du Fragen hast.',
    }),
    'place.changeApproved': (t) => ({
      title: t ? `Deine Änderung an ${t} ist live` : 'Deine Änderung ist live',
      body: 'Name und Adresse sind aktualisiert.',
    }),
    'place.changeRejected': (t, d) => ({
      title: t ? `Deine Änderung an ${t} braucht noch was` : 'Deine Änderung braucht noch was',
      body: d ?? 'Schau im Dashboard nach, was noch fehlt.',
    }),
    'awareness.approved': (t) => ({
      title: t ? `Awareness-Angaben für ${t} sind live` : 'Deine Awareness-Angaben sind live',
      body: 'Ab jetzt sehen sie alle in mitda.',
    }),
    'awareness.rejected': (t, d) => ({
      title: t ? `Awareness-Angaben für ${t} nicht übernommen` : 'Awareness-Angaben nicht übernommen',
      body: d ?? 'Schau im Dashboard nach, woran es lag.',
    }),
    'request.approved': (t) => ({
      title: `${t ?? 'Dein Place'} ist dabei`,
      body: 'Du kannst jetzt Events und Deals anlegen.',
    }),
    'request.rejected': (t, d) => ({
      title: t ? `Deine Anfrage für ${t} hat nicht geklappt` : 'Deine Anfrage hat nicht geklappt',
      body: d ?? 'Meld dich bei uns, wenn du Fragen hast.',
    }),
    'event.cancelled': (t, d) => ({ title: `Fällt aus: ${t ?? 'ein Event von dir'}`, body: d ?? 'Das findet leider nicht statt.' }),
    'event.moved': (t, d) => ({ title: `Neue Zeit: ${t ?? 'ein Event von dir'}`, body: d ? `Jetzt ${d}` : 'Schau nach, wann es jetzt losgeht.' }),
    'event.newPlace': (t, d) => ({ title: `Neuer Ort: ${t ?? 'ein Event von dir'}`, body: d ? `Jetzt: ${d}` : 'Schau nach, wo es jetzt stattfindet.' }),
  },
};

/** Pure: push/email text for a notice. `kind` is a plain string because that is what the table stores. */
export function copyOf(n: { kind: string; title?: string; detail?: string }, lang: Lang = 'de'): Copy {
  const make = Object.hasOwn(COPY[lang], n.kind) ? COPY[lang][n.kind as NotifyKind] : undefined;
  const clean = (s?: string) => s?.trim() || undefined;
  return make
    ? make(clean(n.title), clean(n.detail))
    : { title: 'Neues in deinem Dashboard', body: clean(n.detail) ?? 'Schau kurz rein.' };
}

/** The email beside a push, in its own words (convex/lib/mail.ts): the push title stays the subject. */
export type MailExtra = { title: string; lines: string[]; cta: string; after: string[]; footer: string };

const pushToUsers = makeFunctionReference<'action', { userIds: Id<'users'>[]; title: string; body: string; url: string; mail?: MailExtra }>('notify:pushToUsers');

/**
 * Push only, after the mutation commits: for people-to-people moments (rounds, crew, follows; docs/tech/SOCIAL.md).
 * No activity row; an email only with `mail` (a plan's result). The venue dashboard's activity list stays about the venue.
 */
export async function pushTo(ctx: MutationCtx, userIds: Id<'users'>[], title: string, body: string, url: string, mail?: MailExtra) {
  if (userIds.length > 0) await ctx.scheduler.runAfter(0, pushToUsers, { userIds, title, body, url, mail });
}
