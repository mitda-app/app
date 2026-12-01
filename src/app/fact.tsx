import { useLocalSearchParams } from 'expo-router';

import { EventFactEditor } from '@/screens/manage/facts/event';
import { PlaceFactEditor } from '@/screens/manage/facts/place';

// A dashboard surface: never in a search index (docs/tech/SEO.md).
export { noindex as generateMetadata } from '@/utils/seo';

/** One fact's editor (`factHref` in src/screens/manage/facts/model.ts): a modal page in the app, the house dialog on the web. */
export default function FactRoute() {
  const { kind, id, fact } = useLocalSearchParams<{ kind: string; id: string; fact: string }>();
  return kind === 'event' ? <EventFactEditor eventId={id} fact={fact} /> : <PlaceFactEditor placeId={id} fact={fact} />;
}
