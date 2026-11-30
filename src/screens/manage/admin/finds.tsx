// "Funde" (docs/tech/FINDS.md): what the sources ask an admin, the sources themselves, and what went live unseen.
// New events a source found are here too ("Neue Events"), each with an in-place form for what it lacks; new ones are
// added with the same form (quick-event.tsx).
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { HOUR } from '@convex/lib/time';
import { Button } from '@/components/button';
import { ChoiceChips, Field, ListRow, Section, SwitchRow, type BadgeSpec } from '@/components/form';
import { openLink } from '@/components/link-card';
import { Appear } from '@/components/motion';
import { EventPreview } from '@/components/preview';
import { Message } from '@/components/screen-state';
import { space } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { CATEGORIES } from '@/utils/categories';
import { confirm } from '@/utils/confirm';
import { formatDate, formatLong, formatPrice, formatShort, formatTime } from '@/utils/format';

import { Actions, DangerButton, Submit } from '../page';
import { DiscardSheet, useRowAction } from './actions';
import { PlacePicker, QuickEvent } from './quick-event';
import { AdminScreen, dots, ListSkeleton, type Line } from './panes';
import { Decide, Group } from './inbox/legacy';

type Row = FunctionReturnType<typeof api.finds.queue>[number];
type Source = FunctionReturnType<typeof api.finds.sources>[number];
type Found = FunctionReturnType<typeof api.finds.newEvents>[number];

const f = (key: string, options?: Record<string, unknown>) => t(`manage.admin.finds.${key}`, options);
const category = (c: string) => t(`category.${c}`, { defaultValue: c });
const field = (k: string) => f(`field.${k}`, { defaultValue: k });
const grow = { flexGrow: 1 } as const;
// Cards on the page at once, per list. Every row of a card animates its place, so an answer moves all that follow:
// with a few hundred questions open (the first OpenStreetMap run) the page froze. The next ones move up as these go.
const SHOWN = 15;
const saved = () => t('manage.admin.saved');
const web = (url: string) => () => openLink({ url, platform: 'web' });
const editPath = (e: { _id: string; organizerId: string | null }) => (e.organizerId ? `/manage/${e.organizerId}/event/${e._id}` : undefined);

/** 'change': one line per field, "ours → the source's". */
function changes({ event: e, fact, fields, place, spot }: Row) {
  // A place: what OpenStreetMap now calls it, and where it now is.
  if (!e && place && spot) return ([['title', place.name, spot.name], ['address', place.address, spot.address ?? place.address]] as const).filter(([, ours, theirs]) => ours !== theirs).map(([k, ours, theirs]) => `${field(k)}: ${ours || '–'} → ${theirs}`);
  if (!e || !fact) return [];
  const state = (off: boolean) => f(off ? 'cancelled' : 'takesPlace');
  const age = (a: number | null | undefined) => a != null && t('feed.age', { age: a });
  const pairs: Record<Row['fields'][number], [Line, Line]> = {
    title: [e.title, fact.title],
    startsAt: [formatLong(e.startsAt), formatLong(fact.startsAt)],
    endsAt: [e.endsAt != null && formatLong(e.endsAt), fact.endsAt != null && formatLong(fact.endsAt)],
    price: [formatPrice(e), formatPrice({ isFree: fact.isFree ?? false, priceMin: fact.priceMin ?? null, priceMax: fact.priceMax })],
    ageMin: [age(e.ageMin), age(fact.ageMin)],
    ticketUrl: [null, fact.ticketUrl], // the queue's brief of our event has no ticket link
    cancelled: [state(e.status === 'cancelled'), state(!!fact.cancelled)],
  };
  return fields.map((k) => `${field(k)}: ${pairs[k][0] || '–'} → ${pairs[k][1] || '–'}`);
}

