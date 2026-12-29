import type { FunctionReference, FunctionReturnType } from 'convex/server';
import { Asset } from 'expo-asset';
import { Directory, File } from 'expo-file-system';

import { api } from '@convex/_generated/api';
import { DROP_TTL_MS } from '@convex/lib/drop';
import { planState } from '@convex/lib/plan';
import { rank, type Viewer } from '@convex/lib/rank';
import { CITY_TZ, endOf, feedWindow, HOUR, nightDay, type FeedRange } from '@convex/lib/time';
import { pictureIndexFor, pictures } from '@/components/avatar-stack';
import { categoryIcons } from '@/components/media';
import { brandArtFor, icons } from '@/constants/theme';
import { savedCity } from '@/hooks/use-city';
import { openedBefore } from '@/hooks/use-seen';
import { i18n, t } from '@/i18n';
import { pushData } from '@/live/heimweg-core';
import { LIVE_URL } from '@/live/heimweg-store';
import { queryClock } from '@/utils/clock';
import { convex } from '@/utils/convex';
import { formatDay, formatRun, formatShort, formatTime } from '@/utils/format';
import { guestToken, rememberedPlans, store } from '@/utils/guest';
import { hashString } from '@/utils/hash';

import { crewSlots, expire, lastStart, names, nextSlots, tonightSlots, type Card, type CrewOut, type CrewPlan, type Entry, type Kind, type Slot } from './core';
import { target } from './target';

// The home-screen widgets of both platforms (docs/design/SYSTEM_INTEGRATION.md "Home-screen widgets"). A widget can't
// fetch: the app writes each one a timeline of cards (core.ts) whenever it comes to the front or leaves. Where the
// cards go is the platform's `target`: iOS's widget extension, or the Android module that draws them itself. On iOS
// the server's silent `crew` push (convex/crew.ts) also rewrites the Crew widget with the app closed (index.ios.ts).

/** Who the cards are for: `rank`'s viewer, as the feed builds it. */
export type WidgetViewer = { authed: boolean; age?: number; interests?: string[]; less?: Viewer['less'] };
/** What the server says about the crew tonight, in the push and from `crew.out`. */
export type CrewState = { name: string; title?: string; startsAt?: number }[];

const NIGHTS: FeedRange[] = ['tonight', 'tomorrow', 'day2', 'day3', 'day4', 'day5', 'day6'];
/** Per night: the lead, two rows, and two more to move up when those end. */
const PER_NIGHT = 5;
/** The week of "Heute Abend" is fetched again this often; in between only what changes by the minute is. */
const TONIGHT_EVERY_MS = 30 * 60_000;
/** "Wie war's?" stays until the early afternoon. */
const ASK_MS = 8 * HOUR;
// shortcut: the widget extension has about 30 MB and decodes the file whole, so a big photo is left out by its file
// size; resize on the device (expo-image-manipulator) if good photos start going missing.
const MAX_IMAGE_BYTES = 1_500_000;
// "2": what is kept changed shape with the app's pictures (1.59); the push task must not read the old one.
export const CREW_KEY = 'mitda.widgets.crew2';
const IMAGES_KEY = 'mitda.widgets.images';

const KINDS: Kind[] = ['HeuteAbend', 'AlsNaechstes', 'Crew'];
const link = (path: string) => `${LIVE_URL}${path.replace(/^\//, '')}`;
/** An icon of the theme's map under the platform's own name: the widget draws an SF Symbol on iOS, a Material Symbol on Android. */
const glyph = (name: keyof typeof icons) => icons[name][process.env.EXPO_OS === 'ios' ? 'ios' : 'android'] as string;
/** What a widget shows until its first cards arrive. */
const first = (kind: Kind): Card =>
  kind === 'Crew' ? { mark: glyph('crew'), title: t('widgets.noCrewTitle'), line: t('widgets.noCrewLine'), url: '/crew' } : kind === 'AlsNaechstes' ? nextEmpty() : empty();
const linked = (card: Card): Card => ({ ...card, url: link(card.url) });

function write(kind: Kind, slots: Slot[]) {
  target?.write(kind, slots.map((s) => ({ from: s.from, card: linked(s.card) })), linked(first(kind)));
  // Which pictures each widget still shows: the rest is deleted (`sweep`).
  const used = { ...store.json<Record<string, string[]>>(IMAGES_KEY, {}), [kind]: slots.flatMap((s) => s.card.image ?? []) };
  store.set(IMAGES_KEY, JSON.stringify(used));
}

