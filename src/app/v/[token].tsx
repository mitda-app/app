import type { LoaderFunction } from 'expo-server';
import { useQuery } from 'convex/react';
import { useLoaderData, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { isPlanCode } from '@convex/lib/plan';
import { DetailMissing } from '@/components/detail';
import { useHydrated } from '@/components/motion';
import { t } from '@/i18n';
import { VotePage } from '@/screens/vote';
import type { PlanView } from '@/screens/vote/options';
import { iosAppId, storeUrls } from '@/utils/app-links';
import { cardUrl } from '@/utils/site';
import { noindex, quick, siteUrl, tabTitle } from '@/utils/seo';

// The preview tags and the page's first HTML ask for the same plan within the same request: one query for both.
let asked: { token: string; at: number; plan: Promise<PlanView | null> } | undefined;
/** The plan as anyone with the link sees it (no device, no account), or null: slow or missing, the page must not wait. */
function planOf(token: string) {
  if (asked?.token !== token || Date.now() - asked.at > 2000) asked = { token, at: Date.now(), plan: quick(api.plans.get, { token }) };
  return asked.plan;
}

/**
 * The plan for the first HTML (docs/tech/SHARING.md "Server-rendered"): the friend who taps the link sees who asks and
 * what about before the app's script has loaded. Nothing of the viewer's is in it; the page's live query adds that.
 */
export const loader: LoaderFunction<PlanView | null> = (_request, params) => planOf(String(params.token));

/**
 * Link preview for WhatsApp & co., rendered on the server. The image is the same card as share option B. With an App
 * Store listing, Safari also shows its smart banner, which opens this page in the app (docs/tech/CONVERSION.md).
 */
export async function generateMetadata(request: { url: string } | undefined, params: Record<string, string | string[]>) {
  const token = String(params.token);
  const name = (await planOf(token))?.creatorName ?? null;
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

/** The page as the server rendered it: it starts from the plan in that HTML (`loader`). */
function Served({ token }: { token: string }) {
  const plan = useLoaderData<typeof loader>();
  // Opened by its short code: the plan in the HTML knows its link.
  return plan || !isPlanCode(token) ? <VotePage token={plan?.token ?? token} initial={plan} /> : <ByCode code={token} />;
}

/**
 * `/v/<code>`, the address typed off the share card (docs/tech/SHARING.md "Short code"): the code is looked up once and
 * the page then runs on the plan's link, as if that had been opened, so the device remembers the link, votes with it
 * and shares it on. Until it is known the page's own loading look shows; an unknown code is the page's "not found".
 */
function ByCode({ code }: { code: string }) {
  const plan = useQuery(api.plans.get, { token: code });
  return plan ? <VotePage token={plan.token} initial={plan} /> : <DetailMissing loading={plan === undefined} title={t('vote.notFound')} />;
}

export default function VoteRoute() {
  const { token } = useLocalSearchParams<{ token: string }>();
  // The loader's plan is in the server's HTML only. Opened inside the running app (web or native), the live query alone
  // is the faster way: asking the web server first would only add a round trip. Decided once per mount.
  const [served] = useState(!useHydrated());
  return served ? <Served token={token} /> : isPlanCode(token) ? <ByCode code={token} /> : <VotePage token={token} />;
}
