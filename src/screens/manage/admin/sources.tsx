// "Quellen" (docs/tech/FINDS.md): the pages, calendars and OpenStreetMap we read. The list shows each source's health
// at a glance (what it found, when it was read and is read next, how much we approved unchanged, a problem in words),
// then what went live without review. What the sources ask is a lane of the Eingang (./inbox/finds.tsx).
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { MAPS_READ_HOURS } from '@convex/lib/maps';
import { CITY_TZ, HOUR, MIN, wallClock } from '@convex/lib/time';
import { Button } from '@/components/button';
import { ChoiceChips, Field, ListRow, Section, SwitchRow, useLeaveGuard } from '@/components/form';
import { Icon } from '@/components/icon';
import { Appear } from '@/components/motion';
import { pageContent } from '@/components/page';
import { Message } from '@/components/screen-state';
import { ThemedText } from '@/components/themed-text';
import { Working } from '@/components/working';
import { colors, space } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { CATEGORIES } from '@/utils/categories';
import { confirm } from '@/utils/confirm';
import { formatAgo, formatDate, formatShort, formatStamp, formatTime } from '@/utils/format';

import { Actions, DangerButton, NotFound } from '../page';
import { ThumbIcon } from './thumb';
import { Fact, Facts, Tile } from '../tile';
import { useRowAction } from './actions';
import { AdminScreen, dots, ListSkeleton, MoreRow, StaggerRow, Submit, useShown, useWide } from './panes';
import { PlacePicker } from './quick-event';

type Source = FunctionReturnType<typeof api.finds.sources>[number];

const f = (key: string, options?: Record<string, unknown>) => t(`manage.admin.finds.${key}`, options);
const g = (key: string, options?: Record<string, unknown>) => t(`manage.inbox.sources.${key}`, options);
const category = (c: string) => t(`category.${c}`, { defaultValue: c });
const field = (k: string) => f(`field.${k}`, { defaultValue: k });
const saved = () => t('manage.admin.saved');
const host = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0];

/** "vor 20 Min.": how long ago a source was last read; undefined before its first read. */
const readAgo = (s: Source, now: number) => (s.checkedAt == null ? undefined : formatAgo(s.checkedAt, now));

/** "12 Events · gelesen vor 20 Min. · iCal". */
function readLine(s: Source, now: number) {
  const ago = readAgo(s, now);
  if (!ago) return s.active ? f('reading') : undefined;
  return dots(s.count != null && f(s.kind === 'web' ? 'events' : 'places', { count: s.count }), f('read', { ago }), s.reader && f(`reader.${s.reader}`, { defaultValue: s.reader }));
}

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

const PROBLEMS: Record<string, string> = { unreachable: 'unreachable', 'no key': 'noKey', 'no events': 'noEvents', 'no places': 'noPlaces', 'no cinema': 'noCinema', 'cinema feed changed': 'cinemaFeed', 'no place': 'noPlace' };

/** What went wrong with a source, in words; undefined when all is well. The backend sends codes (convex/finder.ts). */
function problem(s: Source) {
  if (s.fails === 0) {
    if (s.later > 0) return f('later', { count: s.later }); // not a problem, but the answer to "why so few?"
    if (s.okAt != null && s.count === 0) return f('problem.nothing');
    return s.dropped > 0 ? f('problem.dropped', { count: s.dropped }) : undefined;
  }
  const [kind, code = ''] = (s.error ?? '').split(' ');
  const http = code === '401' || code === '403' ? 'blocked' : code === '404' || code === '410' ? 'missing' : 'http';
  // Google Maps (convex/maps.ts): 'maps off' (no service set up), 'maps unreachable' (set up, not answering), 'maps blocked' (Google's bot check), 'maps none', 'maps 500'.
  const maps = ({ off: 'mapsOff', unreachable: 'mapsDown', blocked: 'mapsBlocked', none: 'mapsNone' } as Record<string, string>)[code] ?? 'maps';
  // 'ai 429'; 'gemini 429' in rows from before the move to Claude.
  const key = kind === 'http' ? http : kind === 'ai' || kind === 'gemini' ? (code === '429' ? 'limit' : 'ai') : kind === 'overpass' ? 'osm' : kind === 'maps' ? maps : PROBLEMS[s.error ?? ''];
  return dots(key ? f(`problem.${key}`, { code }) : (s.error ?? f('failed')), s.errorDetail, s.fails > 1 && f('problem.since', { count: s.fails }));
}