/** The two sides of a "Doppelt?": the source's fact or spot (or our newer entry) over the entry it looks like. */
function sides(r: Row) {
  const event = (e: NonNullable<Row['event']>) => ({ title: e.title, line: dots(formatLong(e.startsAt), e.placeName) });
  const place = (p: NonNullable<Row['place']>) => ({ title: p.name, line: p.address });
  const fact = r.fact && { title: r.fact.title, line: dots(r.fact.noTime ? formatDate(r.fact.startsAt) : formatLong(r.fact.startsAt), r.fact.venue) };
  const spot = r.spot && { title: r.spot.name, line: dots(r.spot.address, r.spot.category && category(r.spot.category)) };
  const a = (r.event && event(r.event)) ?? (r.place && place(r.place)) ?? fact ?? spot;
  const b = (r.other && event(r.other)) ?? (r.otherPlace && place(r.otherPlace));
  return [a, b].filter((x) => !!x);
}

const More = () => (
  <Section>
    <ListRow icon="time" title={f('more')} />
  </Section>
);

const mapsUrl = (p: { name: string; address?: string | null; lat: number; lng: number }) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name}, ${p.address || `${p.lat},${p.lng}`}`)}`;

/**
 * A place OpenStreetMap brought: what was found for it, what is missing, what its website makes it sound like, and the
 * ways to check it oneself. "Passt" takes it off this list.
 */
function FoundPlace({ p }: { p: FunctionReturnType<typeof api.finds.foundPlaces>['places'][number] }) {
  const router = useRouter();
  const run = useRowAction();
  const check = useMutation(api.finds.checkPlace).withOptimisticUpdate((store, { findId }) => {
    const q = store.getQuery(api.finds.foundPlaces, {});
    if (q) store.setQuery(api.finds.foundPlaces, {}, { total: q.total - 1, places: q.places.filter((x) => x.findId !== findId) });
  });
  const g = (key: string, options?: Record<string, unknown>) => f(`osmPlace.${key}`, options);
  const have = [p.hours && g(p.hours === 'osm' ? 'hoursOsm' : 'hoursSite'), p.address && g('address'), p.website && g('website'), p.photo === 'own' && g('photo'), p.events && g('events')].filter(Boolean);
  const missing = [!p.hours && g('hours'), !p.address && g('address'), !p.website && g('website'), p.photo !== 'own' && g(p.photo === 'stock' ? 'photoStock' : 'photo')].filter(Boolean);
  const lines = [
    dots(p.categories.map(category).join(', ') || g('noCategory'), p.address),
    have.length > 0 && g('have', { list: have.join(', ') }),
    missing.length > 0 && g('missing', { list: missing.join(', ') }),
    p.sounds && g('sounds', { kind: category(p.sounds) }),
    p.website && !p.websiteRead && g('reading'),
  ];
  return (
    <Section>
      <ListRow icon={p.sounds ? 'warning' : undefined} title={p.name} subtitle={lines.filter(Boolean).join('\n')} />
      <ListRow icon="place" title={g('maps')} accessory="external" accessibilityRole="link" onPress={web(mapsUrl(p))} />
      {p.website ? <ListRow icon="link" title={g('website')} accessory="external" accessibilityRole="link" onPress={web(p.website)} /> : null}
      <ListRow icon="link" title="OpenStreetMap" accessory="external" accessibilityRole="link" onPress={web(`https://www.openstreetmap.org/${p.osm}`)} />
      <Actions style={{ padding: space.lg }}>
        <Button variant="tonal" icon="check" label={g('ok')} style={grow} onPress={() => run(() => check({ findId: p.findId }), saved())} />
        <Button variant="plain" label={f('hide')} style={grow} onPress={() => run(() => check({ findId: p.findId, hide: true }), saved())} />
        <Button variant="plain" icon="edit" label={t('manage.admin.edit')} style={grow} onPress={() => router.push(`/manage/admin/place/${p._id}` as Href)} />
      </Actions>
    </Section>
  );
}

