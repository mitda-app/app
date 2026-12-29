// The team of a Place-Konto as an admin helps it (docs/tech/ADMIN.md "Helping a team in"): who is on it and how each one
// signs in, and what to do when somebody can't. There are no passwords, so there is nothing to reset: we say which way
// in was theirs, or hand their seat to whatever account they can open.
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useState, type ReactNode } from 'react';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { ROLES, type Role } from '@convex/lib/roles';
import { Button } from '@/components/button';
import { Field, ListRow, Section } from '@/components/form';
import { RouteSheet } from '@/components/route-sheet';
import { Message } from '@/components/screen-state';
import { Segmented } from '@/components/segmented';
import { Sheet } from '@/components/sheet';
import { SkeletonRow } from '@/components/skeleton';
import { useKept } from '@/hooks/use-kept';
import { useRowAction } from '@/hooks/use-row-action';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { formatDate } from '@/utils/format';

import { InviteReady } from '../../team-sheets';
import { dots } from '../panes';

type Venue = NonNullable<FunctionReturnType<typeof api.adminContent.venue>>;
type Member = Venue['members'][number];
type Invite = Venue['invites'][number];

const m = (key: string, options?: Record<string, unknown>) => t(`manage.venues.members.${key}`, options);
const ROLE_OPTIONS = ROLES.map((value) => ({ value, label: t(`manage.team.role.${value}`) }));
const nameOf = (x: { name: string | null }): string => x.name ?? t('manage.team.noName');

/** "Google · lena@gmail.com, Mail · lena@bar.de": what to tell someone who asks how they get in. */
export const waysText = (ways: Member['ways']) => ways.map((w) => dots(m(`way.${w.method}`), w.email ?? (w.hidden ? m('hiddenMail') : undefined))).join(', ') || m('noWay');

/** An address, then the invite as a mail or as a link. `member`: the one whose seat it hands over, with their role. */
function InviteStep({ v, member, above, onBack, onClose }: { v: Venue; member?: Member; above?: (role: Role, setRole: (role: Role) => void) => ReactNode; onBack?: () => void; onClose: () => void }) {
  const invite = useMutation(api.team.adminInvite);
  const { busy, error, run } = useRun();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>(member?.role ?? 'owner');
  const [token, setToken] = useState<string>();
  const call = (to?: string) => invite({ organizerId: v._id, role, email: to, replaces: member?.membershipId });
  if (token) return <InviteReady token={token} />;
  return (
    <Sheet
      grows
      title={member ? m('moveTitle', { name: nameOf(member) }) : m('addTitle')}
      body={m(member ? 'moveBody' : 'addBody')}
      footnote={member ? m('moveNote') : undefined}
      status={{ text: error, error: true }}
      onBack={onBack}
      actions={
        <>
          <Button
            icon="mail"
            label={m('sendMail')}
            busy={busy}
            disabled={!email.includes('@')}
            onPress={async () => {
              if (await run(() => call(email), m('mailed', { email: email.trim() }))) onClose();
            }}
          />
          <Button variant="plain" icon="link" label={m('onlyLink')} disabled={busy} onPress={() => run(async () => setToken((await call()).token))} />
        </>
      }>
      {above?.(role, setRole)}
      <Section>
        <Field label={m('mailLabel')} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" maxLength={254} />
      </Section>
    </Sheet>
  );
}

/** One member: the role, and the ways back in. A question before what ends something is a step of the same sheet. */
function MemberSheet({ v, member, onClose }: { v: Venue; member: Member; onClose: () => void }) {
  const act = useRowAction();
  const setRole = useMutation(api.team.setRole);
  const remove = useMutation(api.team.removeMember);
  const help = useMutation(api.adminContent.mailSignInHelp);
  const signOut = useMutation(api.adminContent.signOutUser);
  const [step, setStep] = useState<'member' | 'move' | 'signOut' | 'remove'>('member');
  const back = () => setStep('member');
  const name = nameOf(member);
  const ids = { organizerId: v._id, membershipId: member.membershipId };
  const finish = (call: () => Promise<unknown>, done: string) => {
    onClose();
    void act(call, done);
  };
  if (step === 'move') return <InviteStep v={v} member={member} onBack={back} onClose={onClose} />;
  if (step === 'signOut') {
    return <Sheet title={m('signOutTitle', { name })} body={m('signOutBody')} onBack={back} actions={<Button label={m('signOut')} onPress={() => finish(() => signOut({ userId: member.userId }), m('signedOut', { name }))} />} />;
  }
  if (step === 'remove') {
    return (
      <Sheet
        title={t('manage.team.removeConfirm', { name })}
        onBack={back}
        actions={<Button variant="tonal" tone="destructive" label={t('common.remove')} onPress={() => finish(() => remove(ids), t('manage.team.removed', { name }))} />}
      />
    );
  }
  return (
    <Sheet title={name} body={waysText(member.ways)} actions={<Button variant="plain" tone="destructive" icon="trash" label={t('common.remove')} onPress={() => setStep('remove')} />}>
      <Segmented options={ROLE_OPTIONS} value={member.role} onChange={(role) => act(() => setRole({ ...ids, role }), t('manage.team.roleChanged'))} />
      <Section title={m('cantGetIn')}>
        {member.ways.some((w) => w.email || w.hidden) ? (
          <ListRow icon="mail" title={m('help')} subtitle={m('helpHint')} accessory={null} onPress={() => finish(() => help({ userId: member.userId }), m('helped', { name }))} />
        ) : null}
        <ListRow icon="repeat" title={m('move')} subtitle={m('moveHint')} onPress={() => setStep('move')} />
        <ListRow icon="signOut" title={m('signOut')} subtitle={m('signOutHint')} onPress={() => setStep('signOut')} />
      </Section>
    </Sheet>
  );
}

