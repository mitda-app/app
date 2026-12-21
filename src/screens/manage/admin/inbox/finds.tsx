// The Funde lane's own tiles (docs/tech/FINDS.md, ADMIN.md "Rework v4"): what a source asks (a change as before /
// after, a possible duplicate as two tiles side by side, something gone, a new place) and a place OpenStreetMap
// brought. An event a source found is an `event` entry of the inbox (./cards.tsx `Review`).
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { MAX_DESCRIPTION } from '@convex/lib/description';
import { Button } from '@/components/button';
import { Field, Section } from '@/components/form';
import { Photo } from '@/components/media';
import { Touchable } from '@/components/touchable';
import { RouteSheet } from '@/components/route-sheet';
import { Sheet } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { colors, radius, space } from '@/constants/theme';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { formatDate, formatLong, formatPrice } from '@/utils/format';

import { PlaceTile, SpotFacts } from '../../facts/place';
import { Actions, Stub } from '../../page';
import { ThumbIcon } from '../thumb';
import { Diff, Tile } from '../../tile';
import { useRowAction } from '../actions';
import { dots, type Line } from '../panes';
import { useDecisions, type Ask as Row } from './decide';
import { category, Cells, Decide, grow, host, saved, stack, useKeys, web, type Cell, type KindProps } from './kit';

const f = (key: string, options?: Record<string, unknown>) => t(`manage.admin.finds.${key}`, options);
const c = (key: string) => t(`manage.inbox.cell.${key}`);
const PICTURE = 2; // width / height of a found place's photo
const THUMB = 4 / 3; // width / height of the photos to pick from below it
const field = (k: string) => f(`field.${k}`, { defaultValue: k });
const mapsUrl = (p: { name: string; address?: string | null; lat: number; lng: number }) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name}, ${p.address || `${p.lat},${p.lng}`}`)}`;
const quiet = (text: string) => (
  <ThemedText variant="subhead" tone="secondaryLabel">
    {text}
  </ThemedText>
);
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
  const event = (e: NonNullable<Row['event']>, who: string): Side => ({ title: e.title, who, cells: [[c('starts'), formatLong(e.startsAt)], [c('place'), e.placeName], [c('price'), formatPrice(e)]] });
  const place = (p: NonNullable<Row['place']>, who: string): Side => ({ title: p.name, who, cells: [[c('address'), p.address], [c('kind'), p.categories.map(category).join(' · ')]] });
  const theirs = t('manage.inbox.side.source', { source: r.source?.name ?? '' });
  const [newer, older] = r.source ? [theirs, t('manage.inbox.side.ours')] : [t('manage.inbox.side.newer'), t('manage.inbox.side.older')];
  const a =
    (r.event && event(r.event, newer)) ??
    (r.place && place(r.place, newer)) ??
    (r.fact && { title: r.fact.title, who: theirs, cells: [[c('starts'), factWhen(r.fact)], [c('place'), r.fact.venue], [c('price'), factPrice(r.fact)]] }) ??
    (r.spot && { title: r.spot.name, who: theirs, cells: [[c('address'), r.spot.address], [c('kind'), r.spot.category && category(r.spot.category)]] });
  const b = (r.other && event(r.other, older)) ?? (r.otherPlace && place(r.otherPlace, older));
  return [a, b].filter((x): x is Side => !!x);
}

/** Two things that may be one, side by side: a cell that says something else than its twin is marked "anders". */
function Twins({ r }: { r: Row }) {
  const pair = sides(r);
  return (
    <View style={{ flexDirection: 'row', gap: space.sm }}>
      {pair.map((side, i) => {
        const twin = pair[1 - i];
        return (
          <View key={i} style={{ flex: 1 }}>
            <Tile title={side.title} subtitle={side.who}>
              <Cells
                cells={side.cells.map(([label, value], j) => ({ label, value, wide: true, origin: twin && (twin.cells[j]?.[1] || '') !== (value || '') ? t('manage.inbox.value.differs') : undefined }))}
              />
            </Tile>
          </View>
        );
      })}
    </View>
  );
}

