import { useMutation, useQuery } from 'convex/react';
import { ConvexError } from 'convex/values';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { Button } from '@/components/button';
import { ListRow, Section } from '@/components/form';
import { Appear, slide } from '@/components/motion';
import { Segmented } from '@/components/segmented';
import { StaggerIn } from '@/components/stagger-in';
import { StatusLine } from '@/components/status-line';
import { useToast } from '@/components/toast';
import { space } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { formatDate } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { errorText } from '@/utils/manage-error';
import { shareLink } from '@/utils/share';

import { useRowAction } from './admin/actions';
import { Actions, ExpandRow, ListSkeleton, Page, Tray } from './page';

const ROLES = (['owner', 'manager', 'staff'] as const).map((value) => ({ value, label: t(`manage.team.role.${value}`) }));
type Role = (typeof ROLES)[number]['value'];

/** Members for everyone on the team; roles, removal and invite links for owners. */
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
  const createInvite = useMutation(api.team.createInvite);
  const revokeInvite = useMutation(api.team.revokeInvite);
  const [open, setOpen] = useState<string>(); // member whose owner actions are shown
  const [inviteRole, setInviteRole] = useState<Role>('manager');
  // The members and invites are rows without a form: their actions answer with a toast. The invite has its own button.
  const act = useRowAction();
  const inviting = useRun();

  if (!team) {
    return (
      <Page title={t('manage.team.title')}>
        <ListSkeleton rows={3} thumb={false} />
      </Page>
    );
  }

  const me = team.members.find((m) => m.isMe);
  const isOwner = team.myRole === 'owner';
  const share = async (token: string) => {
    // Copying fires its own haptic (copyLink).
    if ((await shareLink(`/invite/${token}`, t('manage.team.shareText'))) === 'copied') toast.show(t('manage.team.copied'));
  };
  const leave = (membershipId: Id<'memberships'>) => {
    // Checked here as well, because leaving navigates away before the server answers.
    if (isOwner && team.members.filter((m) => m.role === 'owner').length === 1) {
      haptic.error();
      return toast.show(errorText(new ConvexError('last owner')));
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
        {team.members.map((m, i) => {
          const name = m.name ?? t<string>('manage.team.noName');
          const shown = isOwner && open === m.membershipId;
          return (
            <StaggerIn key={m.membershipId} index={i}>
              <ExpandRow
                title={name}
                subtitle={t(`manage.team.role.${m.role}`)}
                badge={m.isMe ? { label: t('manage.team.you'), tone: 'muted' } : undefined}
                open={shown}
                onToggle={isOwner ? () => setOpen(shown ? undefined : m.membershipId) : undefined}
              />
              {shown ? (
                <Tray>
                  <View style={{ width: '100%' }}>
                    <Segmented options={ROLES} value={m.role} onChange={(role) => act(() => setRole({ organizerId, membershipId: m.membershipId, role }), t('manage.team.roleChanged'))} />
                  </View>
                  {m.isMe ? null : (
                    <Button
                      variant="plain"
                      tone="destructive"
                      icon="trash"
                      label={t('manage.team.remove')}
                      onPress={() =>
                        confirm({
                          title: t('manage.team.remove'),
                          body: t('manage.team.removeConfirm', { name }),
                          action: t('manage.team.remove'),
                          onConfirm: () => act(() => removeMember({ organizerId, membershipId: m.membershipId }), t('manage.team.removed', { name })),
                        })
                      }
                    />
                  )}
                </Tray>
              ) : null}
            </StaggerIn>
          );
        })}
        {me ? (
          <View style={{ padding: space.sm, alignItems: 'flex-start' }}>
            <Button variant="plain" tone="destructive" icon="signOut" label={t('manage.team.leave')} onPress={() => leave(me.membershipId)} />
          </View>
        ) : null}
      </Section>

      {isOwner ? (
        <Section title={t('manage.team.invite')} footer={t('manage.team.inviteHint')}>
          <View style={{ padding: space.lg, gap: space.md }}>
            <Segmented options={ROLES} value={inviteRole} onChange={setInviteRole} />
            <View style={{ gap: space.sm }}>
              <StatusLine text={inviting.error} error />
              {/* An error line makes room above: the button glides down instead of jumping. */}
              <Animated.View layout={slide}>
                <Button
                  icon="share"
                  label={t('manage.team.createInvite')}
                  busy={inviting.busy}
                  // The new link shows under "open invites" and goes straight to the share sheet.
                  onPress={() => inviting.run(() => createInvite({ organizerId, role: inviteRole }), ({ token }) => void share(token))}
                />
              </Animated.View>
            </View>
          </View>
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
        {ROLES.map((r) => (
          <ListRow key={r.value} title={r.label} subtitle={t(`manage.team.roleHint.${r.value}`)} />
        ))}
      </Section>
    </Page>
  );
}
