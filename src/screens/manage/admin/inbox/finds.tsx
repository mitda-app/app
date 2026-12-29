// The Funde lane's own tiles (docs/tech/FINDS.md, ADMIN.md "Rework v4"): what a source asks (a change as before /
// after, a possible duplicate as two tiles side by side, something gone, a new place) and a place OpenStreetMap
// brought. An event a source found is an `event` entry of the inbox (./cards.tsx `Review`).
import { useRouter, type Href } from 'expo-router';
import { useAction } from 'convex/react';
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { MAX_DESCRIPTION } from '@convex/lib/description';
import { Button } from '@/components/button';
import { Field, Section, ThumbIcon } from '@/components/form';
import { Icon } from '@/components/icon';
import { Photo } from '@/components/media';
import { Touchable } from '@/components/touchable';
import { RouteSheet } from '@/components/route-sheet';
import { Sheet } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { Working } from '@/components/working';
import { categoryColors, colors, radius, space } from '@/constants/theme';
import { useRowAction } from '@/hooks/use-row-action';
import { i18n, t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { formatDate, formatDateTime, formatDayDate, formatLong, formatPrice } from '@/utils/format';
import { errorText } from '@/utils/manage-error';

import { PlaceTile, SpotFacts } from '../../facts/place';
import { Actions, Block, Stub } from '../../page';
import { NoteBox, Tile, type Note } from '../../tile';
import { Dock, dots, PaneHead, type Line } from '../panes';
import { useSettle, useDecisions, type Ask as Row } from './decide';
import { Blocks } from './judged';
import { BeforeAfter, category, Cells, Decide, host, KeyLine, quiet, stack, useKeys, Value, web, type Cell, type KindProps } from './kit';
import { NoteSheet } from './notes';
import { Verdict } from './verdict';

const noKeys = () => {};
const f = (key: string, options?: Record<string, unknown>) => t(`manage.admin.finds.${key}`, options);
const c = (key: string) => t(`manage.inbox.cell.${key}`);
const PICTURE = 2; // width / height of a found place's photo
const stars = new Intl.NumberFormat(i18n.locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const many = new Intl.NumberFormat(i18n.locale);
const THUMB = 4 / 3; // width / height of the photos to pick from below it
const field = (k: string) => f(`field.${k}`, { defaultValue: k });
const mapsUrl = (p: { name: string; address?: string | null; lat: number; lng: number }) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name}, ${p.address || `${p.lat},${p.lng}`}`)}`;
const link = (label: string, onPress: () => void) => <Button variant="plain" icon="external" label={label} onPress={onPress} />;
const factPrice = (x: NonNullable<Row['fact']>) => formatPrice({ isFree: x.isFree ?? false, priceMin: x.priceMin ?? null, priceMax: x.priceMax });
const factWhen = (x: NonNullable<Row['fact']>) => (x.noTime ? formatDate(x.startsAt) : formatLong(x.startsAt));

/** 'change': one row per field, ours and the source's. */
function changes({ event: e, fact, fields, place, spot }: Row) {
  // A place: what OpenStreetMap now calls it, and where it now is.
  if (!e && place && spot) return ([['title', place.name, spot.name], ['address', place.address, spot.address ?? place.address]] as const).filter(([, ours, theirs]) => ours !== theirs).map(([k, ours, theirs]) => ({ label: field(k), from: ours || '–', to: theirs }));
  if (!e || !fact) return [];
  const state = (off: boolean) => f(off ? 'cancelled' : 'takesPlace');
  const age = (a: number | null | undefined) => a != null && t('feed.age', { age: a });
  const pairs: Record<Row['fields'][number], [Line, Line]> = {
    title: [e.title, fact.title],
    startsAt: [formatLong(e.startsAt), formatLong(fact.startsAt)],
    endsAt: [e.endsAt != null && formatLong(e.endsAt), fact.endsAt != null && formatLong(fact.endsAt)],
    price: [formatPrice(e), factPrice(fact)],
    ageMin: [age(e.ageMin), age(fact.ageMin)],
    ticketUrl: [null, fact.ticketUrl], // the queue's brief of our event has no ticket link
    cancelled: [state(e.status === 'cancelled'), state(!!fact.cancelled)],
  };
  return fields.map((k) => ({ label: field(k), from: pairs[k][0] || '–', to: pairs[k][1] || '–' }));
}

type Side = { title: string; who: string; cells: [string, Line][] };

/** The two sides of a "Doppelt?": the source's fact or spot (or our newer entry), and the entry it looks like. Same cells in the same order. */
function sides(r: Row): Side[] {
  const event = (e: NonNullable<Row['event']>, who: string): Side => ({ title: e.title, who, cells: [[c('starts'), formatDateTime(e.startsAt)], [c('place'), e.placeName], [c('price'), formatPrice(e)]] });
  const place = (p: NonNullable<Row['place']>, who: string): Side => ({ title: p.name, who, cells: [[c('address'), p.address], [c('kind'), p.categories.map(category).join(' · ')]] });
  const theirs = t('manage.inbox.side.source', { source: r.source?.name ?? '' });
  const [newer, older] = r.source ? [theirs, t('manage.inbox.side.ours')] : [t('manage.inbox.side.newer'), t('manage.inbox.side.older')];
  const a =
    (r.event && event(r.event, newer)) ??
    (r.place && place(r.place, newer)) ??
    (r.fact && { title: r.fact.title, who: theirs, cells: [[c('starts'), r.fact.noTime ? formatDayDate(r.fact.startsAt) : formatDateTime(r.fact.startsAt)], [c('place'), r.fact.venue], [c('price'), factPrice(r.fact)]] }) ??
    (r.spot && { title: r.spot.name, who: theirs, cells: [[c('address'), r.spot.address], [c('kind'), r.spot.category && category(r.spot.category)]] });
  const b = (r.other && event(r.other, older)) ?? (r.otherPlace && place(r.otherPlace, older));
  return [a, b].filter((x): x is Side => !!x);
}

/** Two things that may be one: what differs side by side, on yellow; what is the same said once. */
function Twins({ r }: { r: Row }) {
  const [a, b] = sides(r);
  if (!a || !b) return null;
  const rows = [{ label: t('manage.facts.label.name'), a: a.title, b: b.title }, ...a.cells.map(([label, value], i) => ({ label, a: value || '', b: b.cells[i]?.[1] || '' }))];
  const none = t('manage.inbox.none');
  const differ = rows.filter((x) => x.a !== x.b);
  const same = rows.filter((x) => x.a === x.b);
  return (
    <>
      {differ.length > 0 ? (
        <Block title={t('manage.inbox.verdict.differs')}>
          <View style={{ gap: space.sm }}>
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              {[a, b].map((side, i) => (
                <ThemedText key={i} variant="label" style={{ flex: 1 }}>
                  {side.who}
                </ThemedText>
              ))}
            </View>
            {differ.map((x) => (
              <View key={x.label} style={{ flexDirection: 'row', gap: space.sm }}>
                <Value label={x.label} value={x.a || none} differs />
                <Value label={x.label} value={x.b || none} differs />
              </View>
            ))}
          </View>
        </Block>
      ) : null}
      {same.length > 0 ? (
        <Block title={t('manage.inbox.verdict.equal')}>
          <Cells cells={same.map((x) => ({ label: x.label, value: x.a }))} />
        </Block>
      ) : null}
    </>
  );
}

/** "So bleibt es": what a yes leaves (convex/finds.ts `decide`, convex/merge.ts). Ours stays; what the source says else comes in, or is asked about next. */
function keeps(r: Row) {
  const source = r.source?.name;
  if (!source) return t('manage.inbox.verdict.keep.picked');
  if (!r.other) return t('manage.inbox.verdict.keep.place', { source });
  if (r.fields.length === 0) return t('manage.inbox.verdict.keep.ours');
  // What people were told about (a moved start, a cancelled night) always asks, also at a source that publishes on its own.
  const taken = r.other.review === 'pending' || (r.source!.auto && !r.fields.some((k) => k === 'startsAt' || k === 'cancelled'));
  return t(`manage.inbox.verdict.keep.${taken ? 'takes' : 'asks'}`, { source, fields: r.fields.map(field).join(', ') });
}

/**
 * "Doppelt?": what the KI thinks, the two entries side by side, what a yes leaves, and the answers in the pinned bar.
 * It never merges by itself (owner, 2026-12-21). The filled button is the answer it advises, so nobody merges two events
 * it calls different on autopilot; A is always "the same", R always "not".
 */
function Duplicate({ r, title, more, reply, onKeys, wide, locked }: { r: Row; title: string; /** Under the two: the draft a no would publish, the ways to both. */ more: ReactNode; reply: (yes: boolean, keepThis?: boolean) => () => void } & Pick<KindProps<'ask'>, 'onKeys' | 'wide' | 'locked'>) {
  const v = (key: string, options?: Record<string, unknown>) => t(`manage.inbox.verdict.${key}`, options);
  const same = { label: f(r.source ? 'same' : 'keepOlder'), run: reply(true) };
  const not = { label: f('notSame'), run: reply(false) };
  useKeys(onKeys, locked ? null : { approve: same.run, return: not.run });
  const starts = r.event?.startsAt ?? r.fact?.startsAt;
  const what = r.kind === 'event' ? 'event' : 'place';
  const [main, other] = r.verdict?.same === false ? [not, same] : [same, not];
  return (
    <Blocks>
      <PaneHead
        leading={<ThumbIcon icon="same" />}
        kind={t('manage.inbox.ask.duplicate')}
        title={title}
        line={starts === undefined ? v('two') : v('twoOn', { date: formatDayDate(starts) })}
        badge={r.urgent ? { label: t('manage.inbox.urgent'), tone: 'wait' } : undefined}
      />
      {r.verdict ? (
        <Verdict light="ki" say={v(`${r.verdict.same ? 'same' : 'different'}.${what}`)} {...r.verdict} />
      ) : null}
      <Twins r={r} />
      <Block title={v('stays')}>
        <ThemedText>{keeps(r)}</ThemedText>
      </Block>
      {more}
      {locked ? null : (
        <>
          <Dock main={<Button icon={main === same ? 'check' : undefined} label={main.label} onPress={main.run} />}>
            {/* Two entries of ours are merged: the admin says which one stays. */}
            {r.source ? null : <Button variant="tonal" label={f('keepNewer')} onPress={reply(true, true)} />}
            <Button variant="tonal" label={other.label} onPress={other.run} />
          </Dock>
          <KeyLine wide={wide} keys={[['approve', same.label], ['return', not.label]]} />
        </>
      )}
    </Blocks>
  );
}

const STARS = 5;
const starRow = (color: string | typeof colors.fill) => (
  <View style={{ flexDirection: 'row' }}>
    {Array.from({ length: STARS }, (_, i) => (
      <Icon key={i} name="rate" size="button" color={color} />
    ))}
  </View>
);
/** Google's rating of a found place, first on its card: five stars filled as far as it goes, the number, how many gave one. For the decision only: guests never see it. */
function Rating({ rating, count }: { rating?: number; count?: number }) {
  if (rating === undefined && count === undefined) return null; // the source never said
  const label = rating === undefined ? t('manage.inbox.noRating') : t('manage.inbox.rating', { stars: stars.format(rating), count: count ?? 0 });
  return (
    <View accessible accessibilityLabel={`${c('rating')}: ${label}`} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm }}>
      <View>
        {starRow(colors.fill)}
        {/* The filled ones lie over the empty ones, cut off where the rating ends. */}
        <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: `${((rating ?? 0) / STARS) * 100}%`, overflow: 'hidden' }}>{starRow(categoryColors.yellow.strong)}</View>
      </View>
      {rating === undefined ? null : <ThemedText variant="headline">{stars.format(rating)}</ThemedText>}
      {quiet(rating === undefined ? t('manage.inbox.noRating') : t('manage.inbox.ratings', { count: count ?? 0, number: many.format(count ?? 0) }))}
    </View>
  );
}

