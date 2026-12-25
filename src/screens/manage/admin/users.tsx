import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { Button } from '@/components/button';
import { AvatarStack } from '@/components/avatar-stack';
import { useKept } from '@/hooks/use-kept';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { formatDate } from '@/utils/format';

import { Actions, DangerButton, NotFound } from '../page';
import { Fact, Facts, NoteBox } from '../tile';
import { ReasonSheet, useRowAction } from './actions';
import { ItemList } from './list';
import { AdminScreen, ListOrDetail, ListSkeleton, PaneHead, ThumbIcon, useSelection, type PaneProps } from './panes';
import { waysText } from './venues/team';

type User = FunctionReturnType<typeof api.adminContent.users>[number];
type Opened = NonNullable<FunctionReturnType<typeof api.adminContent.user>>;

const BAN_REASONS = (['spam', 'fakeVotes', 'dealAbuse', 'harassment'] as const).map((k) => t(`manage.admin.banReasons.${k}`));

const nameOf = (u: User): string => u.name ?? t('manage.admin.noName');
/** The face; a banned account loses it to the red shield. */
const Face = ({ u, small }: { u: User; small?: boolean }) => (u.bannedAt ? <ThumbIcon icon="shield" light="act" small={small} /> : <AvatarStack names={[nameOf(u)]} size={small ? 'md' : 'lg'} />);
const kindOf = (u: User): string | undefined => (u.bannedAt ? t(u.banFull ? 'manage.admin.bannedFull' : 'manage.admin.banned') : u.isAdmin ? t('manage.shell.admin') : undefined);

/** Why an account is banned: the reason the admin gave, from the account's own history ("full: Spam" → "Spam"). */
function BanReason({ userId }: { userId: Id<'users'> }) {
  const rows = useQuery(api.admin.auditLog, { target: userId, limit: 20 });
  const ban = rows?.find((row) => row.action === 'admin.user.ban');
  const reason = ban?.detail?.replace(/^(full|account):\s*/, '');
  // While it loads it is not there: a banned account is rare, and a placeholder would only flash.
  if (!rows) return null;
  return <NoteBox light="act" icon="shield" text={reason || t('manage.more.users.noReason')} />;
}

/**
 * One account, opened: what it is (member of which venue, banned since when and why) and what an admin does to it:
 * give or take the admin flag, ban, unban, delete. The pane beside the list on the desk, a pushed page on the phone;
 * the list itself only has rows, so the history of a ban is asked for the one account that is open.
 */
function Person({ u, done }: { u: Opened; done: (clear?: boolean) => void }) {
  const run = useRowAction();
  const setAdmin = useMutation(api.adminContent.setAdmin);
  const deleteUser = useMutation(api.adminContent.deleteUser);
  const banUser = useMutation(api.adminContent.banUser);
  const unbanUser = useMutation(api.adminContent.unbanUser);
  const help = useMutation(api.adminContent.mailSignInHelp);
  const signOut = useMutation(api.adminContent.signOutUser);
  // undefined: no sheet; otherwise whether the devices are blocked too.
  const [banning, setBanning] = useState<boolean>();
  const name = nameOf(u);
  return (
    <>
      <PaneHead leading={<Face u={u} />} title={name} line={u.email ?? t('manage.admin.noEmail')} badge={kindOf(u) ? { label: kindOf(u)!, tone: u.bannedAt ? 'alert' : 'muted' } : null} />
        {u.bannedAt ? <BanReason userId={u._id} /> : null}
        <Facts>
          <Fact label={t('manage.more.users.since')} value={formatDate(u._creationTime)} />
          <Fact wide label={t('manage.venues.members.ways')} value={waysText(u.ways)} />
          {u.bannedAt ? <Fact label={t('manage.more.users.bannedSince')} value={formatDate(u.bannedAt)} /> : null}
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
          {u.ways.some((w) => w.email || w.hidden) ? <Button variant="tonal" icon="mail" label={t('manage.venues.members.help')} onPress={() => run(() => help({ userId: u._id }), t('manage.venues.members.helped', { name }))} /> : null}
          <Button
            variant="tonal"
            icon="signOut"
            label={t('manage.venues.members.signOut')}
            onPress={() =>
              confirm({
                title: t('manage.venues.members.signOutTitle', { name }),
                body: t('manage.venues.members.signOutBody'),
                action: t('manage.venues.members.signOut'),
                destructive: false,
                onConfirm: () => run(() => signOut({ userId: u._id }), t('manage.venues.members.signedOut', { name })),
              })
            }
          />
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
        </Actions>
          <DangerButton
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

const path = (id: string) => `/manage/admin/users?user=${id}`;

/** One account by its id, wherever it was opened from. */
export function PersonPane({ id, done }: PaneProps) {
  const u = useQuery(api.adminContent.user, { userId: id });
  if (u === undefined) return <ListSkeleton rows={3} />;
  return u ? <Person key={u._id} u={u} done={done} /> : <NotFound back={t('manage.admin.nav.users')} onBack={() => done(true)} />;
}

function List({ initial }: { initial?: string }) {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const [search, setSearch] = useState(q ?? '');
  // A new search keeps the rows on screen until the new ones are in, so the list doesn't blink back to its skeleton.
  const users = useKept(useQuery(api.adminContent.users, { search }));
  const { selected, open, swap, done } = useSelection(initial, path);
  return (
    <AdminScreen title={t('manage.admin.nav.users')} section="users" thing={selected ? { kind: 'user', id: selected } : undefined} detail={selected ? <PersonPane key={selected} id={selected} swap={swap} done={done} /> : null}>
      {!users ? (
        <ListSkeleton />
      ) : (
        <ItemList
          search={t('manage.admin.search.users')}
          onSearch={setSearch}
          initial={q}
          filters={[
            { tag: 'banned', label: t('manage.admin.banned') },
            { tag: 'venue', label: t('manage.more.users.withPlace') },
            { tag: 'admin', label: t('manage.shell.admin') },
          ]}
          names={{ line: t('manage.frame.col.mail'), when: t('manage.frame.col.joined') }}
          selected={selected}
          footer={users.length >= 50 ? t('manage.admin.usersCapped', { count: users.length }) : undefined}
          items={users.map((u) => {
            const kind = kindOf(u);
            return {
              key: u._id,
              lead: (small) => <Face u={u} small={small} />,
              title: nameOf(u),
              line: u.email ?? t('manage.admin.noEmail'),
              with: u.memberships.map((m) => ({ kind: 'venue' as const, id: m.organizerId, title: m.organizerName ?? t<string>('manage.admin.unknown') })),
              when: formatDate(u._creationTime),
              at: u._creationTime,
              // A ban is a state, not a task: nobody waits for us, so it stands under the word and the red shield alone.
              badge: kind ? { label: kind, tone: 'muted' } : null,
              tags: [u.bannedAt ? 'banned' : '', u.memberships.length ? 'venue' : '', u.isAdmin ? 'admin' : ''],
              onPress: () => open(u._id),
            };
          })}
        />
      )}
    </AdminScreen>
  );
}

/** /manage/admin/users ("Leute", + `?user=<id>`): find an account; `?q=` starts the search. */
export function AdminUsers() {
  const { user } = useLocalSearchParams<{ user?: string }>();
  return <ListOrDetail selected={user} path={path} section="users" kind="user" title={t('manage.more.users.one')} pane={PersonPane} list={<List initial={user} />} />;
}
