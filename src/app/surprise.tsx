import type { ErrorBoundaryProps } from 'expo-router';

import { Message } from '@/components/screen-state';
import { ThemedView } from '@/components/themed-view';
import { t } from '@/i18n';
import { Surprise } from '@/screens/surprise';

export default Surprise;

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <ThemedView style={{ flex: 1, justifyContent: 'center' }}>
      <Message icon="offline" title={t('feed.errorTitle')} body={t('surprise.error')} action={{ label: t('feed.retry'), onPress: retry }} />
    </ThemedView>
  );
}
