import type { LoaderFunction } from 'expo-server';
import { useLoaderData, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { HOUR } from '@convex/lib/time';
import { useHydrated } from '@/components/motion';
import { t } from '@/i18n';
import { PlaceDetail, type PlaceData } from '@/screens/place';
import { queryClock } from '@/utils/clock';
import { DEFAULT_CITY_NAME } from '@/utils/entry';
import { appMeta, ogImage, pageMeta, quick } from '@/utils/seo';
import { forHtml, snippet } from '@/utils/structured-data';

// An hour's bucket, so the server's query cache is shared between the preview, the first HTML and other visitors.
const placeNow = (id: string) => quick(api.places.get, { id, now: queryClock(Date.now(), HOUR) });

/** The Place for the first HTML (docs/tech/SEO.md): crawlers that run no script read the page too. */
export const loader: LoaderFunction<PlaceData | null> = async (_request, params) => forHtml(await placeNow(String(params.id)));

/** Search and link previews, rendered on the server (docs/tech/SEO.md): the place's name and the branded card. */
export async function generateMetadata(request: { url: string } | undefined, params: Record<string, string | string[]>) {
  const id = String(params.id);
  const place = await placeNow(id);
  if (!place) return appMeta('mitda');
  return pageMeta({
    path: `/p/${id}`,
    title: `${place.name}, ${place.town || DEFAULT_CITY_NAME} · mitda`,
    // The venue's own words when there are some (as written, not the translation).
    description: place.description ? snippet(place.description) : t('place.ogDescription', { address: place.address, count: place.events.length }),
    image: ogImage('p', id),
    request,
  });
}

export default function PlaceRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // The loader's Place is in the server's HTML only; opened inside the running app the live query alone is faster (as `/v/<token>`).
  const [served] = useState(!useHydrated());
  return served ? <Served id={id} /> : <PlaceDetail id={id} />;
}

/** The page as the server rendered it: it starts from the Place in that HTML (`loader`). */
function Served({ id }: { id: string }) {
  return <PlaceDetail id={id} initial={useLoaderData<typeof loader>()} />;
}