/** An account we already have, put on the team at once: find it, then the role. */
function KnownStep({ v, onBack, onClose }: { v: Venue; onBack: () => void; onClose: () => void }) {
  const add = useMutation(api.team.adminAdd);
  const { busy, error, run } = useRun();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState<Role>('owner');
  const [picked, setPicked] = useState<{ _id: Id<'users'>; name: string }>();
  const q = search.trim();
  const asked = q.length >= 2;
  const users = useKept(useQuery(api.adminContent.users, asked ? { search: q } : 'skip'), asked);
  const on = new Set(v.members.map((x) => x.userId));
  const hits = asked ? (users ?? []).filter((u) => !on.has(u._id) && !u.bannedAt).slice(0, 5) : [];
  if (picked) {
    return (
      <Sheet
        title={m('sureTitle', { name: picked.name })}
        body={t(`manage.team.roleHint.${role}`)}
        status={{ text: error, error: true }}
        onBack={() => setPicked(undefined)}
        actions={
          <Button
            label={m('addAction')}
            busy={busy}
            onPress={async () => {
              if (await run(() => add({ organizerId: v._id, userId: picked._id, role }), m('added', { name: picked.name }))) onClose();
            }}
          />
        }>
        <Segmented options={ROLE_OPTIONS} value={role} onChange={setRole} />
      </Sheet>
    );
  }
  return (
    <Sheet grows title={m('known')} body={m('searchHint')} onBack={onBack}>
      <Section footer={asked && users && hits.length === 0 ? m('noHit') : undefined}>
        <Field label={t('manage.admin.search.users')} value={search} onChangeText={setSearch} autoCapitalize="none" maxLength={254} />
        {asked && !users ? [0, 1].map((i) => <SkeletonRow key={`wait${i}`} row={i} />) : null}
        {hits.map((u) => (
          <ListRow key={u._id} icon="person" title={nameOf(u)} subtitle={u.email ?? t('manage.admin.noEmail')} onPress={() => setPicked({ _id: u._id, name: nameOf(u) })} />
        ))}
      </Section>
    </Sheet>
  );
}

/** Someone new: by mail or link, or an account we already have. */
function AddSheet({ v, onClose }: { v: Venue; onClose: () => void }) {
  const [known, setKnown] = useState(false);
  if (known) return <KnownStep v={v} onBack={() => setKnown(false)} onClose={onClose} />;
  return (
    <InviteStep
      v={v}
      onClose={onClose}
      above={(role, setRole) => (
        <>
          <Segmented options={ROLE_OPTIONS} value={role} onChange={setRole} />
          <Section>
            <ListRow icon="person" title={m('known')} subtitle={m('knownHint')} onPress={() => setKnown(true)} />
          </Section>
        </>
      )}
    />
  );
}

/** An open invite again: its code and link, or taken back. */
function OpenInvite({ v, invite, onClose }: { v: Venue; invite: Invite; onClose: () => void }) {
  const act = useRowAction();
  const revoke = useMutation(api.team.revokeInvite);
  const [asking, setAsking] = useState(false);
  if (!asking) return <InviteReady token={invite.token} onRevoke={() => setAsking(true)} />;
  const submit = () => {
    onClose();
    void act(() => revoke({ organizerId: v._id, inviteId: invite.id }), t('manage.team.revoked'));
  };
  return (
    <Sheet
      title={t('manage.team.revoke')}
      body={t('manage.team.revokeConfirm')}
      onBack={() => setAsking(false)}
      actions={<Button variant="tonal" tone="destructive" label={t('manage.team.revoke')} onPress={submit} />}
    />
  );
}

/** "Team" on an account's page: a tap on a person or an open invite opens it, the last row adds somebody. */
export function Team({ v }: { v: Venue }) {
  // By id, so the sheet shows the member as stored after each change.
  const [open, setOpen] = useState<string>();
  const close = () => setOpen(undefined);
  const member = v.members.find((x) => x.membershipId === open);
  const invite = v.invites.find((x) => x.id === open);
  return (
    <>
      <Section title={t('manage.venues.teamTitle')}>
        {v.members.length === 0 ? <Message icon="group" title={t('manage.admin.noMembers')} body={m('nobodyHint')} /> : null}
        {v.members.map((x) => (
          <ListRow key={x.membershipId} icon="person" title={nameOf(x)} subtitle={dots(t(`manage.team.role.${x.role}`), waysText(x.ways))} onPress={() => setOpen(x.membershipId)} />
        ))}
        {v.invites.map((x) => (
          <ListRow
            key={x.id}
            icon="link"
            title={x.replaces === null ? m('invite', { role: t(`manage.team.role.${x.role}`) }) : m('moving', { name: x.replaces || t('manage.team.noName') })}
            subtitle={dots(t('manage.team.openInvites'), t('manage.team.expires', { date: formatDate(x.expiresAt) }))}
            onPress={() => setOpen(x.id)}
          />
        ))}
        <ListRow icon="add" title={m('add')} onPress={() => setOpen('new')} />
      </Section>
      {open === 'new' || member || invite ? (
        <RouteSheet key={open} onClose={close}>
          {member ? <MemberSheet v={v} member={member} onClose={close} /> : invite ? <OpenInvite v={v} invite={invite} onClose={close} /> : <AddSheet v={v} onClose={close} />}
        </RouteSheet>
      ) : null}
    </>
  );
}
