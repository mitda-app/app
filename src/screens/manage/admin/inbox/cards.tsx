// The inbox tile (docs/tech/ADMIN.md "Inbox", "The fact contract"): the thing with its facts as cells, fixed where they
// are, and the decision in the tile. One component per kind; the screen (../index.tsx) owns the list, the selection
// and the keys. A tile shows information only: whatever asks for input is a sheet (a reason, a venue) or a page
// (./pages.tsx: the answer to a conversation, the pin of a new venue). What the sources ask and found: ./finds.tsx.
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { OUTCOMES, REASON_MAX, type Outcome } from '@convex/lib/report';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { ChoiceChips, Field, ListRow, Section } from '@/components/form';
import { IconButton } from '@/components/icon-button';
import { Photo } from '@/components/media';
import { Appear } from '@/components/motion';
import { RouteSheet } from '@/components/route-sheet';
import { Sheet } from '@/components/sheet';
import { Skeleton } from '@/components/skeleton';
import { StaggerIn } from '@/components/stagger-in';
import { ThemedText } from '@/components/themed-text';
import { avatar, colors, radius, selectFade, space, unfitOpacity } from '@/constants/theme';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { formatDate, formatDay, formatDayDate, formatDayMonth, formatPrice, formatTime, formatWeekdays } from '@/utils/format';
import { formatEuro } from '@/utils/money';

import { EventTile } from '../../facts/event';
import { PlaceTile } from '../../facts/place';
import { gapLabel } from '../../gaps';
import { Actions, InfoCard } from '../../page';
import { ThumbIcon } from '../thumb';
import { Diff, Tile } from '../../tile';
import { DiscardSheet, ReasonSheet, useRowAction } from '../actions';
import { dots, VenueFilter } from '../panes';
import { ThreadView, useThreadPages } from '../../thread/view';
import type { ThreadAbout, ThreadTarget } from '../thread';
import { datesOf, setJoined, useClaim, useDecisions, type Entry, type EntryOf } from './decide';
import { Ask, FoundPlace } from './finds';
import { CategoryCard, FoundEvent, RepairCard } from './judged';
import { category, Cells, Decide, grow, stack, STILL, useKeys, WordsSheet, type Cell, type KindProps, type Props, type TileState } from './kit';
import { isFound, originOf, waited } from './logic';

export type { CardKeys } from './kit';

type Item = EntryOf<'event' | 'deal' | 'series' | 'placeChange' | 'place'>;

const c = (key: string) => t(`manage.inbox.cell.${key}`);
const val = (key: string) => t(`manage.inbox.value.${key}`);
const signal = (k: string) => t(`awareness.signal.${k}.label`);
const venueName = (e: Entry) => e.venue?.name ?? t('manage.inbox.someVenue');
const ages = (x: { ageMin?: number | null; ageMax?: number | null }) => dots(x.ageMin != null && t('feed.age', { age: x.ageMin }), x.ageMax != null && t('manage.content.ageTo', { age: x.ageMax }));
const reportReason = (r: { reason: string; kind?: string }) => t(`report.${r.kind === 'round' ? 'round' : 'reason'}.${r.reason}`, { defaultValue: r.reason });
const quiet = (text: string) => (
  <ThemedText variant="subhead" tone="secondaryLabel">
    {text}
  </ThemedText>
);
/** A message or a mail: the text itself, in full and selectable. */
const words = (text: string) => <ThemedText selectable>{text}</ThemedText>;

/** Everything a guest sees of a deal. Read-only: see `formOf`. */
function dealCells(d: EntryOf<'deal'>['card']): Cell[] {
  const group = (tier: { minGroupSize: number }) => t('deal.tier', { count: tier.minGroupSize });
  const price = (tier: { price?: number; regularPrice?: number }) =>
    tier.price != null && (tier.regularPrice != null ? t('manage.inbox.insteadOf', { price: formatEuro(tier.price), regular: formatEuro(tier.regularPrice) }) : formatEuro(tier.price));
  return [
    { label: c('perk'), value: d.tiers.map((tier) => `${group(tier)}: ${dots(tier.perk, price(tier), tier.condition)}`).join('\n'), wide: true, lines: 8 },
    { label: c('when'), value: dots(formatWeekdays(d.validWeekdays), d.validFromTime && d.validToTime && `${d.validFromTime}–${d.validToTime}`) },
    { label: c('period'), value: dots(d.validFromDate != null && t('manage.admin.from', { date: formatDate(d.validFromDate) }), d.validToDate != null && t('manage.admin.until', { date: formatDate(d.validToDate) })) },
    { label: c('place'), value: d.placeName },
    { label: c('limits'), value: dots(d.cap && t(`manage.admin.cap.${d.cap.period}`, { count: d.cap.count }), d.perGuest && t(`manage.inbox.perGuest.${d.perGuest.period}`, { count: d.perGuest.count })) },
    { label: c('age'), value: ages(d) },
    { label: c('rules'), value: d.rules.map((r) => t(`manage.content.dealRule.${r}`)).join(' · '), wide: true },
    { label: c('description'), value: d.description, wide: true, lines: 8 },
    { label: c('finePrint'), value: d.finePrint, wide: true, lines: 8 },
    {
      label: c('alcoholFree'),
      value: d.titleAlcoholFree && [d.titleAlcoholFree, ...d.tiers.map((tier) => tier.perkAlcoholFree && `${group(tier)}: ${tier.perkAlcoholFree}`)].filter(Boolean).join('\n'),
      wide: true,
      lines: 8,
    },
  ];
}

