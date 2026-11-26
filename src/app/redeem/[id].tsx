import { useLocalSearchParams, type ErrorBoundaryProps } from 'expo-router';

import { RouteError } from '@/components/page';
import { t } from '@/i18n';
import { RedeemLive } from '@/screens/redeem/live';

export default function RedeemRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RedeemLive id={id} />;
}

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return <RouteError retry={retry} body={t('redeem.live.error')} />;
}
