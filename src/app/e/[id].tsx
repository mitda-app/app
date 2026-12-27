import type { LoaderFunction } from 'expo-server';
import { useLoaderData, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { api } from '@convex/_generated/api';
import { useHydrated } from '@/components/motion';
import { t } from '@/i18n';
import { EventDetail, type EventData } from '@/screens/event';
import { trackUse } from '@/utils/funnel';
import { appMeta, ogImage, pageMeta, quick } from '@/utils/seo';
import { eventLine, forHtml, snippet } from '@/utils/structured-data';

/** The event for the first HTML (docs/tech/SEO.md): crawlers that run no script read the page too. */
export const loader: LoaderFunction<EventData | null> = async (_request, params) => forHtml(await quick(api.events.get, { id: String(params.id) }));

/** Search and link previews, rendered on the server (docs/tech/SEO.md): the event's own title and the branded card. */
export async function generateMetadata(request: { url: string } | undefined, params: Record<string, string | string[]>) {
  const id = String(params.id);
  const event = await quick(api.events.get, { id });
  if (!event) return appMeta('mitda');
  return pageMeta({
    path: `/e/${id}`,
    title: `${event.title} · mitda`,
    // The venue's own words when there are some (as written, not the translation).
    description: event.description ? snippet(event.description) : t('event.ogDescription', { line: eventLine(event) }),
    image: ogImage('e', id),
    index: !event.cancelled,
    request,
  });
}

export default function EventRoute() {
  const { id, src } = useLocalSearchParams<{ id: string; src?: string }>();
  // Came from someone's Instagram story (src/utils/share.ts `shareStory`): the Numbers page counts it.
  useEffect(() => {
    if (src === 'story') trackUse('storyOpen');
  }, [src]);
  // The loader's event is in the server's HTML only; opened inside the running app the live query alone is faster (as `/v/<token>`).
  const [served] = useState(!useHydrated());
  return served ? <Served id={id} /> : <EventDetail id={id} />;
}

/** The page as the server rendered it: it starts from the event in that HTML (`loader`). */
function Served({ id }: { id: string }) {
  return <EventDetail id={id} initial={useLoaderData<typeof loader>()} />;
}