/** Everything a guest sees of a series. Read-only: see `formOf`. */
function seriesCells(s: EntryOf<'series'>['card']): Cell[] {
  return [
    { label: c('rhythm'), value: dots(t(`manage.admin.freq.${s.freq}`), s.nth != null && (s.nth === -1 ? t('manage.admin.nthLast') : t('manage.admin.nth', { nth: s.nth })), formatWeekdays([s.weekday])) },
    { label: c('time'), value: dots(s.startTime, s.durationMin != null && t('manage.admin.minutes', { count: s.durationMin })) },
    // startsOn / endsOn are city-local 'YYYY-MM-DD' strings; shown as stored.
    { label: c('period'), value: dots(t('manage.admin.from', { date: s.startsOn }), s.endsOn && t('manage.admin.until', { date: s.endsOn })) },
    { label: c('place'), value: s.placeName },
    { label: c('kind'), value: dots(...s.categories.map(category)) },
    { label: t('manage.content.setting'), value: t(`setting.${s.setting}`) },
    { label: c('price'), value: formatPrice(s) },
    { label: c('age'), value: ages(s) },
    { label: c('description'), value: s.description, wide: true, lines: 8 },
  ];
}

/** What a venue wants its place to be called, where it is and what it says about itself, against what is live. */
function placeDiff(p: EntryOf<'placeChange'>['card']) {
  const none = t('manage.inbox.none');
  const next = p.pendingChange;
  return [
    { label: c('name'), from: p.name, to: next.name },
    { label: c('address'), from: p.address, to: next.address },
    ...(next.description === undefined ? [] : [{ label: c('description'), from: p.description || none, to: next.description || none }]),
  ].filter((r) => r.from !== r.to);
}

// shortcut: deals and series have no patch API, so their cells only show and this opens the venue form (an admin's
// save there approves a waiting item); give them fact patches like events and places, then this jump goes.
const formOf = (entry: Item) => ((entry.kind === 'deal' || entry.kind === 'series') && entry.card.organizerId ? `/manage/${entry.card.organizerId}/${entry.kind}/${entry.id}` : null);

/**
 * The thing itself: an event or a place as its live tile (every fact a cell, edited in place), a deal or a series as
 * cells that only show. `note`: one line above the decisions. `actions` get the tile's state.
 */
function ItemTile({
  entry,
  kind,
  note,
  subtitle,
  top,
  locked,
  actions,
}: {
  entry: Item;
  kind: string;
  note?: string | false | null;
  /** An event's: in place of its place and date. */
  subtitle?: string;
  /** An event's: a cell before its facts. */
  top?: ReactNode;
  locked: boolean;
  actions: (state: TileState) => ReactNode;
}) {
  const line = note ? quiet(note) : null;
  switch (entry.kind) {
    case 'event':
      if (isFound(entry)) return <FoundEvent entry={entry} subtitle={subtitle} top={top} note={note} locked={locked} actions={actions} />;
      return (
        <EventTile eventId={entry.id} kind={kind} subtitle={subtitle} top={top}>
          {(s) => (
            <View style={stack}>
              {line}
              {actions(s)}
            </View>
          )}
        </EventTile>
      );
    case 'placeChange':
      return (
        <PlaceTile placeId={entry.id} kind={kind}>
          {(s) => (
            <View style={stack}>
              <Diff rows={placeDiff(entry.card)} />
              {line}
              {actions(s)}
            </View>
          )}
        </PlaceTile>
      );
    case 'place':
      return (
        <PlaceTile placeId={entry.id} kind={kind}>
          {(s) => (
            <View style={stack}>
              {line}
              {actions(s)}
            </View>
          )}
        </PlaceTile>
      );
    case 'deal':
    case 'series':
      return (
        <Tile leading={<ThumbIcon icon={entry.kind === 'deal' ? 'deal' : 'repeat'} />} title={entry.card.title} subtitle={entry.card.placeName ?? undefined} kind={kind}>
          <Cells cells={entry.kind === 'deal' ? dealCells(entry.card) : seriesCells(entry.card)} />
          {line}
          {actions(STILL)}
        </Tile>
      );
  }
}

const dateText = (ms: number) => `${formatDay(ms)} ${formatDayMonth(ms)} · ${formatTime(ms)}`;

/**
 * The dates of one found event as the first cell of its card (mock-up termine.html): each a chip, × takes one out (it
 * is discarded with the decision), ↺ brings it back. The last one left cannot go: discarding all is "Verwerfen".
 */
