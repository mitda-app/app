import { useLocalSearchParams } from 'expo-router';

import { api } from '@convex/_generated/api';
import { HOUR } from '@convex/lib/time';
import { t } from '@/i18n';
import { PlaceDetail } from '@/screens/place';
import { queryClock } from '@/utils/clock';
import { DEFAULT_CITY_NAME } from '@/utils/entry';
import { indexLive, ogImage, pageMeta, quick } from '@/utils/seo';
import { snippet } from '@/utils/structured-data';

/** Search and link previews, rendered on the server (docs/tech/SEO.md): the place's name and the branded card. */
export async function generateMetadata(request: { url: string } | undefined, params: Record<string, string | string[]>) {
  const id = String(params.id);
  // An hour's bucket, so the server's query cache is shared between previews.
  const place = await quick(api.places.get, { id, now: queryClock(Date.now(), HOUR) });
  if (!place) return { title: 'mitda', robots: 'noindex' };
  const next = place.events.length ? ` ${t('map.events', { count: place.events.length })} in den nächsten zwei Wochen.` : '';
  return pageMeta({
    path: `/p/${id}`,
    title: `${place.name}, ${place.town || DEFAULT_CITY_NAME} · mitda`,
    // The venue's own words when there are some (as written, not the translation).
    description: place.description ? snippet(place.description) : `${place.address}.${next} Öffnungszeiten und Deals auf mitda.`,
    image: ogImage('p', id),
    index: indexLive,
    request,
  });
}

export default function PlaceRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PlaceDetail id={id} />;
}
