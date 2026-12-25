// A cinema's block on its place page (mock-up kino-2.html, screen 5): the place as a way into the evening.
import { useQuery } from 'convex/react';
import type { Href } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { HOUR } from '@convex/lib/time';
import { DetailChapter } from '@/components/detail';
import { ListRow, Section } from '@/components/form';
import { Appear } from '@/components/motion';
import { Rail } from '@/components/rail';
import { RailCard } from '@/components/rail-card';
import { pageContent } from '@/components/page';
import { useAge } from '@/hooks/use-age';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { ageNote } from '@/utils/deal-note';

import { QuietLine, closingText, FilmShelf, useNextProgramme } from './parts';

/** Films shown on the page, one row of the shelf; the rest are one row away. */
const SHOWN = 3;

/**
 * "Läuft heute" on a cinema's place page: its cheap day ("Montags Kinotag"), the first three films as posters, a
 * row to all of today's on /kino, then "Danach, ums Eck": open places around it with their deals, from about three hours
 * on (a film's end). Nothing at all unless the place shows films today. It arrives with `Appear` once its data is there.
 */
export function PlaceProgramme({ placeId }: { placeId: Id<'places'> }) {
  const { age } = useAge();
  const { data, now, offset } = useNextProgramme(0, placeId);
  // Fixed per mount: an evening's place does not move with the clock.
  const [soon] = useState(() => queryClock(Date.now() + 3 * HOUR));
  const films = data?.films ?? [];
  // Tomorrow's programme: after its first film, not three hours from tonight.
  const at = offset === 1 && films[0] ? queryClock(films[0].showings[0].startsAt + 3 * HOUR) : soon;
  const after = useQuery(api.cinema.after, films.length ? { placeId, at, age } : 'skip');
  if (!data || !films.length) return null;
  const cinema = data.cinemas.find((c) => c._id === placeId);
  return (
    <Appear style={{ gap: pageContent.gap }}>
      <DetailChapter title={t(offset === 1 ? 'kino.tomorrow2' : 'kino.today2')} />
      {cinema?.discountDay ? <QuietLine text={t('kino.cheapDay', { day: t(`kino.weekly.${cinema.discountDay}`) })} /> : null}
      <FilmShelf films={films.slice(0, SHOWN)} now={now} offset={offset ?? 0} />
      <Section>
        <ListRow icon="catFilm" title={t('kino.allFilms', { count: films.length })} href={{ pathname: '/kino', params: { place: placeId, day: String(offset ?? 0) } } as Href} />
      </Section>
      {after?.length ? (
        <Appear style={{ gap: pageContent.gap }}>
          <DetailChapter title={t('kino.next')} />
          <Rail>
            {after.map((p) => (
              <RailCard
                key={p._id}
                href={`/p/${p._id}` as Href}
                kind="place"
                id={p._id}
                title={p.name}
                image={p.image}
                credit={p.credit}
                crop={p.crop}
                noImage={p.noImage}
                categories={p.categories}
                line={[t('kino.afterWalk', { min: p.min }), p.until === null ? null : t('kino.openUntil', { time: closingText(p.until) })].filter(Boolean).join(' · ')}
                tier={p.deal ? { minGroupSize: p.deal.minGroupSize, perk: p.deal.perk, ...ageNote(p.deal.ageMin, p.deal.alcoholFree?.perk, age) } : null}
              />
            ))}
          </Rail>
        </Appear>
      ) : null}
    </Appear>
  );
}
