import { useLocalSearchParams } from 'expo-router';

import { Welcome } from '@/screens/welcome';
import { NUDGE_TRIGGERS } from '@/utils/nudge';
import { t } from '@/i18n';
import { appMeta } from '@/utils/seo';

/** The browser tab's title from the server; an app page, so never indexed (docs/tech/SEO.md). */
export function generateMetadata() {
  return appMeta(t('account.title'));
}

export default function WelcomeRoute() {
  const { email, from, name } = useLocalSearchParams<{ email?: string; from?: string; name?: string }>();
  return <Welcome emailOpen={email === '1'} from={NUDGE_TRIGGERS.find((trigger) => trigger === from)} name={name?.slice(0, 80) || undefined} />;
}