const reading = new Set<string>(); // cards whose website is being read: opening one twice asks once
/** The website of an open card nobody read yet is read now, so what it adds is there before the answer. Why not, if it cannot be. */
function useSite(findId: Id<'finds'>, unread: boolean) {
  const read = useAction(api.finder.readFound);
  const [failed, setFailed] = useState<{ findId: string; why: string }>();
  useEffect(() => {
    if (!unread || reading.has(findId)) return;
    reading.add(findId);
    read({ findId })
      .catch((e) => setFailed({ findId, why: errorText(e) }))
      .finally(() => reading.delete(findId));
  }, [findId, unread, read]);
  return failed?.findId === findId ? failed.why : undefined;
}

/** What the source says about something we do not have yet: only what it said, every value unchecked. */
function newCells(r: Row): (Cell | false)[] {
  if (r.spot) {
    const s = r.spot;
    // Its other facts are the place's own cells, each corrected in place before it is taken in (`SpotFacts`).
    return [
      // The name was shortened by the KI: what the source wrote, and why. Not once an admin set it.
      ...(r.listedAs && r.fix?.name === undefined ? [{ label: c('listedAs'), value: r.listedAs }, { label: c('nameWhy'), value: r.nameWhy }] : []),
      { label: c('picture'), value: s.image?.creator, state: 'guess', onPress: s.image ? web(s.image.pageUrl) : undefined },
    ];
  }
  if (!r.fact) return [];
  const x = r.fact;
  return [
    { label: c('starts'), value: factWhen(x), state: 'guess' },
    { label: c('place'), value: x.venue, state: 'guess' },
    { label: c('price'), value: factPrice(x), state: 'guess' },
    { label: c('age'), value: x.ageMin != null && t('feed.age', { age: x.ageMin }), state: 'guess' },
  ];
}