function DatesCell({ dates, dropped, onToggle }: { dates: { _id: string; startsAt: number }[]; dropped: string[]; onToggle: (id: string) => void }) {
  const left = dates.length - dropped.length;
  return (
    <View style={{ gap: space.sm, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: colors.fill }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
        <Icon name="calendar" size="inline" color={colors.secondaryLabel} />
        <ThemedText variant="caption" tone="secondaryLabel">
          {t('manage.inbox.datesCell')}
        </ThemedText>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {dates.map((d) => {
          const out = dropped.includes(d._id);
          const text = dateText(d.startsAt);
          return (
            <View key={d._id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.xxs, paddingStart: space.md, borderRadius: radius.full, backgroundColor: colors.background }}>
              <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius.full, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.separator }]} />
              <Animated.View style={[{ opacity: out ? unfitOpacity : 1 }, selectFade]}>
                <ThemedText variant="label" style={out ? { textDecorationLine: 'line-through' } : undefined}>
                  {text}
                </ThemedText>
              </Animated.View>
              <IconButton
                variant="plain"
                size="sm"
                icon={out ? 'undo' : 'close'}
                color={colors.secondaryLabel}
                label={t(out ? 'manage.inbox.keepDate' : 'manage.inbox.dropDate', { date: text })}
                disabled={!out && left === 1}
                onPress={() => onToggle(d._id)}
              />
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** review: Freigeben, Zurückgeben (a find: Verwerfen), and "Alle von … freigeben". A deal or series also has its form. */
function Review({ entry, bulk, onDecided, onKeys, wide, locked }: KindProps<'event' | 'deal' | 'series' | 'placeChange'>) {
  const router = useRouter();
  const run = useRowAction();
  const { reviewItem, decideDates, approveAll } = useDecisions();
  const [asking, setAsking] = useState(false);
  const form = formOf(entry);
  const venue = venueName(entry);
  // What a source found is discarded, not returned to a venue: nobody sent it (docs/tech/FINDS.md "Discarding a find").
  const found = isFound(entry);
  // One found event on several dates (convex/lib/dates.ts): the card decides them together, without the ones taken out.
  const dates = datesOf(entry);
  const [taken, setDropped] = useState<string[]>([]);
  // Only this card's: the state outlives a card when the next one takes its place.
  const dropped = taken.filter((id) => dates.some((d) => d._id === id));
  const group = dates.length > 1;
  const going = dates.filter((d) => !dropped.includes(d._id));
  const together = { eventId: entry.id as Id<'events'>, keep: going.filter((d) => d._id !== entry.id).map((d) => d._id), drop: dropped as Id<'events'>[] };
  const decide = (approve: boolean, reason?: string) => {
    onDecided();
    run(
      () => (group ? decideDates({ ...together, approve }) : reviewItem({ kind: entry.kind, id: entry.id, approve, reason })),
      t(approve ? 'manage.admin.approved' : 'manage.inbox.returned'),
    );
  };

  return (
    <>
      <ItemTile
        entry={entry}
        locked={locked}
        kind={t(`manage.inbox.kind.${found ? 'found' : entry.kind}`)}
        note={group ? t('manage.inbox.datesNote', { count: going.length }) : entry.kind === 'event' && entry.card.seriesId && t('manage.admin.fromSeries')}
        subtitle={
          group && entry.kind === 'event'
            ? dots(entry.card.placeName, t('manage.inbox.datesSpan', { count: dates.length, from: formatDayMonth(dates[0].startsAt), to: formatDayMonth(dates[dates.length - 1].startsAt) })) || undefined
            : undefined
        }
        top={group ? <DatesCell dates={dates} dropped={dropped} onToggle={(id) => setDropped((d) => (d.includes(id) ? d.filter((x) => x !== id) : [...d, id]))} /> : undefined}
        actions={(state) => (
          <Decide
            state={state}
            locked={locked}
            onKeys={onKeys}
            wide={wide}
            // The feed would show an event's gaps as they are; a name change is not about the profile's gaps.
            gaps={entry.kind === 'event'}
            main={{ label: group ? t('manage.inbox.approveDates', { count: going.length }) : t('manage.admin.approve'), run: () => decide(true) }}
            edit={form ? { label: t('manage.inbox.editApprove'), run: () => router.push(form as Href) } : undefined}
            no={{ label: found ? t('manage.admin.finds.discard.action') : t('manage.inbox.return'), run: () => setAsking(true) }}>
            {bulk > 1 && entry.venue ? (
              <Button
                variant="plain"
                icon="checked"
                label={t('manage.admin.approveAll', { name: venue, count: bulk })}
                style={{ alignSelf: 'flex-start' }}
                onPress={() =>
                  confirm({
                    title: t('manage.admin.approveAllConfirm', { name: venue, count: bulk }),
                    action: t('manage.admin.approve'),
                    destructive: false,
                    onConfirm: () => {
                      onDecided();
                      run(
                        () => approveAll({ organizerId: entry.venue!.id }),
                        (done) => t('manage.admin.approvedCount', { count: done.events + done.deals + done.series }),
                      );
                    },
                  })
                }
              />
            ) : null}
          </Decide>
        )}
      />
      {locked || !asking ? null : found ? (
        <DiscardSheet eventId={entry.id} dates={group ? together : undefined} onClose={() => setAsking(false)} onDone={onDecided} />
      ) : (
        <WordsSheet
          title={t('manage.inbox.returnTitle')}
          hint={t('manage.inbox.returnHint')}
          action={t('manage.inbox.return')}
          fill={{ venue, title: entry.title }}
          required
          onSubmit={(reason) => decide(false, reason)}
          onClose={() => setAsking(false)}
        />
      )}
    </>
  );
}

/** look: already live (trusted venue). Gesehen is the common case; Rausnehmen hides it and lowers the venue's level. */
function Look({ entry, onDecided, onKeys, wide, locked }: KindProps<'event' | 'deal' | 'series' | 'place'>) {
  const router = useRouter();
  const run = useRowAction();
  const { seen, pull } = useDecisions();
  const [asking, setAsking] = useState(false);
  const form = formOf(entry);
  const venue = venueName(entry);
  const markSeen = () => {
    onDecided();
    run(() => seen({ kind: entry.kind, id: entry.id }), t('manage.inbox.seenDone'));
  };

  return (
    <>
      <ItemTile
        entry={entry}
        locked={locked}
        kind={t(`manage.inbox.kind.${entry.kind}`)}
        note={t('manage.inbox.lookLine', { venue })}
        actions={(state) => (
          <Decide
            state={state}
            locked={locked}
            onKeys={onKeys}
            wide={wide}
            mainKey="seen"
            main={{ label: t('manage.inbox.seen'), run: markSeen }}
            edit={form ? { label: t('manage.inbox.edit'), run: () => router.push(form as Href) } : undefined}
            no={{ label: t('manage.inbox.pull'), run: () => setAsking(true) }}
          />
        )}
      />
      {asking && !locked ? (
        <WordsSheet
          title={t('manage.inbox.pullTitle')}
          hint={t(entry.kind === 'place' ? 'manage.inbox.pullHintPlace' : 'manage.inbox.pullHint', { venue })}
          action={t('manage.inbox.pull')}
          fill={{ venue, title: entry.title }}
          required
          onSubmit={(reason) => {
            onDecided();
            run(() => pull({ kind: entry.kind, id: entry.id, reason: reason! }), t('manage.inbox.pulled', { venue }));
          }}
          onClose={() => setAsking(false)}
        />
      ) : null}
    </>
  );
}

/**
 * look: a Place's link page with a new link, sentence or logo (convex/placePage.ts). All of it is live already, also
 * for a new Place (owner, 2026-12-15). One row per thing, what is new marked; a row's bin takes that one thing off the
 * page and sends the Place our words. Nothing here lowers the Place's level.
 */
function PageLook({ entry, onDecided, onKeys, wide, locked }: KindProps<'page'>) {
  const run = useRowAction();
  // The closing decision has its own guard: a removal still in flight would otherwise drop it after the card moved on.
  const close = useRowAction();
  const { pageSeen, pageTake } = useDecisions();
  const [taking, setTaking] = useState<{ item: string; title: string }>();
  const { card } = entry;
  const venue = venueName(entry);
  const fresh = (on: boolean) => (on ? { label: t('manage.inbox.page.fresh'), tone: 'default' as const } : undefined);
  const bin = (item: string, title: string) => (locked ? undefined : <IconButton icon="trash" label={t('manage.inbox.page.take', { title })} onPress={() => setTaking({ item, title })} />);
  return (
    <>
      <Section>
        {card.logo ? (
          <ListRow
            leading={
              <View style={{ width: avatar.size.lg, height: avatar.size.lg, borderRadius: radius.full, overflow: 'hidden' }}>
                <Photo uri={card.logo.url} frame={1} />
              </View>
            }
            title={t('manage.inbox.page.logo')}
            badge={fresh(card.logo.fresh)}
            accessory={null}
            trailing={bin('logo', t('manage.inbox.page.logo'))}
          />
        ) : null}
        {card.line ? <ListRow icon="edit" title={card.line.text} subtitle={t('manage.inbox.page.line')} badge={fresh(card.line.fresh)} accessory={null} trailing={bin('line', t('manage.inbox.page.line'))} /> : null}
        {card.links.map((l) => (
          <ListRow key={l.id} icon="link" title={l.label || t(`placeLink.links.${l.kind}`, { defaultValue: l.kind })} subtitle={l.url} badge={fresh(l.fresh)} accessory={null} trailing={bin(l.id, l.label || t(`placeLink.links.${l.kind}`, { defaultValue: l.kind }))} />
        ))}
        {card.handle ? <ListRow icon="eye" title={t('manage.inbox.page.open')} subtitle={card.live ? undefined : t('manage.inbox.page.notLive')} href={`/@${card.handle}` as Href} /> : null}
      </Section>
      <Decide
        locked={locked}
        onKeys={onKeys}
        wide={wide}
        mainKey="seen"
        main={{
          label: t('manage.inbox.seen'),
          run: () => {
            onDecided();
            close(() => pageSeen({ placeId: entry.id }), t('manage.inbox.seenDone'));
          },
        }}
      />
      {taking && !locked ? (
        <WordsSheet
          title={t('manage.inbox.page.takeTitle', { title: taking.title })}
          hint={t('manage.inbox.page.takeHint', { venue })}
          action={t('common.remove')}
          fill={{ venue, title: entry.title }}
          required
          onSubmit={(reason) => run(() => pageTake({ placeId: entry.id, item: taking.item, reason: reason! }), t('manage.inbox.page.taken'))}
          onClose={() => setTaking(undefined)}
        />
      ) : null}
    </>
  );
}

/**
 * Awareness signals a venue newly claims (convex/awareness.ts): a wrong one does harm, so each is checked by hand, on
 * the tile of the place or event it is claimed for (is it that kind of place?).
 */
function Awareness({ entry, onDecided, onKeys, wide, locked }: KindProps<'awareness'>) {
  const run = useRowAction();
  const { awareness } = useDecisions();
  const [asking, setAsking] = useState(false);
  const a = entry.card;
  const decide = (approve: boolean, reason?: string) => {
    onDecided();
    run(() => awareness({ kind: a.kind, id: a._id, approve, reason }), t(approve ? 'manage.admin.approved' : 'manage.inbox.returned'));
  };
  const kind = t('manage.inbox.kind.awareness');
  const actions = (state: TileState) => (
    <View style={stack}>
      <Cells
        cells={[
          { label: c('claimed'), value: a.pending.map(signal).join(', '), state: 'waiting', wide: true },
          { label: c('liveSignals'), value: a.live.map(signal).join(', '), wide: true },
        ]}
      />
      <Decide
        state={state}
        locked={locked}
        onKeys={onKeys}
        wide={wide}
        main={{ label: t('manage.admin.approve'), run: () => decide(true) }}
        no={{ label: t('manage.inbox.return'), run: () => setAsking(true) }}
      />
    </View>
  );

  return (
    <>
      {a.kind === 'event' ? (
        <EventTile eventId={a._id} kind={kind}>
          {actions}
        </EventTile>
      ) : (
        <PlaceTile placeId={a._id} kind={kind}>
          {actions}
        </PlaceTile>
      )}
      {asking && !locked ? (
        <WordsSheet
          title={t('manage.inbox.returnTitle')}
          hint={t('manage.inbox.returnHint')}
          action={t('manage.inbox.return')}
          fill={{ venue: venueName(entry), title: a.title }}
          onSubmit={(reason) => decide(false, reason)}
          onClose={() => setAsking(false)}
        />
      ) : null}
    </>
  );
}

type ThreadPage = FunctionReturnType<typeof api.threads.adminGet>;
// A tile shows the end of the conversation, enough to know what to answer.
const TALK = 3;

/**
 * review: a person's invitation that asks to be shown in the app (docs/tech/INVITATIONS.md "In mitda zeigen"): what it
 * says, when, where (a home's address too: it is what a yes would open to anyone) and who asks. "Veröffentlichen" lists
 * it in Entdecken; "Ablehnen" leaves it an invitation by link.
 */
function Gathering({ entry, onDecided, onKeys, wide, locked }: KindProps<'gathering'>) {
  const run = useRowAction();
  const { gathering } = useDecisions();
  const [declining, setDeclining] = useState(false);
  const g = entry.card;
  const r = g.request;
  const g18 = (key: string, options?: Record<string, unknown>) => t(`manage.inbox.gathering.${key}`, options);
  const decide = (accept: boolean, reason?: string) => {
    onDecided();
    run(() => gathering({ id: entry.id as Id<'gatherings'>, accept, reason }), g18(accept ? 'published' : 'declined'));
  };
  return (
    <>
      <Tile leading={<ThumbIcon icon="crew" />} title={entry.title} subtitle={category(g.category)} kind={t('manage.inbox.kind.gathering')}>
        <View style={stack}>
          {g.note ? words(g.note) : null}
          <Section>
            <ListRow icon="calendar" title={dots(`${formatDayDate(g.startsAt)} · ${formatTime(g.startsAt)}`, g.endsAt ? g18('until', { time: formatTime(g.endsAt) }) : null) ?? ''} accessory={null} />
            <ListRow icon={g.where === 'home' ? 'home' : 'place'} title={g.place ?? g18(`where.${g.where}`)} subtitle={dots(g.place && g18(`where.${g.where}`), r?.district && g18('listed', { district: r.district })) ?? undefined} titleLines={2} accessory={null} />
            {r ? <ListRow icon="crew" title={g18('seats', { count: r.maxGuests })} subtitle={g18(r.adultsOnly ? 'adults' : 'allAges')} accessory={null} /> : null}
            <ListRow icon="person" title={g.hostName ? g18('host', { name: g.hostName }) : g18('noName')} subtitle={g18(g.account ? 'account' : 'noAccount')} accessory={null} />
            <ListRow icon="eye" title={g18('open')} href={`/g/${g.token}` as Href} />
          </Section>
          {r?.contact ? (
            <Section title={g18('contact')}>
              <ListRow icon="person" title={r.contact.name} accessory={null} />
              <ListRow icon="mail" title={r.contact.email} accessory="external" href={`mailto:${r.contact.email}` as Href} />
              {r.contact.phone ? <ListRow icon="phone" title={r.contact.phone} accessory="external" href={`tel:${r.contact.phone}` as Href} /> : null}
            </Section>
          ) : (
            quiet(g18('noRequest'))
          )}
          {g.where === 'home' ? quiet(g18('homeWarn')) : null}
          {/* Declining is by hand and with a word to the host: a key must not turn someone's evening down. */}
          <Decide locked={locked} onKeys={onKeys} wide={wide} main={{ label: g18('yes'), run: () => decide(true) }} no={{ label: g18('no'), key: false, run: () => setDeclining(true) }} />
        </View>
      </Tile>
      {declining && !locked ? (
        <ReasonSheet
          title={g18('declineTitle')}
          hint={g18('declineHint')}
          presets={[g18('declineThin'), g18('declineHome'), g18('declineTrade')]}
          action={g18('no')}
          onClose={() => setDeclining(false)}
          onSubmit={(reason) => {
            setDeclining(false);
            decide(false, reason);
          }}
        />
      ) : null}
    </>
  );
}

/** A conversation to read, in a tile: its last messages (`whole`: all of them). Writing is the thread page's. `wait`: there are messages, so their room is held while they load. */
function Talk({ target, whole, wait }: { target: ThreadTarget; whole?: boolean; wait?: boolean }) {
  const pages = useThreadPages<ThreadPage>(api.threads.adminGet, target);
  const now = useNow();
  const data = pages.first;
  if (!data) return wait ? <Skeleton height={space.xxxl * 2} /> : null;
  if (pages.messages.length === 0) return null;
  return (
    <Appear>
      <ThreadView
        messages={whole ? pages.messages : pages.messages.slice(-TALK)}
        viewer="admin"
        name={data.name}
        org={data.organizerId as string | undefined}
        now={now}
        more={whole && pages.more}
        loadingMore={pages.loadingMore}
        onMore={pages.loadMore}
        empty={null}
      />
    </Appear>
  );
}

/** The page where a conversation is answered (./pages.tsx `AdminInboxThread`). */
const threadPage = (target: ThreadTarget, about?: ThreadAbout) =>
  ({ pathname: '/manage/admin/thread', params: { ...target, ...(about && { aboutKind: about.kind, aboutId: about.id, aboutTitle: about.title }) } }) as unknown as Href;

/** What an accepted request says, and the way to the new venue for the list. `took`: it took over a listing that was there. */
export const accepted = (r: { kind: string; venueName: string }, took: boolean) => (done: FunctionReturnType<typeof api.admin.approveRequest>) => {
  if (r.kind !== 'join' || took) return t('manage.inbox.claimed', { name: r.venueName });
  setJoined({ organizerId: done.organizerId, name: r.venueName });
  if (!done.placeId) return t('manage.inbox.joinedNoPlace', { name: r.venueName });
  return t(done.published ? 'manage.inbox.joinedLive' : 'manage.inbox.joinedHidden', { name: r.venueName });
};

/**
 * join | claim: who asks, as cells. "Annehmen" takes it as it came (the pin of the address or the listing, live when
 * the address was found); another pin or "erst versteckt" is set on the accept page (./pages.tsx), and a join whose
 * address came without a position goes there first. An organizer without a Place (`noPlace`) has none of that: no pin,
 * nothing to publish, accepted right here.
 */
function Request({ entry, onDecided, onKeys, locked }: KindProps<'join' | 'claim'>) {
  const router = useRouter();
  const run = useRowAction();
  const { approveRequest, rejectRequest } = useDecisions();
  const r = entry.card;
  const join = r.kind === 'join';
  const [asking, setAsking] = useState(false);
  useKeys(onKeys, null); // a new venue is created by hand, never by a key

  // A claim keeps the listing's pin; a join sends the one its address gave.
  const at = join && r.lat != null && r.lng != null ? { lat: r.lat, lng: r.lng } : {};
  const accept = (placeId?: Id<'places'>) => {
    onDecided();
    run(() => approveRequest({ requestId: r._id, ...at, ...(placeId && { placeId }), ...(join && !placeId && !r.noPlace && { publish: r.located }) }), accepted(r, !!placeId));
  };
  const guessed = join && !r.noPlace && !r.located;
  const toAccept = () => router.push({ pathname: '/manage/admin/accept', params: { entry: entry.key } } as unknown as Href);

  return (
    <>
      <Tile leading={<ThumbIcon icon={r.noPlace ? 'crew' : 'store'} />} title={r.venueName} subtitle={r.address || undefined} kind={t(`manage.requests.kind.${r.noPlace ? 'noPlace' : r.kind}`)}>
        <Cells
          cells={[
            join && { label: c('kind'), value: r.category && category(r.category) },
            { label: c('contact'), value: dots(r.contactName, r.contact) },
            { label: c('account'), value: r.userId ? dots(r.userName, r.email) : dots(r.email, val('noAccount')), wide: true },
            !join && { label: c('listing'), value: r.placeName },
            !join && { label: c('profile'), value: r.gaps.length > 0 ? r.gaps.map(gapLabel).join(' · ') : val('complete'), state: r.gaps.length > 0 ? 'missing' : 'ok', wide: true },
            r.match && { label: c('match'), value: `${r.match.name}, ${r.match.address}`, state: 'guess', wide: true },
            r.nudgedAt != null && { label: c('nudged'), value: formatDate(r.nudgedAt), state: 'waiting' },
            // Both lead to the accept page, where they are set.
            !r.noPlace && { label: c('pin'), value: val(!join ? 'pinListing' : r.located ? 'pinAddress' : 'pinCentre'), state: guessed ? 'guess' : 'ok', onPress: locked ? undefined : toAccept },
            join && !r.noPlace && { label: c('visible'), value: val(r.located ? 'publishNow' : 'publishLater'), onPress: locked ? undefined : toAccept },
          ]}
        />
        {r.message ? words(`„${r.message}“`) : null}
        {/* What was asked back and answered so far; "Erst nachfragen" writes on. */}
        <Talk target={{ requestId: r._id }} />
        {locked ? null : (
          <Actions>
            {guessed ? (
              <Button variant="tonal" icon="place" label={t('manage.inbox.acceptPin')} style={grow} onPress={toAccept} />
            ) : (
              <Button variant="tonal" icon="check" label={t('manage.inbox.accept')} style={grow} onPress={() => accept()} />
            )}
            {r.match ? <Button variant="plain" icon="store" label={t('manage.admin.takeOver')} style={grow} onPress={() => accept(r.match!.placeId)} /> : null}
            {/* Ask the requester first: the conversation moves to the venue on approval. */}
            <Button variant="plain" icon="crew" label={t('manage.inbox.askFirst')} style={grow} onPress={() => router.push(threadPage({ requestId: r._id }, { kind: 'request', id: r._id, title: r.venueName }))} />
            <Button variant="plain" tone="destructive" label={t('manage.inbox.decline')} style={grow} onPress={() => setAsking(true)} />
          </Actions>
        )}
      </Tile>
      {asking && !locked ? (
        <WordsSheet
          title={t('manage.inbox.declineTitle')}
          hint={t('manage.inbox.declineHint')}
          action={t('manage.inbox.decline')}
          fill={{ venue: r.venueName }}
          onSubmit={(reason) => {
            onDecided();
            run(() => rejectRequest({ requestId: r._id, reason }), t('manage.inbox.declined'));
          }}
          onClose={() => setAsking(false)}
        />
      ) : null}
    </>
  );
}

/** report: what was reported and why, the reporter's own words, the public page; Erledigt or Erledigt-war-berechtigt (lowers the venue's level). */
function Report({ entry, onDecided, onKeys, wide, locked }: KindProps<'report'>) {
  const router = useRouter();
  const run = useRowAction();
  // The closing decision has its own guard: a ban still in flight would otherwise drop it after the card moved on.
  const close = useRowAction();
  const { resolve } = useDecisions();
  const banUser = useMutation(api.adminContent.banUser);
  const r = entry.card;
  const venue = venueName(entry);
  const [banning, setBanning] = useState<{ userId: Id<'users'>; name: string; preset: string }>();
  // A notice with an address is owed our decision by mail (DSA Art. 16(5)): closing it asks for it first. Every other report stays one tap.
  const [deciding, setDeciding] = useState<{ upheld?: boolean }>();
  const done = (upheld?: boolean, decision?: { outcome: Outcome; reason?: string }) => {
    if (r.email && !decision) return setDeciding({ upheld });
    onDecided();
    close(() => resolve({ id: r._id, ...(upheld && { upheld }), ...decision }), decision ? t('report.admin.decided') : upheld ? t('manage.inbox.upheldDone', { venue }) : t('report.admin.doneToast'));
  };
  // An invitation: its page while it lasts, its host to ban (an account only), the invitation to call off.
  const g = r.gathering;
  const link = r.round ? (r.round.eventId ? `/e/${r.round.eventId}` : null) : g ? (g.token ? `/g/${g.token}` : null) : r.title ? `/${r.kind === 'event' ? 'e' : 'p'}/${r.targetId}` : null;
  const name: string = r.round?.aboutName ?? t('report.admin.deletedAccount');
  const hostName: string = g?.aboutName ?? t('report.admin.deletedAccount');
  const host = g?.aboutId && !g.aboutBanned ? { userId: g.aboutId, name: hostName } : null;

  return (
    <>
      <Tile
        leading={<ThumbIcon icon="flag" />}
        title={r.round ? t('report.admin.roundAbout', { name }) : g ? t('report.admin.gathering') : (r.title ?? t('report.admin.gone'))}
        subtitle={formatDate(r._creationTime)}
        kind={t('manage.inbox.kind.report')}>
        <Cells
          cells={[
            { label: c('reason'), value: r.reason === 'illegal' && !r.goodFaith ? dots(reportReason(r), t('report.admin.goodFaithMissing')) : reportReason(r), wide: !r.round && !g },
            (r.round || g) && { label: c('about'), value: r.title },
            !!g?.byName && { label: c('by'), value: g.byName },
            r.round && { label: c('by'), value: r.round.byName ?? t('report.admin.deletedAccount') },
            !!r.name && { label: c('name'), value: r.name },
            !!r.email && { label: c('replyTo'), value: r.email, wide: true },
          ]}
        />
        {r.note ? words(`„${r.note}“`) : null}
        {link ? <Button variant="plain" icon="external" label={t('manage.inbox.openItem')} style={{ alignSelf: 'flex-start' }} onPress={() => router.push(link as Href)} /> : null}
        <Decide
          locked={locked}
          onKeys={onKeys}
          wide={wide}
          main={{ label: t('manage.inbox.resolve'), run: () => done() }}
          no={
            r.organizerId
              ? { label: t('manage.inbox.upheld'), key: false, run: () => confirm({ title: t('manage.inbox.upheldConfirm'), body: t('manage.inbox.upheldBody', { venue }), action: t('manage.inbox.upheld'), onConfirm: () => done(true) }) }
              : undefined
          }>
          {r.round?.roundId || (r.round?.aboutId && !r.round.aboutBanned) ? (
            <Actions>
              {r.round.roundId ? <CloseRound roundId={r.round.roundId} /> : null}
              {r.round.aboutId && !r.round.aboutBanned ? (
                <Button
                  variant="plain"
                  tone="destructive"
                  icon="shield"
                  label={t('report.admin.ban')}
                  onPress={() => setBanning({ userId: r.round!.aboutId!, name, preset: t('report.admin.banPreset', { reason: reportReason(r) }) })}
                />
              ) : null}
            </Actions>
          ) : g?.open || host ? (
            <Actions>
              {g?.open && g.gatheringId ? <CancelGathering id={g.gatheringId} /> : null}
              {host ? (
                <Button
                  variant="plain"
                  tone="destructive"
                  icon="shield"
                  label={t('report.admin.ban')}
                  onPress={() => setBanning({ ...host, preset: t('report.admin.banPresetGathering', { reason: reportReason(r) }) })}
                />
              ) : null}
            </Actions>
          ) : null}
        </Decide>
      </Tile>
      {deciding && r.email ? <DecisionSheet to={r.name ?? r.email} onClose={() => setDeciding(undefined)} onSubmit={(decision) => done(deciding.upheld, decision)} /> : null}
      {banning ? (
        // The ban sheet of /manage/admin/users, with this report as the first reason. Account only (full=false); blocking the devices stays there.
        <ReasonSheet
          title={t('manage.admin.banTitle', { name: banning.name })}
          presets={[banning.preset, t('manage.admin.banReasons.harassment')]}
          action={t('manage.admin.ban')}
          hint={t('manage.admin.banHint')}
          onClose={() => setBanning(undefined)}
          onSubmit={(reason) => {
            setBanning(undefined);
            run(() => banUser({ userId: banning.userId, reason: reason ?? '', full: false }), t('manage.admin.bannedDone'));
          }}
        />
      ) : null}
    </>
  );
}

/** What we tell the reporter of a DSA notice: one of the fixed outcomes, and a short reason if it helps. The words of the mail: convex/lib/report.ts `decisionMail`. */
function DecisionSheet({ to, onClose, onSubmit }: { to: string; onClose: () => void; onSubmit: (decision: { outcome: Outcome; reason?: string }) => void }) {
  const [outcome, setOutcome] = useState<Outcome>();
  const [reason, setReason] = useState('');
  const submit = () => {
    if (!outcome) return;
    onClose();
    onSubmit({ outcome, reason: reason.trim() || undefined });
  };
  return (
    <RouteSheet onClose={onClose}>
      <Sheet title={t('report.admin.decideTitle', { to })} actions={<Button icon="send" label={t('report.admin.decideSend')} disabled={!outcome} onPress={submit} />}>
        <Section>
          <ChoiceChips single options={OUTCOMES.map((o) => ({ value: o, label: t(`report.admin.outcome.${o}`) }))} value={outcome ? [outcome] : []} onChange={([o]) => setOutcome(o)} />
          <Field label={t('report.admin.decideReason')} hint={t('report.admin.decideHint')} value={reason} onChangeText={setReason} multiline maxLength={REASON_MAX} />
        </Section>
      </Sheet>
    </RouteSheet>
  );
}

function CloseRound({ roundId }: { roundId: Id<'rounds'> }) {
  const run = useRowAction();
  const closeRound = useMutation(api.rounds.adminClose);
  return (
    <Button
      variant="plain"
      tone="destructive"
      label={t('report.admin.closeRound')}
      onPress={() =>
        confirm({
          title: t('report.admin.closeRoundConfirm'),
          body: t('report.admin.closeRoundBody'),
          action: t('report.admin.closeRound'),
          onConfirm: () => run(() => closeRound({ roundId }), t('report.admin.roundClosed')),
        })
      }
    />
  );
}

function CancelGathering({ id }: { id: Id<'gatherings'> }) {
  const run = useRowAction();
  const cancel = useMutation(api.gatherings.adminCancel);
  return (
    <Button
      variant="plain"
      tone="destructive"
      label={t('report.admin.cancelGathering')}
      onPress={() =>
        confirm({
          title: t('report.admin.cancelGatheringConfirm'),
          body: t('report.admin.cancelGatheringBody'),
          action: t('report.admin.cancelGathering'),
          onConfirm: () => run(() => cancel({ id }), t('report.admin.gatheringCancelled')),
        })
      }
    />
  );
}

/** "Zuordnen": which venue a mail belongs to. Its own sheet; the venues load when it opens. */
function AttachSheet({ onClose, onPick }: { onClose: () => void; onPick: (organizerId: Id<'organizers'>) => void }) {
  const organizers = useQuery(api.admin.organizers);
  const [venue, setVenue] = useState<Id<'organizers'>>();
  return (
    <RouteSheet onClose={onClose}>
      <Sheet
        title={t('manage.inbox.attachTo')}
        actions={
          <Button
            icon="check"
            label={t('manage.inbox.attach')}
            disabled={!venue}
            onPress={() => {
              onClose();
              if (venue) onPick(venue);
            }}
          />
        }>
        <View style={{ flexDirection: 'row' }}>
          <VenueFilter organizers={organizers} value={venue} onChange={setVenue} />
        </View>
      </Sheet>
    </RouteSheet>
  );
}

/**
 * mail: a mail we could not put into a conversation, readable in full. Zuordnen (to a venue, picked in a sheet) or
 * Verwerfen. A brand's enquiry (convex/enquiries.ts) is answered: it moves into its sender's conversation, which opens.
 */
function Mail({ entry, onDecided, onKeys, locked }: KindProps<'mail'>) {
  const router = useRouter();
  const run = useRowAction();
  const { attach, dismiss } = useDecisions();
  const [attaching, setAttaching] = useState(false);
  const m = entry.card;
  const id = entry.id as Id<'inboundMail'>;
  const enquiry = m.reason === 'brand enquiry';
  useKeys(onKeys, null);
  const answer = () => run(async () => router.push(threadPage({ threadId: await attach({ id, toSender: true }) })));

  return (
    <>
      <Tile leading={<ThumbIcon icon="mail" />} title={m.subject ?? m.from} subtitle={t('manage.inbox.mailFrom', { from: m.from })} kind={t('manage.inbox.kind.mail')}>
        {m.reason ? quiet(t(`manage.inbox.mailWhy.${m.reason}`, { defaultValue: m.reason })) : null}
        {words(m.text ?? t('manage.inbox.noText'))}
        {locked ? null : (
          <Actions>
            {enquiry ? <Button variant="tonal" icon="mail" label={t('manage.inbox.answer')} style={grow} onPress={answer} /> : null}
            {/* Only a mail with text can be posted into a conversation. */}
            <Button variant={enquiry ? 'plain' : 'tonal'} icon="store"label={t('manage.inbox.attach')} style={grow} disabled={!m.text} onPress={() => setAttaching(true)} />
            <Button
              variant="plain"
              tone="destructive"
              label={t('manage.inbox.dismiss')}
              style={grow}
              onPress={() =>
                confirm({
                  title: t('manage.inbox.dismissConfirm'),
                  body: t('manage.inbox.dismissBody'),
                  action: t('manage.inbox.dismiss'),
                  onConfirm: () => {
                    onDecided();
                    run(() => dismiss({ id }), t('manage.inbox.dismissed'));
                  },
                })
              }
            />
          </Actions>
        )}
      </Tile>
      {attaching && !locked ? (
        <AttachSheet
          onClose={() => setAttaching(false)}
          onPick={(organizerId) => {
            onDecided();
            run(() => attach({ id, organizerId }), t('manage.inbox.attached'));
          }}
        />
      ) : null}
    </>
  );
}

/** Whose it is and since when (the tile says what it is), where it comes from, and the quiet way to the venue, where its whole story is. */
function Head({ entry, clock }: { entry: Entry; clock: number }) {
  const router = useRouter();
  const w = entry.waitingSince == null ? null : waited(entry.waitingSince, clock);
  const line = dots(entry.venue && t('manage.inbox.venueLine', { name: entry.venue.name, trust: t(`manage.inbox.trust.${entry.venue.trust}`) }), w && t(`manage.inbox.waited.${w.key}`, { count: w.count }));
  const from = originOf(entry);
  const origin = from && t(`manage.inbox.origin.${from.key}`, { source: from.source });
  if (!line && !origin) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, paddingHorizontal: space.xs }}>
      <View style={{ flexShrink: 1, gap: space.xxs }}>
        {line ? quiet(line) : null}
        {origin ? quiet(origin) : null}
      </View>
      {entry.venue ? <Button variant="plain" icon="store" label={t('manage.inbox.toVenue')} onPress={() => router.push(`/manage/admin/organizer/${entry.venue!.id}` as Href)} /> : null}
    </View>
  );
}