/** One question: what it is about, both sides where two things are compared, and the answers. */
function FindCard({ r }: { r: Row }) {
  const router = useRouter();
  const run = useRowAction();
  const decide = useMutation(api.finds.decide).withOptimisticUpdate((store, { findId }) => {
    const q = store.getQuery(api.finds.queue, {});
    if (q) store.setQuery(api.finds.queue, {}, q.filter((x) => x._id !== findId));
  });
  const answer = (yes: boolean, keepThis?: boolean) => () => run(() => decide({ findId: r._id, yes, keepThis }), saved());
  const name = r.event?.title ?? r.place?.name ?? r.spot?.name ?? r.fact?.title ?? '';
  const edit = r.event ? editPath(r.event) : r.place ? `/manage/admin/place/${r.place._id}` : undefined;
  const no = (key: string) => <Button variant="plain" label={f(key)} style={grow} onPress={answer(false)} />;
  const yes = (key: string, keepThis?: boolean) => <Button variant="tonal" icon="check" label={f(key)} style={grow} onPress={answer(true, keepThis)} />;

  const [title, lines]: [string, Line[]] =
    r.ask === 'change'
      ? [f('change', { name }), [...changes(r), r.kind === 'event' && f('changeHint')]]
      : r.ask === 'gone'
        ? [f('gone', { name }), [r.source && f('goneAt', { source: r.source.name })]]
        : r.ask === 'new'
          ? [f('newPlace', { name }), [r.spot?.address, r.spot?.category && category(r.spot.category), r.spot?.hours && f('osmPlace.osmHours', { hours: r.spot.hours })]]
          : [f('duplicate'), [!r.source && f('ours')]];

  return (
    <Section>
      {/* Urgent: an icon and a word, never colour alone. */}
      <ListRow
        icon={r.urgent ? 'warning' : undefined}
        title={title}
        subtitle={lines.filter(Boolean).join('\n') || undefined}
        badge={r.urgent ? { label: f('urgent'), tone: 'default' } : undefined}
      />
      {r.ask === 'duplicate' ? sides(r).map((side, i) => <ListRow key={i} title={side.title} subtitle={side.line || undefined} />) : null}
      {r.ask === 'new' && r.spot ? <ListRow icon="place" title={f('osmPlace.maps')} accessory="external" accessibilityRole="link" onPress={web(mapsUrl(r.spot))} /> : null}
      {r.ask === 'new' && r.spot?.website ? <ListRow icon="link" title={f('osmPlace.website')} accessory="external" accessibilityRole="link" onPress={web(r.spot.website)} /> : null}
      {r.source ? <ListRow icon="link" title={r.source.name} accessory="external" accessibilityRole="link" onPress={r.source.url ? web(r.source.url) : undefined} /> : null}
      <Actions style={{ padding: space.lg }}>
        {r.ask === 'change' ? (
          <>
            {yes('apply')}
            {no('keep')}
          </>
        ) : r.ask === 'new' ? (
          <>
            {yes('add')}
            {no('skip')}
          </>
        ) : r.ask === 'duplicate' ? (
          <>
            {/* Two entries of ours are merged: the admin says which one stays. */}
            {r.source ? yes('same') : yes('keepOlder')}
            {r.source ? null : yes('keepNewer', true)}
            {no('notSame')}
          </>
        ) : r.kind === 'place' ? (
          <>
            {yes('hide')}
            {no('stays')}
          </>
        ) : (
          <>
            <Button variant="tonal" label={f('stays')} style={grow} onPress={answer(false)} />
            <Button
              variant="plain"
              tone="destructive"
              label={f('cancel')}
              style={grow}
              onPress={() => confirm({ title: f('cancelAsk', { name }), body: f('changeHint'), action: f('cancel'), onConfirm: answer(true) })}
            />
          </>
        )}
        {edit ? <Button variant="plain" icon="edit" label={t('manage.admin.edit')} style={grow} onPress={() => router.push(edit as Href)} /> : null}
      </Actions>
    </Section>
  );
}

/**
 * A new event a source found: the same decision as in the queue, with how it was read and what is still missing.
 * "Ergänzen" opens the quick form under it (opened at once when something is missing), so nothing needs another page.
 */
