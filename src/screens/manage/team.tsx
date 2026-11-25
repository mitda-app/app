import { useMutation, useQuery } from 'convex/react';
import { ConvexError } from 'convex/values';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { Button } from '@/components/button';
import { ListRow, Section } from '@/components/form';
import { Segmented } from '@/components/segmented';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { t } from '@/i18n';
import { formatDate } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { errorText } from '@/utils/manage-error';
import { shareLink } from '@/utils/share';

import { Page, PageSkeleton } from './page';

const ROLES = (['owner', 'manager', 'staff'] as const).map((value) => ({ value, label: t(`manage.team.role.${value}`) }));
type Role = (typeof ROLES)[number]['value'];

function confirm(action: string, body: string, onConfirm: () => void) {
  if (process.env.EXPO_OS === 'web') {
    if (window.confirm(body)) onConfirm();
    return;
  }
  Alert.alert(action, body, [
    { text: t('manage.team.cancel'), style: 'cancel' },
    { text: action, style: 'destructive', onPress: onConfirm },
  ]);
}

/** Members for everyone on the team; roles, removal and invite links for owners. */
export function ManageTeam({ org }: { org: string }) {
  const organizerId = org as Id<'organizers'>;
  const router = useRouter();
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
  const [inviting, setInviting] = useState(false);
  const [note, setNote] = useState<{ text: string; error?: boolean }>();

  if (!team) {
    return (
      <Page title={t('manage.team.title')}>
        <PageSkeleton />
      </Page>
    );
  }

  const me = team.members.find((m) => m.isMe);
  const isOwner = team.myRole === 'owner';
  const done = () => void haptic.success();
  const fail = (e: unknown) => {
    haptic.error();
    setNote({ text: errorText(e), error: true });
  };
  const share = async (token: string) => {
    const result = await shareLink(`/invite/${token}`, t('manage.team.shareText'));
    setNote(result === 'copied' ? { text: t('manage.team.copied') } : undefined);
  };
  const invite = async () => {
    if (inviting) return;
    setInviting(true);
    setNote(undefined);
    await createInvite({ organizerId, role: inviteRole }).then(({ token }) => share(token), fail);
    setInviting(false);
  };
  const leave = (membershipId: Id<'memberships'>) => {
    // Checked here as well, because leaving navigates away before the server answers.
    if (isOwner && team.members.filter((m) => m.role === 'owner').length === 1) return fail(new ConvexError('last owner'));
    confirm(t('manage.team.leave'), t('manage.team.leaveConfirm'), () => {
      setLeft(true);
      // shortcut: any other failure only rolls the venue back into /manage without a message; show one there if that ever happens in practice.
      leaveTeam({ organizerId, membershipId }).catch(() => {});
      // The venue's home screen underneath must go too: its query is forbidden from now on.
      if (router.canDismiss()) router.dismissAll();
      router.replace('/manage' as Href);
    });
  };

  return (
    <Page title={t('manage.team.title')}>
      <Section title={t('manage.team.members')}>
        {team.members.map((m) => {
          const name = m.name ?? t<string>('manage.team.noName');
          return (
            <View key={m.membershipId}>
              <ListRow
                title={name}
                subtitle={t(`manage.team.role.${m.role}`)}
                badge={m.isMe ? { label: t('manage.team.you'), tone: 'muted' } : undefined}
                onPress={isOwner ? () => setOpen(open === m.membershipId ? undefined : m.membershipId) : undefined}
              />
              {isOwner && open === m.membershipId ? (
                <View style={{ paddingHorizontal: space.lg, paddingBottom: space.md, gap: space.sm }}>
                  {/* No success haptic: the native picker brings its own. */}
                  <Segmented
                    options={ROLES}
                    value={m.role}
                    onChange={(role) => {
                      setNote(undefined);
                      setRole({ organizerId, membershipId: m.membershipId, role }).catch(fail);
                    }}
                  />
                  {m.isMe ? null : (
                    <Button
                      variant="plain"
                      icon="trash"
                      label={t('manage.team.remove')}
                      onPress={() =>
                        confirm(t('manage.team.remove'), t('manage.team.removeConfirm', { name }), () => {
                          setNote(undefined);
                          removeMember({ organizerId, membershipId: m.membershipId }).then(done, fail);
                        })
                      }
                    />
                  )}
                </View>
              ) : null}
            </View>
          );
        })}
        {me ? <ListRow icon="signOut" title={t('manage.team.leave')} onPress={() => leave(me.membershipId)} /> : null}
      </Section>
      {note ? (
        <ThemedText variant="subhead" tone={note.error ? 'destructive' : 'secondaryLabel'} accessibilityLiveRegion="polite">
          {note.text}
        </ThemedText>
      ) : null}

      {isOwner ? (
        <Section title={t('manage.team.invite')} footer={t('manage.team.inviteHint')}>
          <View style={{ padding: space.lg, gap: space.md }} aria-busy={inviting}>
            <Segmented options={ROLES} value={inviteRole} onChange={setInviteRole} />
            <Button icon="share" label={t('manage.team.createInvite')} onPress={invite} />
          </View>
        </Section>
      ) : null}
      {team.invites.length > 0 ? (
        <Section title={t('manage.team.openInvites')}>
          {team.invites.map((i) => (
            <View key={i.id}>
              <ListRow title={t(`manage.team.role.${i.role}`)} subtitle={t('manage.team.expires', { date: formatDate(i.expiresAt) })} />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: space.sm, paddingBottom: space.sm }}>
                <Button variant="plain" icon="share" label={t('manage.team.shareAgain')} onPress={() => share(i.token)} />
                <Button
                  variant="plain"
                  icon="trash"
                  label={t('manage.team.revoke')}
                  onPress={() => {
                    setNote(undefined);
                    revokeInvite({ organizerId, inviteId: i.id }).then(done, fail);
                  }}
                />
              </View>
            </View>
          ))}
        </Section>
      ) : null}

      <Section title={t('manage.team.roles')}>
        {ROLES.map((r) => (
          <ListRow key={r.value} title={r.label} subtitle={t(`manage.team.roleHint.${r.value}`)} />
        ))}
      </Section>
    </Page>
  );
}
