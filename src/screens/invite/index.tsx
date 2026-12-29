import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { skeletonOut, slide } from '@/components/motion';
import { Button } from '@/components/button';
import { Page, pageContent, PageTitle } from '@/components/page';
import { ScreenMessage } from '@/components/screen-state';
import { SignIn } from '@/components/sign-in';
import { Skeleton } from '@/components/skeleton';
import { StatusLine } from '@/components/status-line';
import { WebHomeMark } from '@/components/web-home-mark';
import { control, space, radius } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { savePendingInvite } from '@/utils/guest';

/**
 * Loading state of the two "accept an invite" pages (team invite, crew link): with `title` the page's title block
 * (the invite itself is not in yet), then the button.
 */
export function InviteSkeleton({ title }: { title?: boolean }) {
  const button = <Skeleton height={control.md} corner={radius.full} row={2} />;
  if (!title) return <Animated.View exiting={skeletonOut}>{button}</Animated.View>;
  return (
    <View style={{ gap: space.sm }}>
      <WebHomeMark spaced />
      <Animated.View exiting={skeletonOut} style={{ gap: pageContent.gap }}>
        <View style={{ gap: space.sm }}>
          <Skeleton line="display" width="80%" />
          <Skeleton line="body" width="60%" row={1} />
        </View>
        {button}
      </Animated.View>
    </View>
  );
}

/** Under the title of both pages: the button that accepts, or the sign-in that leads back here. */
export function AcceptInvite({ label, signIn, busy, error, onPress }: { label: string; signIn: string; busy: boolean; error?: string; onPress: () => void }) {
  const { isLoading, isAuthenticated } = useConvexAuth();
  if (isLoading) return <InviteSkeleton />;
  if (!isAuthenticated) return <SignIn intro={signIn} />;
  return (
    <View style={{ gap: space.sm }}>
      <StatusLine text={error} error />
      {/* An error line makes room above: the button glides down instead of jumping. */}
      <Animated.View layout={slide}>
        <Button label={label} busy={busy} onPress={onPress} />
      </Animated.View>
    </View>
  );
}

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

  // A dead link still has a way on.
  const toFeed = { label: t('common.toFeed'), onPress: () => router.replace('/') };
  let message: Parameters<typeof ScreenMessage>[0] | undefined;
  if (invite === null) message = { icon: 'cheeky-blob', title: t('manage.team.notFound'), body: t('manage.team.askNew'), action: toFeed };
  // `busy`, `accepted`: accepting flips the state to 'member' a moment before this page is replaced.
  else if (invite?.state === 'member' && !busy && !accepted) {
    message = { icon: 'checked', title: t('manage.team.member'), action: { label: t('manage.team.toManage'), onPress: () => router.replace('/manage' as Href) } };
  } else if (invite?.state === 'used' || invite?.state === 'expired') {
    message = { icon: 'cheeky-blob', title: t(`manage.team.${invite.state}`), body: t('manage.team.askNew'), action: toFeed };
  }
  if (message) return <ScreenMessage link {...message} />;

  let content;
  if (!invite) content = <InviteSkeleton title />;
  else {
    content = (
      <>
        {/* One title only: the bar stays blank (the layout), the invitation itself is the page's title. */}
        <PageTitle
          eyebrow={<WebHomeMark spaced />}
          title={t('manage.team.inviteOpen', { name: invite.organizerName, role: t(`manage.team.role.${invite.role}`) })}
          subtitle={t(`manage.team.roleHint.${invite.role}`)}
        />
        <AcceptInvite label={t('manage.team.accept')} signIn={t('manage.team.inviteSignIn')} busy={busy} error={error} onPress={submit} />
      </>
    );
  }

  return <Page>{content}</Page>;
}
