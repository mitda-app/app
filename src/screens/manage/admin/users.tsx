import { useMutation, useQuery } from 'convex/react';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { Button } from '@/components/button';
import { Swap } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { useKept } from '@/hooks/use-kept';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { formatDate } from '@/utils/format';

import { Actions } from '../page';
import { Fact, Facts, Tile } from '../tile';
import { ReasonSheet, useRowAction } from './actions';
import { AdminScreen, ListSkeleton, SearchField, StaggerRow, ThumbIcon } from './panes';

const BAN_REASONS = (['spam', 'fakeVotes', 'dealAbuse', 'harassment'] as const).map((k) => t(`manage.admin.banReasons.${k}`));

/** Why an account is banned: the reason the admin gave, from the account's own history ("full: Spam" → "Spam"). */
function BanReason({ userId }: { userId: Id<'users'> }) {
  const rows = useQuery(api.admin.auditLog, { target: userId, limit: 20 });
  const ban = rows?.find((row) => row.action === 'admin.user.ban');
  const reason = ban?.detail?.replace(/^(full|account):\s*/, '');
  // While it loads the cell is not there: a banned account is rare, and a placeholder would only flash.
  if (!rows) return null;
  return <Fact wide label={t('manage.more.users.reason')} value={reason || t('manage.more.users.noReason')} state={reason ? 'ok' : 'missing'} />;
}

/**
 * /manage/admin/users ("Leute"): find an account and see what it is (admin, member of which venue, banned since when
 * and why), with what an admin does to it on the tile: give or take the admin flag, ban, unban, delete. `?q=` starts
 * the search, `?user=<id>` puts that account first (search everywhere links here with both).
 */
export function AdminUsers() {
  const router = useRouter();
  const run = useRowAction();
  const { q, user } = useLocalSearchParams<{ q?: string; user?: string }>();
  const [search, setSearch] = useState(q ?? '');
  // A new search keeps the tiles on screen until the new ones are in, so the list doesn't blink back to its skeleton.
  const found = useKept(useQuery(api.adminContent.users, { search }));
  const users = found && user ? [...found].sort((a, b) => Number(b._id === user) - Number(a._id === user)) : found;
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
        // Tiles ↔ "nothing found": a cross-fade, not a jump.
        <Swap id={users.length === 0 ? 'empty' : 'rows'}>
          {users.length === 0 ? (
            <Message icon="person" title={t('manage.admin.noResults')} body={t('manage.admin.noUsers')} />
          ) : (
            <View style={{ gap: space.md }}>
              {users.map((u, i) => {
                const name: string = u.name ?? t('manage.admin.noName');
                return (
                  <StaggerRow key={u._id} index={i}>
                    <Tile
                      // The mark and the badge say what the account is before anything is read.
                      leading={<ThumbIcon icon={u.bannedAt ? 'shield' : u.isAdmin ? 'admin' : 'person'} />}
                      title={name}
                      subtitle={u.email ?? t('manage.admin.noEmail')}
                      kind={u.bannedAt ? t(u.banFull ? 'manage.admin.bannedFull' : 'manage.admin.banned') : u.isAdmin ? t('manage.shell.admin') : undefined}>
                      <Facts>
                        <Fact label={t('manage.more.users.since')} value={formatDate(u._creationTime)} />
                        {u.memberships.map((m) => (
                          <Fact
                            key={m.organizerId}
                            label={t(`manage.team.role.${m.role}`, { defaultValue: m.role })}
                            value={m.organizerName ?? t('manage.admin.unknown')}
                            onPress={() => router.push(`/manage/admin/organizer/${m.organizerId}` as Href)}
                          />
                        ))}
                        {u.bannedAt ? (
                          <>
                            <Fact label={t('manage.more.users.bannedSince')} value={formatDate(u.bannedAt)} />
                            <BanReason userId={u._id} />
                          </>
                        ) : null}
                      </Facts>
                      <Actions>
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
                      </Actions>
                    </Tile>
                  </StaggerRow>
                );
              })}
              <ThemedText variant="caption" tone="secondaryLabel">
                {t(users.length >= 50 ? 'manage.admin.usersCapped' : 'manage.admin.rows', { count: users.length })}
              </ThemedText>
            </View>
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
