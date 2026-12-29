import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { Chip } from '@/components/chip';
import { ThumbIcon } from '@/components/form';
import { MenuPill } from '@/components/menu-pill';
import { Appear } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { ThemedText } from '@/components/themed-text';
import { Thumb } from '@/components/thumb';
import type { icons } from '@/constants/theme';
import { useKept } from '@/hooks/use-kept';
import { t } from '@/i18n';
import { formatStamp } from '@/utils/format';

import { ItemList } from './list';
import { LogPane, type LogEntry } from './panels';
import { AdminScreen, dots, ListSkeleton, useSelection, VenueFilter } from './panes';
import { actionName, KIND_ICON, kindName, type Rel, type RelKind } from './thing';

type LogRow = FunctionReturnType<typeof api.admin.auditLog>[number];

/** What kind of thing a row is about: 'admin.event.approve' and 'event.update' → 'event'. */
const kindOf = (action: string) => action.replace(/^admin\./, '').split('.')[0];

/** A row's picture: the kind of thing it was done to. */
const KIND: Record<string, RelKind> = { placeChange: 'place', organizer: 'venue', house: 'venue', trust: 'venue', request: 'venue', find: 'source', legal: 'legal', reply: 'thread' };
const iconOf = (action: string) => {
  const kind = kindOf(action);
  return KIND_ICON[KIND[kind] ?? (kind in KIND_ICON ? (kind as RelKind) : 'log')];
};

/**
 * What a row's `detail` says, in the shape it has: "old>new" is a before / after, the field names of a patch
 * ("name,hours") are their words, anything else (a reason, a title) is its text.
 */
function detailText({ action, detail }: LogRow) {
  if (!detail) return undefined;
  const change = /^([^>]+)>([^>]+)$/.exec(detail);
  if (change) return `${change[1]} → ${change[2]}`;
  if (/\.(update|approve)$/.test(action) && /^\w+(,\s?\w+)*$/.test(detail)) return `${t('manage.more.log.fields')} ${detail.split(/,\s?/).map((x) => t(`manage.more.log.field.${x}`, { defaultValue: x })).join(', ')}`;
  return detail;
}

const f = (key: string, options?: Record<string, unknown>) => t(`manage.admin.finds.${key}`, options);
const path = (id: string) => `/manage/admin/log?id=${id}`;

/**
 * /manage/admin/log (+ `?id=`): who did what, newest first, and what the sources put live by themselves. Filters: venue,
 * actor; `target` (from a thing's own history) = that thing's.
 */
export function AdminLog({ target, organizer }: { target?: string; organizer?: string }) {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { wide, selected, open, done } = useSelection(id, path);
  const [organizerId, setOrganizerId] = useState(organizer as Id<'organizers'> | undefined);
  const [actor, setActor] = useState<{ id: Id<'users'>; name: string }>();
  const [item, setItem] = useState(target);
  const organizers = useQuery(api.admin.organizers);
  // Another filter keeps the rows on screen until the new ones are in, so the list doesn't blink back to its skeleton.
  const rows = useKept(useQuery(api.admin.auditLog, { organizerId, actorId: actor?.id, target: item }));
  const filtered = !!(organizerId || actor || item);
  const auto = useQuery(api.finds.autoLog, {});
  // Actors to pick from: whoever shows up in the rows on screen, plus the one already picked.
  const actors = new Map<string, string>(actor ? [[actor.id, actor.name]] : []);
  for (const row of rows ?? []) actors.set(row.actorId, row.actorName ?? t('manage.admin.unknown'));

  type Line = LogEntry & { id: string; at: number; icon: keyof typeof icons; rel: Rel };
  const lines: Line[] = [
    ...(rows ?? []).map((row) => {
      const who: string = row.actorName ?? t('manage.admin.unknown');
      return { id: row._id, at: row._creationTime, title: actionName(row.action), who: dots(who, row.asAdmin && t('manage.admin.asAdmin')), when: formatStamp(row._creationTime), what: detailText(row), icon: iconOf(row.action), rel: { kind: 'user' as const, id: row.actorId, title: who } };
    }),
    ...(filtered ? [] : (auto ?? [])).map((x) => ({
      id: x._id as string,
      at: x.at,
      title: x.event.title,
      who: x.sourceName,
      when: formatStamp(x.at),
      what: x.what === 'new' ? f('new') : f('fixed', { fields: x.what.split(',').map((k) => f(`field.${k}`, { defaultValue: k })).join(', ') }),
      auto: true,
      icon: 'ai' as const,
      rel: { kind: 'event' as const, id: x.event._id, title: x.event.title, image: null },
    })),
  ].sort((a, b) => b.at - a.at);
  const ready = !!rows && !!auto;
  const pane = selected ?? (wide ? undefined : id);
  const detail = pane && ready ? <LogPane key={pane} entry={lines.find((l) => l.id === pane)} onBack={() => done(true)} /> : null;
  const thing = pane ? { kind: 'log' as const, id: pane } : undefined;
  if (!wide && pane) {
    return (
      <AdminScreen title={kindName('log')} section="log" opened thing={thing}>
        {detail ?? <ListSkeleton rows={3} />}
      </AdminScreen>
    );
  }

  return (
    <AdminScreen title={t('manage.admin.nav.log')} section="log" thing={thing} detail={detail}>
      {!ready ? (
        <ListSkeleton />
      ) : (
        <ItemList
          names={{ with: t('manage.frame.col.who'), when: t('manage.frame.col.when'), line: t('manage.thing.log.what') }}
          filters={auto.length > 0 && !filtered ? [{ tag: 'auto', label: t('manage.thing.log.auto') }] : []}
          selected={selected}
          footer={rows.length >= 100 ? t('manage.admin.logCapped') : undefined}
          tools={
            <>
              <VenueFilter organizers={organizers} value={organizerId} onChange={setOrganizerId} />
              <MenuPill
                label={actor?.name ?? t('manage.admin.filter.actor')}
                active={!!actor}
                sections={[{ options: [...actors].map(([value, label]) => ({ value, label })) }]}
                selected={actor ? [actor.id] : []}
                onSelect={(value) => setActor(value === actor?.id ? undefined : { id: value as Id<'users'>, name: actors.get(value) ?? '' })}
              />
              {item ? (
                <Appear>
                  <Chip label={t('manage.admin.filter.item')} selected onPress={() => setItem(undefined)} />
                </Appear>
              ) : null}
            </>
          }
          empty={filtered ? undefined : <Message icon="history" title={t('manage.admin.logEmpty')} body={t('manage.admin.logEmptyBody')} />}
          items={lines.map((l) => ({
            key: l.id,
            lead: (small) => (l.auto ? <Thumb image={null} kind="event" seed={l.rel.id} small={small} /> : <ThumbIcon icon={l.icon} small={small} />),
            title: l.title,
            line: l.what ?? '–',
            find: l.who,
            // Who did it, as everywhere people are listed; the sources' own entries say which source.
            ...(l.auto ? { aside: <ThemedText variant="subhead" tone="secondaryLabel" numberOfLines={1}>{l.who}</ThemedText> } : { with: [l.rel] }),
            when: l.when,
            at: l.at,
            badge: l.auto ? { label: t('manage.thing.log.auto'), tone: 'muted' } : null,
            tags: l.auto ? ['auto'] : [],
            onPress: () => open(l.id),
          }))}
        />
      )}
    </AdminScreen>
  );
}
