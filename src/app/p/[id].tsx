import { useLocalSearchParams } from 'expo-router';

import { api } from '@convex/_generated/api';
import { PlaceDetail } from '@/screens/place';
import { indexLive, ogImage, pageMeta, quick } from '@/utils/seo';

/** Search and link previews, rendered on the server (docs/tech/SEO.md): the place's name and the branded card. */
export async function generateMetadata(request: { url: string } | undefined, params: Record<string, string | string[]>) {
  const id = String(params.id);
  // An hour's bucket, so the server's query cache is shared between previews.
  const place = await quick(api.places.get, { id, now: Math.floor(Date.now() / 3_600_000) * 3_600_000 });
  if (!place) return { title: 'mitda', robots: 'noindex' };
  const next = place.events.length ? ` ${place.events.length === 1 ? 'Ein Event' : `${place.events.length} Events`} in den nächsten zwei Wochen.` : '';
  return pageMeta({
    path: `/p/${id}`,
    title: `${place.name}, ${place.town || 'Chemnitz'} – mitda`,
    description: `${place.address}.${next} Öffnungszeiten, Deals und was heute los ist: auf mitda.`,
    image: ogImage('p', id),
    index: indexLive,
    request,
  });
}

export default function PlaceRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PlaceDetail id={id} />;
}
