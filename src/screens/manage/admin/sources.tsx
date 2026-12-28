// "Quellen" (docs/tech/FINDS.md, mock-up docs/design/mockups/ai-admin.html §3): the pages, calendars and OpenStreetMap we
// read, as a list with its pane. The list says who needs a person and who runs; the pane shows a source's health in four
// cells, what the KI repaired and learned here, and its settings, each edited in its own sheet and saved at once. What
// the sources ask is the Eingang's (./inbox/finds.tsx), a proposed repair too.
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { MAPS_READ_HOURS } from '@convex/lib/maps';
import { PLACE_CATEGORIES } from '@convex/lib/categories';
import { isAlarm } from '@convex/lib/sourceProblem';
import { CITY_TZ, DAY, HOUR, MIN, wallClock } from '@convex/lib/time';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Badge } from '@/components/badge';
import { ChoiceChips, Field, ListRow, Section, SwitchRow, useLeaveGuard } from '@/components/form';
import { Appear } from '@/components/motion';
import { RouteSheet } from '@/components/route-sheet';
import { Message } from '@/components/screen-state';
import { Sheet } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { Thumb } from '@/components/thumb';
import { Working } from '@/components/working';
import { space } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { CATEGORIES } from '@/utils/categories';
import { confirm } from '@/utils/confirm';
import { formatAgo, formatDate, formatDayDate, formatDayMonth, formatShort, formatTime } from '@/utils/format';

import { useBinned } from '../bin';
import { AddRow, Block, DangerButton, NotFound } from '../page';
import { Diff, Fact, Facts } from '../tile';
import { useRowAction } from './actions';
import { a, RuleRow, RuleSheet, type Rule } from './ai/kit';
import { shortValue } from './ai/model';
import { itemPage } from './inbox/pages';
import { ItemList } from './list';
import { AdminScreen, Dock, dots, ListOrDetail, ListSkeleton, PaneHead, Submit, ThumbIcon, useSelection, useWide, type PaneProps } from './panes';
import { PlacePicker } from './quick-event';

type Source = FunctionReturnType<typeof api.finds.sources>[number];

const f = (key: string, options?: Record<string, unknown>) => t(`manage.admin.finds.${key}`, options);
const g = (key: string, options?: Record<string, unknown>) => t(`manage.inbox.sources.${key}`, options);
const category = (c: string) => t(`category.${c}`, { defaultValue: c });
const saved = () => t('manage.admin.saved');
/** An address as a person says it: "klangkeller.de/kalender". */
const shown = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

/** "vor 20 Min.": how long ago a source was last read; undefined before its first read. */
const readAgo = (s: Source, now: number) => (s.checkedAt == null ? undefined : formatAgo(s.checkedAt, now));

const found = (s: Source) => (s.count == null ? undefined : f(s.kind === 'web' ? 'events' : 'places', { count: s.count }));

/**
 * When a source is read next, as a time: the sources are read at minute 35 of every hour (convex/crons.ts),
 * OpenStreetMap at the first such run after 23 hours (`OSM_EVERY` in convex/finder.ts). Nothing for a paused source.
 */
function nextRead(s: Source) {
  if (!s.active) return undefined;
  const from = Math.max(Date.now(), s.kind !== 'web' && s.checkedAt != null ? s.checkedAt + 23 * HOUR : 0);
  const run = new Date(from).setUTCMinutes(35, 0, 0);
  let at = run > from ? run : run + HOUR;
  // Google Maps only by day (convex/finder.ts `tick`).
  while (s.kind === 'maps' && (wallClock(at, CITY_TZ).h < MAPS_READ_HOURS[0] || wallClock(at, CITY_TZ).h >= MAPS_READ_HOURS[1])) at += HOUR;
  return at - Date.now() < 20 * HOUR ? formatTime(at) : formatShort(at);
}

