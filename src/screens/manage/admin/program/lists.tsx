// Programm's lists: series, deals, places, and the events a search finds in any week. Summary rows that say what is
// wrong at a glance (ADMIN.md "The fact contract", rule 10); the full thing opens beside the list or as its page.
import { useQuery } from 'convex/react';
import { useMemo, useState, type ReactNode } from 'react';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { reviewBadge, type BadgeSpec } from '@/components/form';
import { Message } from '@/components/screen-state';
import { useKept } from '@/hooks/use-kept';
import { t } from '@/i18n';
import { formatStamp, formatWeekdays } from '@/utils/format';

import { ItemList, type Item } from '../list';
import { dots, ListSkeleton, Thumb, ThumbIcon } from '../panes';

export type Kind = 'events' | 'series' | 'deals' | 'places';
export type Filter = { search: string; status?: string; organizerId?: Id<'organizers'>; noImage: boolean; stale: boolean; review: boolean; gaps: boolean };
type Row = {
  id: string;
  title: string;
  subtitle: string;
  thumb: (small: boolean) => ReactNode;
  /** What is up with it, the worst first: the row shows one as its badge, the rest in words. */
  badges: (BadgeSpec | undefined | null | false)[];
  with: Item['with'];
  hidden?: boolean;
  at?: number;
};
const muted = (label: string): BadgeSpec => ({ label, tone: 'muted' });
const venueRel = (id: string | null | undefined, name: string | null) => !!id && !!name && { kind: 'venue' as const, id, title: name };
const placeRel = (id: string | null | undefined, name: string | null) => !!id && !!name && { kind: 'place' as const, id, title: name, image: null };

/** One list; a row opens beside it. `onReset` clears the filters, `onNew` is the empty list's way on. */
export function Rows({ view, filter, selected, open, onReset, onNew }: { view: Kind; filter: Filter; selected?: string; open: (id: string) => void; onReset: () => void; onNew: () => void }) {
  const [now] = useState(() => Date.now());
  const { search, status, organizerId } = filter;
  const review = filter.review ? ('pending' as const) : undefined;
  // A new search or filter keeps the rows on screen until the new ones are in (no skeleton blink).
  const places = useKept(useQuery(
    api.adminContent.places,
    view === 'places'
      ? { search, now, filter: { status: status as 'published' | 'hidden' | undefined, organizerId, noImage: filter.noImage || undefined, stale: filter.stale || undefined, review: filter.review || undefined }, gaps: filter.gaps || undefined }
      : 'skip',
  ), view);
  // As a list the events are the coming ones; a search looks in every week.
  const events = useKept(useQuery(
    api.adminContent.events,
    view === 'events'
      ? { search, now, scope: search ? 'all' : 'upcoming', filter: { status: status as 'draft' | 'published' | 'cancelled' | 'hidden' | undefined, organizerId, noImage: filter.noImage || undefined, review } }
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
            with: [venueRel(p.organizerId, p.organizerName)],
            thumb: (small: boolean) => <Thumb image={p.image} kind="place" seed={p._id} categories={p.categories} small={small} />,
            badges: [
              p.status === 'hidden' && muted(t('manage.shell.hidden')),
              p.pendingChange && { label: t('manage.shell.changePending'), tone: 'wait' as const },
              p.stale && { label: t('manage.admin.staleBadge'), tone: 'wait' as const },
              p.gaps.length > 0 && muted(t('manage.admin.gapsBadge', { count: p.gaps.length })),
              p.isHouse && muted(t('manage.admin.house')),
            ],
            hidden: p.status === 'hidden',
          }))
        : view === 'events'
          ? events?.map((e) => ({
              id: e._id,
              title: e.title,
              subtitle: formatStamp(e.startsAt),
              at: e.startsAt,
              with: [placeRel(e.placeId, e.placeName), venueRel(e.organizerId, e.organizerName)],
              thumb: (small: boolean) => <Thumb image={e.image} kind="event" seed={e._id} categories={e.categories} small={small} />,
              badges: [reviewBadge(e.review, e.status, false, e.publishAt), !e.organizerId && muted(t('manage.admin.noVenue')), !e.placeId && muted(t('manage.admin.noPlace')), e.categories.length === 0 && muted(t('manage.admin.noCategory'))],
            }))
          : view === 'deals'
            ? deals?.map((d) => ({
                id: d._id,
                title: d.title,
                subtitle: dots(d.perk, formatWeekdays(d.validWeekdays)),
                with: [placeRel(d.placeId, d.placeName), venueRel(d.organizerId, d.organizerName)],
                thumb: (small: boolean) => <ThumbIcon icon="deal" small={small} />,
                badges: [reviewBadge(d.review, d.status, false, d.publishAt)],
              }))
            : series?.map((s) => ({
                id: s._id,
                title: s.title,
                subtitle: dots(t(`manage.admin.freq.${s.freq}`), formatWeekdays([s.weekday]), s.startTime),
                with: [placeRel(s.placeId, s.placeName), venueRel(s.organizerId, s.organizerName)],
                thumb: (small: boolean) => <ThumbIcon icon="repeat" small={small} />,
                badges: [reviewBadge(s.review, s.status), s.status === 'ended' && muted(t('manage.admin.ended'))],
              })),
    [view, places, events, deals, series],
  );
  if (!rows) return <ListSkeleton />;

  const filtered = !!(search || status || organizerId || filter.noImage || filter.stale || filter.review || filter.gaps);
  return (
      <ItemList
        // Another list starts at the top again. Search and filters are the page's: they ask the server.
        key={view}
        search={false}
        selected={selected}
        footer={rows.length >= 200 ? t('manage.admin.rowsCapped', { count: rows.length }) : undefined}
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
            line: dots(row.subtitle, ...more),
            with: row.with,
            at: row.at,
            badge: badge ?? null,
            faded: row.hidden || undefined,
            onPress: () => open(row.id),
          };
        })}
      />
  );
}
