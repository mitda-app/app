import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import { usePathname, useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { Message } from '@/components/screen-state';
import { SignIn } from '@/components/sign-in';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { t } from '@/i18n';
import { Page, PageSkeleton } from '@/screens/manage/page';
import { savePendingInvite, takePendingInvite } from '@/utils/guest';
import { haptic } from '@/utils/haptics';
import { errorText } from '@/utils/manage-error';

/**
 * Brings a fresh sign-in back to the invite it started from. Lives in the root layout because the emailed
 * magic link opens /auth/link (often in a new tab or via universal link), which then goes to the feed.
 */
export function ResumeInvite() {
  const { isAuthenticated } = useConvexAuth();
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => {
    // /auth/* leaves by itself once sign-in is done; navigating earlier would race its own redirect.
    if (!isAuthenticated || pathname.startsWith('/auth/')) return;
    const path = takePendingInvite();
    if (path && path !== pathname) router.push(path as Href);
  }, [isAuthenticated, pathname, router]);
  return null;
}

/** Public landing page of a team invite link (docs/tech/MANAGE.md "Team invite"). The token never leaves this page. */
export function InvitePage({ token }: { token: string }) {
  const router = useRouter();
  const { isLoading, isAuthenticated } = useConvexAuth();
  // Fixed per mount so the subscription isn't recreated every render.
  const [now] = useState(() => Date.now());
  const invite = useQuery(api.team.invite, { token, now });
  const accept = useMutation(api.team.acceptInvite);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const signedOut = !isLoading && !isAuthenticated;
  const state = invite?.state;

  useEffect(() => {
    if (state === 'open' && signedOut) savePendingInvite(`/invite/${token}`);
  }, [state, signedOut, token]);

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError(undefined);
    try {
      const { organizerId } = await accept({ token });
      haptic.success();
      router.replace(`/manage/${organizerId}` as Href);
    } catch (e) {
      haptic.error();
      setError(errorText(e));
      setBusy(false);
    }
  };

  let content;
  if (invite === undefined) content = <PageSkeleton />;
  else if (invite === null) content = <Message icon="empty" title={t('manage.team.notFound')} body={t('manage.team.askNew')} />;
  // `busy`: accepting flips the state to 'member' a moment before this page is replaced.
  else if (invite.state === 'member' && !busy) {
    content = <Message icon="checked" title={t('manage.team.member')} action={{ label: t('manage.team.toManage'), onPress: () => router.replace('/manage' as Href) }} />;
  } else if (invite.state === 'used' || invite.state === 'expired') {
    content = <Message icon="time" title={t(`manage.team.${invite.state}`)} body={t('manage.team.askNew')} />;
  } else {
    content = (
      <>
        <View style={{ gap: space.sm }}>
          <ThemedText variant="title" accessibilityRole="header">
            {t('manage.team.inviteOpen', { name: invite.organizerName, role: t(`manage.team.role.${invite.role}`) })}
          </ThemedText>
          <ThemedText tone="secondaryLabel">{t(`manage.team.roleHint.${invite.role}`)}</ThemedText>
        </View>
        {isLoading ? (
          <PageSkeleton />
        ) : isAuthenticated ? (
          <View style={{ gap: space.sm }} aria-busy={busy}>
            {error ? (
              <ThemedText variant="subhead" tone="destructive" accessibilityLiveRegion="polite">
                {error}
              </ThemedText>
            ) : null}
            <Button label={busy ? t('manage.team.accepting') : t('manage.team.accept')} onPress={submit} />
          </View>
        ) : (
          <SignIn intro={t('manage.team.inviteSignIn')} />
        )}
      </>
    );
  }

  return <Page title={t('manage.team.inviteTitle')}>{content}</Page>;
}