/** The draft of a found event's description, changed in its own sheet: it goes out with the answer that makes the event. */
function DraftSheet({ value, onClose, onKeep }: { value: string; onClose: () => void; onKeep: (text: string) => void }) {
  const [text, setText] = useState(value);
  return (
    <RouteSheet onClose={onClose}>
      <Sheet
        title={t('manage.content.about.draftLabel')}
        actions={
          <Button
            icon="check"
            label={t('common.apply')}
            onPress={() => {
              onClose();
              onKeep(text);
            }}
          />
        }>
        <Section>
          <Field label={c('description')} hint={t('manage.content.about.draftHint')} value={text} onChangeText={setText} multiline maxLength={MAX_DESCRIPTION} />
        </Section>
      </Sheet>
    </RouteSheet>
  );
}

/** The head of a question's tile: when and what, or the place. */
const head = (r: Row, title: string, what: string) => {
  const starts = r.event?.startsAt ?? r.fact?.startsAt;
  return {
    leading: starts !== undefined ? <Stub time={starts} day /> : <ThumbIcon icon="place" />,
    title,
    subtitle: (r.event ? r.event.placeName : r.place ? r.place.address : r.spot ? (r.fix?.address ?? r.spot.address) : r.fact?.venue) || undefined,
    kind: dots(r.urgent && t('manage.inbox.urgent'), what),
  };
};

