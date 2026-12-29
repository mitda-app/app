// "Meine Daten" (GDPR Art. 15 and 20, docs/tech/LEGAL.md "Data access"): everything tied to one account, as a JSON
// text a person can read. German labels, since the privacy text is German. Other people appear only where the person
// already sees them (the crew's first names); secrets (tokens, device hashes) are left out.
import { components } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import type { MutationCtx } from './_generated/server';
import { lookFor } from './moderation';
import { worthFor } from './worth';
import { normalEmail } from './lib/loginCode';
import { tasteFor } from './taste';

const iso = (ms: number | undefined) => (ms === undefined ? undefined : new Date(ms).toISOString());
const GONE = '(gelöscht)';

/** What the phone keeps for the ranking and sends along for this file only (src/utils/learn.ts, src/hooks/use-seen.ts). Nothing of it is stored. */
export type DeviceData = { opened: string[]; shown: Record<string, number> };

/** Called by `users.exportData`, which checks who asks and how often. */
export async function myData(ctx: MutationCtx, userId: Id<'users'>, device?: DeviceData): Promise<string> {
  const user = await ctx.db.get(userId);
  if (!user) return '{}';
  const titles = new Map<string, Promise<string>>();
  /** An event's title, or the name of a place, venue, series or person (first name). Read once per id. */
  const named = (table: 'events' | 'places' | 'organizers' | 'eventSeries' | 'users', id: string | undefined) => {
    if (!id) return undefined;
    if (!titles.has(id)) {
      const docId = ctx.db.normalizeId(table, id);
      titles.set(
        id,
        (async () => {
          const doc = docId && (await ctx.db.get(docId));
          if (!doc) return GONE;
          return ('title' in doc ? doc.title : doc.name?.trim().split(/\s+/)[0]) || GONE;
        })(),
      );
    }
    return titles.get(id);
  };
  /** A `seenKey` of the ranking: an event, a place or a series. */
  const seenName = async (key: string) => {
    const table = (['events', 'places', 'eventSeries'] as const).find((name) => ctx.db.normalizeId(name, key));
    return table ? named(table, key) : GONE;
  };
  const learned = await tasteFor(ctx, userId);
  const item = (x: { eventId?: string; placeId?: string }) => (x.eventId ? named('events', x.eventId) : named('places', x.placeId));
  const all = <T>(rows: T[], out: (row: T) => Promise<Record<string, unknown>> | Record<string, unknown>) => Promise.all(rows.map(out));
  const by = <T extends 'votes' | 'follows' | 'roundMembers' | 'roundSays' | 'roundLive' | 'redemptions' | 'reports' | 'devices' | 'pushTokens' | 'notifications' | 'memberships' | 'requests' | 'crewLinks' | 'crewAsks' | 'signIns' | 'messages'>(table: T, n: number) =>
    // Each of these has a `by_user` index that starts with the user.
    (ctx.db.query(table) as any).withIndex('by_user', (q: any) => q.eq('userId', userId)).order('desc').take(n) as Promise<Doc<T>[]>;

  // shortcut: the newest rows per table up to these caps (as account deletion, convex/users.ts); page the export if an account ever has more.
  const [emails, plans, votes, lists, evenings, follows, crewLinks, crewOut, crewHome, rounds, roundMembers, roundSays, roundMates, roundLive, visits, redemptions, reports, devices, pushTokens, notifications, memberships, requests, signIns, messages] =
    await Promise.all([
      ctx.runQuery(components.authEmail.verifiedEmails.getEmails, { userId }),
      ctx.db.query('plans').withIndex('by_creator', (q) => q.eq('creatorId', userId)).order('desc').take(500),
      by('votes', 2000),
      ctx.db.query('lists').withIndex('by_owner', (q) => q.eq('ownerId', userId)).take(200),
      ctx.db.query('evenings').withIndex('by_creator', (q) => q.eq('creatorId', userId)).order('desc').take(500),
      by('follows', 1000),
      by('crewLinks', 500),
      ctx.db.query('crewOut').withIndex('by_user_day', (q) => q.eq('userId', userId)).take(50),
      ctx.db.query('crewHome').withIndex('by_user_day', (q) => q.eq('userId', userId)).take(50),
      ctx.db.query('rounds').withIndex('by_host', (q) => q.eq('hostId', userId)).take(200),
      by('roundMembers', 200),
      by('roundSays', 200),
      ctx.db.query('roundMates').withIndex('by_pair', (q) => q.eq('userId', userId)).take(1000),
      by('roundLive', 50),
      ctx.db.query('visits').withIndex('by_user_day', (q) => q.eq('userId', userId)).order('desc').take(2000),
      by('redemptions', 1000),
      by('reports', 500),
      by('devices', 50),
      by('pushTokens', 50),
      by('notifications', 1000),
      by('memberships', 50),
      by('requests', 200),
      by('signIns', 10),
      by('messages', 2000),
    ]);

  // Every address the account proved, as its deletion takes them (users.removeUser).
  const addresses = new Set([...emails.map((e: { email: string }) => e.email), ...signIns.flatMap((s) => s.email ?? [])].map(normalEmail));
  const mails = (await Promise.all([...addresses].map((to) => ctx.db.query('mails').withIndex('by_to', (q) => q.eq('to', to)).order('desc').take(500)))).flat();

  const data = {
    Hinweis: [
      `Alles, was mitda zu deinem Konto gespeichert hat. Stand: ${iso(Date.now())}. Zeiten sind in UTC.`,
      'Die Namen der Felder sind deutsch, einzelne Werte sind Kürzel aus der App (zum Beispiel „open“ für offen).',
      'Nicht enthalten, weil es nur auf deinem Gerät liegt: dein genaues Zuhause für den Heimweg, deine Gast-Kennung, deine Einstellungen.',
      'Unter „Für deine Tipps“ steht, was mitda aus deinen Plänen, Listen, Deals und Antworten über deinen Geschmack ableitet, und was dieses Gerät sich dafür merkt. Das Gerät hat seinen Teil nur für diese Datei mitgeschickt; gespeichert haben wir ihn nicht.',
      'Nicht enthalten, weil es keiner Person zugeordnet ist: die anonyme Zählung, welche Tipps gezeigt und geöffnet wurden. Sie trägt weder dein Konto noch dein Gerät und lässt sich deshalb auch nicht heraussuchen. Du schaltest sie unter Konto → App → „Nutzung mitzählen“ ab.',
      'Nicht enthalten, aber auf Anfrage per Mail an hallo@mitda.de: die Kennung deiner Anmeldung mit Apple oder Google, Einträge im Sicherheitsprotokoll, Sperren und, wenn du zum Team eines Places gehörst, das Änderungsprotokoll.',
      'Andere Personen stehen hier nur, wo du sie in der App ohnehin siehst. Bei Nachrichten stehen deshalb nur deine eigenen; unsere Antworten und die deines Teams liest du in der Unterhaltung in der App.',
    ],
    Konto: {
      Name: user.name,
      'E-Mail-Adressen': emails.map((e: { email: string }) => e.email),
      // Apple and Google: the address the provider verified, kept per way in (docs/tech/AUTH.md "Linking").
      Anmeldungen: signIns.map((s) => ({ Mit: s.method, 'E-Mail-Adresse': s.email, Seit: iso(s._creationTime) })),
      'Angelegt am': iso(user._creationTime),
      'Einrichtung abgeschlossen am': iso(user.setupDoneAt),
      Interessen: user.allInterests ? 'alle' : user.interests,
      Geburtsmonat: user.birthYear ? `${user.birthYear}-${String(user.birthMonth ?? 1).padStart(2, '0')}` : undefined,
      'Zuerst angegebener Geburtsmonat': user.birthLocked ? `${user.birthLocked.year}-${String(user.birthLocked.month).padStart(2, '0')}` : undefined,
      'Wochenend-Drop': user.dropOptIn ?? false,
      'Mitteilungen aus': user.pushOff ?? [],
      'Mails abbestellt': user.mailOff ?? [],
      Sprache: user.lang ?? null,
      'Crew sieht, was ich mir merke': user.crewVisible ?? true,
      'Weniger davon': user.less && {
        Kategorien: user.less.categories,
        Places: await Promise.all(user.less.places.map((id) => named('places', id))),
        Reihen: await Promise.all(user.less.series.map((id) => named('eventSeries', id))),
        'Abgeschaltete Arten von Tipps': user.less.kinds ?? [],
      },
      'Nutzungsbedingungen zugestimmt': user.terms && { Version: user.terms.version, Am: iso(user.terms.at) },
      'Über neue Nutzungsbedingungen informiert': user.termsNotice?.at && { Version: user.termsNotice.version, Am: iso(user.termsNotice.at), Wie: user.termsNotice.how === 'app' ? 'in der App' : 'per E-Mail' },
      'Aus meiner Crew entfernt': user.crewRemoved?.length ? `${user.crewRemoved.length} Personen` : undefined,
      'Gesperrt seit': iso(user.bannedAt),
    },
    // The profile the ranking works with (convex/taste.ts, docs/tech/RANKING.md): derived, so it is listed as what it is.
    'Für deine Tipps': {
      Hinweis: 'Werte von 0 bis 1: wie sehr etwas nach dem, was du in mitda getan hast, dein Ding ist. Ab 0,3 zählt eine Kategorie als „Dein Ding“.',
      'Kategorien, die du magst': learned.taste,
      'Eigenschaften von Places, die du magst (Preis, drinnen oder draußen, Stichworte, Ort)': learned.traits,
      'Places, die einem deiner Places ähneln': await Promise.all(Object.entries(learned.like).map(async ([id, from]) => ({ Place: await named('places', id), 'Ähnelt': from }))),
      'Places, die Leute mit ähnlichem Geschmack mögen': await Promise.all(learned.also.map((id) => named('places', id))),
      'Auf diesem Gerät gemerkt': device && {
        'Schon geöffnet (wird seltener empfohlen)': await Promise.all(device.opened.map(seenName)),
        'Gezeigt und nicht geöffnet (rutscht nach unten)': await Promise.all(Object.entries(device.shown).map(async ([key, times]) => ({ Was: await seenName(key), 'In so vielen Sitzungen': times }))),
      },
    },
    Pläne: await all(plans, async (p) => ({
      'Erstellt am': iso(p._creationTime),
      Status: p.status,
      'Mein Name im Plan': p.creatorName,
      Optionen: await Promise.all([...p.eventIds.map((id) => named('events', id)), ...(p.placeIds ?? []).map((id) => named('places', id))]),
      Abend: iso(p.at),
      Ergebnis: await item({ eventId: p.winnerId, placeId: p.winnerPlaceId }),
    })),
    Stimmen: await all(votes, async (v) => ({ 'Abgegeben am': iso(v._creationTime), 'Mein Name': v.displayName, Für: (await item(v)) ?? 'Ich kann diesmal nicht' })),
    Listen: await all(lists, async (l) => ({
      Titel: l.title,
      'Erstellt am': iso(l._creationTime),
      Einträge: await Promise.all(l.items.map((i) => named(i.kind === 'event' ? 'events' : 'places', i.id))),
    })),
    // Einladungen (convex/gatherings.ts): the ones they host, with the address while it is kept, and their answers.
    Einladungen: await all(await ctx.db.query('gatherings').withIndex('by_host', (q) => q.eq('hostId', userId)).order('desc').take(200), async (g) => ({
      'Erstellt am': iso(g._creationTime),
      Titel: g.title,
      Kategorie: g.category,
      Text: g.note,
      Beginn: iso(g.startsAt),
      Status: g.status,
      'Mein Name': g.hostName,
      'Anfrage für Entdecken': g.publishRequest && { Stand: g.publish, Plätze: g.publishRequest.maxGuests, 'Nur ab 18': g.publishRequest.adultsOnly, Stadtteil: g.publishRequest.district, Kontakt: g.publishRequest.contact, 'Unsere Antwort': g.publishReply, 'Was der KI auffiel': await lookFor(ctx, g._id), 'Ob es sich lohnt, laut KI': await worthFor(ctx, g._id) },
      Wo: g.where.kind === 'place' ? await named('places', g.where.placeId) : g.where.kind === 'spot' ? g.where.label : (g.where.address ?? 'Adresse gelöscht'),
    })),
    'Antworten auf Einladungen': await all(await ctx.db.query('gatheringReplies').withIndex('by_user', (q) => q.eq('userId', userId)).order('desc').take(500), async (r) => ({
      'Abgegeben am': iso(r._creationTime),
      'Mein Name': r.displayName,
      Antwort: r.answer,
      Einladung: (await ctx.db.get(r.gatheringId))?.title,
    })),
    // Verlosungen (convex/giveaways.ts): kept until 30 days after the event.
    Verlosungen: await all(await ctx.db.query('giveawayMembers').withIndex('by_user', (q) => q.eq('userId', userId)).order('desc').take(500), async (m) => {
      const [g, entry] = await Promise.all([ctx.db.get(m.giveawayId), ctx.db.get(m.entryId)]);
      return { 'Mitgemacht am': iso(m._creationTime), Was: g && `${g.count} ${g.prize}`, Event: g && (await named('events', g.eventId)), Gezogen: !!entry && entry.state !== 'in', Zugesagt: m.answer, 'Am Einlass': iso(m.arrivedAt) };
    }),
    'Heimweg begleiten': await all(await ctx.db.query('homeReminders').withIndex('by_user', (q) => q.eq('userId', userId)).take(20), (r) => ({ Für: r.title, Ab: iso(r.at ?? r.after), 'Zuhause (gerundet)': r.home })),
    'Gespeicherte Abende': await all(evenings, async (e) => ({
      'Erstellt am': iso(e._creationTime),
      'Mein Name': e.creatorName,
      Stationen: await Promise.all(e.stops.map(async (s) => ({ Was: await named(s.kind === 'event' ? 'events' : 'places', s.id), Um: iso(s.at) }))),
    })),
    'Folge ich': await all(follows, async (f) => ({ Seit: iso(f._creationTime), Wem: await (f.placeId ? named('places', f.placeId) : named('organizers', f.organizerId)) })),
    Crew: {
      'Verbunden mit': await all(crewLinks, async (c) => ({ Seit: iso(c._creationTime), Vorname: await named('users', c.mateId) })),
      // A no from the other side is theirs, not in here: the app never shows it either.
      'Von mir gefragt oder ausgeblendet': await all(await by('crewAsks', 500), async (c) => ({ Am: iso(c._creationTime), Vorname: await named('users', c.mateId), Was: c.state === 'hidden' ? 'ausgeblendet' : 'gefragt' })),
      'Hat mich gefragt': await all(await ctx.db.query('crewAsks').withIndex('by_mate', (q) => q.eq('mateId', userId)).filter((q) => q.neq(q.field('state'), 'hidden')).take(500), async (c) => ({ Am: iso(c._creationTime), Vorname: await named('users', c.userId), 'Meine Antwort': c.state === 'no' ? 'nein' : 'offen' })),
      'Heute unterwegs': await all(crewOut, async (o) => ({ Nacht: o.day, Wo: await named('events', o.eventId), 'Dabei aus der Crew': o.joined.length })),
      'Bin daheim': crewHome.map((h) => ({ Nacht: h.day, Um: iso(h.at) })),
    },
    'Offene Runden': {
      'Von mir': await all(rounds, async (r) => ({
        Event: await named('events', r.eventId),
        Beginn: iso(r.startsAt),
        'Wir sind': r.groupSize,
        'Freie Plätze': r.spots,
        Stichworte: r.tags,
        'Nur für die Crew': r.crewOnly ?? false,
        Treffpunkt: r.meet,
        Erkennungszeichen: r.sign,
      })),
      'Angefragt oder dabei': await all(roundMembers, async (m) => {
        const round = await ctx.db.get(m.roundId);
        return { Event: round ? await named('events', round.eventId) : GONE, Seit: iso(m._creationTime), Status: m.status };
      }),
      'Kurze Nachrichten am Abend': roundSays.map((s) => ({ Nachricht: s.say, Um: iso(s.at) })),
      'Gerne wieder?': await all(roundMates, async (m) => ({ Nacht: m.day, Event: await named('events', m.eventId), 'Meine Antwort': m.wanted === undefined ? 'offen' : m.wanted ? 'ja' : 'nein' })),
    },
    'Wie war’s?': await all(visits, async (v) => ({ Nacht: v.day, Wo: await item(v), 'Woran wir es erkannt haben': v.hint, 'Meine Antwort': v.rating ?? 'offen' })),
    // After 90 days a redemption loses its link to the account (redemptions.anonymize), so only newer ones are here.
    'Eingelöste Deals': await all(redemptions, async (r) => ({
      Nacht: r.day,
      Place: await named('places', r.placeId),
      Deal: r.perk,
      Bedingung: r.condition,
      Personen: r.groupSize,
      Alkoholfrei: r.alcoholFree,
      'Aktiviert am': iso(r.activatedAt),
      'Hinweis zum Standort': r.locationFlag,
    })),
    Meldungen: await all(reports, async (r) => ({
      'Gemeldet am': iso(r._creationTime),
      Über: r.kind === 'round' || r.kind === 'gathering' ? r.context : await named(r.kind === 'event' ? 'events' : 'places', r.targetId),
      Grund: r.reason,
      Notiz: r.note,
      Name: r.name,
      'E-Mail': r.email,
      Status: r.status,
      'Erledigt am': iso(r.resolvedAt),
    })),
    // The device hash and the push token are left out: they are keys, not something to read.
    Geräte: devices.map((d) => ({ Plattform: d.platform, 'Zuletzt genutzt': iso(d.lastSeen), 'Als echtes Gerät bestätigt': d.attested ?? false })),
    'Mitteilungen aufs Handy': [...pushTokens, ...roundLive].map((p) => ({ Plattform: p.platform, 'Angemeldet am': iso(p._creationTime), Wofür: 'roundId' in p ? 'Runde auf dem Sperrbildschirm' : 'Push' })),
    'Mitteilungen in der App': notifications.map((n) => ({ Am: iso(n._creationTime), Art: n.kind, Über: n.title, Text: n.detail, 'Gelesen am': iso(n.readAt) })),
    // Only what this person wrote: the other side's answers are theirs, and stay readable in the app's conversation.
    'Meine Nachrichten': await all(messages, async (m) => {
      const thread = await ctx.db.get(m.threadId);
      const request = thread?.requestId && (await ctx.db.get(thread.requestId));
      return {
        Am: iso(m._creationTime),
        'Unterhaltung mit mitda für': thread?.organizerId ? await named('organizers', thread.organizerId) : request ? request.venueName : undefined,
        Per: m.via === 'mail' ? 'E-Mail' : 'App',
        Absender: m.sender,
        Betreff: m.subject,
        'Geht um': m.about?.title,
        Text: m.raw ?? m.body,
        Anhänge: m.attachments?.map((a) => a.name),
      };
    }),
    // convex/mails.ts: that a mail went to one of these addresses and what became of it; its text is not kept.
    'Mails an dich': mails.map((m) => ({ Am: iso(m._creationTime), An: m.to, Art: m.kind, Stand: m.state, 'Stand vom': iso(m.stateAt), Grund: m.reason })),
    'Mein Place': {
      Teams: await all(memberships, async (m) => ({ Place: await named('organizers', m.organizerId), Rolle: m.role, Seit: iso(m._creationTime) })),
      Anfragen: requests.map((r) => ({
        'Gestellt am': iso(r._creationTime),
        Art: r.kind,
        Place: r.venueName,
        Adresse: r.address,
        Ansprechperson: r.contactName,
        Kontakt: r.contact,
        Nachricht: r.message,
        Status: r.status,
        Absagegrund: r.rejectReason,
      })),
    },
  };
  return JSON.stringify(data, null, 2);
}
