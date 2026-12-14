import { useLocalSearchParams } from 'expo-router';

import { AnnounceSheet } from '@/screens/manage/admin/announcements';

// A dashboard surface: never in a search index (docs/tech/SEO.md).
export { noindex as generateMetadata } from '@/utils/seo';

/** One sheet of the announcement builder (`part`: art, text, link, who, when, publish). */
export default function AnnounceSheetRoute() {
  const { part } = useLocalSearchParams<{ part?: string }>();
  return <AnnounceSheet part={part} />;
}