const WORK_STALE = 10 * MIN; // a step this old belongs to a read that died: nothing is shown

/** What a read does right now (schema `sources.work`): "Fotos von „Brauclub“ werden analysiert …"; undefined when idle. */
function workLine(s: Source) {
  const w = s.work;
  if (!w || Date.now() - w.at > WORK_STALE) return undefined;
  const line = f(`work.${w.step}`, { name: w.name, n: (w.done ?? 0) + 1, done: w.done ?? 0, total: w.total, defaultValue: f('work.read') });
  return dots(line, (w.failed ?? 0) > 0 && f('work.failed', { count: w.failed }));
}

/** Something an admin has to act on: not the note that later events come when they are nearer. */
const troubled = (s: Source) => s.active && !!problem(s) && !(s.fails === 0 && s.later > 0);

/**
 * How often admins had to correct what a source found (convex/lib/findStats.ts): "Seit 30.11.: 38 freigegeben, davon 33
 * unverändert", then per field what was corrected and what was filled in. What an admin looks at before "automatisch".
 */
function statsBlock(s: NonNullable<Source['stats']>) {
  const st = (key: string, options?: Record<string, unknown>) => f(`stats.${key}`, options);
  const list = (filled: boolean) =>
    Object.entries(s.fields)
      .filter(([k]) => k.startsWith('+') === filled)
      .sort(([, a], [, b]) => b - a)
      .map(([k, n]) => `${st(`field.${k.replace('+', '')}`, { defaultValue: k })} ${n}`)
      .join(', ');
  const [fixed, filled] = [list(false), list(true)];
  const title = st('live', { count: s.live, date: formatDate(s.since), same: s.live - s.fixed });
  const lines = [fixed && st('fixed', { list: fixed }), filled && st('filled', { list: filled }), dots(s.misread > 0 && st('misread', { count: s.misread }), s.discarded > 0 && st('discarded', { count: s.discarded }))];
  return { title, subtitle: lines.filter(Boolean).join('\n') || undefined };
}

/** A source as a tile: its health in four cells, a problem in words, and the way to its settings. */
function SourceTile({ s, now, onOpen }: { s: Source; now: number; onOpen: () => void }) {
  const issue = problem(s);
  const work = workLine(s);
  const warn = troubled(s);
  const ago = readAgo(s, now);
  const next = nextRead(s);
  const share = s.stats?.live ? g('share', { share: Math.round((100 * (s.stats.live - s.stats.fixed)) / s.stats.live) }) : null;
  return (
    <Tile
      leading={<ThumbIcon icon={warn ? 'warning' : s.kind !== 'web' ? 'place' : 'link'} />}
      title={s.name}
      subtitle={s.url ? host(s.url) : undefined}
      kind={!s.active ? g('paused') : s.auto ? f('auto') : undefined}>
      <Facts>
        <Fact label={g('found')} value={s.count != null ? f(s.kind === 'web' ? 'events' : 'places', { count: s.count }) : t('manage.inbox.none')} state={s.count ? 'ok' : 'missing'} />
        <Fact label={g('read')} value={ago ? dots(ago, s.reader && f(`reader.${s.reader}`, { defaultValue: s.reader })) : s.active ? f('reading') : g('never')} state={ago ? 'ok' : s.active ? 'waiting' : 'missing'} />
        <Fact label={g('next')} value={next ?? g('paused')} state={next ? 'ok' : 'missing'} />
        {/* How much we approved as the source brought it: what to look at before "automatisch". Events only: places are never approved that way. */}
        {s.kind === 'web' ? <Fact label={g('unchanged')} value={share ?? g('noStats')} state={share ? 'ok' : 'missing'} /> : null}
      </Facts>
      {work ? (
        <Appear>
          <Working label={work} />
        </Appear>
      ) : null}
      {issue ? (
        // A problem is an icon and words, never a colour.
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.sm }}>
          <Icon name={warn ? 'warning' : 'info'} size="inline" color={colors.secondaryLabel} />
          <ThemedText variant="subhead" tone={warn ? 'label' : 'secondaryLabel'} style={{ flex: 1 }}>
            {issue}
          </ThemedText>
        </View>
      ) : null}
      <Actions>
        <Button variant="tonal" icon="edit" label={g('open')} accessibilityLabel={`${g('open')}: ${s.name}`} onPress={onOpen} />
      </Actions>
    </Tile>
  );
}

