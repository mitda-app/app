// The crew link (docs/tech/SOCIAL.md "Crew"): the sheet that shows mine as a QR code and shares it, and the page it opens (/c/<token>).
import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import { Stack, useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { skeletonOut, slide } from '@/components/motion';
import { Page, PageTitle } from '@/components/page';
import { QrCode } from '@/components/qr-code';
import { ScreenMessage } from '@/components/screen-state';
import { Sheet } from '@/components/sheet';
import { SignIn } from '@/components/sign-in';
import { Skeleton } from '@/components/skeleton';
import { StatusLine } from '@/components/status-line';
import { iconSize, noBarTitle, space, touchTarget } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { useShareLink } from '@/hooks/use-share-link';
import { t } from '@/i18n';
import { savePendingInvite } from '@/utils/guest';
import { publicUrl } from '@/utils/share';

const QR = iconSize.illustration * 1.5; // QrCode's own size: the skeleton keeps its room, so the sheet never changes height

/** /crew-link: my crew link as a QR code for the person next to me, and "Link teilen" for everyone else. */
export function CrewLinkSheet() {
  const link = useMutation(api.crew.inviteLink);
  const share = useShareLink();
  const [token, setToken] = useState<string>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    link().then(setToken, () => setFailed(true));
  }, [link]);
  const path = `/c/${token}`;
  return (
    <Sheet
      title={t('social.crew.linkTitle')}
      body={t('social.crew.linkBody')}
      status={{ text: failed ? t('social.crew.linkFailed') : undefined, error: true }}
      actions={<Button icon="share" label={t('social.crew.linkShare')} disabled={!token} onPress={() => share(path, t('social.crew.linkShareText'))} />}>
      <View style={{ alignItems: 'center', height: QR }}>
        {token ? (
          <QrCode value={publicUrl(path)} label={t('social.crew.linkQr')} size={QR} />
        ) : (
          <Animated.View exiting={skeletonOut}>
            <Skeleton width={QR} height={QR} />
          </Animated.View>
        )}
      </View>
    </Sheet>
  );
}

/** /c/<token>: someone's crew link. One question, one button; signed out, the sign-in leads back here. */
export function CrewJoinPage({ token }: { token: string }) {
  const router = useRouter();
  const { isLoading, isAuthenticated } = useConvexAuth();
  const invite = useQuery(api.crew.invite, { token });
  const accept = useMutation(api.crew.acceptInvite);
  const { run, busy, error } = useRun();
  const [accepted, setAccepted] = useState(false);
  const open = invite?.state === 'open';

  useEffect(() => {
    if (open && !isLoading && !isAuthenticated) savePendingInvite(`/c/${token}`);
  }, [open, isLoading, isAuthenticated, token]);

  const toCrew = { label: t('social.crew.toCrew'), onPress: () => router.replace('/crew' as Href) };
  const bar = <Stack.Screen options={{ title: t('social.crew.title'), headerTitle: noBarTitle }} />;
  let message: Parameters<typeof ScreenMessage>[0] | undefined;
  if (invite === null) message = { icon: 'empty', title: t('social.crew.joinGone') };
  else if (invite?.state === 'mine') message = { icon: 'crew', title: t('social.crew.joinMine'), body: t('social.crew.joinMineBody'), action: toCrew };
  // `busy`, `accepted`: accepting flips the state to 'crew' a moment before this page is replaced.
  else if (invite?.state === 'crew' && !busy && !accepted) message = { icon: 'checked', title: t('social.crew.joinAlready', { name: invite.name }), action: toCrew };
  if (message) {
    return (
      <>
        {bar}
        <ScreenMessage {...message} />
      </>
    );
  }

  const skeleton = (
    <Animated.View exiting={skeletonOut} style={{ gap: space.md }}>
      <Skeleton height={touchTarget * 2} />
      <Skeleton height={touchTarget} />
    </Animated.View>
  );
  const submit = () =>
    run(async () => {
      await accept({ token });
      setAccepted(true);
      router.replace('/crew' as Href);
    }, t('social.crew.joined', { name: invite?.name }));

  return (
    <Page>
      {bar}
      {!invite ? (
        skeleton
      ) : (
        <>
          <PageTitle title={t('social.crew.joinTitle', { name: invite.name })} subtitle={t('social.crew.joinBody')} />
          {isLoading ? (
            skeleton
          ) : isAuthenticated ? (
            <View style={{ gap: space.sm }}>
              <StatusLine text={error} error />
              {/* An error line makes room above: the button glides down instead of jumping. */}
              <Animated.View layout={slide}>
                <Button label={t('social.crew.join')} busy={busy} onPress={submit} />
              </Animated.View>
            </View>
          ) : (
            <SignIn intro={t('social.crew.joinSignIn')} />
          )}
        </>
      )}
    </Page>
  );
}
