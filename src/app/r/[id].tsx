import { useLocalSearchParams } from 'expo-router';

import { RoundPage } from '@/screens/round/page';

// Only for people of the round's age pool, signed in: never in a search index (docs/tech/SEO.md).
export { noindex as generateMetadata } from '@/utils/seo';

export default function RoundRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RoundPage id={id} />;
}
