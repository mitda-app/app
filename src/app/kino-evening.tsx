import { useLocalSearchParams } from 'expo-router';

import type { Id } from '@convex/_generated/dataModel';
import { t } from '@/i18n';
import { EveningSheet } from '@/screens/kino/evening';
import { appMeta } from '@/utils/seo';

/** The browser tab's title from the server; an app page, so never indexed (docs/tech/SEO.md). */
export function generateMetadata() {
  return appMeta(t('kino.evening'));
}

/** `/kino-evening?showing=…&day=…&now=…&place=…`, a sheet over the Kino page (src/screens/kino/evening.tsx). */
export default function KinoEveningRoute() {
  const { showing, day, now, place } = useLocalSearchParams<{ showing?: string; day?: string; now?: string; place?: string }>();
  const offset = Number(day);
  return (
    <EveningSheet
      showingId={showing}
      offset={Number.isInteger(offset) && offset >= 0 && offset <= 13 ? offset : 0}
      now={Number(now) > 0 ? Number(now) : undefined}
      placeId={(place || undefined) as Id<'places'> | undefined}
    />
  );
}