// The model's daily cap or switch (docs/tech/AI.md): the source only waits, nothing is broken.
const PAUSED: Record<string, string> = { 'ai cap': 'aiCap', 'ai off': 'aiOff' };
const PROBLEMS: Record<string, string> = { unreachable: 'unreachable', 'no key': 'noKey', 'no events': 'noEvents', 'no places': 'noPlaces', 'no cinema': 'noCinema', 'cinema feed changed': 'cinemaFeed', 'no place': 'noPlace' };

/** Google Maps: what was wrong with a read that worked otherwise (a search that failed, a kind without a place), in the backend's words. */
const reportProblems = (s: Source) => [...(s.report?.problems ?? []), ...(s.report?.panels?.problems ?? [])];

/** What went wrong with a source, in words; undefined when all is well. The backend sends codes (convex/finder.ts). */
export function sourceCause(s: Source) {
  if (s.fails === 0) {
    if (PAUSED[s.error ?? '']) return f(`problem.${PAUSED[s.error ?? '']}`);
    const told = reportProblems(s);
    if (told.length > 0) return told.join(' ');
    if (s.later > 0) return f('later', { count: s.later }); // not a problem, but the answer to "why so few?"
    if (s.dropped > 0) return f('problem.dropped', { count: s.dropped });
    return s.okAt != null && s.count === 0 ? f('problem.nothing') : undefined; // read well, simply nothing on
  }
  const [kind, code = ''] = (s.error ?? '').split(' ');
  const http = code === '401' || code === '403' ? 'blocked' : code === '404' || code === '410' ? 'missing' : 'http';
  // Google Maps (convex/maps.ts): 'maps off' (no service set up), 'maps unreachable' (set up, not answering), 'maps blocked' (Google's bot check), 'maps none', 'maps 500'.
  const maps = ({ off: 'mapsOff', unreachable: 'mapsDown', blocked: 'mapsBlocked', none: 'mapsNone' } as Record<string, string>)[code] ?? 'maps';
  // 'ai 429'; 'gemini 429' in rows from before the move to Claude.
  const key = kind === 'http' ? http : kind === 'ai' || kind === 'gemini' ? (code === '429' ? 'limit' : 'ai') : kind === 'overpass' ? 'osm' : kind === 'maps' ? maps : PROBLEMS[s.error ?? ''];
  return key ? f(`problem.${key}`, { code }) : (s.error ?? f('failed'));
}
/** The same with the error's own words and for how long: the pane has the room. */
const problem = (s: Source) => (s.fails === 0 ? sourceCause(s) : dots(sourceCause(s), s.errorDetail, s.fails > 1 && f('problem.since', { count: s.fails })));

const WORK_STALE = 10 * MIN; // a step this old belongs to a read that died: nothing is shown

/** What a read does right now (schema `sources.work`): "Fotos von „Brauclub“ werden analysiert …"; undefined when idle. */
function workLine(s: Source) {
  const w = s.work;
  if (!w || Date.now() - w.at > WORK_STALE) return undefined;
  const line = f(`work.${w.step}`, { name: w.name, n: (w.done ?? 0) + 1, done: w.done ?? 0, total: w.total, defaultValue: f('work.read') });
  return dots(line, (w.failed ?? 0) > 0 && f('work.failed', { count: w.failed }));
}

/**
 * Something an admin has to act on: a read that failed (a page that did not answer: twice in a row), or events the page did
 * not back. Not that nothing is on, that later events come when they are nearer, or that the model rests.
 */
export const troubled = (s: Source) => s.active && (s.fails > 0 ? isAlarm(s.error ?? '', s.fails) : reportProblems(s).length > 0 || (s.dropped > 0 && s.later === 0 && !PAUSED[s.error ?? '']));

const share = (s: Source) => (s.stats?.live ? g('share', { share: Math.round((100 * (s.stats.live - s.stats.fixed)) / s.stats.live) }) : undefined);

/**
 * What admins corrected and filled in at what a source found (convex/lib/findStats.ts), under its share of finds that
 * went live unchanged: what to look at before "Automatisch live".
 */
