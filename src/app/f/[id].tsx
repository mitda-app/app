import { useLocalSearchParams } from 'expo-router';

import { api } from '@convex/_generated/api';
import { HOUR } from '@convex/lib/time';
import { t } from '@/i18n';
import { FilmPage } from '@/screens/kino/film';
import { filmLine } from '@/screens/kino/parts';
import { queryClock } from '@/utils/clock';
import { appMeta, indexLive, pageMeta, quick } from '@/utils/seo';

/** Search and link previews, rendered on the server (docs/tech/SEO.md): the film's title, its facts, its poster. */
export async function generateMetadata(request: { url: string } | undefined, params: Record<string, string | string[]>) {
  const id = String(params.id);
  // An hour's bucket, so the server's query cache is shared between previews.
  const film = await quick(api.cinema.film, { id, now: queryClock(Date.now(), HOUR) });
  if (!film) return appMeta('mitda');
  return pageMeta({
    path: `/f/${id}`,
    title: t('kino.ogTitle', { title: film.title }),
    description: filmLine(film) ?? t('kino.ogBody', { title: film.title }),
    image: film.poster ?? undefined,
    index: indexLive && film.onNow,
    request,
  });
}

export default function FilmRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <FilmPage id={id} />;
}
