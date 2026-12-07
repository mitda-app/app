import { useLocalSearchParams } from 'expo-router';

import { t } from '@/i18n';
import { CrewJoinPage } from '@/screens/crew/link';
import { noindex, tabTitle } from '@/utils/seo';

/** Link preview for WhatsApp & co. Generic on purpose: the link is a secret, so no name goes into the page head. */
export function generateMetadata(request: { url: string } | undefined) {
  const title = t('social.crew.joinOgTitle');
  const description = t('social.crew.joinOgDescription');
  return {
    ...noindex(),
    // The tab's title is the page's own (the client's, `DocumentTitle`); the preview's words are for the chat.
    title: tabTitle(t('social.crew.title')),
    description,
    openGraph: { title, description, type: 'website', siteName: 'mitda', url: request?.url },
    twitter: { card: 'summary' as const, title, description },
  };
}

export default function CrewJoinRoute() {
  const { token } = useLocalSearchParams<{ token: string }>();
  return <CrewJoinPage token={token} />;
}
