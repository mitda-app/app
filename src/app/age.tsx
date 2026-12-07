import { useLocalSearchParams } from 'expo-router';

import { AGE_FROM, AgeSheet, type AgeFrom } from '@/screens/age';
import { t } from '@/i18n';
import { appMeta } from '@/utils/seo';

/** The browser tab's title from the server; an app page, so never indexed (docs/tech/SEO.md). */
export function generateMetadata() {
  return appMeta(t('account.age'));
}

export default function AgeRoute() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  return <AgeSheet from={AGE_FROM.find((f) => f === from) ?? ('general' satisfies AgeFrom)} />;
}