function dir() {
  const uri = target?.dir();
  if (!uri) return undefined;
  const folder = new Directory(uri);
  // iOS's shared folder exists; Android's is the app's own and is made on first use.
  if (!folder.exists) folder.create({ intermediates: true, idempotent: true });
  return folder;
}

/**
 * Pictures found too big: not fetched again. Without it the file, unused, was swept and downloaded anew every sync.
 * shortcut: in memory, so a cold start fetches each big one once more; keep it in `store` if that shows in data use.
 */
const tooBig = new Set<string>();

/** The picture as a file the widget can read, or nothing (no picture, offline, too big): the card is then type only. */
async function picture(item: { image: string | null; noImage: boolean }): Promise<string | undefined> {
  if (!item.image || item.noImage || tooBig.has(item.image)) return undefined;
  try {
    const folder = dir();
    if (!folder) return undefined;
    const file = new File(folder, `${hashString(item.image)}.img`);
    if (!file.exists) await File.downloadFileAsync(item.image, file);
    if (file.size <= MAX_IMAGE_BYTES) return file.uri;
    tooBig.add(item.image);
    file.delete();
    return undefined;
  } catch {
    return undefined;
  }
}

/** A person's picture, the one `AvatarStack` shows for that name, as a file the widget can read; nothing until `copyFaces` has run once. */
function face(name: string): string | undefined {
  const uri = target?.dir();
  if (!uri) return undefined;
  const file = new File(new Directory(uri), `face-${pictureIndexFor(name)}.png`);
  return file.exists ? file.uri : undefined;
}
const faces = (list: string[]) => list.flatMap((name) => face(name) ?? []);
/** Every picture as a file, in `pictures` order, for a layout that picks by the name itself (the Runde's Live Activity); empty until `copyFaces` has run once. */
export function faceFiles(): string[] {
  const uri = target?.dir();
  if (!uri) return [];
  const files = pictures.map((_: number, i: number) => new File(new Directory(uri), `face-${i}.png`));
  return files.every((f) => f.exists) ? files.map((f) => f.uri) : [];
}

/** The app's pictures for people, copied to where the widgets read. Once: they never change. */
async function copyFaces() {
  try {
    const folder = dir();
    if (!folder) return;
    await Promise.all(
      pictures.map(async (picture: number, i) => {
        const file = new File(folder, `face-${i}.png`);
        if (file.exists) return;
        const { localUri } = await Asset.fromModule(picture).downloadAsync();
        if (localUri) new File(localUri).copy(file);
      }),
    );
  } catch {
    // best effort: a card without its pictures still names the people
  }
}

function sweep() {
  const keep = new Set(Object.values(store.json<Record<string, string[]>>(IMAGES_KEY, {})).flat());
  try {
    for (const f of dir()?.list() ?? []) if (f instanceof File && f.name.endsWith('.img') && !keep.has(f.uri)) f.delete();
  } catch {
    // best effort; again on the next sync
  }
}

const once = <Q extends FunctionReference<'query'>>(query: Q, args: Q['_args']) => convex.query(query, args) as Promise<FunctionReturnType<Q>>;
const credit = (c?: { creator: string } | null) => (c ? t('widgets.credit', { name: c.creator }) : undefined);
const nightEnd = (ms: number) => feedWindow('tonight', ms, CITY_TZ)[1];
/** For a guest, in place of what needs an account: a tap goes to sign in. */
const signIn = (mark: string, title: string): Card => ({ mark, title, line: t('widgets.signInLine'), url: '/account' });
const empty = (): Card => ({ mark: glyph('calendar'), title: t('widgets.emptyTitle'), quiet: true, url: '/' });
const nextEmpty = (): Card => ({ mark: glyph('plans'), title: t('widgets.nextEmpty'), quiet: true, url: '/plans' });

type FeedEvent = FunctionReturnType<typeof api.feed.list>[number];
/** As the app's card says it: title, time and place, the deal's hem; without a photo the brand art of its category. `day`: its weekday, on a later night. */
async function eventEntry(e: FeedEvent, day?: string): Promise<Entry> {
  const image = await picture(e);
  const art = brandArtFor('event', e.categories);
  const known = e.categories.find((c): c is keyof typeof categoryIcons => c in categoryIcons);
  const tier = e.deal?.firstTier;
  return {
    title: e.title,
    time: [day, formatRun(e) ?? formatTime(e.startsAt)].filter(Boolean).join(' '),
    where: e.place?.name,
    deal: e.deal ? { size: tier ? t('deal.tierShort', { count: tier.minGroupSize }) : '', label: t('widgets.deal') } : undefined,
    image,
    credit: credit(e.credit),
    ...(image ? {} : { art: { bg: art.bg, shape: art.shape, on: art.icon }, mark: glyph(known ? categoryIcons[known] : 'calendar') }),
    url: `/e/${e._id}`,
    until: e.runsUntil ?? endOf(e),
  };
}

