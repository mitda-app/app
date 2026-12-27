import type { LoaderFunction } from 'expo-server';
import { useLoaderData, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { HOUR } from '@convex/lib/time';
import { useHydrated } from '@/components/motion';
import { t } from '@/i18n';
import { FilmPage, type FilmPageData } from '@/screens/kino/film';
import { filmLine } from '@/screens/kino/parts';
import { queryClock } from '@/utils/clock';
import { appMeta, pageMeta, quick } from '@/utils/seo';

// An hour's bucket, so the server's query cache is shared between the preview, the first HTML and other visitors.
const filmNow = (id: string) => quick(api.cinema.film, { id, now: queryClock(Date.now(), HOUR) });

/** The film for the first HTML (docs/tech/SEO.md): crawlers that run no script read the page too. */
export const loader: LoaderFunction<FilmPageData | null> = (_request, params) => filmNow(String(params.id));

/** Search and link previews, rendered on the server (docs/tech/SEO.md): the film's title, its facts, its poster. */
export async function generateMetadata(request: { url: string } | undefined, params: Record<string, string | string[]>) {
  const id = String(params.id);
  const film = await filmNow(id);
  if (!film) return appMeta('mitda');
  return pageMeta({
    path: `/f/${id}`,
    title: t('kino.ogTitle', { title: film.title }),
    description: filmLine(film) ?? t('kino.ogBody', { title: film.title }),
    image: film.poster ?? undefined,
    index: film.onNow,
    request,
  });
}

export default function FilmRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // The loader's film is in the server's HTML only; opened inside the running app the live query alone is faster (as `/v/<token>`).
  const [served] = useState(!useHydrated());
  return served ? <Served id={id} /> : <FilmPage id={id} />;
}

/** The page as the server rendered it: it starts from the film in that HTML (`loader`). */
function Served({ id }: { id: string }) {
  return <FilmPage id={id} initial={useLoaderData<typeof loader>()} />;
}