/** /manage/admin/sources: every source as a tile, the troubled ones first, then what went live without review. */
export function AdminSources() {
  const router = useRouter();
  const wide = useWide();
  const sources = useQuery(api.finds.sources, {});
  const log = useQuery(api.finds.autoLog, {});
  // shortcut: "vor 20 Min." counts from when the screen opened; tick it when admins keep this screen open for hours.
  const [now] = useState(() => Date.now());
  const open = (id: string) => () => router.push(`/manage/admin/source/${id}` as Href);
  // The log holds up to 100 rows: the first ones are mounted.
  const { shown, rest, more } = useShown(log ?? []);
  // The log belongs to the page: it waits with the sources, so it does not push in under them.
  if (!sources || !log) {
    return (
      <AdminScreen title={g('title')} section="sources">
        <ListSkeleton />
      </AdminScreen>
    );
  }
  const sorted = [...sources].sort((a, b) => Number(troubled(b)) - Number(troubled(a)) || Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));
  return (
    <AdminScreen title={g('title')} section="sources" add={sources.length > 0 ? { label: f('addSource'), onPress: open('new') } : undefined}>
      {sources.length === 0 ? (
        <Message icon="calm-blob" title={g('emptyTitle')} body={g('empty')} action={{ label: f('addSource'), onPress: open('new') }} />
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: pageContent.gap }}>
          {sorted.map((s, i) => (
            <View key={s._id} style={{ flexGrow: 1, flexBasis: wide ? '45%' : '100%', maxWidth: wide ? '50%' : '100%' }}>
              <StaggerRow index={i}>
                <SourceTile s={s} now={now} onOpen={open(s._id)} />
              </StaggerRow>
            </View>
          ))}
        </View>
      )}
      {log.length > 0 ? (
        <Section title={f('autoLog')} footer={f('autoLogHint')}>
          {shown.map((x) => (
            <ListRow
              key={x._id}
              title={x.event.title}
              subtitle={dots(x.sourceName, formatStamp(x.at), x.what === 'new' ? f('new') : f('fixed', { fields: x.what.split(',').map(field).join(', ') }))}
              onPress={() => router.push(`/manage/admin/event/${x.event._id}` as Href)}
            />
          ))}
          {rest > 0 ? <MoreRow key="more" rest={rest} onPress={more} /> : null}
        </Section>
      ) : null}
    </AdminScreen>
  );
}

/** /manage/admin/source/<id | new>: add or edit a source. A page, not a sheet: the form is long and must scroll. */
export function AdminSource({ id }: { id: string }) {
  const router = useRouter();
  const sources = useQuery(api.finds.sources, {});
  const { city } = useCity(); // the admin's current region (Account): where a new source reads
  const source = sources?.find((s) => s._id === id);
  const cityId = source?.cityId ?? city?._id;
  const title = source?.name ?? f('addSource');
  return (
    <AdminScreen title={title} section="sources">
      {sources && !source && id !== 'new' ? (
        <NotFound back={g('title')} onBack={() => router.back()} />
      ) : sources && cityId ? (
        <SourceForm key={id} source={source} cityId={cityId} onClose={() => router.back()} />
      ) : (
        <ListSkeleton />
      )}
    </AdminScreen>
  );
}