let tonightAt = 0;
/** "Heute Abend": the feed's lead for each of the next seven nights (the Drop while it is the week's; else the best by `rank`). */
async function syncTonight(viewer: WidgetViewer, now: number) {
  const hour = queryClock(now, HOUR);
  const citySlug = savedCity();
  const [drop, mine, ...lists] = await Promise.all([
    once(api.drop.current, { citySlug, now: hour, lang: i18n.locale }),
    viewer.authed ? once(api.taste.mine, {}) : null,
    ...NIGHTS.map((range) => once(api.feed.list, { citySlug, range, now: hour })),
  ]);
  const who: Viewer = {
    age: viewer.age,
    interests: viewer.interests,
    taste: mine?.taste,
    follows: new Set(mine?.follows),
    seen: new Set([...openedBefore, ...(mine?.seen ?? [])].filter((key) => !mine?.again.includes(key))),
    less: viewer.less,
    now,
  };
  const first = drop?.items[0];
  const dropEntry: Entry | undefined =
    drop && first
      ? {
          label: t('widgets.drop'),
          title: drop.title,
          line: t('drop.picks', { count: drop.items.length }),
          image: await picture(first.kind === 'event' ? first.event : first.place),
          credit: credit((first.kind === 'event' ? first.event : first.place).credit),
          url: '/drop',
          until: drop.publishAt + DROP_TTL_MS,
        }
      : undefined;
  const nights = await Promise.all(
    lists.map(async (events, i) => {
      const scored = events.map((e) => ({ e, r: rank({ ...e, placeId: e.place?._id, deal: !!e.deal }, who) }));
      // Best first, never what they asked for less of; equal scores keep the server's order (by time).
      const best = scored.filter((x) => !x.r.less).sort((a, b) => b.r.score - a.r.score).slice(0, PER_NIGHT);
      const from = i === 0 ? now : feedWindow(NIGHTS[i], now, CITY_TZ)[0];
      // Tonight needs no day; a later night's time carries its weekday ("Sa. 20:00").
      const entries = await Promise.all(best.map((x) => eventEntry(x.e, i === 0 ? undefined : formatDay(nightDay(i, now, CITY_TZ)))));
      return { from, rowsLabel: i === 0 ? t('widgets.also') : undefined, entries: dropEntry && dropEntry.until > from ? [dropEntry, ...entries] : entries };
    }),
  );
  const slots = tonightSlots(nights, empty(), feedWindow(NIGHTS[NIGHTS.length - 1], now, CITY_TZ)[1]);
  write('HeuteAbend', slots);
  tonightAt = now;
}

