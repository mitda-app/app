import { useLocalSearchParams } from 'expo-router';

import { ShareSheet } from '@/screens/share';

// A secret link or a personal page: never in a search index (docs/tech/SEO.md).
export { noindex as generateMetadata } from '@/utils/seo';

export default function ShareRoute() {
  const { token } = useLocalSearchParams<{ token: string }>();
  return <ShareSheet token={token} />;
}
