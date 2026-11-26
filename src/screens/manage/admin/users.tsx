import { useMutation, useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { Section } from '@/components/form';
import { Message } from '@/components/screen-state';
import { StaggerIn } from '@/components/stagger-in';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { formatDate } from '@/utils/format';

import { ExpandRow, Tray } from '../page';
import { useRowAction } from './actions';
import { AdminScreen, ListSkeleton, SearchField, ThumbIcon } from './panes';

/** /manage/admin/users: find an account, see its venues, give or take the admin flag, delete it. A tap on a row opens its actions. */
export function AdminUsers() {
  const router = useRouter();
  const run = useRowAction();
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
          {users.map((u, i) => {
            const name: string = u.name ?? t('manage.admin.noName');
            const open = u._id === openId;
            return (
              <StaggerIn key={u._id} index={i}>
                <ExpandRow
                  leading={<ThumbIcon icon={u.isAdmin ? 'admin' : 'person'} />}
                  title={name}
                  subtitle={[
                    u.email ?? t('manage.admin.noEmail'),
                    ...u.memberships.map((m) => `${t(`manage.team.role.${m.role}`, { defaultValue: m.role })} · ${m.organizerName ?? t('manage.admin.unknown')}`),
                    t('manage.admin.since', { date: formatDate(u._creationTime) }),
                  ].join('\n')}
                  badge={u.isAdmin ? { label: t('manage.shell.admin'), tone: 'default' } : undefined}
                  open={open}
                  onToggle={() => setOpenId(open ? undefined : u._id)}
                />
                {open ? (
                  <Tray>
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
              </StaggerIn>
            );
          })}
        </Section>
      )}
    </AdminScreen>
  );
}
