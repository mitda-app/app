import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { Chip } from '@/components/chip';
import { ListRow, Section } from '@/components/form';
import { MenuPill } from '@/components/menu-pill';
import { Message } from '@/components/screen-state';
import { space } from '@/constants/theme';
import { t } from '@/i18n';
import { formatDate, formatTime } from '@/utils/format';

import { AdminScreen, ListSkeleton } from './panes';

type LogRow = FunctionReturnType<typeof api.admin.auditLog>[number];

/** 'admin.event.approve' → its copy (key `action.admin_event_approve`); codes without copy show as they are. */
const actionName = (code: string) => t(`manage.admin.action.${code.replace(/\./g, '_')}`, { defaultValue: code });

/** Where a row's target can be opened, when the action says what kind of thing it is (and it still exists). */
function targetPath({ action, target, organizerId }: LogRow) {
  if (!target || /\.(delete|remove|reject)$/.test(action) || action.startsWith('admin.request')) return undefined;
  const kind = action.replace(/^admin\./, '').split('.')[0];
  if (kind === 'place' || kind === 'placeChange') return `/manage/admin/place/${target}`;
  if (kind === 'organizer' || kind === 'house') return `/manage/admin/organizer/${target}`;
  if (kind === 'drop') return `/manage/admin/drop/${target}`;
  if (kind === 'event' || kind === 'deal' || kind === 'series') return organizerId ? `/manage/${organizerId}/${kind}/${target}` : undefined;
  return undefined;
}

/** Audit rows as list rows (an array, so a `Section` draws its hairlines); a row whose target can be opened is pressable. */
export function logRows(rows: LogRow[], open: (path: string) => void) {
  return rows.map((row) => {
    const path = targetPath(row);
    return (
      <ListRow
        key={row._id}
        title={actionName(row.action)}
        subtitle={[
          [[row.actorName ?? t('manage.admin.unknown'), row.asAdmin && t('manage.admin.asAdmin')].filter(Boolean).join(' '), `${formatDate(row._creationTime)}, ${formatTime(row._creationTime)}`].join(' · '),
          row.detail,
        ]
          .filter(Boolean)
          .join('\n')}
        onPress={path ? () => open(path) : undefined}
      />
    );
  });
}

/** /manage/admin/log: who did what, newest first. Filters: venue, actor; `target` (from a row menu) = one item's history. */
export function AdminLog({ target, organizer }: { target?: string; organizer?: string }) {
  const router = useRouter();
  const [organizerId, setOrganizerId] = useState(organizer as Id<'organizers'> | undefined);
  const [actor, setActor] = useState<{ id: Id<'users'>; name: string }>();
  const [item, setItem] = useState(target);
  const organizers = useQuery(api.admin.organizers);
  const rows = useQuery(api.admin.auditLog, { organizerId, actorId: actor?.id, target: item });
  // Actors to pick from: whoever shows up in the rows on screen, plus the one already picked.
  const actors = new Map<string, string>(actor ? [[actor.id, actor.name]] : []);
  for (const row of rows ?? []) actors.set(row.actorId, row.actorName ?? t('manage.admin.unknown'));
  const filtered = !!(organizerId || actor || item);

  return (
    <AdminScreen title={t('manage.admin.nav.log')} section="log">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm }}>
        <MenuPill
          label={organizers?.find((o) => o._id === organizerId)?.name ?? t('manage.admin.filter.venue')}
          active={!!organizerId}
          sections={[{ options: (organizers ?? []).map((o) => ({ value: o._id, label: o.name })) }]}
          selected={organizerId ? [organizerId] : []}
          onSelect={(value) => setOrganizerId(value === organizerId ? undefined : (value as Id<'organizers'>))}
        />
        <MenuPill
          label={actor?.name ?? t('manage.admin.filter.actor')}
          active={!!actor}
          sections={[{ options: [...actors].map(([value, label]) => ({ value, label })) }]}
          selected={actor ? [actor.id] : []}
          onSelect={(value) => setActor(value === actor?.id ? undefined : { id: value as Id<'users'>, name: actors.get(value) ?? '' })}
        />
        {item ? <Chip label={t('manage.admin.filter.item')} selected onPress={() => setItem(undefined)} /> : null}
      </View>
      {!rows ? (
        <ListSkeleton thumb={false} />
      ) : rows.length === 0 ? (
        <Message
          icon="history"
          title={t('manage.admin.logEmpty')}
          body={filtered ? t('manage.admin.noResultsFiltered') : undefined}
          action={
            filtered
              ? {
                  label: t('manage.admin.resetFilters'),
                  onPress: () => {
                    setOrganizerId(undefined);
                    setActor(undefined);
                    setItem(undefined);
                  },
                }
              : undefined
          }
        />
      ) : (
        <Section footer={rows.length >= 100 ? t('manage.admin.logCapped') : undefined}>
          {logRows(rows, (path) => router.push(path as Href))}
        </Section>
      )}
    </AdminScreen>
  );
}
