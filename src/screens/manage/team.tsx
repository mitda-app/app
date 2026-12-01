import { useMutation, useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { ROLES, type Role } from '@convex/lib/roles';
import { isLastOwner } from '@convex/lib/team';
import { Button } from '@/components/button';
import { ListRow, Section } from '@/components/form';
import { Appear } from '@/components/motion';
import { Segmented } from '@/components/segmented';
import { Sheet, SheetHost } from '@/components/sheet';
import { StaggerIn } from '@/components/stagger-in';
import { useToast } from '@/components/toast';
import { space } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { useShareLink } from '@/hooks/use-share-link';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { formatDate } from '@/utils/format';
import { haptic } from '@/utils/haptics';

import { useRowAction } from './admin/actions';
import { Actions, DangerButton, ListSkeleton, Page } from './page';

const ROLE_OPTIONS = ROLES.map((value) => ({ value, label: t(`manage.team.role.${value}`) }));

/** Inviting someone: the role on its own sheet. The new link goes to the share sheet and shows under "open invites". */
function InviteSheet({ organizerId, share, onClose }: { organizerId: Id<'organizers'>; share: (token: string) => Promise<unknown>; onClose: () => void }) {
  const createInvite = useMutation(api.team.createInvite);
  const [role, setRole] = useState<Role>('manager');
  const { busy, error, run } = useRun();
  return (
    <SheetHost onClose={onClose}>
      <Sheet
        title={t('manage.team.invite')}
        body={t('manage.team.inviteHint')}
        onClose={onClose}
        status={{ text: error, error: true }}
        // Shared from the open sheet, which closes afterwards: a share sheet can't come up while this one is leaving.
        actions={<Button icon="share" label={t('manage.team.createInvite')} busy={busy} onPress={() => run(() => createInvite({ organizerId, role }), ({ token }) => void share(token).finally(onClose))} />}>
        <Segmented options={ROLE_OPTIONS} value={role} onChange={setRole} />
      </Sheet>
    </SheetHost>
  );
}

/** Members for everyone on the team; roles, removal and invite links for owners, each on its own sheet. */
export function ManageTeam({ org }: { org: string }) {
  const organizerId = org as Id<'organizers'>;
  const router = useRouter();
  const toast = useToast();
  // Fixed per mount so the subscription isn't recreated every render.
  const [now] = useState(() => Date.now());
  // After leaving, the query would throw 'forbidden' into the error page while the screen is still closing.
  const [left, setLeft] = useState(false);
  const team = useQuery(api.team.members, left ? 'skip' : { organizerId, now });
  const setRole = useMutation(api.team.setRole);
  const removeMember = useMutation(api.team.removeMember);
  // Leaving drops the venue from /manage at once; otherwise its single-venue redirect would lead straight back here.
  const leaveTeam = useMutation(api.team.removeMember).withOptimisticUpdate((store) => {
    const mine = store.getQuery(api.manage.myOrganizers, {});
    if (mine) store.setQuery(api.manage.myOrganizers, {}, { ...mine, organizers: mine.organizers.filter((o) => o._id !== org) });
  });
  const revokeInvite = useMutation(api.team.revokeInvite);
  const [open, setOpen] = useState<string>(); // member whose owner actions are on the sheet
  const [inviting, setInviting] = useState(false);
  // The members and invites are rows without a form: their actions answer with a toast. The invite sheet has its own button.
  const act = useRowAction();
  const shareLink = useShareLink();

  if (!team) {
    return (
      <Page title={t('manage.team.title')}>
        <ListSkeleton rows={3} thumb={false} />
      </Page>
    );
  }

  const me = team.members.find((m) => m.isMe);
  const isOwner = team.myRole === 'owner';
  const nameOf = (m: { name?: string | null }) => m.name ?? t<string>('manage.team.noName');
  const opened = isOwner ? team.members.find((m) => m.membershipId === open) : undefined;
  const close = () => setOpen(undefined);
  // Copying fires its own haptic (copyLink).
  const share = (token: string) => shareLink(`/invite/${token}`, t('manage.team.shareText'), t('manage.team.copied'));
  const leave = (membershipId: Id<'memberships'>) => {
    // Checked here as well, because leaving navigates away before the server answers.
    if (isLastOwner(team.members.map((m) => ({ _id: m.membershipId, role: m.role })), membershipId)) {
      haptic.error();
      return toast.show(t('manage.error.lastOwner'));
    }
    confirm({
      title: t('manage.team.leave'),
      body: t('manage.team.leaveConfirm'),
      action: t('manage.team.leave'),
      onConfirm: () => {
        setLeft(true);
        // shortcut: any other failure only rolls the venue back into /manage without a message; show one there if that ever happens in practice.
        leaveTeam({ organizerId, membershipId }).catch(() => {});
        // The venue's home screen underneath must go too: its query is forbidden from now on.
        if (router.canDismiss()) router.dismissAll();
        router.replace('/manage' as Href);
      },
    });
  };

  return (
    <Page title={t('manage.team.title')}>
      <Section title={t('manage.team.members')}>
        {team.members.map((m, i) => (
          <StaggerIn key={m.membershipId} index={i}>
            {/* Owners open a member: the role and "remove" are on the member's sheet, the list stays a list. */}
            <ListRow
              title={nameOf(m)}
              subtitle={t(`manage.team.role.${m.role}`)}
              badge={m.isMe ? { label: t('manage.team.you'), tone: 'muted' } : undefined}
              onPress={isOwner ? () => setOpen(m.membershipId) : undefined}
            />
          </StaggerIn>
        ))}
        {me ? (
          <DangerButton icon="signOut" label={t('manage.team.leave')} onPress={() => leave(me.membershipId)} />
        ) : null}
      </Section>

      {isOwner ? (
        <Section>
          <ListRow icon="add" title={t('manage.team.invite')} subtitle={t('manage.team.inviteHint')} accessory="add" onPress={() => setInviting(true)} />
        </Section>
      ) : null}
      {team.invites.length > 0 ? (
        <Appear>
          <Section title={t('manage.team.openInvites')}>
            {team.invites.map((i) => (
              <View key={i.id}>
                <ListRow title={t(`manage.team.role.${i.role}`)} subtitle={t('manage.team.expires', { date: formatDate(i.expiresAt) })} />
                <Actions style={{ paddingHorizontal: space.sm, paddingBottom: space.sm }}>
                  <Button variant="plain" icon="share" label={t('manage.team.shareAgain')} onPress={() => share(i.token)} />
                  <Button
                    variant="plain"
                    tone="destructive"
                    icon="trash"
                    label={t('manage.team.revoke')}
                    onPress={() =>
                      confirm({
                        title: t('manage.team.revoke'),
                        body: t('manage.team.revokeConfirm'),
                        action: t('manage.team.revoke'),
                        onConfirm: () => act(() => revokeInvite({ organizerId, inviteId: i.id }), t('manage.team.revoked')),
                      })
                    }
                  />
                </Actions>
              </View>
            ))}
          </Section>
        </Appear>
      ) : null}

      <Section title={t('manage.team.roles')}>
        {ROLE_OPTIONS.map((r) => (
          <ListRow key={r.value} title={r.label} subtitle={t(`manage.team.roleHint.${r.value}`)} />
        ))}
      </Section>

      {opened ? (
        <SheetHost onClose={close}>
          <Sheet
            title={nameOf(opened)}
            body={t(`manage.team.roleHint.${opened.role}`)}
            onClose={close}
            actions={
              opened.isMe ? undefined : (
                <Button
                  variant="plain"
                  tone="destructive"
                  icon="trash"
                  label={t('manage.team.remove')}
                  onPress={() => {
                    // The question is a sheet of its own: this one makes room first.
                    close();
                    confirm({
                      title: t('manage.team.remove'),
                      body: t('manage.team.removeConfirm', { name: nameOf(opened) }),
                      action: t('manage.team.remove'),
                      onConfirm: () => act(() => removeMember({ organizerId, membershipId: opened.membershipId }), t('manage.team.removed', { name: nameOf(opened) })),
                    });
                  }}
                />
              )
            }>
            <Segmented options={ROLE_OPTIONS} value={opened.role} onChange={(role) => act(() => setRole({ organizerId, membershipId: opened.membershipId, role }), t('manage.team.roleChanged'))} />
          </Sheet>
        </SheetHost>
      ) : null}
      {inviting ? <InviteSheet organizerId={organizerId} share={share} onClose={() => setInviting(false)} /> : null}
    </Page>
  );
}