function FoundEvent({ e }: { e: Found }) {
  const [open, setOpen] = useState(false);
  const review = useMutation(api.admin.reviewItem).withOptimisticUpdate((store, { id }) => {
    const q = store.getQuery(api.finds.newEvents, {});
    if (q) store.setQuery(api.finds.newEvents, {}, q.filter((x) => x._id !== id));
  });
  // A gap in an otherwise good entry: "Freigeben" asks first, since the feed would show it as it is.
  const gaps = e.missing.length ? f('missing', { fields: e.missing.map((m) => f(`missingField.${m}`)).join(', ') }) : undefined;
  const gate = gaps ? (go: () => void) => confirm({ title: f('approveGaps'), body: gaps, action: t('manage.admin.approve'), destructive: false, onConfirm: go }) : undefined;
  return (
    <View style={{ gap: space.md }}>
      <Decide
        approve={() => review({ kind: 'event', id: e._id, approve: true })}
        gate={gate}
        reject={(reason) => review({ kind: 'event', id: e._id, approve: false, reason })}
        discard={(close) => <DiscardSheet eventId={e._id} onClose={close} />}
        facts={[
          dots(formatLong(e.startsAt), e.placeName),
          dots(f('foundAt', { source: e.source }), e.reader && f(`reader.${e.reader}`, { defaultValue: e.reader })),
          gaps,
        ]}
        more={
          <>
            <Button variant="tonal" icon="edit" label={f(e.missing.length ? 'fill' : 'fix')} style={grow} accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} />
            {e.sourceUrl ? <Button variant="tonal" icon="external" label={f('openSource')} style={grow} onPress={web(e.sourceUrl)} /> : null}
          </>
        }>
        <EventPreview {...e} />
      </Decide>
      {open ? (
        <Appear style={{ gap: space.md }}>
          <QuickEvent event={e} cityId={e.cityId} onDone={() => setOpen(false)} />
        </Appear>
      ) : null}
    </View>
  );
}

/** "12 Events · gelesen vor 20 Min. · iCal", and under it why the last read failed. */
function sourceLine(s: Source, now: number) {
  if (s.checkedAt == null) return s.active ? f('reading') : undefined;
  const hours = (now - s.checkedAt) / HOUR;
  const ago = hours < 1 ? f('ago.min', { count: Math.max(1, Math.round(hours * 60)) }) : hours < 48 ? f('ago.hours', { count: Math.round(hours) }) : f('ago.days', { count: Math.round(hours / 24) });
  const read = dots(s.count != null && f(s.kind === 'osm' ? 'places' : 'events', { count: s.count }), f('read', { ago }), s.reader && f(`reader.${s.reader}`, { defaultValue: s.reader }));
  return [read, nextLine(s), problem(s)].filter(Boolean).join('\n');
}

/**
 * "Nächstes Lesen 21:35": the sources are read at minute 35 of every hour (convex/crons.ts), OpenStreetMap at the first
 * such run after 23 hours (`OSM_EVERY` in convex/finder.ts). Nothing for a paused source.
 */
function nextLine(s: Source) {
  if (!s.active) return undefined;
  const from = Math.max(Date.now(), s.kind === 'osm' && s.checkedAt != null ? s.checkedAt + 23 * HOUR : 0);
  const run = new Date(from).setUTCMinutes(35, 0, 0);
  const at = run > from ? run : run + HOUR;
  return f('next', { time: at - Date.now() < 20 * HOUR ? formatTime(at) : formatShort(at) });
}

const PROBLEMS: Record<string, string> = { unreachable: 'unreachable', 'no key': 'noKey', 'no events': 'noEvents', 'no places': 'noPlaces' };

