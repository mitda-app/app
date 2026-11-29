import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import { Stack, useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { skeletonOut, slide } from '@/components/motion';
import { Button } from '@/components/button';
import { Page, PageTitle } from '@/components/page';
import { ScreenMessage } from '@/components/screen-state';
import { SignIn } from '@/components/sign-in';
import { StatusLine } from '@/components/status-line';
import { noBarTitle, space } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { PageSkeleton } from '@/screens/manage/page';
import { queryClock } from '@/utils/clock';
import { savePendingInvite } from '@/utils/guest';


/** Public landing page of a team invite link (docs/tech/MANAGE.md "Team invite"). The token never leaves this page. */
export function InvitePage({ token }: { token: string }) {
  const router = useRouter();
  const { isLoading, isAuthenticated } = useConvexAuth();
  // Fixed per mount so the subscription isn't recreated every render.
  const [now] = useState(() => queryClock());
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

  const bar = <Stack.Screen options={{ title: t('manage.team.inviteTitle'), headerTitle: noBarTitle }} />;
  let message: Parameters<typeof ScreenMessage>[0] | undefined;
  if (invite === null) message = { icon: 'empty', title: t('manage.team.notFound'), body: t('manage.team.askNew') };
  // `busy`, `accepted`: accepting flips the state to 'member' a moment before this page is replaced.
  else if (invite?.state === 'member' && !busy && !accepted) {
    message = { icon: 'checked', title: t('manage.team.member'), action: { label: t('manage.team.toManage'), onPress: () => router.replace('/manage' as Href) } };
  } else if (invite?.state === 'used' || invite?.state === 'expired') {
    message = { icon: 'time', title: t(`manage.team.${invite.state}`), body: t('manage.team.askNew') };
  }
  if (message) {
    return (
      <>
        {bar}
        <ScreenMessage {...message} />
      </>
    );
  }

  const skeleton = (
    <Animated.View exiting={skeletonOut}>
      <PageSkeleton />
    </Animated.View>
  );
  let content;
  if (!invite) content = skeleton;
  else {
    content = (
      <>
        <PageTitle
          title={t('manage.team.inviteOpen', { name: invite.organizerName, role: t(`manage.team.role.${invite.role}`) })}
          subtitle={t(`manage.team.roleHint.${invite.role}`)}
        />
        {isLoading ? (
          skeleton
        ) : isAuthenticated ? (
          <View style={{ gap: space.sm }}>
            <StatusLine text={error} error />
            {/* An error line makes room above: the button glides down instead of jumping. */}
            <Animated.View layout={slide}>
              <Button label={t('manage.team.accept')} busy={busy} onPress={submit} />
            </Animated.View>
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
      {bar}
      {content}
    </Page>
  );
}
