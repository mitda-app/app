import { useLocalSearchParams } from 'expo-router';

import { t } from '@/i18n';
import { AuthorSheet } from '@/screens/guide';
import { appMeta } from '@/utils/seo';

/** The browser tab's title from the server; an app page, so never indexed (docs/tech/SEO.md). */
export function generateMetadata() {
  return appMeta(t('guides.author.title'));
}

export default function AuthorRoute() {
  const { slug, from, now } = useLocalSearchParams<{ slug?: string; from?: string; now?: string }>();
  return <AuthorSheet slug={slug} from={from} now={Number(now) || undefined} />;
}
