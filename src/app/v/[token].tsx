import { ConvexHttpClient } from 'convex/browser';
import { useLocalSearchParams } from 'expo-router';

import { api } from '@convex/_generated/api';
import { t } from '@/i18n';
import { VotePage } from '@/screens/vote';
import { iosAppId, storeUrls } from '@/utils/app-links';
import { cardUrl } from '@/utils/site';

/** The planner's first name for the preview title. Null on any failure or after 1.5 s: the page must not wait for it. */
async function plannerOf(token: string) {
  try {
    const plan = new ConvexHttpClient(process.env.EXPO_PUBLIC_CONVEX_URL!).query(api.plans.get, { token });
    return await Promise.race([plan.then((p) => p?.creatorName ?? null), new Promise<null>((done) => setTimeout(done, 1500, null))]);
  } catch {
    return null;
  }
}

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
  return {
    title,
    description,
    openGraph: { title, description, type: 'website', siteName: 'mitda', url: request?.url, images: [image] },
    twitter: { card: 'summary_large_image' as const, title, description, images: [image.url] },
    ...(appId && { itunes: { appId, appArgument: request?.url } }),
  };
}

export default function VoteRoute() {
  const { token } = useLocalSearchParams<{ token: string }>();
  return <VotePage token={token} />;
}