/** "Als Nächstes": what is fixed (plans and rounds, as the Pläne tab puts them together), else an open vote, something saved, "nothing planned". */
async function syncNext(viewer: WidgetViewer, now: number) {
  const hour = queryClock(now, HOUR);
  const [plans, rounds, lists] = await Promise.all([
    once(api.plans.mine, { tokens: rememberedPlans(), guestToken: guestToken() }),
    viewer.authed ? once(api.rounds.mine, { now: hour }) : [],
    viewer.authed ? once(api.lists.mine, {}) : [],
  ]);
  const winners = plans.flatMap((p) => {
    const w = planState(p, now) === 'fixed' ? p.options.find((o) => o._id === p.winnerId) : undefined;
    return w ? [{ ...w, url: `/${w.kind === 'place' ? 'p' : 'e'}/${w._id}`, meetAt: undefined as number | undefined, faces: undefined as string[] | undefined, spot: undefined as string | undefined }] : [];
  });
  // A round knows who is coming and where it meets: medium shows the pictures on the photo, the line says when and where.
  const spot = (r: { spot: string }) => (r.spot === 'place' ? t('social.rounds.spot.placeNone') : t(`social.rounds.spot.${r.spot}`, { defaultValue: t('social.rounds.spot.entrance') }));
  const mine = rounds.flatMap((r) => (r.my === 'pending' ? [] : [{ ...r, url: `/r/${r._id}`, meetAt: r.meetAt as number | undefined, faces: faces(r.names.slice(0, 3)) as string[] | undefined, spot: spot(r) as string | undefined }]));
  const fixed = await Promise.all(
    [...winners, ...mine]
      .filter((f) => !f.cancelled)
      .map(async (f) => ({
        big: formatTime(f.startsAt),
        day: formatDay(f.startsAt, 'long'),
        title: f.title,
        line: f.meetAt ? `${formatTime(f.meetAt)} · ${f.spot}` : (f.placeName ?? undefined),
        lineIcon: glyph(f.meetAt ? 'group' : 'place'),
        image: await picture(f),
        tile: true,
        credit: credit(f.credit),
        faces: f.faces,
        url: f.url,
        startsAt: f.startsAt,
        // Its own day, from the morning on, to the end of its night.
        dayFrom: feedWindow('tonight', f.startsAt, CITY_TZ)[1] - 24 * HOUR,
        until: nightEnd(f.startsAt),
      })),
  );
  const open = plans.find((p) => planState(p, now) === 'voting');
  const lead = open?.options.find((o) => !o.cancelled);
  const saved = lists.flatMap((l) => l.preview).find((x) => x.startsAt == null || x.startsAt > now);
  const choices = open ? open.options.filter((o) => !o.cancelled).map((o) => o.title) : [];
  const nothing = viewer.authed ? nextEmpty() : signIn(glyph('plans'), t('widgets.plansTitle'));
  const rest: Card =
    open && lead
      ? {
          label: t('widgets.voting'),
          labelIcon: glyph('vote'),
          big: String(choices.length),
          bigNote: t('widgets.toChoose'),
          title: '',
          more: [...choices.slice(0, 2), ...(choices.length > 2 ? [`+${choices.length - 2}`] : [])],
          image: await picture(lead),
          tile: true,
          credit: credit(lead.credit),
          url: `/v/${open.token}`,
        }
      : saved
        ? {
            label: [t('widgets.saved'), saved.startsAt == null ? null : formatDay(saved.startsAt, 'long')].filter(Boolean).join(' · '),
            labelIcon: glyph('saved'),
            big: saved.startsAt == null ? undefined : formatTime(saved.startsAt),
            title: saved.title,
            line: saved.placeName ?? undefined,
            lineIcon: glyph('place'),
            image: await picture(saved),
            tile: true,
            credit: credit(saved.credit),
            url: `/${saved.kind === 'place' ? 'p' : 'e'}/${saved._id}`,
          }
        : nothing;
  const slots = nextSlots(fixed, { today: t('widgets.today'), ask: t('widgets.ask'), askKicker: t('widgets.askKicker') }, rest, now, ASK_MS);
  // A vote is over after the night of its last option, something saved after its night; "nothing planned" and the sign-in notice name no evening.
  const voteEnd = open && lead ? lastStart(open.options) : undefined;
  const restUntil = open && lead ? (voteEnd === undefined ? Infinity : nightEnd(voteEnd)) : saved ? (saved.startsAt == null ? Infinity : nightEnd(saved.startsAt)) : Infinity;
  write('AlsNaechstes', target?.strict ? expire(slots, rest, restUntil, nothing) : slots);
}

/** `authed` false: the push task leaves the widget alone (a late push after signing out). */
export type CrewSaved = { plans: CrewPlan[]; crew: boolean; authed?: boolean };
/** The Crew widget from what the server said at `heardAt`. Also from the push task, with no network and no session. */
export function writeCrew(out: CrewState, saved: CrewSaved, heardAt: number, now: number) {
  const mark = glyph('crew');
  const quiet: Card =
    saved.authed === false
      ? signIn(mark, t('widgets.noCrewTitle'))
      : saved.crew
        ? { mark, title: t('widgets.quietTitle'), quiet: true, url: '/crew' }
        : { mark, title: t('widgets.noCrewTitle'), line: t('widgets.noCrewLine'), url: '/plans' };
  const people: CrewOut[] = out.map((o) => ({ name: o.name, face: face(o.name), title: o.title, line: o.startsAt ? formatTime(o.startsAt) : undefined }));
  const labels = { out: t('widgets.out'), and: t('widgets.and'), icon: mark, place: glyph('place'), quiet };
  const slots = crewSlots(people, saved.plans, labels, heardAt, now, nightEnd(now));
  // "Noch niemand unterwegs" is about tonight: on Android it ends with the night, for a card that claims nothing.
  const tonightOnly = saved.crew && saved.authed !== false;
  const neutral: Card = { mark, title: t('widgets.noCrewTitle'), url: '/crew' };
  write('Crew', target?.strict && tonightOnly ? expire(slots, quiet, nightEnd(now), neutral) : slots);
}

