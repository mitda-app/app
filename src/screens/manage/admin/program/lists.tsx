// Programm's lists: series, deals, places, and the events a search finds in any week. Summary rows that say what is
// wrong at a glance (ADMIN.md "The fact contract", rule 10); the full thing opens beside the list or as its page.
import { useMutation, useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { ListRow, reviewBadge, Section, Toggle, type BadgeSpec } from '@/components/form';
import { IconButton } from '@/components/icon-button';
import { Message } from '@/components/screen-state';
import { Sheet } from '@/components/sheet';
import { colors, type icons } from '@/constants/theme';
import { useKept } from '@/hooks/use-kept';
import { t } from '@/i18n';
import { formatStamp, formatWeekdays } from '@/utils/format';

import { ReasonForm, SheetHost, useRowAction } from '../actions';
import { cols, ItemList } from '../list';
import { dots, ListSkeleton, Thumb, ThumbIcon, useRoomy } from '../panes';

export type Kind = 'events' | 'series' | 'deals' | 'places';
export type Filter = { search: string; status?: string; organizerId?: Id<'organizers'>; noImage: boolean; stale: boolean; review: boolean; gaps: boolean };
type Row = {
  id: string;
  title: string;
  subtitle: string;
  /** The table's columns after the line. */
  cells: (string | null)[];
  thumb: (small: boolean) => ReactNode;
  /** What is up with it, the worst first: the row shows one as its badge, the rest in words. */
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

/** The switch of a deal at the end of its row: on is running, off is paused. A draft or a hidden deal goes through the venue's gate. */
function DealSwitch({ row }: { row: Row }) {
  const run = useRowAction();
  const setDealStatus = useMutation(api.manage.setDealStatus);
  const organizerId = row.organizerId;
  if (!organizerId) return null;
  return (
    <Toggle
      label={t('manage.program.dealActiveFor', { title: row.title })}
      value={!!row.active}
      onValueChange={(on) =>
        void run(
          () => setDealStatus({ organizerId, dealId: row.id, status: on ? 'active' : 'paused' }),
          (r) => t(`manage.shell.${r.review === 'pending' ? 'dealSubmitted' : r.status === 'active' ? 'dealOn' : 'dealOff'}`, { title: row.title }),
        )
      }
    />
  );
}

/**
 * One list. `open`: a place or an event opens as the page's detail; a series or a deal opens its form.
 * `onReset` clears the filters, `onNew` is the empty list's way on.
 */
export function Rows({ view, filter, selected, open, onReset, onNew }: { view: Kind; filter: Filter; selected?: string; open: (id: string) => void; onReset: () => void; onNew: () => void }) {
  const router = useRouter();
  const roomy = useRoomy();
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
            subtitle: p.address,
            cells: [p.organizerName],
            thumb: (small: boolean) => <Thumb image={p.image} kind="place" seed={p._id} categories={p.categories} small={small} />,
            badges: [
              p.status === 'hidden' && muted(t('manage.shell.hidden')),
              p.pendingChange && { label: t('manage.shell.changePending'), tone: 'wait' as const },
              p.stale && { label: t('manage.admin.staleBadge'), tone: 'wait' as const },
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
              subtitle: dots(formatStamp(e.startsAt), e.placeName),
              cells: [e.organizerName],
              thumb: (small: boolean) => <Thumb image={e.image} kind="event" seed={e._id} categories={e.categories} small={small} />,
              badges: [reviewBadge(e.review, e.status, false, e.publishAt), !e.organizerId && muted(t('manage.admin.noVenue')), !e.placeId && muted(t('manage.admin.noPlace')), e.categories.length === 0 && muted(t('manage.admin.noCategory'))],
              organizerId: e.organizerId,
            }))
          : view === 'deals'
            ? deals?.map((d) => ({
                id: d._id,
                title: d.title,
                subtitle: d.placeName ?? '',
                cells: [d.organizerName],
                thumb: (small: boolean) => <ThumbIcon icon="deal" small={small} />,
                badges: [reviewBadge(d.review, d.status, false, d.publishAt)],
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
                subtitle: dots(t(`manage.admin.freq.${s.freq}`), formatWeekdays([s.weekday]), s.startTime, s.placeName),
                cells: [s.organizerName],
                thumb: (small: boolean) => <ThumbIcon icon="repeat" small={small} />,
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
      <ItemList
        // Another list starts at the top again. Search and filters are the page's: they ask the server.
        key={view}
        search={false}
        columns={view === 'places' ? cols(['name', 4], ['address', 4], ['venue', 3]) : cols(['name', 4], ['when', 4], ['venue', 3]).map((c, i) => (view === 'deals' && i === 1 ? { ...c, label: 'Place' } : c))}
        selected={selected}
        footer={t(rows.length >= 200 ? 'manage.admin.rowsCapped' : 'manage.admin.rows', { count: rows.length })}
        empty={
          <Message
            icon="cheeky-blob"
            title={t('manage.admin.noResults')}
            body={t(filtered ? 'manage.admin.noResultsFiltered' : 'manage.admin.noResultsEmpty')}
            action={filtered && view !== 'events' ? { label: t('manage.admin.resetFilters'), onPress: onReset } : view === 'events' ? undefined : { label: t('manage.admin.newEntry'), onPress: onNew }}
          />
        }
        items={rows.map((row) => {
          const [badge, ...rest] = row.badges.filter((x): x is BadgeSpec => !!x);
          const more = rest.map((x) => x.label);
          return {
            key: row.id,
            lead: row.thumb,
            title: row.title,
            line: roomy ? dots(row.subtitle, ...more) : dots(row.subtitle, ...row.cells, ...more),
            cells: row.cells,
            badge: badge ?? null,
            faded: row.place?.hidden || undefined,
            trailing:
              // An event's page has everything its row could offer.
              view === 'events' ? undefined : (
                <>
                  {view === 'deals' ? <DealSwitch row={row} /> : null}
                  <IconButton variant="plain" icon="more" iconSize="body" color={colors.secondaryLabel} label={t('manage.admin.moreFor', { name: row.title })} onPress={() => setMenu(row)} />
                </>
              ),
            onPress: () => press(row),
          };
        })}
      />
      {menu ? <RowSheet row={menu} onClose={() => setMenu(undefined)} /> : null}
    </>
  );
}
