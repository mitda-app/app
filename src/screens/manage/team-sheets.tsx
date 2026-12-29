// The team's two sheets as sheet routes (like /crew-link), not BottomSheets inside the team page: a route sheet sizes
// to its content on every platform, and the share sheet can come up over it (docs/tech/MANAGE.md "Team").
import { useMutation, useQuery } from 'convex/react';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import type { Role } from '@convex/lib/roles';
import { Button } from '@/components/button';
import { QrCode } from '@/components/qr-code';
import { Segmented } from '@/components/segmented';
import { Sheet, useGoBack } from '@/components/sheet';
import { SkeletonRows } from '@/components/skeleton';
import { iconSize } from '@/constants/theme';
import { useKept } from '@/hooks/use-kept';
import { useRowAction } from '@/hooks/use-row-action';
import { useRun } from '@/hooks/use-run';
import { useShareLink } from '@/hooks/use-share-link';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { publicUrl } from '@/utils/share';

import { ROLE_OPTIONS } from './choices';

const QR = iconSize.illustration * 1.5;

/**
 * /team-invite?org=…[&token=…]: pick the role, make the link, then show it as a QR code for the person next to you and
 * "Link teilen" for everyone else. With `token` (an open invite's "Link teilen") it opens on the code.
 */
export function TeamInviteSheet() {
  const { org, token: given } = useLocalSearchParams<{ org: string; token?: string }>();
  const createInvite = useMutation(api.team.createInvite);
  const [role, setRole] = useState<Role>('manager');
  const [token, setToken] = useState(given);
  const { busy, error, run } = useRun();
  if (!token) {
    return (
      <Sheet
        title={t('manage.team.invite')}
        body={t('manage.team.inviteHint')}
        status={{ text: error, error: true }}
        actions={<Button icon="link" label={t('manage.team.createLink')} busy={busy} onPress={() => run(() => createInvite({ organizerId: org as Id<'organizers'>, role }), (r) => setToken(r.token))} />}>
        <Segmented options={ROLE_OPTIONS} value={role} onChange={setRole} />
      </Sheet>
    );
  }
  return <InviteReady token={token} />;
}

/** An invite link that is ready: its QR code, and "Link teilen". Also the last step of the admin's sheets (admin/venues), where `onRevoke` asks to take it back. */
export function InviteReady({ token, onRevoke }: { token: string; onRevoke?: () => void }) {
  const share = useShareLink();
  const path = `/invite/${token}`;
  return (
    <Sheet
      title={t('manage.team.inviteReady')}
      body={t('manage.team.inviteReadyBody')}
      actions={
        <>
          <Button icon="share" label={t('manage.team.shareAgain')} onPress={() => share(path, t('manage.team.shareText'), t('manage.team.copied'))} />
          {onRevoke ? <Button variant="plain" tone="destructive" icon="trash" label={t('manage.team.revoke')} onPress={onRevoke} /> : null}
        </>
      }>
      <View style={{ alignItems: 'center' }}>
        <QrCode value={publicUrl(path)} label={t('manage.team.inviteQr')} size={QR} />
      </View>
    </Sheet>
  );
}

/** /team-member?org=…&id=…: an owner's sheet for one member, its role and "Entfernen", which asks again in place. */
export function TeamMemberSheet() {
  const { org, id } = useLocalSearchParams<{ org: string; id: string }>();
  const organizerId = org as Id<'organizers'>;
  const close = useGoBack();
  const [now] = useState(() => queryClock());
  const team = useQuery(api.team.members, { organizerId, now });
  const setRole = useMutation(api.team.setRole);
  const removeMember = useMutation(api.team.removeMember);
  const act = useRowAction();
  const [asking, setAsking] = useState(false);
  // Kept: removed here, the sheet still shows them while it closes.
  const member = useKept(team?.members.find((m) => m.membershipId === id));
  if (!member) return <Sheet title={team ? t('manage.facts.gone') : ''}>{team ? null : <SkeletonRows rows={2} lead={null} />}</Sheet>;
  const name = member.name ?? t<string>('manage.team.noName');
  if (asking) {
    return (
      <Sheet
        title={t('common.remove')}
        body={t('manage.team.removeConfirm', { name })}
        actions={
          <Button
            variant="tonal"
            tone="destructive"
            label={t('common.remove')}
            onPress={() => {
              close();
              void act(() => removeMember({ organizerId, membershipId: member.membershipId }), t('manage.team.removed', { name }));
            }}
          />
        }
      />
    );
  }
  return (
    <Sheet
      title={name}
      body={t(`manage.team.roleHint.${member.role}`)}
      actions={member.isMe ? undefined : <Button variant="plain" tone="destructive" icon="trash" label={t('common.remove')} onPress={() => setAsking(true)} />}>
      <Segmented options={ROLE_OPTIONS} value={member.role} onChange={(role) => act(() => setRole({ organizerId, membershipId: member.membershipId, role }), t('manage.team.roleChanged'))} />
    </Sheet>
  );
}
