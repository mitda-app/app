import { useConvexAuth } from 'convex/react';
import { Stack, type ErrorBoundaryProps } from 'expo-router';

import { Message } from '@/components/screen-state';
import { SignIn } from '@/components/sign-in';
import { stackScreenOptions } from '@/constants/theme';
import { t } from '@/i18n';
import { errorText } from '@/utils/manage-error';

import { Page, PageSkeleton } from './page';
import { ToastProvider } from './toast';

/** /manage: sign-in gate, then the dashboard's own stack. The server checks every role; this only saves a round of errors. */
export function ManageLayout() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  return (
    <>
      {/* Parent (root stack) options: its header shows only while there is no nested stack to own one. */}
      <Stack.Screen options={{ headerShown: !isAuthenticated }} />
      {isAuthenticated ? (
        <ToastProvider>
          <Stack screenOptions={stackScreenOptions} />
        </ToastProvider>
      ) : (
        <Page title={t('manage.shell.title')}>{isLoading ? <PageSkeleton /> : <SignIn intro={t('manage.shell.signInIntro')} />}</Page>
      )}
    </>
  );
}

/** Any dashboard screen whose query throws (forbidden, bad id, offline) lands here. */
export function ManageError({ error, retry }: ErrorBoundaryProps) {
  return (
    <>
      <Stack.Screen options={{ headerShown: true }} />
      <Page title={t('manage.shell.title')}>
        <Message icon="offline" title={t('manage.shell.errorTitle')} body={errorText(error)} action={{ label: t('manage.shell.retry'), onPress: retry }} />
      </Page>
    </>
  );
}
