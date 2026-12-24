import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { Button } from '@/components/button';
import { AvatarStack } from '@/components/avatar-stack';
import { useKept } from '@/hooks/use-kept';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { formatDate } from '@/utils/format';

import { Actions, NotFound } from '../page';
import { Fact, Facts, Tile } from '../tile';
import { ReasonSheet, useRowAction } from './actions';
import { cols, ItemList } from './list';
import { AdminScreen, dots, ListSkeleton, ThumbIcon, useSelection } from './panes';

type User = FunctionReturnType<typeof api.adminContent.users>[number];

const BAN_REASONS = (['spam', 'fakeVotes', 'dealAbuse', 'harassment'] as const).map((k) => t(`manage.admin.banReasons.${k}`));

const nameOf = (u: User): string => u.name ?? t('manage.admin.noName');
/** What the account is, said by the mark and the badge before anything is read. */
const iconOf = (u: User) => (u.bannedAt ? 'shield' : u.isAdmin ? 'admin' : 'person');
const kindOf = (u: User): string | undefined => (u.bannedAt ? t(u.banFull ? 'manage.admin.bannedFull' : 'manage.admin.banned') : u.isAdmin ? t('manage.shell.admin') : undefined);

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
 * One account, opened: what it is (member of which venue, banned since when and why) and what an admin does to it:
 * give or take the admin flag, ban, unban, delete. The pane beside the list on the desk, a pushed page on the phone;
 * the list itself only has rows, so the history of a ban is asked for the one account that is open.
 */
function Person({ u, done }: { u: User; done: (clear?: boolean) => void }) {
  const router = useRouter();
  const run = useRowAction();
  const setAdmin = useMutation(api.adminContent.setAdmin);
  const deleteUser = useMutation(api.adminContent.deleteUser);
  const banUser = useMutation(api.adminContent.banUser);
  const unbanUser = useMutation(api.adminContent.unbanUser);
  // undefined: no sheet; otherwise whether the devices are blocked too.
  const [banning, setBanning] = useState<boolean>();
  const name = nameOf(u);
  return (
    <>
      <Tile leading={<ThumbIcon icon={iconOf(u)} />} title={name} subtitle={u.email ?? t('manage.admin.noEmail')} kind={kindOf(u)}>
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
              {u.bannedAt ? null : <Button variant="plain" tone="destructive" icon="shield" label={t('manage.admin.ban')} onPress={() => setBanning(false)} />}
              <Button variant="plain" tone="destructive" icon="shield" label={t('manage.admin.banFull')} onPress={() => setBanning(true)} />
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
                onConfirm: async () => {
                  if (await run(() => deleteUser({ userId: u._id }), t('manage.admin.userDeleted'))) done(true);
                },
              })
            }
          />
        </Actions>
      </Tile>
      {banning === undefined ? null : (
        <ReasonSheet
          title={t(banning ? 'manage.admin.banFullTitle' : 'manage.admin.banTitle', { name })}
          presets={BAN_REASONS}
          action={t(banning ? 'manage.admin.banFull' : 'manage.admin.ban')}
          hint={t(banning ? 'manage.admin.banFullHint' : 'manage.admin.banHint')}
          onClose={() => setBanning(undefined)}
          onSubmit={(reason) => {
            setBanning(undefined);
            run(() => banUser({ userId: u._id, reason: reason ?? '', full: banning }), t('manage.admin.bannedDone'));
          }}
        />
      )}
    </>
  );
}

/**
 * /manage/admin/users ("Leute"): find an account. The list is rows to scan (name, email and venues, a badge for admin
 * or banned); a row opens the account (`Person`): beside the list on the desk, as its own page (`?id=`) on the phone.
 * `?q=` starts the search, `?user=<id>` puts that account first and, on the desk, opens it (search everywhere and the
 * log link here with it).
 */
export function AdminUsers() {
  const { q, user, id } = useLocalSearchParams<{ q?: string; user?: string; id?: string }>();
  const [search, setSearch] = useState(q ?? '');
  // A new search keeps the rows on screen until the new ones are in, so the list doesn't blink back to its skeleton.
  const found = useKept(useQuery(api.adminContent.users, { search }));
  const users = found && user ? [...found].sort((a, b) => Number(b._id === user) - Number(a._id === user)) : found;
  // shortcut: an account is read from the search's own rows (the address carries the search), there is no query for one account; add one when a link must open an account the search does not show.
  const { wide, selected, open, done } = useSelection(user, (next) => `/manage/admin/users?id=${next}&q=${encodeURIComponent(search)}`);
  const title = t('manage.admin.nav.users');

  // The phone's page of one account.
  if (!wide && id) {
    const u = found?.find((x) => x._id === id);
    return (
      <AdminScreen title={t('manage.more.users.one')} section="users">
        {!found ? <ListSkeleton rows={3} /> : u ? <Person u={u} done={done} /> : <NotFound back={title} onBack={() => done(true)} />}
      </AdminScreen>
    );
  }

  // An account the search no longer shows (deleted, another search) leaves the pane empty.
  const picked = selected ? found?.find((x) => x._id === selected) : undefined;
  return (
    <AdminScreen title={title} section="users" detail={picked ? <Person key={picked._id} u={picked} done={done} /> : null}>
      {!users ? (
        <ListSkeleton />
      ) : (
        <ItemList
          columns={cols(['name', 3], ['mail', 4], ['venue', 3], ['joined', 2])}
          search={t('manage.admin.search.users')}
          onSearch={setSearch}
          initial={q}
          filters={[
            { tag: 'banned', label: t('manage.admin.banned') },
            { tag: 'venue', label: t('manage.more.users.withPlace') },
            { tag: 'admin', label: t('manage.shell.admin') },
          ]}
          selected={selected}
          footer={t(users.length >= 50 ? 'manage.admin.usersCapped' : 'manage.admin.rows', { count: users.length })}
          items={users.map((u) => {
            const kind = kindOf(u);
            const venues = u.memberships.map((m) => m.organizerName).filter(Boolean).join(', ');
            return {
              key: u._id,
              // A banned account loses its face: the red shield is what to see.
              lead: (small) => (u.bannedAt ? <ThumbIcon icon="shield" light="act" small={small} /> : <AvatarStack names={[nameOf(u)]} size={small ? 'md' : 'lg'} />),
              title: nameOf(u),
              line: wide && !selected ? (u.email ?? t('manage.admin.noEmail')) : dots(u.email ?? t('manage.admin.noEmail'), venues),
              cells: [venues, formatDate(u._creationTime)],
              sort: [undefined, undefined, venues, u._creationTime],
              badge: kind ? { label: kind, tone: u.bannedAt ? 'alert' : 'muted' } : null,
              tags: [u.bannedAt ? 'banned' : '', u.memberships.length ? 'venue' : '', u.isAdmin ? 'admin' : ''],
              onPress: () => open(u._id),
            };
          })}
        />
      )}
    </AdminScreen>
  );
}
