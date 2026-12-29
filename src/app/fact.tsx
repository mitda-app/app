import { useLocalSearchParams } from 'expo-router';

import { withManageTexts } from '@/i18n/manage-texts';
import { EventFactEditor } from '@/screens/manage/facts/event';
import { PlaceFactEditor, SpotFactEditor } from '@/screens/manage/facts/place';
import { DraftFactEditor } from '@/screens/manage/suggest/draft-fact';

// A dashboard surface: never in a search index (docs/tech/SEO.md).
export { noindex as generateMetadata } from '@/utils/seo';

/** One fact's editor (`factHref` in src/screens/manage/facts/model.ts): a modal page in the app, the house dialog on the web. */
export default withManageTexts(function FactRoute() {
  const { kind, id, fact } = useLocalSearchParams<{ kind: string; id: string; fact: string }>();
  if (kind === 'spot') return <SpotFactEditor findId={id} fact={fact} />;
  if (kind === 'draft') return <DraftFactEditor placeId={id} fact={fact} />;
  return kind === 'event' ? <EventFactEditor eventId={id} fact={fact} /> : <PlaceFactEditor placeId={id} fact={fact} />;
});
