import { useLocalSearchParams } from 'expo-router';

import { t } from '@/i18n';
import { VotePage } from '@/screens/vote';
import { cardUrl } from '@/utils/site';

/** Link preview for WhatsApp & co., rendered on the server. The image is the same card as share option B. */
export function generateMetadata(request: { url: string } | undefined, params: Record<string, string | string[]>) {
  const token = String(params.token);
  const title = t('vote.ogTitle');
  const description = t('vote.ogDescription');
  const image = { url: cardUrl(token), width: 1200, height: 630, alt: title };
  return {
    title,
    description,
    openGraph: { title, description, type: 'website', siteName: 'mitda', url: request?.url, images: [image] },
    twitter: { card: 'summary_large_image' as const, title, description, images: [image.url] },
  };
}

export default function VoteRoute() {
  const { token } = useLocalSearchParams<{ token: string }>();
  return <VotePage token={token} />;
}
