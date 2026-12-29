import { useLocalSearchParams, type ErrorBoundaryProps } from 'expo-router';

import { RouteError } from '@/components/page';
import { t } from '@/i18n';
import { RedeemLive } from '@/screens/redeem/live';

// A secret link or a personal page: never in a search index (docs/tech/SEO.md).
export { noindex as generateMetadata } from '@/utils/seo';

export default function RedeemRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RedeemLive id={id} />;
}

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return <RouteError error={error} retry={retry} body={t('redeem.live.error')} />;
}