/**
 * The open tile of an inbox entry. Opening claims it (renewed while open, released on close); held by another admin,
 * it says who and offers "Übernehmen", and the decision waits until then.
 */
export function InboxCard(props: Props & { clock: number }) {
  const { entry, clock } = props;
  const claim = useClaim(entry.key);
  const locked = claim.held;
  let body: ReactNode;
  const p = { ...props, locked };
  switch (entry.kind) {
    case 'event':
    case 'deal':
    case 'series':
      body = entry.lane === 'look' ? <Look {...p} entry={entry} /> : <Review {...p} entry={entry} />;
      break;
    case 'place':
      body = <Look {...p} entry={entry} />;
      break;
    case 'page':
      body = <PageLook {...p} entry={entry} />;
      break;
    case 'gathering':
      body = <Gathering {...p} entry={entry} />;
      break;
    case 'placeChange':
      body = <Review {...p} entry={entry} />;
      break;
    case 'awareness':
      body = <Awareness {...p} entry={entry} />;
      break;
    case 'join':
    case 'claim':
      body = <Request {...p} entry={entry} />;
      break;
    case 'report':
      body = <Report {...p} entry={entry} />;
      break;
    case 'mail':
      body = <Mail {...p} entry={entry} />;
      break;
    case 'ask':
      body = <Ask {...p} entry={entry} />;
      break;
    case 'foundPlace':
      body = <FoundPlace {...p} entry={entry} />;
      break;
    case 'category':
      body = <CategoryCard {...p} entry={entry} />;
      break;
    case 'repair':
      body = <RepairCard {...p} entry={entry} />;
      break;
  }
  return (
    <View style={stack}>
      <Head entry={entry} clock={clock} />
      {locked ? (
        <Appear>
          <InfoCard
            icon="person"
            title={t('manage.inbox.heldBy', { name: claim.heldBy ?? t('manage.inbox.someone') })}
            body={t('manage.inbox.heldBody')}
            action={{ label: t('manage.inbox.takeOver'), onPress: claim.takeOver }}
          />
        </Appear>
      ) : null}
      {/* The next one rises into the place of the one just decided. */}
      <StaggerIn index={0}>{body}</StaggerIn>
    </View>
  );
}
