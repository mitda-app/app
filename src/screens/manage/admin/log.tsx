import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { AvatarStack } from '@/components/avatar-stack';
import { Chip } from '@/components/chip';
import { MenuPill } from '@/components/menu-pill';
import { Appear } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { useKept } from '@/hooks/use-kept';
import { t } from '@/i18n';
import { formatStamp } from '@/utils/format';

import { cols, ItemList } from './list';
import { AdminScreen, dots, ListSkeleton, useWide, VenueFilter } from './panes';

type LogRow = FunctionReturnType<typeof api.admin.auditLog>[number];

/** 'admin.event.approve' → its copy (key `action.admin_event_approve`); codes without copy show as they are. */
const actionName = (code: string) => t(`manage.admin.action.${code.replace(/\./g, '_')}`, { defaultValue: code });

/** What kind of thing a row is about: 'admin.event.approve' and 'event.update' → 'event'. */
const kindOf = (action: string) => action.replace(/^admin\./, '').split('.')[0];

/** Where a row's target can be opened, when the action says what kind of thing it is (and it still exists). */
function targetPath({ action, target, organizerId }: LogRow) {
  if (!target || /\.(delete|remove|reject)$/.test(action) || action.startsWith('admin.request')) return undefined;
  const kind = kindOf(action);
  if (kind === 'event') return `/manage/admin/event/${target}`;
  if (kind === 'place' || kind === 'placeChange') return `/manage/admin/place/${target}`;
  if (kind === 'organizer' || kind === 'house' || kind === 'trust') return `/manage/admin/organizer/${target}`;
  if (kind === 'drop') return `/manage/admin/drop/${target}`;
  if (kind === 'announcement') return `/manage/admin/announcements/${target}`;
  if (kind === 'user') return `/manage/admin/users?user=${target}`;
  if (kind === 'deal' || kind === 'series') return organizerId ? `/manage/${organizerId}/${kind}/${target}` : undefined;
  return undefined;
}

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

/** /manage/admin/log: who did what, newest first. Filters: venue, actor; `target` (from a row menu) = one item's history. */
export function AdminLog({ target, organizer }: { target?: string; organizer?: string }) {
  const router = useRouter();
  const [organizerId, setOrganizerId] = useState(organizer as Id<'organizers'> | undefined);
  const [actor, setActor] = useState<{ id: Id<'users'>; name: string }>();
  const [item, setItem] = useState(target);
  const organizers = useQuery(api.admin.organizers);
  // Another filter keeps the rows on screen until the new ones are in, so the list doesn't blink back to its skeleton.
  const rows = useKept(useQuery(api.admin.auditLog, { organizerId, actorId: actor?.id, target: item }));
  // Actors to pick from: whoever shows up in the rows on screen, plus the one already picked.
  const actors = new Map<string, string>(actor ? [[actor.id, actor.name]] : []);
  for (const row of rows ?? []) actors.set(row.actorId, row.actorName ?? t('manage.admin.unknown'));
  const filtered = !!(organizerId || actor || item);
  const roomy = useWide(); // no pane here: at the desk it is always the table

  return (
    <AdminScreen title={t('manage.admin.nav.log')} section="log" broad>
      {!rows ? (
        <ListSkeleton />
      ) : (
        <ItemList
          columns={cols(['what', 5], ['text', 5], ['who', 2], ['when', 2])}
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
          items={rows.map((row) => {
            const to = targetPath(row);
            const who: string = row.actorName ?? t('manage.admin.unknown');
            const what = detailText(row);
            const when = formatStamp(row._creationTime);
            return {
              key: row._id,
              // Who did it, as everywhere people are listed.
              lead: (small) => <AvatarStack names={[who]} size={small ? 'md' : 'lg'} />,
              title: actionName(row.action),
              line: roomy ? what : dots(who, row.asAdmin && t('manage.admin.asAdmin'), when, what),
              cells: [dots(who, row.asAdmin && t('manage.admin.asAdmin')), when],
              sort: [undefined, undefined, undefined, -row._creationTime],
              onPress: to ? () => router.push(to as Href) : undefined,
            };
          })}
        />
      )}
    </AdminScreen>
  );
}
