import type { FunctionReference, FunctionReturnType } from 'convex/server';
import { requireOptionalNativeModule } from 'expo';
import { Directory, File } from 'expo-file-system';
import type * as Notifications from 'expo-notifications';
import type { Widget } from 'expo-widgets';

import { api } from '@convex/_generated/api';
import { DROP_TTL_MS } from '@convex/lib/drop';
import { planState } from '@convex/lib/plan';
import { rank, type Viewer } from '@convex/lib/rank';
import { CITY_TZ, endOf, feedWindow, HOUR, nightDay, type FeedRange } from '@convex/lib/time';
import { widgetPaint } from '@/constants/theme';
import { savedCity } from '@/hooks/use-city';
import { openedBefore } from '@/hooks/use-seen';
import { t } from '@/i18n';
import { LIVE_URL } from '@/live/heimweg-store';
import { queryClock } from '@/utils/clock';
import { convex } from '@/utils/convex';
import { formatDay, formatRun, formatShort, formatTime } from '@/utils/format';
import { guestToken, rememberedPlans, store } from '@/utils/guest';
import { hashString } from '@/utils/hash';

import { CardLayout, type WidgetProps } from './card';
import { crewSlots, names, nextSlots, tonightSlots, type Card, type CrewOut, type CrewPlan, type Entry, type Slot } from './core';

// iOS home-screen and Lock Screen widgets (docs/design/SYSTEM_INTEGRATION.md "Home-screen widgets"). A widget can't
// fetch: the app writes each one a timeline of cards (core.ts) whenever it comes to the front or leaves, and the
// server's silent `crew` push (convex/crew.ts) rewrites the Crew widget with the app closed.
// An app built before expo-widgets was added has no ExpoWidgets module, and importing the package throws on load.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded only when the native module exists
const widgets = requireOptionalNativeModule('ExpoWidgets') ? (require('expo-widgets') as typeof import('expo-widgets')) : undefined;

/** The names in app.json (`expo-widgets` → `widgets`). */
type Kind = 'HeuteAbend' | 'AlsNaechstes' | 'Crew';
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
const CREW_KEY = 'mitda.widgets.crew';
const IMAGES_KEY = 'mitda.widgets.images';
const PUSH_TASK = 'widgets-push';

const KINDS: Kind[] = ['HeuteAbend', 'AlsNaechstes', 'Crew'];
const link = (path: string) => `${LIVE_URL}${path.replace(/^\//, '')}`;
const made = new Map<Kind, Widget<WidgetProps>>();
/**
 * The widget, its layout stored. Until a layout is stored the extension draws an empty box, so this runs before any
 * fetch, with a card that needs no data to show until the first timeline arrives.
 */
function widget(kind: Kind): Widget<WidgetProps> {
  const known = made.get(kind);
  if (known) return known;
  if (typeof CardLayout !== 'string') throw new Error('widget layout was not compiled as a widget');
  const first = kind === 'Crew' ? { kicker: t('widgets.crew'), title: t('widgets.noCrewTitle'), line: t('widgets.noCrewLine'), url: '/crew' } : empty();
  const w = widgets!.createWidget<WidgetProps>(kind, CardLayout as never, { card: { ...first, url: link(first.url) }, paint: widgetPaint });
  w.reload();
  made.set(kind, w);
  return w;
}

function write(kind: Kind, slots: Slot[]) {
  widget(kind).updateTimeline(slots.map((s) => ({ date: new Date(s.from), props: { card: { ...s.card, url: link(s.card.url) }, paint: widgetPaint } })));
  // Which pictures each widget still shows: the rest is deleted (`sweep`).
  const used = { ...store.json<Record<string, string[]>>(IMAGES_KEY, {}), [kind]: slots.flatMap((s) => s.card.image ?? []) };
  store.set(IMAGES_KEY, JSON.stringify(used));
}

const dir = () => (widgets?.widgetsDirectory ? new Directory(widgets.widgetsDirectory) : undefined);

