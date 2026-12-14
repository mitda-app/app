import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Section } from '@/components/form';
import { MenuPill } from '@/components/menu-pill';
import { Appear, Swap } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { useKept } from '@/hooks/use-kept';
import { t } from '@/i18n';
import { formatStamp } from '@/utils/format';

import { Actions } from '../page';
import { Diff } from '../tile';
import { AdminScreen, ListSkeleton, MoreRow, StaggerRow, useShown, VenueFilter } from './panes';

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
 * ("name,hours") are one badge each, anything else (a reason, a title) is its text.
 */
function Detail({ action, detail }: { action: string; detail: string }) {
  const change = /^([^>]+)>([^>]+)$/.exec(detail);
  if (change) return <Diff rows={[{ label: t('manage.more.log.change'), from: change[1], to: change[2] }]} />;
  if (/\.(update|approve)$/.test(action) && /^\w+(,\s?\w+)*$/.test(detail)) {
    return (
      <View accessible accessibilityLabel={`${t('manage.more.log.fields')}: ${detail}`} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.xs }}>
        <ThemedText variant="caption" tone="secondaryLabel">
          {t('manage.more.log.fields')}
        </ThemedText>
        {detail.split(/,\s?/).map((field) => (
          <Badge key={field} muted label={t(`manage.more.log.field.${field}`, { defaultValue: field })} />
        ))}
      </View>
    );
  }
  return (
    <ThemedText variant="subhead" tone="secondaryLabel">
      {detail}
    </ThemedText>
  );
}

/**
 * Audit rows to scan (an array, so a `Section` draws its hairlines): who and when on the first line, what they did in
 * words, what changed, and the way to the thing it was done to.
 */
export function logRows(rows: readonly LogRow[], open: (path: string) => void) {
  return rows.map((row, i) => {
    const path = targetPath(row);
    return (
      <StaggerRow key={row._id} index={i}>
        <View style={{ padding: space.lg, gap: space.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <ThemedText variant="label" numberOfLines={1} style={{ flexShrink: 1 }}>
              {row.actorName ?? t('manage.admin.unknown')}
            </ThemedText>
            {row.asAdmin ? <Badge muted label={t('manage.admin.asAdmin')} /> : null}
            <ThemedText variant="caption" tone="secondaryLabel" style={{ flex: 1, textAlign: 'right', fontVariant: ['tabular-nums'] }}>
              {formatStamp(row._creationTime)}
            </ThemedText>
          </View>
          <ThemedText>{actionName(row.action)}</ThemedText>
          {row.detail ? <Detail action={row.action} detail={row.detail} /> : null}
          {path ? (
            <Button
              variant="plain"
              icon="external"
              label={t(`manage.more.log.open.${kindOf(row.action)}`, { defaultValue: t('manage.more.log.open.other') })}
              onPress={() => open(path)}
              style={{ alignSelf: 'flex-start' }}
            />
          ) : null}
        </View>
      </StaggerRow>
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
  // Another filter keeps the rows on screen until the new ones are in, so the list doesn't blink back to its skeleton.
  const rows = useKept(useQuery(api.admin.auditLog, { organizerId, actorId: actor?.id, target: item }));
  // Actors to pick from: whoever shows up in the rows on screen, plus the one already picked.
  const actors = new Map<string, string>(actor ? [[actor.id, actor.name]] : []);
  for (const row of rows ?? []) actors.set(row.actorId, row.actorName ?? t('manage.admin.unknown'));
  const filtered = !!(organizerId || actor || item);
  // Up to 100 rows come back: the first ones are mounted, the rest on demand.
  const { shown, rest, more } = useShown(rows ?? []);

  return (
    <AdminScreen title={t('manage.admin.nav.log')} section="log">
      <Actions>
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
      </Actions>
      {!rows ? (
        <ListSkeleton thumb={false} />
      ) : (
        // Rows ↔ "nothing found": a cross-fade, not a jump.
        <Swap id={rows.length === 0 ? 'empty' : 'rows'}>
          {rows.length === 0 ? (
            <Message
              icon="history"
              title={t(filtered ? 'manage.admin.noResults' : 'manage.admin.logEmpty')}
              body={t(filtered ? 'manage.admin.noResultsFiltered' : 'manage.admin.logEmptyBody')}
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
              {logRows(shown, (path) => router.push(path as Href))}
              {/* Only while rows wait: an empty child would still get the section's hairline. */}
              {rest > 0 ? <MoreRow key="more" rest={rest} onPress={more} /> : null}
            </Section>
          )}
        </Swap>
      )}
    </AdminScreen>
  );
}
