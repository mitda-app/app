import { makeFunctionReference } from 'convex/server';

import type { Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import { DEBOUNCE_MS, whenLabel } from './changes.ts';
import type { Mail } from './mail.ts';
import { CHANNEL, PUSH_KINDS, wants, type PushKind, type SendKind } from './pushKinds.ts';
import { comma, longDate } from './terms.ts';
import { CITY_TZ, fromWallClock, wallClock } from './time.ts';

/** What can land in a venue member's activity list. The client builds the copy from kind + title + detail. */
export type NotifyKind =
  | 'item.approved' // event, deal or series went live
  | 'item.rejected' // detail = reason
  | 'item.hidden' // an admin took it out of the feed; detail = reason
  | 'place.published' // we put a venue's hidden place on the map: guests see it from now on
  | 'place.changeApproved'
  | 'place.changeRejected'
  | 'request.approved'
  // Admin area v3 (docs/tech/ADMIN.md)
  | 'message.new' // to the venue: we wrote in its conversation; detail = the message's start
  | 'item.approvedEdited' // approved after an admin changed it; detail = the changed fields
  | 'item.scheduled' // approved, and goes live by itself at the moment the venue set
  | 'trust.changed' // detail = the new level
  | 'admin.message' // to admins: a venue wrote; title = the venue
  | 'admin.digest' // to admins, daily; detail = the digest line
  | 'request.rejected'
  | 'campaign.low' // a brand's round is nearly given out (convex/campaigns.ts); title = the brand, detail = rounds left
  | 'terms.changed' // to owners: the Partnerbedingungen change (convex/legal.ts); title = the venue
  | 'terms.soon' // … again, a week before the gate; detail = the day, in their language
  | 'awareness.approved' // awareness signals of a place or event (convex/awareness.ts)
  | 'awareness.rejected' // detail = reason
  // Tips to a Place's people (convex/nudges.ts): push and row, never a mail.
  | 'tip.first' // the first group ever
  | 'tip.morning' // detail = last night's groups and people
  | 'tip.near' // detail = the groups missing to the best month
  | 'tip.repeat' // title = the event, detail = the free weekday
  | 'tip.sign'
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

/** The language an account reads (`users.lang`, set by the app). German is the source and the fallback: no account, no stored language. */
export type Lang = 'de' | 'en';
export const langOf = (x: unknown): Lang => (x === 'en' ? 'en' : 'de');

// --- Kinds and switches (Einstellungen → Mitteilungen; docs/design/SYSTEM_INTEGRATION.md "Push kinds") ---

export { CHANNEL, PUSH_KINDS, wants, type PushKind, type SendKind };


/** The channel to name for a device, or none: a build that never said it has the channel gets the push on its default one. */
export const channelFor = (device: { channels?: readonly string[] }, kind: SendKind) => (device.channels?.includes(CHANNEL[kind]) ? CHANNEL[kind] : undefined);

type Copy = { title: string; body: string };
const COPY: Record<Lang, Record<NotifyKind, (title: string | undefined, detail: string | undefined) => Copy>> = {
  de: {
    'item.approved': (t) => ({ title: `${t ?? 'Dein Eintrag'} ist live`, body: 'Ab jetzt sehen es alle in mitda.' }),
    'item.rejected': (t, d) => ({
      title: `${t ?? 'Dein Eintrag'} braucht noch eine Änderung`,
      body: d ?? 'Öffne den Eintrag und pass ihn an.',
    }),
    'item.hidden': (t, d) => ({
      title: `${t ?? 'Dein Eintrag'} ist nicht mehr in Entdecken`,
      body: d ?? 'Wir haben es ausgeblendet. Meld dich bei uns, wenn du Fragen hast.',
    }),
    'place.published': (t) => ({
      title: `${t ?? 'Dein Place'} ist jetzt live`,
      body: 'Gäste finden dich ab sofort in mitda. Teil deinen Link.',
    }),
    'place.changeApproved': (t) => ({
      title: t ? `Änderung an ${t} ist live` : 'Deine Änderung ist live',
      body: 'Name und Adresse sind aktualisiert.',
    }),
    'place.changeRejected': (t, d) => ({
      title: t ? `Änderung an ${t} braucht noch was` : 'Deine Änderung braucht noch was',
      body: d ?? 'Öffne den Place und pass es an.',
    }),
    'awareness.approved': (t) => ({
      title: t ? `Awareness-Angaben für ${t} sind live` : 'Deine Awareness-Angaben sind live',
      body: 'Ab jetzt sehen sie alle in mitda.',
    }),
    'awareness.rejected': (t, d) => ({
      title: t ? `Awareness-Angaben für ${t} nicht übernommen` : 'Awareness-Angaben nicht übernommen',
      body: d ?? 'Meld dich bei uns, wenn du Fragen hast.',
    }),
    'message.new': (t, d) => ({ title: 'Neue Nachricht von mitda', body: d ?? 'Öffne das Gespräch und antworte, wenn du magst.' }),
    'item.approvedEdited': (t, d) => ({
      title: `${t ?? 'Dein Eintrag'} ist live`,
      body: d ? `Wir haben vorher angepasst: ${d}.` : 'Wir haben vorher eine Kleinigkeit angepasst.',
    }),
    'item.scheduled': (t) => ({ title: `${t ?? 'Dein Eintrag'} ist freigegeben`, body: 'Geht zu deinem Termin von selbst live.' }),
    'trust.changed': (t, d) => ({ title: 'Neuer Stand bei mitda', body: d ?? 'Schau in Mein Place nach, was sich ändert.' }),
    'admin.message': (t, d) => ({ title: t ? `${t} hat geschrieben` : 'Neue Nachricht von einem Place', body: d ?? 'Die Antwort wartet im Eingang.' }),
    'admin.digest': (t, d) => ({ title: 'mitda heute', body: d ?? 'Im Eingang wartet etwas.' }),
    'request.approved': (t) => ({
      title: `${t ?? 'Dein Place'} ist dabei`,
      body: 'Du kannst jetzt Events und Deals anlegen.',
    }),
    'campaign.low': (t, d) => ({ title: `Noch ${d ?? 'wenige'} Runden von ${t ?? 'der Marke'}`, body: 'Danach endet die Runde bei dir. Schreib uns, wenn du mehr brauchst.' }),
    'terms.changed': (t) => ({ title: `Kurz dein Okay für ${t ?? 'deinen Place'}`, body: 'Wir haben unsere Partnerbedingungen geändert. Was neu ist, steht kurz gesagt da.' }),
    'terms.soon': (t, d) => ({ title: `Dein Okay für ${t ?? 'deinen Place'} fehlt noch`, body: d ? `Ab ${d} gelten neue Partnerbedingungen, und Mein Place wartet auf dein Okay.` : 'Es geht um unsere neuen Partnerbedingungen. Mein Place wartet sonst darauf.' }),
    'request.rejected': (t, d) => ({
      title: t ? `Anfrage für ${t} hat nicht geklappt` : 'Deine Anfrage hat nicht geklappt',
      body: d ?? 'Meld dich bei uns, wenn du Fragen hast.',
    }),
    'tip.first': () => ({ title: 'Deine erste Gruppe ist da!', body: 'Sie steht schon auf „Heute“.' }),
    'tip.morning': (t, d) => ({ title: 'Gestern lief’s bei dir', body: `${d ?? 'Mehrere Gruppen'} waren mit mitda da.` }),
    'tip.near': (t, d) => ({ title: 'Fast dein bester Monat', body: d ? `Noch ${d}, dann ist es so weit.` : 'Es fehlt nicht mehr viel.' }),
    'tip.repeat': (t, d) => ({ title: `${d ?? 'Ein Abend'} ist noch frei`, body: t ? `Wieder „${t}“? Ein Tipp, und es steht.` : 'Trag ein, was bei dir läuft.' }),
    'tip.sign': () => ({ title: 'Hängt dein Schild schon?', body: 'An der Tür sieht man es am besten. Wer es scannt, sieht, was bei dir los ist.' }),
    'event.cancelled': (t, d) => ({ title: `Fällt aus: ${t ?? 'ein Event von dir'}`, body: d ?? 'Das findet leider nicht statt.' }),
    'event.moved': (t, d) => ({ title: `Neue Zeit: ${t ?? 'ein Event von dir'}`, body: d ? `Jetzt ${d}` : 'Schau nach, wann es jetzt losgeht.' }),
    'event.newPlace': (t, d) => ({ title: `Neuer Place: ${t ?? 'ein Event von dir'}`, body: d ? `Jetzt: ${d}` : 'Schau nach, wo es jetzt stattfindet.' }),
  },
  // `detail` is what a person wrote (a reason, a message) or a line the caller built in German: it stays as written.
  en: {
    'item.approved': (t) => ({ title: `${t ?? 'Your entry'} is live`, body: 'Everyone sees it in mitda from now on.' }),
    'item.rejected': (t, d) => ({ title: `${t ?? 'Your entry'} needs one more change`, body: d ?? 'Open the entry and adjust it.' }),
    'item.hidden': (t, d) => ({ title: `${t ?? 'Your entry'} is no longer in Discover`, body: d ?? 'We hid it. Get in touch if you have questions.' }),
    'place.published': (t) => ({ title: `${t ?? 'Your Place'} is live now`, body: 'Guests find you in mitda from now on. Share your link.' }),
    'place.changeApproved': (t) => ({ title: t ? `Change to ${t} is live` : 'Your change is live', body: 'Name and address are up to date.' }),
    'place.changeRejected': (t, d) => ({ title: t ? `Change to ${t} needs a little more` : 'Your change needs a little more', body: d ?? 'Open the Place and adjust it.' }),
    'awareness.approved': (t) => ({ title: t ? `Awareness details for ${t} are live` : 'Your awareness details are live', body: 'Everyone sees them in mitda from now on.' }),
    'awareness.rejected': (t, d) => ({ title: t ? `Awareness details for ${t} not accepted` : 'Awareness details not accepted', body: d ?? 'Get in touch if you have questions.' }),
    'message.new': (t, d) => ({ title: 'New message from mitda', body: d ?? 'Open the conversation and answer if you like.' }),
    'item.approvedEdited': (t, d) => ({ title: `${t ?? 'Your entry'} is live`, body: d ? `We adjusted this first: ${d}.` : 'We adjusted a small thing first.' }),
    'item.scheduled': (t) => ({ title: `${t ?? 'Your entry'} is approved`, body: 'It goes live by itself at the time you set.' }),
    'trust.changed': (t, d) => ({ title: 'New status at mitda', body: d ?? 'Look in My Place to see what changes.' }),
    // Admin alerts stay German (owner decision): the team reads German.
    'admin.message': (t, d) => ({ title: t ? `${t} hat geschrieben` : 'Neue Nachricht von einem Place', body: d ?? 'Die Antwort wartet im Eingang.' }),
    'admin.digest': (t, d) => ({ title: 'mitda heute', body: d ?? 'Im Eingang wartet etwas.' }),
    'request.approved': (t) => ({ title: `${t ?? 'Your Place'} is in`, body: 'You can add events and deals now.' }),
    'campaign.low': (t, d) => ({ title: `${d ?? 'A few'} rounds left from ${t ?? 'the brand'}`, body: 'After that the round ends at your Place. Write to us if you need more.' }),
    'terms.changed': (t) => ({ title: `Your quick okay for ${t ?? 'your Place'}`, body: 'We changed our partner terms. What’s new is summed up for you.' }),
    'terms.soon': (t, d) => ({ title: `${t ?? 'Your Place'} still needs your okay`, body: d ? `New partner terms apply from ${d}, and My Place waits for your okay.` : 'It’s about our new partner terms. My Place waits for it otherwise.' }),
    'request.rejected': (t, d) => ({ title: t ? `Request for ${t} didn’t work out` : 'Your request didn’t work out', body: d ?? 'Get in touch if you have questions.' }),
    'tip.first': () => ({ title: 'Your first group is here!', body: 'It’s on “Today” already.' }),
    'tip.morning': (t, d) => ({ title: 'Last night went well', body: `${d ?? 'Several groups'} came with mitda.` }),
    'tip.near': (t, d) => ({ title: 'Almost your best month', body: d ? `${d} more and you’re there.` : 'You’re nearly there.' }),
    'tip.repeat': (t, d) => ({ title: `${d ?? 'An evening'} is still free`, body: t ? `“${t}” again? One tap and it’s set.` : 'Add what’s on at yours.' }),
    'tip.sign': () => ({ title: 'Is your sign up yet?', body: 'The door is the best spot. Whoever scans it sees what’s on at yours.' }),
    'event.cancelled': (t, d) => ({ title: `Cancelled: ${t ?? 'an event of yours'}`, body: d ?? 'Sadly it isn’t happening.' }),
    'event.moved': (t, d) => ({ title: `New time: ${t ?? 'an event of yours'}`, body: d ? `Now ${d}` : 'Check when it starts now.' }),
    'event.newPlace': (t, d) => ({ title: `New Place: ${t ?? 'an event of yours'}`, body: d ? `Now: ${d}` : 'Check where it takes place now.' }),
  },
};

/** Marks a push as one for us admins, so it never reads like a guest's or venue's push on the same phone. */
export const adminTitle = (title: string) => `🛠️ Admin · ${title}`;

/** Pure: push/email text for a notice. `kind` is a plain string because that is what the table stores. */
export function copyOf(n: { kind: string; title?: string; detail?: string }, lang: Lang = 'de'): Copy {
  const make = Object.hasOwn(COPY[lang], n.kind) ? COPY[lang][n.kind as NotifyKind] : undefined;
  const clean = (s?: string) => s?.trim() || undefined;
  if (make && n.kind.startsWith('admin.')) {
    const c = make(clean(n.title), clean(n.detail));
    return { ...c, title: adminTitle(c.title) };
  }
  if (make) return make(clean(n.title), clean(n.detail));
  return lang === 'en' ? { title: 'News in My Place', body: clean(n.detail) ?? 'Have a quick look.' } : { title: 'Neues in Mein Place', body: clean(n.detail) ?? 'Schau kurz rein.' };
}

/** The mail that stands in for a push where none can arrive (docs/tech/MAIL.md): the push title stays the subject. */
export type MailExtra = Pick<Mail, 'title' | 'lines' | 'art' | 'facts' | 'after' | 'footer'> & { cta: string };

// --- People-to-people pushes, the Drop, Folgen, "Wie war's?" (docs/tech/SOCIAL.md, VISITS.md) ---

/** What a text is built from: names, titles and moments. Strings people wrote stay as written; everything else is said per language. */
export type PushArgs = Record<string, string | number | undefined>;
type Text = { kind: SendKind; text: (a: PushArgs, lang: Lang) => Copy; mail?: (a: PushArgs, lang: Lang, c: Copy) => MailExtra };

const str = (v: string | number | undefined) => (typeof v === 'string' ? v.trim() || undefined : undefined);
const num = (v: string | number | undefined) => (typeof v === 'number' ? v : 0);
const by = <T,>(lang: Lang, de: T, en: T) => (lang === 'en' ? en : de);
/** "Sa., 20:00" from `at` + `tz`; with the date when `now` says the weekday alone could mean another week. */
const moment = (a: PushArgs, lang: Lang) => (typeof a.at === 'number' ? whenLabel(a.at, typeof a.now === 'number' ? a.now : a.at, str(a.tz) ?? CITY_TZ, lang) : undefined);
// Why the mail came, in one line: it stands in for a push, and it is the only one about this.
const noPush = (lang: Lang, why: { de: string; en: string }) =>
  by(lang, `${why.de} Auf deinem Konto kommen keine Mitteilungen aufs Handy an, darum als Mail.`, `${why.en} No notifications reach a phone on your account, so it comes by mail.`);
const eventWhy = { de: 'Du hast das Event gemerkt oder eingeplant.', en: 'You saved or planned this event.' };
const roundWhy = { de: 'Es geht um eine Runde, in der du bist oder in die du willst.', en: 'This is about a round you are in or asked to join.' };
const others = (lang: Lang) => by(lang, 'Schau, wer sonst noch Leute sucht.', 'See who else is looking for people.');
/** Label over value, only what is known. */
const facts = (lang: Lang, title: string | undefined, o: { when?: string; where?: string; why?: string }): Mail['facts'] => {
  const rows: [string, string | undefined][] = [[by(lang, 'Wann', 'When'), o.when], [by(lang, 'Wo', 'Where'), o.where], [by(lang, 'Grund', 'Reason'), o.why]];
  return { title, rows: rows.filter((r): r is [string, string] => !!r[1]) };
};
const eventMail = (title: { de: string; en: string }, line: { de: string; en: string }, art?: Mail['art']) => (a: PushArgs, lang: Lang): MailExtra => ({
  title: by(lang, title.de, title.en),
  art,
  lines: [by(lang, line.de, line.en)],
  facts: facts(lang, str(a.title), { when: moment(a, lang), where: str(a.place), why: str(a.reason) }),
  cta: by(lang, 'Zum Event ›', 'To the event ›'),
  footer: noPush(lang, eventWhy),
});
/** A round that changed under somebody: the push's own words, and the way to the page it names. */
const roundMail = (title: { de: string; en: string }, cta = { de: 'Zum Event ›', en: 'To the event ›' }, art?: Mail['art']) => (a: PushArgs, lang: Lang, c: Copy): MailExtra => ({
  title: by(lang, title.de, title.en),
  art,
  lines: [c.body],
  cta: by(lang, cta.de, cta.en),
  footer: noPush(lang, roundWhy),
});
const roundOff = roundMail({ de: 'Die Runde fällt aus.', en: 'The round is off.' });
/** An invitation the person said yes or maybe to: called off or changed, with how it stands now. */
const gatherMail = (title: { de: string; en: string }, line: { de: string; en: string }) => (a: PushArgs, lang: Lang): MailExtra => ({
  title: by(lang, title.de, title.en),
  lines: [by(lang, line.de, line.en)],
  facts: facts(lang, str(a.title), { when: moment(a, lang), where: str(a.place) }),
  cta: by(lang, 'Zur Einladung ›', 'To the invitation ›'),
  footer: noPush(lang, { de: 'Du hast auf diese Einladung geantwortet.', en: 'You answered this invitation.' }),
});
const deCount = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${n} ${many}`);

const TEXT = {
  // Crew (convex/crew.ts, convex/home.ts)
  'crew.joined': {
    kind: 'plans',
    text: (a, l) => by(l, { title: `${str(a.name) ?? 'Jemand'} ist jetzt in deiner Crew`, body: 'Über deinen Crew-Link dazugekommen.' }, { title: `${str(a.name) ?? 'Someone'} is in your crew now`, body: 'Joined through your crew link.' }),
  },
  'crew.plan': {
    kind: 'plans',
    text: (a, l) => by(l, { title: `${str(a.name) ?? 'Deine Crew'} plant was`, body: 'Stimm ab, wo’s hingeht.' }, { title: `${str(a.name) ?? 'Your crew'} is planning something`, body: 'Vote on where to go.' }),
  },
  'crew.out': {
    kind: 'plans',
    text: (a, l) => {
      const event = str(a.event);
      return by(
        l,
        { title: `${str(a.name) ?? 'Jemand aus deiner Crew'} ist heute unterwegs`, body: event ? `${event}. Kommst du mit?` : 'Kommst du mit?' },
        { title: `${str(a.name) ?? 'Someone from your crew'} is out tonight`, body: event ? `${event}. Coming along?` : 'Coming along?' },
      );
    },
  },
  'crew.coming': {
    kind: 'plans',
    text: (a, l) => by(l, { title: `${str(a.name) ?? 'Jemand'} ist dabei`, body: 'Aus deiner Crew kommt jemand mit.' }, { title: `${str(a.name) ?? 'Someone'} is in`, body: 'Someone from your crew is coming along.' }),
  },
  'crew.mutual': {
    kind: 'plans',
    text: (a, l) => by(l, { title: `Du und ${str(a.name) ?? 'jemand'} seid jetzt Crew`, body: 'Ihr wolltet beide wieder zusammen los.' }, { title: `You and ${str(a.name) ?? 'someone'} are crew now`, body: 'You both wanted to go out together again.' }),
  },
  'crew.ask': {
    kind: 'plans',
    text: (a, l) => {
      const title = str(a.title);
      return by(
        l,
        { title: `${str(a.name) ?? 'Jemand'} will dich in der Crew`, body: title ? `Ihr habt zusammen über ${title} abgestimmt.` : 'Ihr habt zusammen abgestimmt.' },
        { title: `${str(a.name) ?? 'Someone'} wants you in the crew`, body: title ? `You both voted on ${title}.` : 'You voted on the same plan.' },
      );
    },
  },
  'crew.yes': {
    kind: 'plans',
    text: (a, l) => by(l, { title: `Du und ${str(a.name) ?? 'jemand'} seid jetzt Crew`, body: `${str(a.name) ?? 'Jemand'} hat Ja gesagt.` }, { title: `You and ${str(a.name) ?? 'someone'} are crew now`, body: `${str(a.name) ?? 'Someone'} said yes.` }),
  },
  'crew.home': {
    kind: 'plans',
    text: (a, l) => by(l, { title: `${str(a.name) ?? 'Jemand'} ist daheim`, body: 'Gut heimgekommen. Gute Nacht.' }, { title: `${str(a.name) ?? 'Someone'} is home`, body: 'Got home fine. Good night.' }),
  },
  // Rounds (convex/rounds.ts)
  'round.no': {
    kind: 'plans',
    text: (a, l) => ({ title: by(l, 'Diesmal klappt’s leider nicht', 'Not this time, sorry'), body: others(l) }),
    mail: (a, l, c) => ({ title: by(l, 'Diesmal nicht.', 'Not this time.'), lines: [by(l, 'Deine Anfrage für die Runde hat diesmal nicht geklappt.', 'Your request to join the round didn’t work out this time.'), c.body], cta: by(l, 'Zum Event ›', 'To the event ›'), footer: noPush(l, roundWhy) }),
  },
  'round.out': { kind: 'plans', text: (a, l) => ({ title: by(l, 'Du bist nicht mehr in der Runde', 'You are no longer in the round'), body: others(l) }), mail: roundMail({ de: 'Du bist nicht mehr in der Runde.', en: 'You are no longer in the round.' }) },
  'round.crew': {
    kind: 'plans',
    text: (a, l) => by(l, { title: `${str(a.name) ?? 'Jemand'} macht eine Runde auf`, body: `${str(a.event) ?? ''}. Nur für die Crew.` }, { title: `${str(a.name) ?? 'Someone'} is opening a round`, body: `${str(a.event) ?? ''}. Crew only.` }),
  },
  'round.meet': {
    kind: 'plans',
    text: (a, l) =>
      by(
        l,
        { title: 'Neuer Treffpunkt', body: `${str(a.name) ?? 'Jemand'} hat den Treffpunkt für ${str(a.event) ?? 'eure Runde'} geändert.` },
        { title: 'New meeting point', body: `${str(a.name) ?? 'Someone'} changed the meeting point for ${str(a.event) ?? 'your round'}.` },
      ),
    mail: roundMail({ de: 'Neuer Treffpunkt.', en: 'New meeting point.' }, { de: 'Zur Runde ›', en: 'To the round ›' }, 'map'),
  },
  'round.ask': {
    kind: 'plans',
    text: (a, l) => by(l, { title: `${str(a.name) ?? 'Jemand'} will mitkommen`, body: 'Sag kurz Ja oder Nein.' }, { title: `${str(a.name) ?? 'Someone'} wants to come along`, body: 'Say a quick yes or no.' }),
    mail: (a, l, c) => ({ title: by(l, 'Jemand will mit.', 'Someone wants in.'), art: 'friend', lines: [`${c.title}${str(a.event) ? `: ${str(a.event)}` : ''}.`, c.body], cta: by(l, 'Ja oder Nein sagen ›', 'Say yes or no ›'), footer: noPush(l, roundWhy) }),
  },
  'round.yes': {
    kind: 'plans',
    text: (a, l) => by(l, { title: `Du bist dabei bei ${str(a.name) ?? 'der Runde'}`, body: 'Treffpunkt und wer noch kommt: in der App.' }, { title: `You are in with ${str(a.name) ?? 'the round'}`, body: 'Meeting point and who else is coming: in the app.' }),
    mail: (a, l, c) => ({ title: by(l, 'Du bist dabei.', 'You are in.'), art: 'blob', lines: [`${c.title}.`, by(l, 'Treffpunkt und wer noch kommt, steht in der Runde.', 'The meeting point and who else is coming are in the round.')], cta: by(l, 'Zur Runde ›', 'To the round ›'), footer: noPush(l, roundWhy) }),
  },
  'round.cancelled': {
    kind: 'plans',
    text: (a, l) => by(l, { title: 'Die Runde fällt aus', body: `${str(a.name) ?? 'Jemand'} hat abgesagt. ${others(l)}` }, { title: 'The round is off', body: `${str(a.name) ?? 'Someone'} cancelled. ${others(l)}` }),
    mail: roundOff,
  },
  // The host's account is gone (users.ts `removeUser`): no name, and it was not us.
  'round.off': { kind: 'plans', text: (a, l) => ({ title: by(l, 'Die Runde fällt aus', 'The round is off'), body: others(l) }), mail: roundOff },
  'round.closed': { kind: 'plans', text: (a, l) => by(l, { title: 'Die Runde fällt aus', body: `Wir haben sie geschlossen. ${others(l)}` }, { title: 'The round is off', body: `We closed it. ${others(l)}` }), mail: roundOff },
  // A quick message in a round: `say` is the key (lib/social.ts), the event is the body.
  'round.say': {
    kind: 'plans',
    text: (a, l) => {
      const name = str(a.name) ?? by(l, 'Jemand', 'Someone');
      const says: Record<string, [string, string]> = {
        onWay: [`${name} ist unterwegs`, `${name} is on the way`],
        here: [`${name} ist da`, `${name} is here`],
        late: [`${name} kommt 10 Min. später`, `${name} will be 10 min late`],
        where: [`${name} fragt: Wo seid ihr?`, `${name} asks: where are you?`],
        cantMake: [`${name} schafft’s nicht`, `${name} can’t make it`],
        home: [`${name} ist daheim`, `${name} is home`],
      };
      const [de, en] = says[str(a.say) ?? ''] ?? [name, name];
      return { title: by(l, de, en), body: str(a.event) ?? '' };
    },
  },
  // Plans (convex/plans.ts)
  'plan.fixed': {
    kind: 'plans',
    text: (a, l) => ({ title: by(l, `Steht fest: ${str(a.title) ?? ''}`, `It’s fixed: ${str(a.title) ?? ''}`), body: [moment(a, l), str(a.place)].filter(Boolean).join(' · ') }),
    // It says it's the only one, so it never reads as the start of a newsletter.
    mail: (a, l) => ({
      title: by(l, 'Steht fest.', 'It’s fixed.'),
      lines: [by(l, 'Jetzt nur noch hingehen.', 'All that’s left is to go.')],
      facts: facts(l, str(a.title), { when: moment(a, l), where: str(a.place) }),
      cta: by(l, 'Zum Plan ›', 'To the plan ›'),
      after: [by(l, 'Wer noch kommt und wo genau es ist, steht im Plan.', 'Who else is coming and where exactly it is: in the plan.')],
      footer: by(l, 'Du hast bei diesem Plan abgestimmt, darum sagen wir dir, wie er ausgeht. Mehr Mails dazu kommen nicht.', 'You voted in this plan, so we tell you how it ends. No more mails about it will follow.'),
    }),
  },
  // Einladungen (convex/gatherings.ts). `answer`: yes, maybe or no; `title`: the invitation's.
  'gathering.reply': {
    kind: 'plans',
    text: (a, l) => {
      const name = str(a.name) ?? by(l, 'Jemand', 'Someone');
      const said = a.answer === 'yes' ? by(l, `${name} ist dabei`, `${name} is in`) : a.answer === 'maybe' ? by(l, `${name} kommt vielleicht`, `${name} might come`) : by(l, `${name} kann nicht`, `${name} can’t make it`);
      return { title: said, body: str(a.title) ?? '' };
    },
  },
  'gathering.changed': {
    kind: 'plans',
    text: (a, l) => ({ title: by(l, `Geändert: ${str(a.title) ?? ''}`, `Changed: ${str(a.title) ?? ''}`), body: [moment(a, l), str(a.place)].filter(Boolean).join(' · ') }),
    mail: gatherMail({ de: 'Geändert.', en: 'Changed.' }, { de: 'So ist es jetzt:', en: 'This is how it is now:' }),
  },
  'gathering.cancelled': {
    kind: 'plans',
    text: (a, l) => ({ title: by(l, `Abgesagt: ${str(a.title) ?? ''}`, `Cancelled: ${str(a.title) ?? ''}`), body: str(a.name) ? by(l, `${str(a.name)} hat abgesagt.`, `${str(a.name)} called it off.`) : by(l, 'Die Einladung fällt aus.', 'The invitation is off.') }),
    mail: gatherMail({ de: 'Abgesagt.', en: 'Cancelled.' }, { de: 'Das findet leider nicht statt:', en: 'Sadly this isn’t happening:' }),
  },
  // "In mitda zeigen" (gatherings.reviewPublish): our answer to the host.
  'gathering.published': {
    kind: 'plans',
    text: (a, l) => ({ title: by(l, 'Jetzt in mitda zu sehen', 'Now showing in mitda'), body: str(a.title) ?? '' }),
  },
  'gathering.declined': {
    kind: 'plans',
    text: (a, l) => ({ title: by(l, 'Bleibt eine Einladung per Link', 'Stays an invitation by link'), body: by(l, `„${str(a.title) ?? ''}“ zeigen wir nicht öffentlich. Dein Link gilt weiter.`, `We are not listing “${str(a.title) ?? ''}” publicly. Your link still works.`) }),
  },
  // Verlosungen (convex/giveaways.ts). `n`: how many the entry won, `prize` the thing in the plural, `at` the deadline.
  'giveaway.joined': {
    kind: 'plans',
    text: (a, l) => ({ title: by(l, `${str(a.name) ?? 'Jemand'} ist mit im Topf`, `${str(a.name) ?? 'Someone'} is in the draw with you`), body: str(a.title) ?? '' }),
  },
  'giveaway.won': {
    kind: 'plans',
    text: (a, l) => {
      const one = num(a.n) === 1;
      return {
        title: one ? by(l, 'Du hast gewonnen!', 'You won!') : by(l, 'Ihr habt gewonnen!', 'You all won!'),
        body: by(l, `${str(a.title) ?? ''}. Sag bis ${moment(a, l) ?? 'morgen'} zu, sonst rückt jemand nach.`, `${str(a.title) ?? ''}. Say yes by ${moment(a, l) ?? 'tomorrow'}, or somebody else moves up.`),
      };
    },
    mail: (a, l, c) => ({
      title: c.title,
      art: 'blob',
      lines: [c.body],
      cta: by(l, 'Zusagen ›', 'Say yes ›'),
      footer: noPush(l, { de: 'Du machst bei dieser Verlosung mit.', en: 'You are taking part in this giveaway.' }),
    }),
  },
  'giveaway.lost': {
    kind: 'plans',
    text: (a, l) => ({ title: by(l, 'Diesmal nicht gezogen', 'Not drawn this time'), body: str(a.extra) ? by(l, `${str(a.title) ?? ''}. Trotzdem für dich: ${str(a.extra)}`, `${str(a.title) ?? ''}. Still yours: ${str(a.extra)}`) : (str(a.title) ?? '') }),
  },
  'giveaway.off': {
    kind: 'plans',
    text: (a, l) => ({ title: by(l, 'Die Verlosung fällt aus', 'The giveaway is off'), body: str(a.title) ?? '' }),
  },
  // `news`: the deal line or who is in front, built by the caller in both languages (lib/plan.ts dealNews).
  'plan.vote': {
    kind: 'plans',
    text: (a, l) => {
      const name = str(a.name) ?? by(l, 'Jemand', 'Someone');
      const front = str(a.front);
      const news = by(l, str(a.news), str(a.newsEn)) ?? (front ? by(l, `Vorn: ${front}`, `In front: ${front}`) : by(l, 'Schau, wie es steht.', 'See how it stands.'));
      return { title: a.out ? by(l, `${name} kann diesmal nicht`, `${name} can’t make it this time`) : by(l, `${name} hat abgestimmt`, `${name} voted`), body: news };
    },
    mail: (a, l, c) => ({
      title: by(l, 'Die erste Stimme.', 'The first vote.'),
      lines: [`${c.title}.`, c.body],
      cta: by(l, 'Ansehen, wie es steht ›', 'See how it stands ›'),
      footer: by(l, 'Du hast diesen Plan gemacht, darum sagen wir dir, dass die erste Stimme da ist. Wie es weitergeht, steht im Plan; wenn er feststeht, kommt noch eine Mail.', 'You made this plan, so we tell you the first vote is in. The rest is in the plan; one more mail comes when it is fixed.'),
    }),
  },
  // Changes to an event (convex/changes.ts): the venue's reason stays as written.
  'event.cancelled': { kind: 'plans', text: (a, l) => COPY[l]['event.cancelled']([str(a.title), str(a.place)].filter(Boolean).join(', ') || undefined, str(a.reason)), mail: eventMail({ de: 'Fällt aus.', en: 'Cancelled.' }, { de: 'Das findet leider nicht statt:', en: 'Sadly this isn’t happening:' }) },
  'event.moved': { kind: 'plans', text: (a, l) => COPY[l]['event.moved'](str(a.title), [moment(a, l), str(a.place)].filter(Boolean).join(' · ') || undefined), mail: eventMail({ de: 'Neue Zeit.', en: 'New time.' }, { de: 'Ein Event von dir hat sich geändert. So ist es jetzt:', en: 'An event of yours has changed. This is how it is now:' }, 'clock') },
  'event.newPlace': { kind: 'plans', text: (a, l) => COPY[l]['event.newPlace'](str(a.title), str(a.place)), mail: eventMail({ de: 'Neuer Place.', en: 'New Place.' }, { de: 'Ein Event von dir ist umgezogen. So ist es jetzt:', en: 'An event of yours has moved. This is how it is now:' }, 'map') },
  // Folgen (convex/follows.ts): what a place or organizer published within the bundling window. One item keeps its own
  // wording; several are counted, with their titles. `name` is the title: no "im/in der", which German can't guess.
  'follow.news': {
    kind: 'places',
    text: (a, l) => {
      const [events, deals, one, titles] = [num(a.events), num(a.deals), str(a.one), str(a.titles) ?? ''];
      const single: Record<string, [string, string]> = { event: ['Neu', 'New'], series: ['Neue Reihe', 'New series'], deal: ['Neuer Deal', 'New deal'] };
      if (one && single[one]) return { title: str(a.name) ?? 'mitda', body: `${by(l, ...single[one])}: ${titles}` };
      const counts = by(
        l,
        [events ? deCount(events, 'neues Event', 'neue Events') : '', deals ? deCount(deals, 'neuer Deal', 'neue Deals') : ''].filter(Boolean).join(' und '),
        [events ? `${events} new event${events === 1 ? '' : 's'}` : '', deals ? `${deals} new deal${deals === 1 ? '' : 's'}` : ''].filter(Boolean).join(' and '),
      );
      return { title: str(a.name) ?? 'mitda', body: titles ? `${counts}: ${titles}` : counts };
    },
  },
  // "Wie war's?" (convex/visits.ts)
  'visit.ask': {
    kind: 'morning',
    text: (a, l) => by(l, { title: 'Wie war’s gestern?', body: `${str(a.name) ?? ''}: Sag’s uns mit einem Tippen.` }, { title: 'How was last night?', body: `${str(a.name) ?? ''}: Tell us with one tap.` }),
  },
  // Wochenend-Drop (convex/drop.ts): the title as written, or its translation. Never names alcohol (docs/tech/AGE.md rule 8): the same text goes to every age.
  'drop.out': {
    kind: 'drop',
    text: (a, l) => ({ title: by(l, str(a.title), str(a.titleEn) ?? str(a.title)) ?? 'Wochenend-Drop', body: by(l, 'Deine Tipps fürs Wochenende sind da.', 'Your picks for the weekend are here.') }),
  },
  // An announcement (convex/announcements.ts): the caller wrote both languages (lib/announce.ts `pushCopy`). To venues it goes as `default`.
  'news.out': { kind: 'news', text: (a, l) => ({ title: by(l, str(a.title), str(a.titleEn) ?? str(a.title)) ?? 'mitda', body: by(l, str(a.body), str(a.bodyEn) ?? str(a.body)) ?? '' }) },
  // Changed Nutzungsbedingungen (convex/legal.ts `tellAccounts`). No switch: it is about their contract.
  'account.terms': { kind: 'default', text: (a, l) => ({ title: by(l, `Kurz dein Okay${comma(a.name)}`, `Your quick okay${comma(a.name)}`), body: by(l, 'Wir haben unsere Nutzungsbedingungen geändert. Was neu ist, steht kurz gesagt da.', 'We changed our terms of use. What’s new is summed up for you.') }) },
  'account.termsSoon': {
    kind: 'default',
    text: (a, l) => {
      const day = num(a.from) ? longDate(num(a.from), l) : '';
      return { title: by(l, `Dein Okay fehlt noch${comma(a.name)}`, `We still need your okay${comma(a.name)}`), body: by(l, `Neue Nutzungsbedingungen ab ${day}. Mit deinem Okay läuft dein Konto weiter, ohne pausiert es.`, `New terms of use from ${day}. With your okay your account goes on, without it it pauses.`) };
    },
  },
  // To admins, written by the caller in German (owner decision: admin alerts stay German).
  admin: { kind: 'default', text: (a) => ({ title: adminTitle(str(a.title) ?? 'mitda'), body: str(a.body) ?? '' }) },
} satisfies Record<string, Text>;

export type PushKey = keyof typeof TEXT;

/** Pure: the push for one recipient's language, its kind, and the mail that stands in for it where the text has one. */
export function pushText(key: PushKey, args: PushArgs, lang: Lang): Copy & { kind: SendKind; mail?: MailExtra } {
  const t: Text = TEXT[key];
  const copy = t.text(args, lang);
  return { ...copy, kind: t.kind, mail: t.mail?.(args, lang, copy) };
}

// What someone on their way has to notice: these make a sound on an iPhone, where a push without one stays silent
// (Android's channels sound by themselves). Everything else stays quiet there.
const URGENT: ReadonlySet<PushKey> = new Set<PushKey>(['round.meet', 'round.yes', 'round.out', 'round.cancelled', 'round.closed', 'round.off', 'event.cancelled', 'event.moved', 'event.newPlace', 'gathering.changed', 'gathering.cancelled']);
export const isUrgent = (key: PushKey, args: PushArgs = {}) => URGENT.has(key) || (key === 'round.say' && args.say === 'where');
export const isPushKey = (key: string): key is PushKey => Object.hasOwn(TEXT, key);

/** The args of `follow.news` for a bundle: one item keeps its own wording, several are counted (a series is an event). */
export function newsArgs(items: readonly { kind: 'event' | 'series' | 'deal'; title: string }[]): PushArgs {
  if (items.length === 1) return { one: items[0].kind, titles: items[0].title };
  const deals = items.filter((i) => i.kind === 'deal').length;
  const shown = items.slice(0, 3).map((i) => i.title).join(', ');
  return { events: items.length - deals, deals, titles: items.length > 3 ? `${shown} …` : shown };
}

/** The window in which what a place or organizer publishes becomes one push: ten minutes, as event changes (lib/changes.ts). */
const BUNDLE_MS = DEBOUNCE_MS;
/** Folgen pushes wait out the night: from 23:00 they come at 08:00, with everything published until then. */
const QUIET = { from: 23, to: 8 };
/**
 * When a bundle that starts `now` goes out, in the city's time. `startsAt`: when its item begins; one that would have
 * begun by then (in ten minutes, or before the night's hold ends) goes out at once: late news is no news.
 */
export function bundleAt(now: number, tz: string, startsAt?: number) {
  const soon = now + BUNDLE_MS;
  const w = wallClock(soon, tz);
  const at = w.h >= QUIET.to && w.h < QUIET.from ? soon : fromWallClock(w.y, w.m, w.h >= QUIET.from ? w.d + 1 : w.d, QUIET.to, tz);
  return startsAt !== undefined && startsAt <= at ? now : at;
}

type PushJob = { userIds: Id<'users'>[]; key: string; args: Record<string, string | number>; url: string; kind?: string; mail?: boolean };
const pushToUsers = makeFunctionReference<'action', PushJob>('notify:pushToUsers');

/**
 * A push after the mutation commits: for people-to-people moments (rounds, crew, follows; docs/tech/SOCIAL.md), the
 * Drop and admin alerts. No activity row. Each person gets the text in their language, on the kind's channel, and only
 * while that kind is switched on (convex/notify.ts). `kind`: instead of the text's own (a saved event's change is
 * "Places und Events"). `mail: false`: not the stand-in mail for accounts no push reaches (only a plan's first vote is mailed).
 */
export async function pushTo(ctx: MutationCtx, userIds: Id<'users'>[], key: PushKey, args: PushArgs, url: string, opts: { kind?: SendKind; mail?: boolean } = {}) {
  if (userIds.length === 0) return;
  const clean = Object.fromEntries(Object.entries(args).filter((e): e is [string, string | number] => e[1] !== undefined));
  await ctx.scheduler.runAfter(0, pushToUsers, { userIds, key, args: clean, url, ...opts });
}

/** Everyone on our team. */
export async function adminIds(ctx: QueryCtx) {
  const admins = await ctx.db
    .query('users')
    .withIndex('by_admin', (q) => q.eq('isAdmin', true))
    .take(100);
  return admins.filter((u) => !u.bannedAt).map((u) => u._id);
}

/** A push to every admin. */
export const tellAdmins = async (ctx: MutationCtx, text: { title: string; body: string }, url: string) => pushTo(ctx, await adminIds(ctx), 'admin', text, url);
