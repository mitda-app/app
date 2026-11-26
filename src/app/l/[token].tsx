import { useLocalSearchParams } from 'expo-router';

import { t } from '@/i18n';
import { ListPage } from '@/screens/list';

/** Link preview for WhatsApp & co. Generic on purpose: the list is a secret link, so its title stays out of the head. */
export function generateMetadata(request: { url: string } | undefined) {
  const title = t('social.lists.ogTitle');
  const description = t('social.lists.ogDescription');
  return {
    title,
    description,
    openGraph: { title, description, type: 'website', siteName: 'mitda', url: request?.url },
    twitter: { card: 'summary' as const, title, description },
  };
}

export default function ListRoute() {
  const { token } = useLocalSearchParams<{ token: string }>();
  return <ListPage token={token} />;
}
