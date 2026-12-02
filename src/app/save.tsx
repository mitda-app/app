import { useLocalSearchParams } from 'expo-router';

import { SaveSheet } from '@/screens/list';
import { t } from '@/i18n';
import { appMeta } from '@/utils/seo';

/** The browser tab's title from the server; an app page, so never indexed (docs/tech/SEO.md). */
export function generateMetadata() {
  return appMeta(t('social.lists.sheetTitle'));
}

export default function SaveRoute() {
  const { kind, id } = useLocalSearchParams<{ kind?: string; id?: string }>();
  return <SaveSheet kind={kind === 'place' ? 'place' : 'event'} id={id} />;
}