/** What the source says about something we do not have yet: only what it said, every value unchecked. */
function newCells(r: Row): Cell[] {
  if (r.spot) {
    const s = r.spot;
    // Its other facts are the place's own cells, each corrected in place before it is taken in (`SpotFacts`).
    return [{ label: c('picture'), value: s.image?.creator, state: 'guess', onPress: s.image ? web(s.image.pageUrl) : undefined }];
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

/** One question of a source: what it is about, both sides where two things are compared, and the answers. */
export function Ask({ entry, onDecided, onKeys, locked }: KindProps<'ask'>) {
  const router = useRouter();
  const run = useRowAction();
  // The answer has its own guard: a photo pick still in flight would otherwise drop it after the card moved on.
  const close = useRowAction();
  const { answer, pickPhoto } = useDecisions();
  const r = entry.card;
  useKeys(onKeys, null); // every question has its own two answers; none of them is "approve"
  // The model's draft of a found event (its own words, docs/tech/DESCRIPTIONS.md): the admin may change it, and it goes
  // live only with the answer that makes the event ('new': yes; a source's 'duplicate': "not the same").
  const draft = r.kind === 'event' && r.fact?.description != null && (r.ask === 'new' || (r.ask === 'duplicate' && !!r.source));
  const [about, setAbout] = useState(r.fact?.description ?? '');
  const [drafting, setDrafting] = useState(false);
  const creates = (yes: boolean) => draft && (r.ask === 'new' ? yes : !yes);
  const reply = (yes: boolean, keepThis?: boolean) => () => {
    onDecided();
    close(() => answer({ findId: r._id, yes, keepThis, ...(creates(yes) && { description: about }) }), saved());
  };
  const name = entry.title;
  const no = (key: string) => <Button variant="plain" label={f(key)} style={grow} onPress={reply(false)} />;
  const yes = (key: string, keepThis?: boolean) => <Button variant="tonal" icon="check" label={f(key)} style={grow} onPress={reply(true, keepThis)} />;
  // The whole thing lives on its own page (Programm, Venues): a quiet way there, not a form.
  const page = r.event ? `/manage/admin/event/${r.event._id}` : r.place ? `/manage/admin/place/${r.place._id}` : null;
  const starts = r.event?.startsAt ?? r.fact?.startsAt;
  const what = t(`manage.inbox.ask.${r.ask === 'new' ? (r.spot ? 'newPlace' : 'newEvent') : r.ask}`);

  const answers = locked ? null : (
    <Actions>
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
          {r.source ? null : <Button variant="plain" icon="check" label={f('keepNewer')} style={grow} onPress={reply(true, true)} />}
          {no('notSame')}
        </>
      ) : r.kind === 'place' ? (
        <>
          {yes('hide')}
          {no('stays')}
        </>
      ) : (
        <>
          <Button variant="tonal" label={f('stays')} style={grow} onPress={reply(false)} />
          <Button variant="plain" tone="destructive" label={f('cancel')} style={grow} onPress={() => confirm({ title: f('cancelAsk', { name }), body: f('changeHint'), action: f('cancel'), onConfirm: reply(true) })} />
        </>
      )}
    </Actions>
  );
  // A cell like the others: it says what would go live, and leads to its sheet.
  const draftCell = draft ? (
    <Cells cells={[{ label: t('manage.content.about.draftLabel'), value: about, state: 'guess', wide: true, lines: 8, onPress: locked ? undefined : () => setDrafting(true) }]} />
  ) : null;
  const draftSheet = drafting && !locked ? <DraftSheet value={about} onClose={() => setDrafting(false)} onKeep={setAbout} /> : null;
  // A found place as its card shows it: what an admin corrected on the card over what the source said.
  const site = r.ask === 'new' && r.spot ? (r.fix?.website !== undefined ? r.fix.website : r.spot.website) : null;
  const links =
    r.source?.url || (r.ask === 'new' && r.spot) || page ? (
      <Actions>
        {r.source?.url ? link(r.source.name, web(r.source.url)) : null}
        {site ? link(host(site), web(site)) : null}
        {r.ask === 'new' && r.spot ? link(f('osmPlace.maps'), web(mapsUrl(r.spot))) : null}
        {page ? <Button variant="plain" label={t('manage.inbox.view')} onPress={() => router.push(page as Href)} /> : null}
      </Actions>
    ) : null;

  if (r.ask === 'duplicate') {
    return (
      <View style={stack}>
        <View style={{ paddingHorizontal: space.xs, gap: space.xxs }}>
          <ThemedText variant="headline" accessibilityRole="header" aria-level={3}>
            {dots(r.urgent && t('manage.inbox.urgent'), what)}
          </ThemedText>
          {r.source ? null : quiet(f('ours'))}
        </View>
        <Twins r={r} />
        {draftCell}
        {links}
        {answers}
        {draftSheet}
      </View>
    );
  }
  return (
    <>
      <Tile
        leading={starts !== undefined ? <Stub time={starts} day /> : <ThumbIcon icon="place" />}
        title={name}
        subtitle={(r.event ? r.event.placeName : r.place ? r.place.address : r.spot ? (r.fix?.address ?? r.spot.address) : r.fact?.venue) || undefined}
        // Urgent is a word, never a colour.
        kind={dots(r.urgent && t('manage.inbox.urgent'), what)}>
        {r.ask === 'change' ? <Diff rows={changes(r)} /> : null}
        {r.ask === 'new' && r.picture ? (
          // The photo the place would get, our copy of it (convex/maps.ts); its author is the "Foto" cell.
          <View style={{ aspectRatio: PICTURE, borderRadius: radius.md, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: colors.fill }}>
            <Photo uri={r.picture} frame={PICTURE} alt={name} />
          </View>
        ) : null}
        {r.ask === 'new' && r.photos.length > 1 ? (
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
        {r.ask === 'new' && r.spot ? <SpotFacts row={r} /> : null}
        {r.ask === 'new' ? <Cells cells={newCells(r)} /> : null}
        {r.ask === 'gone' && r.source && !r.closed ? quiet(f('goneAt', { source: r.source.name })) : null}
        {r.ask === 'gone' && r.closed ? quiet(f('closedMaps')) : null}
        {r.ask === 'change' && r.kind === 'event' ? quiet(f('changeHint')) : null}
        {draftCell}
        {links}
        {answers}
      </Tile>
      {draftSheet}
    </>
  );
}

/**
 * A place OpenStreetMap brought, live already: its tile with every fact (the source's are unchecked until someone
 * looks), what its website makes it sound like, and "Passt" / "Ausblenden".
 */
export function FoundPlace({ entry, onDecided, onKeys, wide, locked }: KindProps<'foundPlace'>) {
  const run = useRowAction();
  const { checkPlace } = useDecisions();
  const p = entry.card;
  const g = (key: string, options?: Record<string, unknown>) => f(`osmPlace.${key}`, options);
  const decide = (hide?: boolean) => () => {
    onDecided();
    run(() => checkPlace({ findId: p.findId, ...(hide && { hide }) }), saved());
  };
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