/** The ways out of a question: the source's page, a found place's own (`children`), and the whole thing on its page (Programm, Venues): a quiet way there, not a form. */
function Links({ r, children }: { r: Row; children?: ReactNode }) {
  const router = useRouter();
  const page = r.event ? `/manage/admin/event/${r.event._id}` : r.place ? `/manage/admin/place/${r.place._id}` : null;
  if (!r.source?.url && !children && !page) return null;
  return (
    <Actions>
      {r.source?.url ? link(r.source.name, web(r.source.url)) : null}
      {children}
      {page ? <Button variant="plain" label={t('manage.inbox.view')} onPress={() => router.push(page as Href)} /> : null}
    </Actions>
  );
}

/** "Neu": an event or a place a source found and we do not have yet. A place with its rating, photos, what its website adds and its facts, each corrected on the card before the yes. */
function NewFind({ r, title, draft, reply, addWith, locked }: { r: Row; title: string; /** The event's description as it would go out. */ draft: ReactNode; reply: (yes: boolean) => () => void; /** A place, taken in with a note the KI carries out. */ addWith: (note: string) => void; locked: boolean }) {
  const run = useRowAction();
  const { pickPhoto } = useDecisions();
  const [noting, setNoting] = useState(false);
  const siteFailed = useSite(r._id, r.unread && !locked);
  // Not blue while something is missing: the block over it says what.
  const ready = !r.spot || r.complete;
  // A found place as its card shows it: what an admin corrected on the card over what the source said.
  const site = r.spot ? (r.fix?.website !== undefined ? r.fix.website : r.spot.website) : null;
  return (
    <>
      <Tile {...head(r, title, t(`manage.inbox.ask.${r.spot ? 'newPlace' : 'newEvent'}`))}>
        {r.source?.kind === 'maps' && r.spot ? <Rating rating={r.spot.rating} count={r.spot.ratings} /> : null}
        {r.picture ? (
          // The photo the place would get, our copy of it (convex/maps.ts); its author is the "Foto" cell.
          <View style={{ aspectRatio: PICTURE, borderRadius: radius.md, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: colors.fill }}>
            <Photo uri={r.picture} frame={PICTURE} alt={title} />
          </View>
        ) : null}
        {r.photos.length > 1 ? (
          // The others the model found fit, best first: a tap makes one the place's photo.
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            {r.photos.map((p, n) =>
              p.url ? (
                <Touchable
                  key={p.i}
                  style={{ flex: 1 }}
                  disabled={locked}
                  onPress={() => run(() => pickPhoto({ findId: r._id, i: p.i }))}
                  accessibilityRole="radio"
                  accessibilityLabel={f('photoOf', { n: n + 1, count: r.photos.length })}
                  accessibilityState={{ checked: p.chosen }}>
                  <View style={{ aspectRatio: THUMB, borderRadius: radius.md, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: colors.fill, borderWidth: space.xs, borderColor: p.chosen ? colors.label : 'transparent' }}>
                    <Photo uri={p.url} frame={THUMB} />
                  </View>
                </Touchable>
              ) : null,
            )}
          </View>
        ) : null}
        {r.unread ? siteFailed ? quiet(siteFailed) : <Working label={t('manage.inbox.siteReading')} /> : null}
        {r.spot ? <SpotFacts row={r} /> : null}
        <Cells cells={newCells(r)} />
        {draft}
        <Links r={r}>
          {r.spot ? (
            <>
              {site ? link(host(site), web(site)) : null}
              {link(f('osmPlace.maps'), web(mapsUrl(r.spot)))}
            </>
          ) : null}
        </Links>
        {locked ? null : (
          <Dock main={<Button variant={ready ? 'filled' : 'tonal'} icon={ready ? 'check' : undefined} label={f('add')} onPress={reply(true)} />}>
            <Button variant="tonal" label={f('skip')} onPress={reply(false)} />
            {r.spot ? <Button variant="tonal" icon="ai" label={t('manage.inbox.note.add')} accessibilityLabel={t('manage.inbox.note.title')} onPress={() => setNoting(true)} /> : null}
          </Dock>
        )}
      </Tile>
      {noting && !locked ? <NoteSheet title={title} onClose={() => setNoting(false)} onSend={addWith} /> : null}
    </>
  );
}

