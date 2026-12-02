import { useLocalSearchParams } from 'expo-router';

import { FollowSheet } from '@/screens/crew';
import { t } from '@/i18n';
import { appMeta } from '@/utils/seo';

/** The browser tab's title from the server; an app page, so never indexed (docs/tech/SEO.md). */
export function generateMetadata() {
  return appMeta(t('social.crew.followSheetTitle'));
}

export default function FollowRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <FollowSheet eventId={id} />;
}