/** The picture as a file the widget can read, or nothing (no picture, offline, too big): the card is then type only. */
async function picture(item: { image: string | null; noImage: boolean }): Promise<string | undefined> {
  const folder = dir();
  if (!item.image || item.noImage || !folder) return undefined;
  try {
    const file = new File(folder, `${hashString(item.image)}.img`);
    if (!file.exists) await File.downloadFileAsync(item.image, file);
    return file.size <= MAX_IMAGE_BYTES ? file.uri : undefined;
  } catch {
    return undefined;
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
const signIn = (kicker: string, title: string): Card => ({ kicker, title, line: t('widgets.signInLine'), url: '/account' });
const empty = (): Card => ({ kicker: t('widgets.tonight'), title: t('widgets.emptyTitle'), line: t('widgets.emptyLine'), url: '/' });

type FeedEvent = FunctionReturnType<typeof api.feed.list>[number];
async function eventEntry(e: FeedEvent): Promise<Entry> {
  return {
    title: e.title,
    line: [formatRun(e) ?? formatTime(e.startsAt), e.place?.name].filter(Boolean).join(' · '),
    badge: e.deal ? t('widgets.deal') : undefined,
    image: await picture(e),
    credit: credit(e.credit),
    url: `/e/${e._id}`,
    until: e.runsUntil ?? endOf(e),
  };
}

let tonightAt = 0;
let tonightLead: Card | undefined;
/** "Heute Abend": the feed's lead for each of the next seven nights (the Drop while it is the week's; else the best by `rank`). */
async function syncTonight(viewer: WidgetViewer, now: number) {
  const hour = queryClock(now, HOUR);
  const citySlug = savedCity();
  const [drop, mine, ...lists] = await Promise.all([
    once(api.drop.current, { citySlug, now: hour }),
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
      const kicker = i === 0 ? t('widgets.tonight') : i === 1 ? t('widgets.tomorrow') : formatDay(nightDay(i, now, CITY_TZ));
      const entries = await Promise.all(best.map((x) => eventEntry(x.e)));
      return dropEntry && dropEntry.until > from ? { from, kicker: t('widgets.drop'), entries: [dropEntry, ...entries] } : { from, kicker, entries };
    }),
  );
  const slots = tonightSlots(nights, empty(), feedWindow(NIGHTS[NIGHTS.length - 1], now, CITY_TZ)[1]);
  write('HeuteAbend', slots);
  tonightLead = slots[0].card;
  tonightAt = now;
}

/** "Als Nächstes": what is fixed (plans and rounds, as the Pläne tab puts them together), else an open vote, something saved, tonight's pick. */
async function syncNext(viewer: WidgetViewer, now: number) {
  const hour = queryClock(now, HOUR);
  const [plans, rounds, lists] = await Promise.all([
    once(api.plans.mine, { tokens: rememberedPlans(), guestToken: guestToken() }),
    viewer.authed ? once(api.rounds.mine, { now: hour }) : [],
    viewer.authed ? once(api.lists.mine, {}) : [],
  ]);
  const winners = plans.flatMap((p) => {
    const w = planState(p, now) === 'fixed' ? p.options.find((o) => o._id === p.winnerId) : undefined;
    return w ? [{ ...w, url: `/${w.kind === 'place' ? 'p' : 'e'}/${w._id}`, meetAt: undefined as number | undefined }] : [];
  });
  const mine = rounds.flatMap((r) => (r.my === 'pending' ? [] : [{ ...r, url: `/r/${r._id}`, meetAt: r.meetAt as number | undefined }]));
  const fixed = await Promise.all(
    [...winners, ...mine]
      .filter((f) => !f.cancelled)
      .map(async (f) => ({
        title: f.title,
        line: [formatShort(f.startsAt), f.meetAt ? t('widgets.meet', { time: formatTime(f.meetAt) }) : f.placeName].filter(Boolean).join(' · '),
        image: await picture(f),
        credit: credit(f.credit),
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
  const rest: Card =
    open && lead
      ? { kicker: t('widgets.voting'), title: open.options.filter((o) => !o.cancelled).map((o) => o.title).join(' · '), line: t('widgets.votingLine'), image: await picture(lead), credit: credit(lead.credit), url: `/v/${open.token}` }
      : saved
        ? { kicker: t('widgets.saved'), title: saved.title, line: [saved.startsAt == null ? null : formatShort(saved.startsAt), saved.placeName].filter(Boolean).join(' · '), image: await picture(saved), credit: credit(saved.credit), url: `/${saved.kind === 'place' ? 'p' : 'e'}/${saved._id}` }
        : viewer.authed
          ? (tonightLead ?? empty())
          : signIn(t('widgets.next'), t('widgets.plansTitle'));
  write('AlsNaechstes', nextSlots(fixed, { kicker: t('widgets.next'), today: t('widgets.today'), ask: t('widgets.ask'), askKicker: t('widgets.askKicker') }, rest, now, ASK_MS));
}

/** `authed` false: the push task leaves the widget alone (a late push after signing out). */
type CrewSaved = { plans: CrewPlan[]; crew: boolean; authed?: boolean };
/** The Crew widget from what the server said at `heardAt`. Also from the push task, with no network and no session. */
function writeCrew(out: CrewState, saved: CrewSaved, heardAt: number, now: number) {
  const quiet: Card =
    saved.authed === false
      ? signIn(t('widgets.crew'), t('widgets.noCrewTitle'))
      : saved.crew
        ? { kicker: t('widgets.crew'), title: t('widgets.quietTitle'), line: t('widgets.quietLine'), url: '/crew' }
        : { kicker: t('widgets.crew'), title: t('widgets.noCrewTitle'), line: t('widgets.noCrewLine'), url: '/plans' };
  const people: CrewOut[] = out.map((o) => ({ name: o.name, title: o.title, line: o.startsAt ? formatTime(o.startsAt) : undefined }));
  const labels = { kicker: t('widgets.crew'), tonight: t('widgets.crewTonight'), one: t('widgets.outOne'), many: t('widgets.outMany'), and: t('widgets.and'), quiet };
  write('Crew', crewSlots(people, saved.plans, labels, heardAt, now, nightEnd(now)));
}

async function syncCrew(viewer: WidgetViewer, now: number) {
  const hour = queryClock(now, HOUR);
  const [out, upcoming, crew] = viewer.authed ? await Promise.all([once(api.crew.out, { now: hour }), once(api.crew.upcoming, { now: hour }), once(api.crew.list, {})]) : [null, [], null];
  const saved: CrewSaved = {
    plans: upcoming.map((p) => ({ title: p.title, line: `${formatShort(p.startsAt)} · ${names(p.names, t('widgets.and'))}`, startsAt: p.startsAt })),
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
/**
 * Writes all three widgets from the server's current answer. Called when the app comes to the front and when it
 * leaves (src/widgets/sync.tsx). Never throws: offline, the widgets keep the timeline they have.
 */
export function syncWidgets(viewer: WidgetViewer): Promise<void> {
  if (!widgets) return Promise.resolve();
  if (running) {
    queued = viewer;
    return running;
  }
  running = (async () => {
    const now = Date.now();
    const who = JSON.stringify(viewer);
    try {
      KINDS.forEach(widget);
      // Each widget on its own: one failing query must not leave the other two as they were.
      const tonight = now - tonightAt >= TONIGHT_EVERY_MS || who !== tonightFor ? await syncTonight(viewer, now).then(() => null, (e: unknown) => e) : null;
      const failed = [tonight, ...(await Promise.allSettled([syncNext(viewer, now), syncCrew(viewer, now)])).map((r) => (r.status === 'rejected' ? r.reason : null))];
      failed.forEach((e, i) => e && console.warn(`widgets: ${KINDS[i]} sync failed`, e));
      if (!tonight) tonightFor = who;
      sweep();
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
  const d = data as { type?: unknown; out?: unknown; body?: unknown } | null | undefined;
  // The push's own data arrives under `body`, as an object or as a JSON string.
  const msg = typeof d?.body === 'string' ? (JSON.parse(d.body) as typeof d) : d?.body && typeof d.body === 'object' ? (d.body as typeof d) : d;
  if (msg?.type !== 'crew') return null;
  const out: unknown = typeof msg.out === 'string' ? JSON.parse(msg.out) : msg.out;
  if (!Array.isArray(out)) return null;
  return out.flatMap((o: { name?: unknown; title?: unknown; startsAt?: unknown }) =>
    typeof o?.name === 'string' ? [{ name: o.name, title: typeof o.title === 'string' ? o.title : undefined, startsAt: typeof o.startsAt === 'number' ? o.startsAt : undefined }] : [],
  );
}

// The silent push: runs with the app in the background or (launched by iOS for it) not started at all. Must be defined
// when this module loads, so the root layout imports `@/widgets`.
if (widgets && requireOptionalNativeModule('ExpoTaskManager')) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded only when the native modules exist
  const TaskManager = require('expo-task-manager') as typeof import('expo-task-manager');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const N = require('expo-notifications') as typeof Notifications;
  TaskManager.defineTask<Notifications.NotificationTaskPayload>(PUSH_TASK, async ({ data }) => {
    if (!data || 'actionIdentifier' in data) return;
    try {
      // Where the payload sits differs by how iOS hands the push over: under `data`, or at the top.
      const out = parseCrewPush((data as { data?: unknown }).data) ?? parseCrewPush(data);
      const now = Date.now();
      const saved = store.json<CrewSaved>(CREW_KEY, { plans: [], crew: true });
      if (out && saved.authed !== false) writeCrew(out, saved, now, now);
    } catch (e) {
      console.warn('widgets: crew push failed', e);
    }
  });
  N.registerTaskAsync(PUSH_TASK).catch(() => {});
}