function fixedLine(s: NonNullable<Source['stats']>) {
  const st = (key: string, options?: Record<string, unknown>) => f(`stats.${key}`, options);
  const list = (filled: boolean) =>
    Object.entries(s.fields)
      .filter(([k]) => k.startsWith('+') === filled)
      .sort(([, x], [, y]) => y - x)
      .map(([k, n]) => `${st(`field.${k.replace('+', '')}`, { defaultValue: k })} ${n}`)
      .join(', ');
  const [fixed, filled] = [list(false), list(true)];
  const parts = dots(fixed && st('fixed', { list: fixed }), filled && st('filled', { list: filled }), s.misread > 0 && st('misread', { count: s.misread }), s.discarded > 0 && st('discarded', { count: s.discarded }));
  return parts && dots(st('live', { count: s.live, date: formatDate(s.since), same: s.live - s.fixed }), parts);
}

const NEWS = 7 * DAY; // a repair stays on the row this long; after that it is only in the pane
const fresh = (s: Source, now: number) => !!s.repaired && now - s.repaired.at < NEWS;

/** Its Place's photo, else art of its own that stays the same; a broken one without a photo shows the red tile. */
const Lead = ({ s, small }: { s: Source; small?: boolean }) =>
  !s.image && (s.repair || troubled(s)) ? (
    <ThumbIcon icon={s.kind === 'web' ? 'language' : 'place'} light={s.repair ? 'wait' : 'act'} small={small} />
  ) : s.kind === 'web' && (s.image || s.placeId || s.categories.length > 0) ? (
    <Thumb image={s.image} kind="place" seed={s.placeId ?? s._id} categories={s.categories} small={small} />
  ) : (
    <ThumbIcon icon={s.kind === 'web' ? 'language' : 'map'} small={small} />
  );

/** A source's health in cells. Places are never approved the way events are, so theirs has no share. */
function Health({ s, now }: { s: Source; now: number }) {
  const ago = readAgo(s, now);
  const next = nextRead(s);
  const same = share(s);
  return (
    <Facts>
      <Fact label={g('found')} value={found(s) ?? t('manage.inbox.none')} state={s.count ? 'ok' : 'missing'} />
      <Fact label={g('read')} value={ago ?? (s.active ? f('reading') : g('never'))} state={ago || s.active ? 'ok' : 'missing'} />
      <Fact label={g('next')} value={next ?? g('paused')} state={next ? 'ok' : 'missing'} />
      {s.kind === 'web' ? <Fact label={a('source.unchanged')} value={same ?? g('noStats')} state={same ? 'ok' : 'missing'} /> : null}
    </Facts>
  );
}

