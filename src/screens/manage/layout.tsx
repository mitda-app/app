import { useConvexAuth } from 'convex/react';
import { Stack, usePathname, useRouter, type ErrorBoundaryProps, type Href } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { BarLeading } from '@/components/bar-leading';
import { IconButton } from '@/components/icon-button';
import { Message } from '@/components/screen-state';
import { SignIn } from '@/components/sign-in';
import { space, useStackScreenOptions } from '@/constants/theme';
import { t } from '@/i18n';
import { adminError, errorCode, errorText } from '@/utils/manage-error';

import { JoinSteps } from './join-steps';
import { Page, PageSkeleton } from './page';

/** /manage: sign-in gate, then the dashboard's own stack. The server checks every role; this only saves a round of errors. */
export function ManageLayout() {
  const stackScreenOptions = useStackScreenOptions();
  const { isLoading, isAuthenticated } = useConvexAuth();
  const router = useRouter();
  const joining = usePathname().startsWith('/manage/join');
  return (
    <>
      {/* Parent (root stack) options: its header shows only while there is no nested stack to own one. */}
      <Stack.Screen options={{ headerShown: !isAuthenticated }} />
      {isAuthenticated ? (
        // The first screen of this stack has no back entry of its own (the page that opened it is in the root stack),
        // so it gets the back button: to where the dashboard was opened from, or to Konto when a link opened it.
        <Stack
          // iOS: the bar's own round button (`BarLeading`), set from inside the page; the list page sets its own
          // (screens/manage/index.tsx). A JS button in `headerLeft` is stretched into a wide glass capsule there.
          screenLayout={({ children, route, navigation }) => (
            <>
              {process.env.EXPO_OS === 'ios' && route.name !== 'index' && navigation.getState().routes[0]?.key === route.key ? (
                <BarLeading icon="back" label={t('common.goBack')} onPress={() => router.dismissTo('/account' as Href)} />
              ) : null}
              {children}
            </>
          )}
          screenOptions={({ route, navigation }) =>
            navigation.getState().routes[0]?.key === route.key && process.env.EXPO_OS !== 'ios'
              ? {
                  ...stackScreenOptions,
                  headerLeft: () => (
                    <IconButton icon="back" variant="plain" label={t('common.goBack')} onPress={() => router.dismissTo('/account' as Href)} />
                  ),
                }
              : stackScreenOptions
          }>
          {/* Both have tabs with a stack per tab: their bars are the only ones. */}
          <Stack.Screen name="admin" options={{ headerShown: false }} />
          <Stack.Screen name="[org]" options={{ headerShown: false }} />
        </Stack>
      ) : (
        // Signed out: someone with a place signs in; someone on the join link has none yet, so they see the steps first.
        <Page title={t(joining ? 'manage.requests.joinTitle' : 'manage.shell.title')}>
          {isLoading ? (
            <PageSkeleton />
          ) : joining ? (
            <>
              <JoinSteps />
              <SignIn intro={t('manage.shell.signInJoin')} />
            </>
          ) : (
            <View style={{ gap: space.lg }}>
              <SignIn intro={t('manage.shell.signInIntro')} />
              <Button variant="plain" label={t('manage.shell.joinPrompt')} style={{ alignSelf: 'center' }} onPress={() => router.push('/manage/join' as Href)} />
            </View>
          )}
        </Page>
      )}
    </>
  );
}

/** The area before its texts are there (src/i18n/manage-texts.tsx): what it also shows while the sign-in is checked. */
export const ManageWaiting = () => (
  <Page title={t('manage.shell.title')}>
    <PageSkeleton />
  </Page>
);

let retriedAt = 0; // when the error page last tried again by itself

/**
 * Any dashboard screen whose query throws (forbidden, bad id, a failed backend) lands here. A fault of the moment (a busy
 * backend cut a query off) tries again by itself, once in 30 s; an answer of ours (a `ConvexError`) stays.
 */
export function ManageError({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    if (errorCode(error) || Date.now() - retriedAt < 30_000) return;
    const timer = setTimeout(() => {
      retriedAt = Date.now();
      retry();
    }, 2000);
    return () => clearTimeout(timer);
  }, [error, retry]);
  return (
    <>
      <Stack.Screen options={{ headerShown: true }} />
      <Page title={t('manage.shell.title')}>
        <Message icon="warning" title={t('manage.shell.errorTitle')} body={errorText(error, t('manage.error.generic'))} detail={adminError(error)} action={{ label: t('common.retry'), onPress: retry }} />
      </Page>
    </>
  );
}
