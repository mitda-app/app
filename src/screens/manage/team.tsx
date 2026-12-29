import { useMutation, useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { isLastOwner } from '@convex/lib/team';
import { Button } from '@/components/button';
import { ListRow, Section } from '@/components/form';
import { Appear } from '@/components/motion';
import { StaggerIn } from '@/components/stagger-in';
import { useToast } from '@/components/toast';
import { space } from '@/constants/theme';
import { useRowAction } from '@/hooks/use-row-action';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { confirm } from '@/utils/confirm';
import { formatDate } from '@/utils/format';
import { haptic } from '@/utils/haptics';

import { ROLE_OPTIONS } from './choices';
import { Actions, AddRow, DangerButton, ListSkeleton, Page } from './page';

/** Members for everyone on the team; roles, removal and invite links for owners, each on its own sheet. */
export function ManageTeam({ org }: { org: string }) {
  const organizerId = org as Id<'organizers'>;
  const router = useRouter();
  const toast = useToast();
  // Fixed per mount so the subscription isn't recreated every render.
  const [now] = useState(() => queryClock());
  // After leaving, the query would throw 'forbidden' into the error page while the screen is still closing.
  const [left, setLeft] = useState(false);
  const team = useQuery(api.team.members, left ? 'skip' : { organizerId, now });
  // Leaving drops the venue from /manage at once; otherwise its single-venue redirect would lead straight back here.
  const leaveTeam = useMutation(api.team.removeMember).withOptimisticUpdate((store) => {
    const mine = store.getQuery(api.manage.myOrganizers, {});
    if (mine) store.setQuery(api.manage.myOrganizers, {}, { ...mine, organizers: mine.organizers.filter((o) => o._id !== org) });
  });
  const revokeInvite = useMutation(api.team.revokeInvite);
  // The open invites' rows answer with a toast. Member and invite sheets are routes (team-sheets.tsx).
  const act = useRowAction();
  const sheet = (path: string) => router.push(path as Href);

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
              onPress={isOwner ? () => sheet(`/team-member?org=${org}&id=${m.membershipId}`) : undefined}
            />
          </StaggerIn>
        ))}
        {me ? (
          <DangerButton icon="signOut" label={t('manage.team.leave')} onPress={() => leave(me.membershipId)} />
        ) : null}
      </Section>

      {isOwner ? (
        <Section>
          <AddRow label={t('manage.team.invite')} subtitle={t('manage.team.inviteHint')} onPress={() => sheet(`/team-invite?org=${org}`)} />
        </Section>
      ) : null}
      {team.invites.length > 0 ? (
        <Appear>
          <Section title={t('manage.team.openInvites')}>
            {team.invites.map((i) => (
              <View key={i.id}>
                <ListRow title={t(`manage.team.role.${i.role}`)} subtitle={t('manage.team.expires', { date: formatDate(i.expiresAt) })} />
                <Actions style={{ paddingHorizontal: space.sm, paddingBottom: space.sm }}>
                  <Button variant="plain" icon="share" label={t('manage.team.shareAgain')} onPress={() => sheet(`/team-invite?org=${org}&token=${i.token}`)} />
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
    </Page>
  );
}