/** What went wrong with a source, in words; undefined when all is well. The backend sends codes (convex/finder.ts). */
function problem(s: Source) {
  if (s.fails === 0) {
    if (s.later > 0) return f('later', { count: s.later }); // not a problem, but the answer to "why so few?"
    if (s.okAt != null && s.count === 0) return f('problem.nothing');
    return s.dropped > 0 ? f('problem.dropped', { count: s.dropped }) : undefined;
  }
  const [kind, code = ''] = (s.error ?? '').split(' ');
  const http = code === '401' || code === '403' ? 'blocked' : code === '404' || code === '410' ? 'missing' : 'http';
  const key = kind === 'http' ? http : kind === 'gemini' ? (code === '429' ? 'limit' : 'gemini') : kind === 'overpass' ? 'osm' : PROBLEMS[s.error ?? ''];
  return dots(key ? f(`problem.${key}`, { code }) : (s.error ?? f('failed')), s.fails > 1 && f('problem.since', { count: s.fails }));
}

/**
 * How often admins had to correct what a source found (convex/lib/findStats.ts): "Seit 30.11.: 38 freigegeben, davon 33
 * unverändert", then per field what was corrected and what was filled in. What an admin looks at before "automatisch".
 */
function statsBlock(s: NonNullable<Source['stats']>) {
  const g = (key: string, options?: Record<string, unknown>) => f(`stats.${key}`, options);
  const list = (filled: boolean) =>
    Object.entries(s.fields)
      .filter(([k]) => k.startsWith('+') === filled)
      .sort(([, a], [, b]) => b - a)
      .map(([k, n]) => `${g(`field.${k.replace('+', '')}`, { defaultValue: k })} ${n}`)
      .join(', ');
  const [fixed, filled] = [list(false), list(true)];
  const title = g('live', { count: s.live, date: formatDate(s.since), same: s.live - s.fixed });
  const lines = [fixed && g('fixed', { list: fixed }), filled && g('filled', { list: filled }), dots(s.misread > 0 && g('misread', { count: s.misread }), s.discarded > 0 && g('discarded', { count: s.discarded }))];
  return { title, subtitle: lines.filter(Boolean).join('\n') || undefined };
}

/** The list's short figure: "87 % unverändert". */
const unchanged = (s: Source) => (s.stats?.live ? f('stats.share', { share: Math.round((100 * (s.stats.live - s.stats.fixed)) / s.stats.live) }) : undefined);

