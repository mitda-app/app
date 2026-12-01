import { useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { RoundPage } from '@/screens/round/page';
import { trackUse } from '@/utils/funnel';

// Only for people of the round's age pool, signed in: never in a search index (docs/tech/SEO.md).
export { noindex as generateMetadata } from '@/utils/seo';

export default function RoundRoute() {
  const { id, src } = useLocalSearchParams<{ id: string; src?: string }>();
  // Came from someone's Instagram story (src/utils/share.ts `shareStory`): the Numbers page counts it.
  useEffect(() => {
    if (src === 'story') trackUse('storyOpen');
  }, [src]);
  return <RoundPage id={id} />;
}
