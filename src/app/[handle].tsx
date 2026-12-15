import { useQuery } from 'convex/react';
import { Redirect, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { parseHandle } from '@convex/lib/placePage';
import { HOUR } from '@convex/lib/time';
import { ThemedView } from '@/components/themed-view';
import { t } from '@/i18n';
import { PlaceLink, PlaceLinkPage } from '@/screens/place-link';
import { queryClock } from '@/utils/clock';
import { appMeta, indexLive, ogImage, pageMeta, quick } from '@/utils/seo';
import { snippet } from '@/utils/structured-data';

import NotFound from './+not-found';

/** Search and link previews, rendered on the server (docs/tech/SEO.md): the Place's name and its branded card. */
export async function generateMetadata(request: { url: string } | undefined, params: Record<string, string | string[]>) {
  const segment = String(params.handle);
  const place = parseHandle(segment) ? await quick(api.placePage.get, { segment, now: queryClock(Date.now(), HOUR) }) : null;
  if (!place) return appMeta(t('site.lost.missing.title'));
  return pageMeta({
    path: `/@${place.handle}`,
    title: `${place.name} · mitda`,
    description: place.description ? snippet(place.description) : t('placeLink.og', { name: place.name }),
    image: ogImage('p', place._id),
    index: indexLive,
    request,
  });
}

/** In the app the address opens the Place's own page: the link page is for people who do not have the app. */
function InApp({ segment }: { segment: string }) {
  const [now] = useState(() => queryClock());
  const place = useQuery(api.placePage.get, { segment, now });
  if (place === undefined) return <ThemedView style={{ flex: 1 }} />;
  if (!place) return <NotFound />;
  // Not live yet: the Place has no page of its own to open, so its team previews the link page here too.
  if (place.preview) return <PlaceLinkPage place={place} now={now} />;
  return <Redirect href={`/p/${place._id}` as Href} />;
}

/**
 * mitda.de/@handle: a Place's link page (docs/tech/PLACE_LINK.md). The one dynamic route at the root, so every other
 * unknown address lands here too: without the @ it is the 404, as before.
 */
export default function HandleRoute() {
  const { handle } = useLocalSearchParams<{ handle: string }>();
  if (!parseHandle(handle)) return <NotFound />;
  return process.env.EXPO_OS === 'web' ? <PlaceLink segment={handle} /> : <InApp segment={handle} />;
}
