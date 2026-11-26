import { useMutation, useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { Section } from '@/components/form';
import { Icon } from '@/components/icon';
import { Message } from '@/components/screen-state';
import { colors, space } from '@/constants/theme';
import { t } from '@/i18n';
import { formatDate } from '@/utils/format';

import { confirm, useRun } from './actions';
import { AdminScreen, ItemRow, ListSkeleton, SearchField, ThumbIcon } from './panes';

/** /manage/admin/users: find an account, see its venues, give or take the admin flag, delete it. A tap on a row opens its actions. */
export function AdminUsers() {
  const router = useRouter();
  const run = useRun();
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string>();
  const users = useQuery(api.adminContent.users, { search });
  const setAdmin = useMutation(api.adminContent.setAdmin);
  const deleteUser = useMutation(api.adminContent.deleteUser);

  return (
    <AdminScreen title={t('manage.admin.nav.users')} section="users">
      <SearchField label={t('manage.admin.search.users')} onSearch={setSearch} />
      {!users ? (
        <ListSkeleton />
      ) : users.length === 0 ? (
        <Message icon="person" title={t('manage.admin.noResults')} body={t('manage.admin.noUsers')} />
      ) : (
        <Section footer={t(users.length >= 50 ? 'manage.admin.usersCapped' : 'manage.admin.rows', { count: users.length })}>
          {users.map((u) => {
            const name: string = u.name ?? t('manage.admin.noName');
            const open = u._id === openId;
            return (
              <View key={u._id}>
                <ItemRow
                  thumb={<ThumbIcon icon={u.isAdmin ? 'admin' : 'person'} />}
                  title={name}
                  subtitle={[
                    u.email ?? t('manage.admin.noEmail'),
                    ...u.memberships.map((m) => `${t(`manage.team.role.${m.role}`, { defaultValue: m.role })} · ${m.organizerName ?? t('manage.admin.unknown')}`),
                    t('manage.admin.since', { date: formatDate(u._creationTime) }),
                  ].join('\n')}
                  badges={[u.isAdmin && { label: t('manage.shell.admin'), tone: 'default' }]}
                  selected={open}
                  onPress={() => setOpenId(open ? undefined : u._id)}
                  trailing={<Icon name="chevronDown" size="inline" color={colors.tertiaryLabel} />}
                />
                {open ? (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, padding: space.lg, paddingTop: space.xs, backgroundColor: colors.fill }}>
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
                        confirm(
                          t(u.isAdmin ? 'manage.admin.removeAdminConfirm' : 'manage.admin.makeAdminConfirm', { name }),
                          t(u.isAdmin ? 'manage.admin.removeAdmin' : 'manage.admin.makeAdmin'),
                          () => run(() => setAdmin({ userId: u._id, isAdmin: !u.isAdmin }), t('manage.admin.saved')),
                          u.isAdmin ? undefined : t('manage.admin.makeAdminBody'),
                        )
                      }
                    />
                    <Button
                      variant="tonal"
                      tone="destructive"
                      icon="trash"
                      label={t('manage.admin.deleteUser')}
                      onPress={() =>
                        confirm(
                          t('manage.admin.deleteUserConfirm', { name }),
                          t('manage.admin.deleteUser'),
                          () => run(() => deleteUser({ userId: u._id }), t('manage.admin.userDeleted')),
                          t('manage.admin.deleteUserBody'),
                        )
                      }
                    />
                  </View>
                ) : null}
              </View>
            );
          })}
        </Section>
      )}
    </AdminScreen>
  );
}
