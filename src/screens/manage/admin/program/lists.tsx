// Programm's lists: series, deals, places, and the events a search finds in any week. Summary rows that say what is
// wrong at a glance (ADMIN.md "The fact contract", rule 10); the full thing opens beside the list or as its page.
import { useMutation, useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { memo, useMemo, useState, type ReactNode } from 'react';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { ListRow, reviewBadge, Section, SwitchRow, type BadgeSpec } from '@/components/form';
import { IconButton } from '@/components/icon-button';
import { Swap } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { Sheet } from '@/components/sheet';
import { colors, type icons } from '@/constants/theme';
import { useKept } from '@/hooks/use-kept';
import { t } from '@/i18n';
import { formatDate, formatTime, formatWeekdays } from '@/utils/format';

import { ReasonForm, SheetHost, useRowAction } from '../actions';
import { dots, ItemRow, ListSkeleton, MoreRow, StaggerRow, Thumb, ThumbIcon, useShown } from '../panes';

export type Kind = 'events' | 'series' | 'deals' | 'places';
export type Filter = { search: string; status?: string; organizerId?: Id<'organizers'>; noImage: boolean; stale: boolean; review: boolean; gaps: boolean };
type Row = {
  id: string;
  title: string;
  subtitle: string;
  thumb: ReactNode;
  badges: (BadgeSpec | undefined | null | false)[];
  organizerId: string | null;
  /** Venue form of a series or deal. */
  edit?: string;
  /** Guest-facing page. */
  page?: string;
  hide?: 'deal' | 'place' | 'series';
  place?: { hidden: boolean };
  /** The place a deal is at: the sheet jumps there. */
  placeId?: string | null;
  /** A deal that can be switched: is it running? */
  active?: boolean;
};

const HIDE_REASONS = (['wrongInfo', 'outdated', 'duplicate', 'notAllowed'] as const).map((k) => t(`manage.admin.reasons.${k}`));
const muted = (label: string): BadgeSpec => ({ label, tone: 'muted' });

/** Row actions in one sheet; "hide" asks for the reason in the same sheet (two sheets in a row don't chain on iOS). */
function RowSheet({ row, onClose }: { row: Row; onClose: () => void }) {
  const router = useRouter();
  const run = useRowAction();
  const hide = useMutation(api.admin.hide);
  const updatePlace = useMutation(api.admin.updatePlace);
  const [asking, setAsking] = useState(false);
  const placeId = row.id as Id<'places'>;
  const go = (path: string) => () => {
    onClose();
    router.push(path as Href);
  };
  const act = (action: () => Promise<unknown>, done: string) => () => {
    onClose();
    run(action, done);
  };
  const actions: (false | null | undefined | { icon: keyof typeof icons; label: string; onPress: () => void })[] = [
    row.place && { icon: 'shield', label: t('manage.admin.stillRight'), onPress: act(() => updatePlace({ placeId, verified: true }), t('manage.admin.verifiedDone')) },
    row.place?.hidden && { icon: 'eye', label: t('manage.admin.publish'), onPress: act(() => updatePlace({ placeId, status: 'published' }), t('manage.admin.published')) },
    row.hide && !row.place?.hidden && { icon: 'eyeOff', label: t('manage.admin.hide'), onPress: () => setAsking(true) },
    !!row.place && !!row.organizerId && { icon: 'add', label: t('manage.admin.eventHere'), onPress: go(`/manage/${row.organizerId}/event/new?place=${row.id}`) },
    row.placeId ? { icon: 'place', label: t('manage.admin.openPlace'), onPress: go(`/manage/admin/place/${row.placeId}`) } : undefined,
    row.page ? { icon: 'external', label: t('manage.admin.openPage'), onPress: go(row.page) } : undefined,
    row.organizerId ? { icon: 'store', label: t('manage.admin.openVenue'), onPress: go(`/manage/admin/organizer/${row.organizerId}`) } : undefined,
    { icon: 'history', label: t('manage.admin.history'), onPress: go(`/manage/admin/log?target=${row.id}`) },
  ];
  return (
    <SheetHost onClose={onClose}>
      {asking ? (
        <ReasonForm
          onClose={onClose}
          title={t('manage.admin.hideTitle', { name: row.title })}
          presets={HIDE_REASONS}
          action={t('manage.admin.hide')}
          onSubmit={(reason) => act(() => hide({ kind: row.hide!, id: row.id, reason }), t('manage.admin.hiddenDone'))()}
        />
      ) : (
        <Sheet title={row.title} onClose={onClose}>
          <Section>
            {actions.map((a) => (a ? <ListRow key={a.label} icon={a.icon} title={a.label} onPress={a.onPress} /> : null))}
          </Section>
        </Sheet>
      )}
    </SheetHost>
  );
}

/** The switch of a deal, under its row: on is running, off is paused. A draft or a hidden deal goes through the venue's gate. */
function DealSwitch({ row }: { row: Row }) {
  const run = useRowAction();
  const setDealStatus = useMutation(api.manage.setDealStatus);
  const organizerId = row.organizerId;
  if (!organizerId) return null;
  return (
    <SwitchRow
      label={t('manage.program.dealActive')}
      accessibilityLabel={t('manage.program.dealActiveFor', { title: row.title })}
      value={!!row.active}
      onValueChange={(on) =>
        run(
          () => setDealStatus({ organizerId, dealId: row.id, status: on ? 'active' : 'paused' }),
          (r) => t(`manage.shell.${r.review === 'pending' ? 'dealSubmitted' : r.status === 'active' ? 'dealOn' : 'dealOff'}`, { title: row.title }),
        )
      }
    />
  );
}

/**
 * One row, with a deal's switch under it. Memoized, and its callbacks take the row: a pick or an open menu re-renders
 * the rows it concerns, not all of them.
 */
const Item = memo(function Item({ row, selected, deal, onPress, onMenu }: { row: Row; selected: boolean; deal: boolean; onPress: (row: Row) => void; onMenu?: (row: Row) => void }) {
  return (
    <>
      <ItemRow
        thumb={row.thumb}
        title={row.title}
        subtitle={row.subtitle}
        badges={row.badges}
        selected={selected}
        onPress={() => onPress(row)}
        // An event's page has everything its row could offer.
        trailing={onMenu ? <IconButton variant="plain" icon="more" iconSize="body" color={colors.secondaryLabel} label={t('manage.admin.moreFor', { name: row.title })} onPress={() => onMenu(row)} /> : undefined}
      />
      {deal && row.organizerId ? <DealSwitch row={row} /> : null}
    </>
  );
});

/**
 * The rows of one list on one surface, the first `LIST_STEP` mounted and the rest behind "weitere anzeigen": up to 200
 * rows used to mount at once, each deal as a card of its own.
 */
function List({ rows, view, selected, onPress, onMenu }: { rows: Row[]; view: Kind; selected?: string; onPress: (row: Row) => void; onMenu?: (row: Row) => void }) {
  const { shown, rest, more } = useShown(rows);
  return (
    <Section title={view === 'events' ? t('manage.program.hits') : undefined} footer={t(rows.length >= 200 ? 'manage.admin.rowsCapped' : 'manage.admin.rows', { count: rows.length })}>
      {shown.map((row, i) => (
        <StaggerRow key={row.id} index={i}>
          <Item row={row} selected={row.id === selected} deal={view === 'deals'} onPress={onPress} onMenu={onMenu} />
        </StaggerRow>
      ))}
      {/* Only when rows wait: `Section` draws a hairline for every child, also one that renders nothing. */}
      {rest > 0 ? <MoreRow key="more" rest={rest} onPress={more} /> : null}
    </Section>
  );
}

/**
 * One list. `open`: a place or an event opens as the page's detail; a series or a deal opens its form.
 * `onReset` clears the filters, `onNew` is the empty list's way on.
 */
export function Rows({ view, filter, selected, open, onReset, onNew }: { view: Kind; filter: Filter; selected?: string; open: (id: string) => void; onReset: () => void; onNew: () => void }) {
  const router = useRouter();
  const [now] = useState(() => Date.now());
  const [menu, setMenu] = useState<Row>();
  const { search, status, organizerId } = filter;
  const review = filter.review ? ('pending' as const) : undefined;
  // A new search or filter keeps the rows on screen until the new ones are in (no skeleton blink).
  const places = useKept(useQuery(
    api.adminContent.places,
    view === 'places'
      ? { search, now, filter: { status: status as 'published' | 'hidden' | undefined, organizerId, noImage: filter.noImage || undefined, stale: filter.stale || undefined, review: filter.review || undefined }, gaps: filter.gaps || undefined }
      : 'skip',
  ), view);
  // Only a search lists events: it looks in every week, where the week view shows one.
  const events = useKept(useQuery(
    api.adminContent.events,
    view === 'events'
      ? { search, now, scope: 'all', filter: { status: status as 'draft' | 'published' | 'cancelled' | 'hidden' | undefined, organizerId, noImage: filter.noImage || undefined, review } }
      : 'skip',
  ), view);
  const deals = useKept(useQuery(api.adminContent.deals, view === 'deals' ? { search, filter: { status: status as 'draft' | 'active' | 'paused' | undefined, organizerId, review } } : 'skip'), view);
  const series = useKept(useQuery(api.adminContent.series, view === 'series' ? { search, filter: { status: status as 'active' | 'ended' | undefined, organizerId, review } } : 'skip'), view);

  const rows: Row[] | undefined = useMemo(
    () =>
      view === 'places'
        ? places?.map((p) => ({
            id: p._id,
            title: p.name,
            subtitle: dots(p.address, p.organizerName),
            thumb: <Thumb image={p.image} kind="place" seed={p._id} categories={p.categories} />,
            badges: [
              p.status === 'hidden' && muted(t('manage.shell.hidden')),
              p.pendingChange && { label: t('manage.shell.changePending'), tone: 'default' as const },
              p.stale && { label: t('manage.admin.staleBadge'), tone: 'default' as const },
              p.gaps.length > 0 && muted(t('manage.admin.gapsBadge', { count: p.gaps.length })),
              p.isHouse && muted(t('manage.admin.house')),
            ],
            organizerId: p.organizerId,
            page: `/p/${p._id}`,
            hide: 'place' as const,
            place: { hidden: p.status === 'hidden' },
          }))
        : view === 'events'
          ? events?.map((e) => ({
              id: e._id,
              title: e.title,
              subtitle: dots(`${formatDate(e.startsAt)}, ${formatTime(e.startsAt)}`, e.placeName, e.organizerName),
              thumb: <Thumb image={e.image} kind="event" seed={e._id} categories={e.categories} />,
              badges: [reviewBadge(e.review, e.status), !e.organizerId && muted(t('manage.admin.noVenue')), !e.placeId && muted(t('manage.admin.noPlace')), e.categories.length === 0 && muted(t('manage.admin.noCategory'))],
              organizerId: e.organizerId,
            }))
          : view === 'deals'
            ? deals?.map((d) => ({
                id: d._id,
                title: d.title,
                subtitle: dots(d.placeName, d.organizerName),
                thumb: <ThumbIcon icon="deal" />,
                badges: [reviewBadge(d.review, d.status)],
                placeId: d.placeId,
                organizerId: d.organizerId,
                edit: d.organizerId ? `/manage/${d.organizerId}/deal/${d._id}` : undefined,
                page: `/p/${d.placeId}`,
                hide: 'deal' as const,
                active: d.status === 'active',
              }))
            : series?.map((s) => ({
                id: s._id,
                title: s.title,
                subtitle: dots(t(`manage.admin.freq.${s.freq}`), formatWeekdays([s.weekday]), s.startTime, s.placeName, s.organizerName),
                thumb: <ThumbIcon icon="repeat" />,
                badges: [reviewBadge(s.review, s.status), s.status === 'ended' && muted(t('manage.admin.ended'))],
                organizerId: s.organizerId,
                edit: `/manage/${s.organizerId}/series/${s._id}`,
                hide: 'series' as const,
              })),
    [view, places, events, deals, series],
  );
  if (!rows) return <ListSkeleton />;

  const filtered = !!(search || status || organizerId || filter.noImage || filter.stale || filter.review || filter.gaps);
  // shortcut: a series and a deal have no patch API, so they open the venue's form instead of a tile; give them cells when `convex/facts.ts` covers them.
  const press = (row: Row) => (view === 'places' || view === 'events' ? open(row.id) : row.edit ? router.push(row.edit as Href) : setMenu(row));
  return (
    <>
      {/* Rows ↔ "nothing found": a cross-fade, not a jump. */}
      <Swap id={rows.length === 0 ? 'empty' : 'rows'}>
        {rows.length === 0 ? (
          <Message
            icon="empty"
            title={t('manage.admin.noResults')}
            body={t(filtered ? 'manage.admin.noResultsFiltered' : 'manage.admin.noResultsEmpty')}
            action={filtered && view !== 'events' ? { label: t('manage.admin.resetFilters'), onPress: onReset } : view === 'events' ? undefined : { label: t('manage.admin.new'), onPress: onNew }}
          />
        ) : (
          // Another search or filter starts at the top again.
          <List key={JSON.stringify([view, filter])} rows={rows} view={view} selected={selected} onPress={press} onMenu={view === 'events' ? undefined : setMenu} />
        )}
      </Swap>
      {menu ? <RowSheet row={menu} onClose={() => setMenu(undefined)} /> : null}
    </>
  );
}
