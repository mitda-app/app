import { useLocalSearchParams, type ErrorBoundaryProps } from 'expo-router';

import { Message } from '@/components/screen-state';
import { ThemedView } from '@/components/themed-view';
import { t } from '@/i18n';
import { RedeemLive } from '@/screens/redeem/live';

export default function RedeemRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RedeemLive id={id} />;
}

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <ThemedView style={{ flex: 1, justifyContent: 'center' }}>
      <Message icon="offline" title={t('feed.errorTitle')} body={t('redeem.live.error')} action={{ label: t('feed.retry'), onPress: retry }} />
    </ThemedView>
  );
}
