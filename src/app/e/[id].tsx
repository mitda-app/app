import { useLocalSearchParams } from 'expo-router';

import { api } from '@convex/_generated/api';
import { EventDetail } from '@/screens/event';
import { indexLive, ogImage, pageMeta, quick } from '@/utils/seo';
import { eventLine } from '@/utils/structured-data';

/** Search and link previews, rendered on the server (docs/tech/SEO.md): the event's own title and the branded card. */
export async function generateMetadata(request: { url: string } | undefined, params: Record<string, string | string[]>) {
  const id = String(params.id);
  const event = await quick(api.events.get, { id });
  if (!event) return { title: 'mitda', robots: 'noindex' };
  return pageMeta({
    path: `/e/${id}`,
    title: `${event.title} – mitda`,
    description: `${eventLine(event)}. Mit Freunden abstimmen und heimkommen mit der letzten Bahn: auf mitda.`,
    image: ogImage('e', id),
    index: indexLive && !event.cancelled,
    request,
  });
}

export default function EventRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EventDetail id={id} />;
}