async function syncCrew(viewer: WidgetViewer, now: number) {
  const hour = queryClock(now, HOUR);
  const [out, upcoming, crew] = viewer.authed ? await Promise.all([once(api.crew.out, { now: hour }), once(api.crew.upcoming, { now: hour }), once(api.crew.list, {})]) : [null, [], null];
  const saved: CrewSaved = {
    plans: upcoming.map((p) => ({ title: p.title, time: formatShort(p.startsAt), line: names(p.names, t('widgets.and')), startsAt: p.startsAt, faces: faces(p.names) })),
    crew: !!crew?.members.length,
    authed: viewer.authed,
  };
  // Kept for the push task, which has only the push's own content.
  store.set(CREW_KEY, JSON.stringify(saved));
  writeCrew((out?.others ?? []).map((o) => ({ name: o.name, title: o.event?.title, startsAt: o.event?.startsAt })), saved, now, now);
}

let running: Promise<void> | undefined;
/** A call that came while a sync ran: done right after it, so a sign-in or sign-out is never lost. */
let queued: WidgetViewer | undefined;
/** Who "Heute Abend" was last ranked for: someone else (signed in, new interests) is ranked again at once. */
let tonightFor = '';
/** The viewer of the last call, for a sync the platform asks for (`Target.watch`). */
let lastViewer: WidgetViewer | undefined;
/** Signing out always writes the guest cards: a widget added later must not start with the last account's plans. */
let signedOut = false;
/**
 * Writes all three widgets from the server's current answer. Called when the app comes to the front and when it
 * leaves (src/widgets/sync.tsx). Never throws: offline, the widgets keep the timeline they have.
 */
export function syncWidgets(viewer: WidgetViewer): Promise<void> {
  const to = target;
  if (!to) return Promise.resolve();
  if (lastViewer?.authed && !viewer.authed) signedOut = true;
  lastViewer = viewer;
  if (running) {
    queued = viewer;
    return running;
  }
  running = (async () => {
    const now = Date.now();
    const who = JSON.stringify(viewer);
    try {
      KINDS.forEach((kind) => to.start(kind, linked(first(kind))));
      const always = signedOut;
      signedOut = false;
      // No widget on the home screen: nothing is fetched. Adding one syncs on Android (`watch`), on iOS the next sync does.
      if (always || (await to.placed?.()) !== false) {
        await copyFaces();
        // Each widget on its own: one failing query must not leave the other two as they were.
        const tonight = now - tonightAt >= TONIGHT_EVERY_MS || who !== tonightFor ? await syncTonight(viewer, now).then(() => null, (e: unknown) => e) : null;
        const failed = [tonight, ...(await Promise.allSettled([syncNext(viewer, now), syncCrew(viewer, now)])).map((r) => (r.status === 'rejected' ? r.reason : null))];
        failed.forEach((e, i) => e && console.warn(`widgets: ${KINDS[i]} sync failed`, e));
        if (!tonight) tonightFor = who;
        sweep();
      }
    } catch (e) {
      console.warn('widgets: sync failed', e);
    } finally {
      running = undefined;
    }
    const next = queued;
    queued = undefined;
    if (next) await syncWidgets(next);
  })();
  return running;
}

/** `{ type: 'crew', out: '[…]' }`: who of the crew is out tonight, as of now (convex/crew.ts `pushWidget`). */
export function parseCrewPush(data: unknown): CrewState | null {
  // iOS hands the push's own data over under `body` as an object; Android's JSON string is `pushData`'s.
  const body = (data as { body?: unknown } | null | undefined)?.body;
  const msg = pushData(body && typeof body === 'object' ? body : data);
  if (msg?.type !== 'crew') return null;
  let out = msg.out;
  try {
    if (typeof out === 'string') out = JSON.parse(out);
  } catch {
    return null;
  }
  if (!Array.isArray(out)) return null;
  return out.flatMap((o: { name?: unknown; title?: unknown; startsAt?: unknown }) =>
    typeof o?.name === 'string' ? [{ name: o.name, title: typeof o.title === 'string' ? o.title : undefined, startsAt: typeof o.startsAt === 'number' ? o.startsAt : undefined }] : [],
  );
}

target?.watch?.(() => lastViewer && void syncWidgets(lastViewer));