/** One question of a source. "Neu" and "Doppelt?" are cards of their own; a change and something gone are answered here. */
export function Ask({ entry, onDecided, onBack, onKeys, wide, locked }: KindProps<'ask'>) {
  const settle = useSettle({ entry, onDecided, onBack });
  const { answer } = useDecisions();
  const r = entry.card;
  // "Doppelt?" sets keys of its own (`Duplicate`); every other question has its two answers, none of them "approve".
  useKeys(r.ask === 'duplicate' ? noKeys : onKeys, null);
  // The model's draft of a found event (its own words, docs/tech/DESCRIPTIONS.md): the admin may change it, and it goes
  // live only with the answer that makes the event ('new': yes; a source's 'duplicate': "not the same").
  const draft = r.kind === 'event' && r.fact?.description != null && (r.ask === 'new' || (r.ask === 'duplicate' && !!r.source));
  const [about, setAbout] = useState(r.fact?.description ?? '');
  const [drafting, setDrafting] = useState(false);
  const creates = (yes: boolean) => draft && (r.ask === 'new' ? yes : !yes);
  const name = entry.title;
  const addWith = (note: string) => settle(t('manage.inbox.note.sent', { title: name }), () => answer({ findId: r._id, yes: true, note }));
  const reply = (yes: boolean, keepThis?: boolean) => () =>
    settle(t(`manage.inbox.answered.${r.ask}.${yes ? 'yes' : 'no'}`, { title: name }), () => answer({ findId: r._id, yes, keepThis, ...(creates(yes) && { description: about }) }), r.ask === 'gone' ? !yes : yes || r.ask !== 'new');
  // A cell like the others: it says what would go live, and leads to its sheet.
  const draftCell = draft ? (
    <Cells cells={[{ label: t('manage.content.about.draftLabel'), value: about, state: 'guess', wide: true, lines: 8, onPress: locked ? undefined : () => setDrafting(true) }]} />
  ) : null;
  const draftSheet = drafting && !locked ? <DraftSheet value={about} onClose={() => setDrafting(false)} onKeep={setAbout} /> : null;

  if (r.ask === 'duplicate') {
    return (
      <>
        <Duplicate
          r={r}
          title={name}
          more={
            <>
              {draftCell}
              <Links r={r} />
            </>
          }
          reply={reply}
          onKeys={onKeys}
          wide={wide}
          locked={locked}
        />
        {draftSheet}
      </>
    );
  }
  if (r.ask === 'new') {
    return (
      <>
        <NewFind r={r} title={name} draft={draftCell} reply={reply} addWith={addWith} locked={locked} />
        {draftSheet}
      </>
    );
  }
  const change = r.ask === 'change';
  const what = t(`manage.inbox.ask.${r.ask}`);
  const note: Note = change
    ? { light: 'wait', icon: 'refresh', text: t('manage.inbox.sourceChanged', { source: r.source?.name ?? '' }), body: r.kind === 'event' ? f('changeHint') : undefined }
    : { light: 'act', text: r.closed ? f('closedMaps') : r.source ? f('goneAt', { source: r.source.name }) : what };
  const no = (key: string) => <Button variant="tonal" label={f(key)} onPress={reply(false)} />;
  const yes = (key: string) => <Button icon="check" label={f(key)} onPress={reply(true)} />;
  return (
    <Tile {...head(r, name, what)}>
      <NoteBox {...note} />
      {change ? <BeforeAfter rows={changes(r)} from={t('manage.inbox.side.ours')} to={r.source?.name ?? t('manage.inbox.then')} /> : null}
      <Links r={r} />
      {locked ? null : change ? (
        <Dock main={yes('apply')}>{no('keep')}</Dock>
      ) : r.kind === 'place' ? (
        <Dock main={yes('hide')}>{no('stays')}</Dock>
      ) : (
        <Dock main={<Button label={f('stays')} onPress={reply(false)} />}>
          <Button variant="tonal" label={f('cancel')} onPress={() => confirm({ title: f('cancelAsk', { name }), body: f('changeHint'), action: f('cancel'), onConfirm: reply(true) })} />
        </Dock>
      )}
    </Tile>
  );
}