/** /manage/admin/source/<id | new>: add or edit a source. A page, not a sheet: the form is long and must scroll. */
export function AdminSource({ id }: { id: string }) {
  const router = useRouter();
  const sources = useQuery(api.finds.sources, {});
  const { city } = useCity(); // the admin's current region (Account): where a new source reads
  const source = sources?.find((s) => s._id === id);
  const cityId = source?.cityId ?? city?._id;
  const title = source?.name ?? f('addSource');
  return (
    <AdminScreen title={title} section="finds">
      {sources && cityId && (source || id === 'new') ? <SourceForm key={id} source={source} cityId={cityId} onClose={() => router.back()} /> : <ListSkeleton />}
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
  const submit = async () => {
    const args = { sourceId: source?._id, cityId, kind, name, url: kind === 'web' ? url : undefined, placeId: place === undefined ? (source ? null : undefined) : (place?._id ?? null), categories, active, notes, skip };
    if (await run(() => save(args), saved())) onClose();
  };
  const removeAll = async (sourceId: Id<'sources'>) => {
    // Each call forgets up to 2000 finds; the cap only guards against a server that never finishes.
    for (let i = 0; i < 50 && (await remove({ sourceId })).more; i++);
    onClose();
  };

  return (
    <>
      {source && problem(source) ? (
        <Section>
          <ListRow icon="warning" title={problem(source)!} />
        </Section>
      ) : null}
      {source ? (
        <Section>
          <ListRow icon="time" title={f('status')} subtitle={[sourceLine(source, now)?.split('\n')[0], nextLine(source)].filter(Boolean).join('\n') || undefined} />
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
            options={(['web', 'osm'] as const).map((value) => ({ value, label: f(`kind.${value}`) }))}
            value={[kind]}
            onChange={([next]) => {
              setKind(next);
              if (next === 'osm' && !name.trim()) setName(f('reader.osm'));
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
      <Submit label={t('manage.shell.save')} busy={busy} error={error} disabled={!name.trim() || (kind === 'web' && !url.trim())} onPress={submit}>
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

export function AdminFinds() {
  const router = useRouter();
  const { city } = useCity(); // a new event goes to the admin's current region
  const [adding, setAdding] = useState(false);
  const queue = useQuery(api.finds.queue, {});
  const sources = useQuery(api.finds.sources, {});
  const log = useQuery(api.finds.autoLog, {});
  const found = useQuery(api.finds.newEvents, {});
  const places = useQuery(api.finds.foundPlaces, {});
  // shortcut: "vor 20 Min." counts from when the screen opened; tick it when admins keep this screen open for hours.
  const [now] = useState(() => Date.now());
  const title = t('manage.admin.nav.finds');

  if (!queue || !sources) {
    return (
      <AdminScreen title={title} section="finds">
        <ListSkeleton />
      </AdminScreen>
    );
  }
  const open = (id: string) => () => router.push(`/manage/admin/source/${id}` as Href);
  const troubled = sources.filter((s) => s.active && problem(s));

  return (
    <AdminScreen
      title={title}
      section="finds"
      accessory={city ? <Button variant="tonal" icon="add" label={f('addEvent')} accessibilityState={{ expanded: adding }} onPress={() => setAdding(!adding)} /> : null}>
      {adding && city ? (
        <Appear style={{ gap: space.md }}>
          <QuickEvent cityId={city._id} onDone={() => setAdding(false)} />
        </Appear>
      ) : null}
      {queue.length === 0 && !found?.length ? (
        <Appear>
          <Message icon="checked" title={f('emptyTitle')} body={f('empty')} />
        </Appear>
      ) : null}
      <Group title={f('decide')}>
        {[...queue.slice(0, SHOWN).map((r) => <FindCard key={r._id} r={r} />), ...(queue.length > SHOWN ? [<More key="more" />] : [])]}
      </Group>

      <Group title={f('osmPlace.title')}>{[...(places?.places ?? []).map((p) => <FoundPlace key={p.findId} p={p} />), ...((places?.total ?? 0) > (places?.places.length ?? 0) ? [<More key="more" />] : [])]}</Group>

      <Group title={f('newEvents')}>
        {[...(found ?? []).slice(0, SHOWN).map((e) => <FoundEvent key={e._id} e={e} />), ...((found?.length ?? 0) > SHOWN ? [<More key="more" />] : [])]}
      </Group>

      {troubled.length > 0 ? (
        <Section title={f('problems')}>
          {troubled.map((s) => (
            <ListRow key={s._id} icon="warning" title={s.name} subtitle={problem(s)} onPress={open(s._id)} />
          ))}
        </Section>
      ) : null}

      <Section title={f('sources')}>
        {sources.map((s) => (
          <ListRow
            key={s._id}
            icon={problem(s) ? 'warning' : s.kind === 'osm' ? 'place' : 'link'}
            title={s.name}
            subtitle={[sourceLine(s, now), unchanged(s)].filter(Boolean).join('\n') || undefined}
            badges={[s.auto && { label: f('auto'), tone: 'default' }, !s.active && { label: t('manage.shell.paused'), tone: 'muted' }].filter((b): b is BadgeSpec => !!b)}
            onPress={open(s._id)}
          />
        ))}
        <ListRow key="new" title={f('addSource')} accessory="add" onPress={open('new')} />
      </Section>

      {log?.length ? (
        <Section title={f('autoLog')} footer={f('autoLogHint')}>
          {log.map((x) => {
            const edit = editPath(x.event);
            return (
              <ListRow
                key={x._id}
                title={x.event.title}
                subtitle={dots(x.sourceName, formatShort(x.at), x.what === 'new' ? f('new') : f('fixed', { fields: x.what.split(',').map(field).join(', ') }))}
                onPress={edit ? () => router.push(edit as Href) : undefined}
              />
            );
          })}
        </Section>
      ) : null}

    </AdminScreen>
  );
}
