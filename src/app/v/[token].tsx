import { useLocalSearchParams } from 'expo-router';

import { api } from '@convex/_generated/api';
import { t } from '@/i18n';
import { VotePage } from '@/screens/vote';
import { iosAppId, storeUrls } from '@/utils/app-links';
import { cardUrl } from '@/utils/site';
import { noindex, quick, siteUrl, tabTitle } from '@/utils/seo';

/** The planner's first name for the preview title, or null: the page must not wait for it. */
const plannerOf = (token: string) => quick(api.plans.get, { token }).then((p) => p?.creatorName ?? null);

/**
 * Link preview for WhatsApp & co., rendered on the server. The image is the same card as share option B. With an App
 * Store listing, Safari also shows its smart banner, which opens this page in the app (docs/tech/CONVERSION.md).
 */
export async function generateMetadata(request: { url: string } | undefined, params: Record<string, string | string[]>) {
  const token = String(params.token);
  const name = await plannerOf(token);
  const title = name ? t('vote.ogTitleBy', { name }) : t('vote.ogTitle');
  const description = t('vote.ogDescription');
  const image = { url: cardUrl(token), width: 1200, height: 630, alt: title };
  const appId = iosAppId(storeUrls.ios);
  const url = siteUrl(`/v/${token}`, request);
  return {
    ...noindex(), // a secret link: the preview is for the chat, never for a search index
    // The tab's title is the page's own (the client's, `DocumentTitle`); the preview's words are for the chat.
    title: tabTitle(t('vote.title')),
    description,
    openGraph: { title, description, type: 'website', siteName: 'mitda', url, images: [image] },
    twitter: { card: 'summary_large_image' as const, title, description, images: [image.url] },
    ...(appId && { itunes: { appId, appArgument: url } }),
  };
}

export default function VoteRoute() {
  const { token } = useLocalSearchParams<{ token: string }>();
  return <VotePage token={token} />;
}