/** Google Maps: what the last read brought, kind by kind and search by search, and what the places read one by one had. */
function MapsReport({ report }: { report: NonNullable<Source['report']> }) {
  const r = (key: string, options?: Record<string, unknown>) => g(`report.${key}`, options);
  const { searches, kinds, labels, minor, panels } = report;
  const limited = searches.filter((x) => x.cut === 'limited').length;
  const line = (x: (typeof searches)[number]) => `${x.q} ${x.error ? r('failed') : dots(String(x.found), x.cut === 'stuck' && r('stuck'))}`;
  return (
    <>
      <Block title={r('kinds')} hint={minor > 0 ? r('kindsHint', { count: minor }) : undefined}>
        {/* Counts to skim, not facts to read: a kind the read brought nothing of is the news. */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {PLACE_CATEGORIES.map((c) => (
            <Badge key={c} label={`${category(c)} ${kinds[c] ?? 0}`} light={kinds[c] ? undefined : 'wait'} />
          ))}
        </View>
        <Facts>
          <Fact wide lines={12} label={r('searches')} value={searches.map(line).join(', ')} foot={limited > 0 ? r('limited', { count: limited }) : undefined} />
          {labels.length > 0 ? <Fact wide lines={12} label={r('labels')} value={labels.map((l) => `${l.label} ${l.n}`).join(', ')} /> : null}
        </Facts>
      </Block>
      {panels && panels.read + panels.lost + panels.failed > 0 ? (
        <Block title={r('panels')}>
          <Facts>
            <Fact label={r('read')} value={String(panels.read)} />
            <Fact label={r('failedPlaces')} value={String(panels.failed)} state={panels.failed > 0 ? 'waiting' : 'ok'} origin={panels.failed > 0 ? r('look') : undefined} />
            {(['address', 'hours', 'website', 'phone', 'photos'] as const).map((k) => (
              <Fact key={k} label={r(k)} value={r('of', { n: panels[k], all: panels.read })} />
            ))}
            <Fact label={r('lost')} value={String(panels.lost)} foot={panels.names.join(', ') || undefined} />
          </Facts>
        </Block>
      ) : null}
    </>
  );
}

type Changes = FunctionReturnType<typeof api.judge.changes>;
const FIRST = 5; // rows of each kind before "Mehr anzeigen"
const STEP = 30;

/** One kind of what the KI did: how many, what that means, and the rows, a few at a time. */
function Done<T extends { _id: string }>({ kind, rows, row }: { kind: 'leftOut' | 'names' | 'held'; rows: T[]; row: (r: T) => ReactNode }) {
  const [shown, setShown] = useState(FIRST);
  if (rows.length === 0) return null;
  return (
    <Block title={g(`${kind}.title`, { count: rows.length })} hint={g(`${kind}.hint`)}>
      <Section>{rows.slice(0, shown).map(row)}</Section>
      {rows.length > shown ? <Button variant="plain" label={g('more', { count: rows.length - shown })} onPress={() => setShown(shown + STEP)} /> : null}
    </Block>
  );
}

/** What the KI did here on its own, each with its reason and the way back (convex/judge.ts `changes`). */
function AiChanges({ changes: { left, names, held } }: { changes: Changes }) {
  const router = useRouter();
  const askAgain = useMutation(api.finds.askAgain);
  const keepName = useMutation(api.finds.keepName);
  const act = useRowAction();
  const wide = useWide();
  // Beside the words at the desk, under them on a phone, where it would leave them half the row.
  const undo = (label: string, spoken: string, run: () => void) => ({ [wide ? 'trailing' : 'below']: <Button variant="plain" label={label} accessibilityLabel={spoken} onPress={run} /> });
  return (
    <>
      <Done
        kind="held"
        rows={held}
        row={(r) => (
          <ListRow
            key={r._id}
            leading={<ThumbIcon icon="calendar" />}
            meta={dots(formatDayDate(r.startsAt), r.dates > 1 && g('held.dates', { count: r.dates }))}
            title={r.title}
            subtitle={[t(`manage.inbox.doubt.${r.doubt}`, { defaultValue: t('manage.inbox.doubt.unclear') }), r.rule && g('held.rule', { rule: r.rule }), r.why].filter(Boolean).join('\n')}
            onPress={() => router.push(wide ? (`/manage/admin/inbox?lane=find&id=${encodeURIComponent(`review:${r._id}`)}` as Href) : itemPage(`review:${r._id}`, 'find'))}
          />
        )}
      />
      <Done
        kind="leftOut"
        rows={left}
        row={(r) => <ListRow key={r._id} leading={<ThumbIcon icon="block" />} title={r.name} subtitle={[r.why, r.address].filter(Boolean).join('\n')} {...undo(g('leftOut.again'), g('leftOut.againFor', { name: r.name }), () => void act(() => askAgain({ findId: r._id }), g('leftOut.back')))} />}
      />
      <Done
        kind="names"
        rows={names}
        row={(r) => <ListRow key={r._id} leading={<ThumbIcon icon="edit" />} title={r.name} subtitle={[g('names.was', { name: r.was }), r.why].filter(Boolean).join('\n')} {...undo(g('names.undo'), g('names.undoFor', { name: r.was }), () => void act(() => keepName({ findId: r._id }), g('names.back')))} />}
      />
    </>
  );
}

const path = (id: string) => `/manage/admin/source/${id}`;

/** The list: who needs a person first, then who runs, then who rests. What went live by itself is in the Verlauf. */
function List({ initial }: { initial?: string }) {
  const { selected, open, swap, done } = useSelection(initial, path);
  const sources = useQuery(api.finds.sources, {});
  // shortcut: "vor 20 Min." counts from when the screen opened; tick it when admins keep this screen open for hours.
  const [now] = useState(() => Date.now());
  const rank = (s: Source) => (!s.active ? 3 : s.repair ? 0 : troubled(s) ? 1 : 2);
  const rows = [...(sources ?? [])].sort((x, y) => rank(x) - rank(y) || x.name.localeCompare(y.name));
  const add = { label: f('addSource'), onPress: () => open('new') };
  return (
    <AdminScreen
      title={g('title')}
      section="sources"
      add={sources?.length ? { ...add, label: a('source.add') } : undefined}
      thing={selected ? { kind: 'source', id: selected } : undefined}
      detail={selected ? <SourcePane key={selected} id={selected} swap={swap} done={done} /> : null}>
      {!sources ? (
        <ListSkeleton />
      ) : (
          <ItemList
            names={{ when: t('manage.frame.col.read') }}
            filters={[
              { tag: 'runs', label: a('source.runs') },
              { tag: 'resting', label: a('source.resting') },
            ]}
            selected={selected}
            empty={<Message icon="calm-blob" title={g('emptyTitle')} body={g('empty')} action={add} />}
            items={rows.map((s) => {
              const tag = !s.active ? 'resting' : s.repair || troubled(s) ? 'needs' : 'runs';
              const [read, same] = [readAgo(s, now), share(s)];
              return {
                key: s._id,
                lead: (small) => <Lead s={s} small={small} />,
                title: s.name,
                line: workLine(s) ?? (tag === 'needs' ? (s.repair ? a('source.newPage') : sourceCause(s)) : dots(found(s), sourceCause(s), same && `${a('source.unchanged')}: ${same}`)),
                find: s.url ? shown(s.url) : undefined,
                with: [s.placeId && { kind: 'place', id: s.placeId, title: s.placeName ?? '', image: s.image, categories: s.categories }],
                when: read ?? g('never'),
                at: s.checkedAt,
                badge: s.repair ? { label: a('source.inInbox'), tone: 'wait' } : tag === 'needs' ? { label: a('source.stuck'), tone: 'alert' } : tag === 'runs' && fresh(s, now) ? { label: a('source.repaired'), tone: 'live' } : null,
                tags: [tag],
                faded: tag === 'resting' ? true : undefined,
                onPress: () => open(s._id),
              };
            })}
          />
      )}
    </AdminScreen>
  );
}

export function SourcePane({ id, swap, done }: PaneProps) {
  const sources = useQuery(api.finds.sources, {});
  const rules = useQuery(api.ai.sourceRules, id === 'new' ? 'skip' : { sourceId: id as Id<'sources'> });
  const source = sources?.find((s) => s._id === id);
  const changes = useQuery(api.judge.changes, source ? { sourceId: source._id } : 'skip');
  const { city } = useCity(); // the admin's current region (Account): where a new source reads
  if (id === 'new') return city ? <NewSource cityId={city._id} swap={swap} /> : <ListSkeleton />;
  if (sources && !source) return <NotFound back={g('title')} onBack={() => done(true)} />;
  if (!source || !rules || !changes) return <ListSkeleton />;
  return <Opened s={source} rules={rules} changes={changes} onGone={() => done(true)} />;
}

type Editing = 'name' | 'place' | 'categories';

/** One source: how it is doing, what was repaired and learned, its settings. */
function Opened({ s, rules, changes, onGone }: { s: Source; rules: Rule[]; changes: Changes; onGone: () => void }) {
  const router = useRouter();
  const save = useSave(s);
  const setAuto = useMutation(api.finds.setAuto);
  const checkNow = useMutation(api.finds.checkNow);
  const remove = useMutation(api.finds.removeSource);
  const binned = useBinned();
  const act = useRowAction();
  const [editing, setEditing] = useState<Editing>();
  const [rule, setRule] = useState<{ rule?: Rule }>();
  // shortcut: counts from when the pane opened, like the list.
  const [now] = useState(() => Date.now());
  const web = s.kind === 'web';
  const work = workLine(s);
  const issue = problem(s);
  const warn = troubled(s);
  const next = nextRead(s);
  const fixed = s.stats && fixedLine(s.stats);
  // Into the bin with its finds and rules: one call.
  const removeAll = async () => {
    const r = await remove({ sourceId: s._id });
    onGone();
    return r;
  };
  return (
    <>
      <PaneHead leading={<Lead s={s} />} title={s.name} line={dots(s.url ? shown(s.url) : f(`kind.${s.kind}`), web && s.reader && f(`reader.${s.reader}`, { defaultValue: s.reader }))} badge={!s.active ? { label: g('paused'), tone: 'muted' } : s.repair ? { label: a('source.inInbox'), tone: 'wait' } : warn ? { label: a('source.stuck'), tone: 'alert' } : s.auto ? { label: f('auto'), tone: 'default' } : null} note={issue ? { text: issue, light: warn ? 'act' : undefined } : null} />
      <View style={{ gap: space.sm }}>
        <Health s={s} now={now} />
        {fixed ? (
          <ThemedText variant="caption" tone="secondaryLabel">
            {fixed}
          </ThemedText>
        ) : null}
        {work ? (
          <Appear>
            <Working label={work} />
          </Appear>
        ) : null}
      </View>
      <AiChanges changes={changes} />
      {s.report ? <MapsReport report={s.report} /> : null}
      {s.repair ? (
        <Section>
          <ListRow leading={<ThumbIcon icon="repair" />} title={a('source.foundTitle')} subtitle={a('source.toInbox')} onPress={() => router.push('/manage/admin/inbox?lane=find' as Href)} />
        </Section>
      ) : s.repaired ? (
        <Block title={a('source.repaired')}>
          <Card style={{ flexDirection: 'row' }}>
            <ThumbIcon icon="repair" />
            <View style={{ flex: 1, gap: space.sm }}>
              <View style={{ gap: space.xxs }}>
                <ThemedText variant="headline">{a('source.repairedTitle')}</ThemedText>
                <ThemedText variant="subhead" tone="secondaryLabel">
                  {[
                    a(s.repaired.by ? 'source.repairedBy' : 'source.repairedByNobody', { date: formatDayMonth(s.repaired.at), name: s.repaired.by ?? '' }),
                    s.fails === 0 && (s.okAt ?? 0) > s.repaired.at && a('source.readsSince'),
                  ]
                    .filter(Boolean)
                    .join(' ')}
                </ThemedText>
              </View>
              <Diff rows={[{ label: f('url'), from: shortValue('url', s.repaired.was), to: shortValue('url', s.repaired.now) }]} />
            </View>
          </Card>
        </Block>
      ) : null}
      {web ? (
        <Block title={a('source.rules')}>
          <Section>
            {rules.map((r) => (
              <RuleRow key={r._id} rule={r} here onOpen={() => setRule({ rule: r })} />
            ))}
            <AddRow key="add" label={a('addRule')} onPress={() => setRule({})} />
          </Section>
        </Block>
      ) : null}
      <Block title={a('source.settings')}>
        <Section>
          <ListRow leading={<ThumbIcon icon="link" />} title={web ? a('source.nameUrl') : f('name')} subtitle={web && s.url ? dots(s.name, shown(s.url)) : s.name} onPress={() => setEditing('name')} />
          {web ? <ListRow leading={<ThumbIcon icon="place" />} title={a('source.allHere')} subtitle={s.placeName ?? a('source.noPlace')} onPress={() => setEditing('place')} /> : null}
          {web ? (
            <ListRow leading={<ThumbIcon icon="deal" />} title={a('source.categories')} subtitle={s.categories.map(category).join(', ') || a('source.noCategories')} onPress={() => setEditing('categories')} />
          ) : null}
          {web ? (
            <SwitchRow
              leading={<ThumbIcon icon="bolt" />}
              label={a('source.auto')}
              hint={a('source.autoHint')}
              value={s.auto}
              // Turning it on asks first; off is immediate.
              onValueChange={(auto) =>
                auto
                  ? confirm({ title: f('autoSwitch'), body: f('autoHint'), action: f('autoOn'), destructive: false, onConfirm: () => void act(() => setAuto({ sourceId: s._id, auto: true }), saved()) })
                  : void act(() => setAuto({ sourceId: s._id, auto: false }), saved())
              }
            />
          ) : null}
          <SwitchRow leading={<ThumbIcon icon="power" />} label={a('source.active')} hint={a(web ? 'source.activeHint' : 'source.activeDaily')} value={s.active} onValueChange={(active) => void act(() => save({ active }), saved())} />
        </Section>
      </Block>
      <DangerButton label={f('remove')} onPress={() => confirm({ title: f('removeAsk', { name: s.name }), body: t('bin.body'), action: f('remove'), onConfirm: () => void act(removeAll, (r) => void binned(r)) })} />
      <Dock
        state={next ? a(/^\d/.test(next) ? 'source.again' : 'source.againOn', { time: next }) : undefined}
        main={<Button icon="refresh" label={f('checkNow')} onPress={() => void act(() => checkNow({ sourceId: s._id }), f('reading'))} />}
      />
      {editing === 'name' ? <NameSheet s={s} onClose={() => setEditing(undefined)} /> : null}
      {editing === 'place' ? <PlaceSheet s={s} onClose={() => setEditing(undefined)} /> : null}
      {editing === 'categories' ? <CategoriesSheet s={s} onClose={() => setEditing(undefined)} /> : null}
      {rule ? <RuleSheet ruleId={rule.rule?._id} task="listing" scope={{ sourceId: s._id, name: s.name }} onClose={() => setRule(undefined)} /> : null}
    </>
  );
}

/** Saves some of a source's settings; `saveSource` takes the whole source, so the rest goes along as it is. */
function useSave(s: Source) {
  const save = useMutation(api.finds.saveSource);
  return (patch: Partial<Pick<Source, 'name' | 'url' | 'categories' | 'active' | 'placeId'>>) => {
    const { name, url, categories, active, placeId } = { ...s, ...patch };
    return save({ sourceId: s._id, cityId: s.cityId, kind: s.kind, name, url: url ?? undefined, categories, active, placeId });
  };
}

/** One setting in its sheet, saved by its one button. */
function SettingSheet({ title, body, dirty, save, onClose, children }: { title: string; body?: string; dirty: boolean; save: () => Promise<unknown>; onClose: () => void; children: ReactNode }) {
  const { busy, error, run } = useRun();
  const submit = async () => {
    if (await run(save, saved())) onClose();
  };
  return (
    <RouteSheet onClose={onClose}>
      <Sheet title={title} body={body} status={{ text: error, error: true }} actions={<Button label={busy ? t('manage.shell.saving') : t('common.save')} busy={busy} disabled={!dirty} onPress={submit} />}>
        <Section>{children}</Section>
      </Sheet>
    </RouteSheet>
  );
}

type SettingProps = { s: Source; onClose: () => void };

function NameSheet({ s, onClose }: SettingProps) {
  const save = useSave(s);
  const [name, setName] = useState(s.name);
  const [url, setUrl] = useState(s.url ?? '');
  const web = s.kind === 'web';
  const dirty = (name.trim() !== s.name || url.trim() !== (s.url ?? '')) && !!name.trim() && (!web || !!url.trim());
  return (
    <SettingSheet title={web ? a('source.nameUrl') : f('name')} dirty={dirty} save={() => save({ name, url })} onClose={onClose}>
      <Field label={f('name')} value={name} onChangeText={setName} maxLength={60} />
      {web ? <Field label={f('url')} value={url} onChangeText={setUrl} placeholder="https://" keyboardType="url" autoCapitalize="none" maxLength={500} /> : null}
    </SettingSheet>
  );
}

type PickedPlace = { _id: Id<'places'>; name: string } | null;

function PlaceSheet({ s, onClose }: SettingProps) {
  const save = useSave(s);
  const [place, setPlace] = useState<PickedPlace>(s.placeId ? { _id: s.placeId, name: s.placeName ?? '' } : null);
  return (
    <SettingSheet title={a('source.allHere')} body={a('source.placeNote')} dirty={(place?._id ?? null) !== s.placeId} save={() => save({ placeId: place?._id ?? null })} onClose={onClose}>
      <PlacePicker cityId={s.cityId} value={place} onChange={setPlace} />
    </SettingSheet>
  );
}

const categoryOptions = CATEGORIES.map((value) => ({ value: value as string, label: category(value) }));

function CategoriesSheet({ s, onClose }: SettingProps) {
  const save = useSave(s);
  const [picked, setPicked] = useState(s.categories);
  return (
    <SettingSheet title={a('source.categories')} body={a('source.categoriesNote')} dirty={[...picked].sort().join() !== [...s.categories].sort().join()} save={() => save({ categories: picked })} onClose={onClose}>
      <ChoiceChips options={categoryOptions} value={picked} onChange={setPicked} />
    </SettingSheet>
  );
}

/** A new source: everything it needs in one form. What it learns and how it does is there once it was read. */
function NewSource({ cityId, swap }: { cityId: Id<'cities'>; swap: (id: string) => void }) {
  const save = useMutation(api.finds.saveSource);
  const { busy, error, run } = useRun();
  const [kind, setKind] = useState<Source['kind']>('web');
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [categories, setCategories] = useState<string[]>([]);
  // The place every event of this source happens at. undefined = untouched: it gets the place it is named after.
  const [place, setPlace] = useState<PickedPlace>();
  const allow = useLeaveGuard(!!(name || url || categories.length || place));
  const web = kind === 'web';
  const submit = () =>
    run(async () => {
      const id = await save({ cityId, kind, name, url: web ? url : undefined, placeId: place === undefined ? undefined : (place?._id ?? null), categories });
      allow();
      swap(id);
    }, saved());
  return (
    <>
      <PaneHead leading={<ThumbIcon icon="language" />} title={f('addSource')} />
      <Section>
        <ChoiceChips
          single
          options={(['web', 'osm', 'maps'] as const).map((value) => ({ value, label: f(`kind.${value}`) }))}
          value={[kind]}
          onChange={([next]) => {
            setKind(next);
            if (next !== 'web' && !name.trim()) setName(f(`reader.${next}`));
          }}
        />
        <Field label={f('name')} value={name} onChangeText={setName} maxLength={60} />
        {web ? <Field label={f('url')} value={url} onChangeText={setUrl} placeholder="https://" keyboardType="url" autoCapitalize="none" maxLength={500} /> : null}
      </Section>
      {web ? (
        <Section title={f('placeTitle')} footer={f('placeHint')}>
          <PlacePicker cityId={cityId} value={place ?? null} onChange={setPlace} />
        </Section>
      ) : null}
      {web ? (
        <Section title={f('categories')}>
          <ChoiceChips options={categoryOptions} value={categories} onChange={setCategories} />
        </Section>
      ) : null}
      <Submit label={t('common.save')} busy={busy} error={error} disabled={!name.trim() || (web && !url.trim())} onPress={submit} />
    </>
  );
}

/** /manage/admin/sources (+ /manage/admin/source/<id|new>) */
export function AdminSources({ selected }: { selected?: string }) {
  return <ListOrDetail selected={selected} path={path} section="sources" kind="source" title={selected === 'new' ? f('addSource') : a('source.source')} pane={SourcePane} list={<List initial={selected} />} />;
}
