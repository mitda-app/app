import { useRouter } from 'expo-router';

import { ScreenMessage } from '@/components/screen-state';
import { t } from '@/i18n';
import { Lost } from '@/screens/site/lost';
import { appMeta } from '@/utils/seo';

export function generateMetadata() {
  return appMeta(t('site.lost.missing.title'));
}

/** A link that leads nowhere: the site's own 404 on the web (docs/tech/SITE.md "Error pages"), a way back in the app. */
export default function NotFound() {
  const router = useRouter();
  if (process.env.EXPO_OS === 'web') return <Lost kind="missing" />;
  return (
    <ScreenMessage
      icon="one-way-sign"
      title={t('site.lost.missing.title')}
      body={t('site.lost.missing.body')}
      action={{ label: t('site.lost.home'), onPress: () => router.replace('/') }}
    />
  );
}
