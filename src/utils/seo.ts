import { ConvexHttpClient } from 'convex/browser';
import type { FunctionReference, FunctionReturnType } from 'convex/server';
import type { Metadata } from 'expo-server';

import { iosAppId, launched, storeUrls } from '@/utils/app-links';
import { CONVEX_HTTP as HTTP } from '@/utils/origins';
import { clip, siteUrl } from '@/utils/structured-data';

export { siteUrl };

// Search and link previews (docs/tech/SEO.md). Everything here runs in `generateMetadata` on the server.

/** The branded 1200×630 preview picture (convex/card.tsx `og`): an event, a place, or one of the site pages by its path. */
export const ogImage = (kind: 'e' | 'p' | 's', id: string) => `${HTTP}/og?k=${kind}&id=${encodeURIComponent(id)}`;


/** Title, description, canonical, Open Graph, Twitter and the Safari app banner for one public page. */
export function pageMeta(o: { path: string; title: string; description: string; image?: string; index?: boolean; request?: { url: string } }): Metadata {
  const url = siteUrl(o.path, o.request);
  const { title, image } = o;
  const description = clip(o.description);
  const appId = iosAppId(storeUrls.ios);
  return {
    title,
    description,
    alternates: { canonical: url },
    ...(o.index === false && { robots: 'noindex' }),
    openGraph: { title, description, type: 'website', siteName: 'mitda', locale: 'de_DE', url, ...(image && { images: [{ url: image, width: 1200, height: 630, alt: title }] }) },
    twitter: { card: image ? 'summary_large_image' : 'summary', title, description, ...(image && { images: [image] }) },
    ...(appId && { itunes: { appId, appArgument: url } }),
  };
}

/** For a secret link (vote, list, invite, …): never in a search index, whatever its preview says. */
export const noindex = (): Metadata => ({ robots: 'noindex, nofollow' });

/** A browser tab's title: "<Page> · mitda", or "mitda" alone. Server (`appMeta`) and client (DocumentTitle) agree. */
export const tabTitle = (title?: string) => (!title || /^mitda( · |$)| · mitda$/.test(title) ? title || 'mitda' : `${title} · mitda`);

/** An app page (feed, map, settings, a sheet …): its title, and kept out of the index, as it is the same for nobody. */
export const appMeta = (title: string): Metadata => ({ title: tabTitle(title), robots: 'noindex' });

/** The curated lists, their authors and a Place's link page go into the index once the app is out (docs/tech/SEO.md "What is indexed"); previews work before. */
export const indexLive = launched;

/** One query from the server for a preview. Null on any failure or after `wait` ms: the page must not wait for it. */
export async function quick<Q extends FunctionReference<'query'>>(query: Q, args: Q['_args'], wait = 1500): Promise<FunctionReturnType<Q> | null> {
  try {
    const result = new ConvexHttpClient(process.env.EXPO_PUBLIC_CONVEX_URL!).query(query, args);
    return await Promise.race([result, new Promise<null>((done) => setTimeout(done, wait, null))]);
  } catch {
    return null;
  }
}
