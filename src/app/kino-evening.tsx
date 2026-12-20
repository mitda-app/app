import { useLocalSearchParams } from 'expo-router';

import { t } from '@/i18n';
import { EveningSheet } from '@/screens/kino/evening';
import { appMeta } from '@/utils/seo';

/** The browser tab's title from the server; an app page, so never indexed (docs/tech/SEO.md). */
export function generateMetadata() {
  return appMeta(t('kino.evening'));
}

/** `/kino-evening?film=…&now=…`, a sheet over the film's page (src/screens/kino/evening.tsx). */
export default function KinoEveningRoute() {
  const { film, now } = useLocalSearchParams<{ film?: string; now?: string }>();
  return <EveningSheet filmId={film} now={Number(now) > 0 ? Number(now) : undefined} />;
}