function SourceForm({ source, cityId, onClose }: { source?: Source; cityId: Id<'cities'>; onClose: () => void }) {
  const save = useMutation(api.finds.saveSource);
  const setAuto = useMutation(api.finds.setAuto);
  const checkNow = useMutation(api.finds.checkNow);
  const remove = useMutation(api.finds.removeSource);
  const { busy, error, run } = useRun();
  const act = useRowAction();
  const [kind, setKind] = useState<Source['kind']>(source?.kind ?? 'web');
  const [name, setName] = useState(source?.name ?? '');
  const [url, setUrl] = useState(source?.url ?? '');
  const [categories, setCategories] = useState(source?.categories ?? []);
  const [active, setActive] = useState(source?.active ?? true);
  const [notes, setNotes] = useState(source?.notes ?? '');
  const [skip, setSkip] = useState(source?.skip ?? []);
  // shortcut: counts from when the page opened, like the list.
  const [now] = useState(() => Date.now());
  // The place every event of this source happens at. undefined = untouched (a new source gets the place it is named after).
  const [place, setPlace] = useState<{ _id: Id<'places'>; name: string } | null | undefined>(source?.placeId ? { _id: source.placeId, name: source.placeName ?? '' } : undefined);
  const dirty =
    JSON.stringify([kind, name, url, categories, active, notes, skip]) !==
      JSON.stringify([source?.kind ?? 'web', source?.name ?? '', source?.url ?? '', source?.categories ?? [], source?.active ?? true, source?.notes ?? '', source?.skip ?? []]) ||
    (place !== undefined && (place?._id ?? null) !== (source?.placeId ?? null));
  const allow = useLeaveGuard(dirty);
  const submit = async () => {
    const args = { sourceId: source?._id, cityId, kind, name, url: kind === 'web' ? url : undefined, placeId: place === undefined ? (source ? null : undefined) : (place?._id ?? null), categories, active, notes, skip };
    if (await run(() => save(args), saved())) {
      allow();
      onClose();
    }
  };
  const removeAll = async (sourceId: Id<'sources'>) => {
    // Each call forgets up to 2000 finds; the cap only guards against a server that never finishes.
    for (let i = 0; i < 50 && (await remove({ sourceId })).more; i++);
    allow();
    onClose();
  };
  const next = source && nextRead(source);

  return (
    <>
      {source && problem(source) ? (
        <Section>
          <ListRow icon="warning" title={problem(source)!} />
        </Section>
      ) : null}
      {source ? (
        <Section>
          <ListRow icon="time" title={f('status')} subtitle={[readLine(source, now), next && f('next', { time: next })].filter(Boolean).join('\n') || undefined} />
        </Section>
      ) : null}
      {source?.stats ? (
        <Appear>
          <Section>
            <ListRow icon="chart" {...statsBlock(source.stats)} />
          </Section>
        </Appear>
      ) : null}
      <Section>
        {source ? null : (
          <ChoiceChips
            single
            options={(['web', 'osm', 'maps'] as const).map((value) => ({ value, label: f(`kind.${value}`) }))}
            value={[kind]}
            onChange={([next]) => {
              setKind(next);
              if (next !== 'web' && !name.trim()) setName(f(`reader.${next}`));
            }}
          />
        )}
        <Field label={f('name')} value={name} onChangeText={setName} maxLength={60} />
        {kind === 'web' ? <Field label={f('url')} value={url} onChangeText={setUrl} placeholder={t('links.edit.urlPlaceholder')} keyboardType="url" autoCapitalize="none" maxLength={500} /> : null}
      </Section>
      {kind === 'web' ? (
        <Section title={f('placeTitle')} footer={f('placeHint')}>
          <PlacePicker cityId={cityId} value={place ?? null} onChange={setPlace} />
        </Section>
      ) : null}
      {kind === 'web' ? (
        <Section title={f('categories')}>
          <ChoiceChips options={CATEGORIES.map((value) => ({ value: value as string, label: category(value) }))} value={categories} onChange={setCategories} />
        </Section>
      ) : null}
      {kind === 'web' ? (
        <Section title={f('notesTitle')} footer={f('notesHint')}>
          <Field label={f('notes')} value={notes} onChangeText={setNotes} multiline maxLength={500} />
          {skip.map((x) => (
            <ListRow key={x} title={x} subtitle={f('skipClear')} onPress={() => setSkip(skip.filter((y) => y !== x))} />
          ))}
        </Section>
      ) : null}
      <Section>
        <SwitchRow label={f('active')} value={active} onValueChange={setActive} />
        {source?.kind === 'web' ? (
          <SwitchRow
            label={f('autoSwitch')}
            hint={f('autoHint')}
            value={source.auto}
            // Turning it on asks first; off is immediate.
            onValueChange={(auto) =>
              auto
                ? confirm({
                    title: f('autoSwitch'),
                    body: f('autoHint'),
                    action: f('autoOn'),
                    destructive: false,
                    onConfirm: () => act(() => setAuto({ sourceId: source._id, auto: true }), saved()),
                  })
                : act(() => setAuto({ sourceId: source._id, auto: false }), saved())
            }
          />
        ) : null}
      </Section>
      <Submit label={t('common.save')} busy={busy} error={error} disabled={!name.trim() || (kind === 'web' && !url.trim())} onPress={submit}>
        {source ? <Button variant="tonal" label={f('checkNow')} onPress={() => act(() => checkNow({ sourceId: source._id }), f('reading'))} /> : null}
      </Submit>
      {source ? (
        <DangerButton
          label={f('remove')}
          onPress={() => confirm({ title: f('removeAsk', { name: source.name }), body: f('removeBody'), action: f('remove'), onConfirm: () => act(() => removeAll(source._id), f('removed')) })}
        />
      ) : null}
    </>
  );
}
