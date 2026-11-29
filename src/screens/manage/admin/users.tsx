import { useMutation, useQuery } from 'convex/react';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { Button } from '@/components/button';
import { Section } from '@/components/form';
import { Swap } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { useKept } from '@/hooks/use-kept';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { formatDate } from '@/utils/format';

import { ExpandRow, Tray } from '../page';
import { ReasonSheet, useRowAction } from './actions';
import { AdminScreen, ListSkeleton, SearchField, StaggerRow, ThumbIcon } from './panes';

const BAN_REASONS = (['spam', 'fakeVotes', 'dealAbuse', 'harassment'] as const).map((k) => t(`manage.admin.banReasons.${k}`));

/**
 * /manage/admin/users: find an account, see its venues, give or take the admin flag, ban or delete it. A tap on a row
 * opens its actions. `?q=` starts the search, `?user=<id>` opens that row (search everywhere links here with both).
 */
export function AdminUsers() {
  const router = useRouter();
  const run = useRowAction();
  const { q, user } = useLocalSearchParams<{ q?: string; user?: string }>();
  const [search, setSearch] = useState(q ?? '');
  const [openId, setOpenId] = useState(user);
  // A new search keeps the rows on screen until the new ones are in, so the list doesn't blink back to its skeleton.
  const users = useKept(useQuery(api.adminContent.users, { search }));
  const setAdmin = useMutation(api.adminContent.setAdmin);
  const deleteUser = useMutation(api.adminContent.deleteUser);
  const banUser = useMutation(api.adminContent.banUser);
  const unbanUser = useMutation(api.adminContent.unbanUser);
  const [banning, setBanning] = useState<{ _id: Id<'users'>; name: string; full: boolean }>();

  return (
    <AdminScreen title={t('manage.admin.nav.users')} section="users">
      <SearchField label={t('manage.admin.search.users')} onSearch={setSearch} initial={q} />
      {!users ? (
        <ListSkeleton />
      ) : (
        // Rows ↔ "nothing found": a cross-fade, not a jump.
        <Swap id={users.length === 0 ? 'empty' : 'rows'}>
          {users.length === 0 ? (
            <Message icon="person" title={t('manage.admin.noResults')} body={t('manage.admin.noUsers')} />
          ) : (
            <Section footer={t(users.length >= 50 ? 'manage.admin.usersCapped' : 'manage.admin.rows', { count: users.length })}>
              {users.map((u, i) => {
                const name: string = u.name ?? t('manage.admin.noName');
                const open = u._id === openId;
                return (
                  <StaggerRow key={u._id} index={i}>
                    <ExpandRow
                      leading={<ThumbIcon icon={u.isAdmin ? 'admin' : 'person'} />}
                      title={name}
                      subtitle={[
                        u.email ?? t('manage.admin.noEmail'),
                        ...u.memberships.map((m) => `${t(`manage.team.role.${m.role}`, { defaultValue: m.role })} · ${m.organizerName ?? t('manage.admin.unknown')}`),
                        t('manage.admin.since', { date: formatDate(u._creationTime) }),
                        ...(u.bannedAt ? [t('manage.admin.bannedSince', { date: formatDate(u.bannedAt) })] : []),
                      ].join('\n')}
                      badge={
                        u.isAdmin
                          ? { label: t('manage.shell.admin'), tone: 'default' }
                          : u.bannedAt
                            ? { label: t(u.banFull ? 'manage.admin.bannedFull' : 'manage.admin.banned'), tone: 'muted' }
                            : undefined
                      }
                      open={open}
                      onToggle={() => setOpenId(open ? undefined : u._id)}
                    />
                    {open ? (
                      <Tray>
                        {/* A banned account: lifting the ban is what an admin came for. */}
                        {u.bannedAt ? (
                          <Button
                            variant="tonal"
                            icon="person"
                            label={t('manage.admin.unban')}
                            onPress={() =>
                              confirm({
                                title: t('manage.admin.unbanConfirm', { name }),
                                body: t('manage.admin.unbanBody'),
                                action: t('manage.admin.unban'),
                                destructive: false,
                                onConfirm: () => run(() => unbanUser({ userId: u._id }), t('manage.admin.unbannedDone')),
                              })
                            }
                          />
                        ) : null}
                        {u.memberships.map((m) => (
                          <Button
                            key={m.organizerId}
                            variant="tonal"
                            icon="store"
                            label={m.organizerName ?? t('manage.admin.venue')}
                            onPress={() => router.push(`/manage/admin/organizer/${m.organizerId}` as Href)}
                          />
                        ))}
                        <Button
                          variant="tonal"
                          icon="admin"
                          label={t(u.isAdmin ? 'manage.admin.removeAdmin' : 'manage.admin.makeAdmin')}
                          onPress={() =>
                            confirm({
                              title: t(u.isAdmin ? 'manage.admin.removeAdminConfirm' : 'manage.admin.makeAdminConfirm', { name }),
                              body: u.isAdmin ? undefined : t('manage.admin.makeAdminBody'),
                              action: t(u.isAdmin ? 'manage.admin.removeAdmin' : 'manage.admin.makeAdmin'),
                              // Giving the flag is not destructive, taking it is.
                              destructive: u.isAdmin,
                              onConfirm: () => run(() => setAdmin({ userId: u._id, isAdmin: !u.isAdmin }), t('manage.admin.saved')),
                            })
                          }
                        />
                        {u.isAdmin || u.banFull ? null : (
                          <>
                            {u.bannedAt ? null : (
                              <Button variant="plain" tone="destructive" icon="shield" label={t('manage.admin.ban')} onPress={() => setBanning({ _id: u._id, name, full: false })} />
                            )}
                            <Button variant="plain" tone="destructive" icon="shield" label={t('manage.admin.banFull')} onPress={() => setBanning({ _id: u._id, name, full: true })} />
                          </>
                        )}
                        <Button
                          variant="plain"
                          tone="destructive"
                          icon="trash"
                          label={t('manage.admin.deleteUser')}
                          onPress={() =>
                            confirm({
                              title: t('manage.admin.deleteUserConfirm', { name }),
                              body: t('manage.admin.deleteUserBody'),
                              action: t('manage.admin.deleteUser'),
                              onConfirm: () => run(() => deleteUser({ userId: u._id }), t('manage.admin.userDeleted')),
                            })
                          }
                        />
                      </Tray>
                    ) : null}
                  </StaggerRow>
                );
              })}
            </Section>
          )}
        </Swap>
      )}
      {banning ? (
        <ReasonSheet
          title={t(banning.full ? 'manage.admin.banFullTitle' : 'manage.admin.banTitle', { name: banning.name })}
          presets={BAN_REASONS}
          action={t(banning.full ? 'manage.admin.banFull' : 'manage.admin.ban')}
          hint={t(banning.full ? 'manage.admin.banFullHint' : 'manage.admin.banHint')}
          onClose={() => setBanning(undefined)}
          onSubmit={(reason) => {
            setBanning(undefined);
            run(() => banUser({ userId: banning._id, reason: reason ?? '', full: banning.full }), t('manage.admin.bannedDone'));
          }}
        />
      ) : null}
    </AdminScreen>
  );
}
