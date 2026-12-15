import { useLocalSearchParams } from 'expo-router';

import { t } from '@/i18n';
import { GatherPage } from '@/screens/gather/page';
import { noindex, tabTitle } from '@/utils/seo';

/**
 * An invitation's link (docs/tech/INVITATIONS.md). A secret link: never indexed, and the preview names nothing of the
 * invitation, since anyone a chat forwards it to would read it.
 */
export function generateMetadata() {
  const title = t('gather.page.ogTitle');
  const description = t('gather.page.ogDescription');
  return { ...noindex(), title: tabTitle(t('gather.page.title')), description, openGraph: { title, description, type: 'website', siteName: 'mitda' } };
}

export default function GatherRoute() {
  const { token } = useLocalSearchParams<{ token: string }>();
  return <GatherPage token={token} />;
}