/**
 * A place OpenStreetMap brought, live already: its tile with every fact (the source's are unchecked until someone
 * looks), what its website makes it sound like, and "Passt" / "Ausblenden".
 */
export function FoundPlace({ entry, onDecided, onBack, onKeys, wide, locked }: KindProps<'foundPlace'>) {
  const settle = useSettle({ entry, onDecided, onBack });
  const { checkPlace } = useDecisions();
  const p = entry.card;
  const g = (key: string, options?: Record<string, unknown>) => f(`osmPlace.${key}`, options);
  const decide = (hide?: boolean) => () => settle(t(`manage.inbox.answered.place.${hide ? 'no' : 'yes'}`, { title: entry.title }), () => checkPlace({ findId: p.findId, ...(hide && { hide }) }), !hide);
  const notes = [p.sounds && g('sounds', { kind: category(p.sounds) }), p.website && !p.websiteRead && g('reading')].filter(Boolean);
  return (
    <PlaceTile placeId={p._id} kind={t('manage.inbox.kind.foundPlace')}>
      {(state) => (
        <View style={stack}>
          {notes.length > 0 ? quiet(notes.join(' ')) : null}
          <Actions>
            {link(g('maps'), web(mapsUrl(p)))}
            {link('OpenStreetMap', web(`https://www.openstreetmap.org/${p.osm}`))}
          </Actions>
          {/* Hiding takes a live place off the map: by hand, never by a key. */}
          <Decide state={state} locked={locked} onKeys={onKeys} wide={wide} main={{ label: g('ok'), run: decide() }} no={{ label: f('hide'), key: false, run: decide(true) }} />
        </View>
      )}
    </PlaceTile>
  );
}
