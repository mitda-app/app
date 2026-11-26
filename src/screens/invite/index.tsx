import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import { Stack, usePathname, useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { Page, PageTitle } from '@/components/page';
import { Message } from '@/components/screen-state';
import { SignIn } from '@/components/sign-in';
import { StatusLine } from '@/components/status-line';
import { space } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { PageSkeleton } from '@/screens/manage/page';
import { savePendingInvite, takePendingInvite } from '@/utils/guest';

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
  const { run, busy, error } = useRun();
  const [accepted, setAccepted] = useState(false);
  const signedOut = !isLoading && !isAuthenticated;
  const state = invite?.state;

  useEffect(() => {
    if (state === 'open' && signedOut) savePendingInvite(`/invite/${token}`);
  }, [state, signedOut, token]);

  const submit = () =>
    run(async () => {
      const { organizerId } = await accept({ token });
      setAccepted(true);
      router.replace(`/manage/${organizerId}` as Href);
    });

  let content;
  if (invite === undefined) content = <PageSkeleton />;
  else if (invite === null) content = <Message icon="empty" title={t('manage.team.notFound')} body={t('manage.team.askNew')} />;
  // `busy`, `accepted`: accepting flips the state to 'member' a moment before this page is replaced.
  else if (invite.state === 'member' && !busy && !accepted) {
    content = <Message icon="checked" title={t('manage.team.member')} action={{ label: t('manage.team.toManage'), onPress: () => router.replace('/manage' as Href) }} />;
  } else if (invite.state === 'used' || invite.state === 'expired') {
    content = <Message icon="time" title={t(`manage.team.${invite.state}`)} body={t('manage.team.askNew')} />;
  } else {
    content = (
      <>
        <PageTitle
          title={t('manage.team.inviteOpen', { name: invite.organizerName, role: t(`manage.team.role.${invite.role}`) })}
          subtitle={t(`manage.team.roleHint.${invite.role}`)}
        />
        {isLoading ? (
          <PageSkeleton />
        ) : isAuthenticated ? (
          <View style={{ gap: space.sm }}>
            <StatusLine text={error} error />
            <Button label={t('manage.team.accept')} busy={busy} onPress={submit} />
          </View>
        ) : (
          <SignIn intro={t('manage.team.inviteSignIn')} />
        )}
      </>
    );
  }

  return (
    <Page>
      {/* One title only: the bar stays blank, the invitation itself is the page's title. */}
      <Stack.Screen options={{ title: t('manage.team.inviteTitle'), headerTitle: '' }} />
      {content}
    </Page>
  );
}
