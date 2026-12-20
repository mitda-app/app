// A cinema's block on its place page (mock-up kino-2.html, screen 5): the place as a way into the evening.
import { useQuery } from 'convex/react';
import type { Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { HOUR } from '@convex/lib/time';
import { Badge } from '@/components/badge';
import { DetailChapter } from '@/components/detail';
import { ListRow, Section } from '@/components/form';
import { Appear } from '@/components/motion';
import { Rail } from '@/components/rail';
import { RailCard } from '@/components/rail-card';
import { pageContent } from '@/components/page';
import { useAge } from '@/hooks/use-age';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';

import { closingText, FilmRow, openEvening, useProgramme } from './parts';

/** Films shown on the page; the rest are one row away. */
const SHOWN = 2;

/**
 * "Läuft heute" on a cinema's place page: its cheap day ("Montags Kinotag"), the first two films with their times, a
 * row to all of today's on /kino, then "Danach, ums Eck": open places around it with their deals, from about three hours
 * on (a film's end). Nothing at all unless the place shows films today. It arrives with `Appear` once its data is there.
 */
export function PlaceProgramme({ placeId }: { placeId: Id<'places'> }) {
  const { age } = useAge();
  const { data, now } = useProgramme(0, placeId);
  // Fixed per mount: an evening's place does not move with the clock.
  const [at] = useState(() => queryClock(Date.now() + 3 * HOUR));
  const films = data?.films ?? [];
  const after = useQuery(api.cinema.after, films.length ? { placeId, at, age } : 'skip');
  if (!data || !films.length) return null;
  const cinema = data.cinemas.find((c) => c._id === placeId);
  return (
    <Appear style={{ gap: pageContent.gap }}>
      <DetailChapter title={t('kino.today2')} />
      {cinema?.discountDay ? (
        <View style={{ flexDirection: 'row' }}>
          <Badge label={t('kino.cheapDay', { day: t(`kino.weekly.${cinema.discountDay}`) })} />
        </View>
      ) : null}
      <Section>
        {films.slice(0, SHOWN).map((film) => (
          <FilmRow key={film._id} film={film} cinemas={data.cinemas} onPick={(s) => openEvening(s, 0, now, placeId)} />
        ))}
        <ListRow title={t('kino.allFilms', { count: films.length })} href={{ pathname: '/kino', params: { place: placeId } } as Href} />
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
                tier={p.deal ? { minGroupSize: p.deal.minGroupSize, perk: p.deal.perk } : null}
              />
            ))}
          </Rail>
        </Appear>
      ) : null}
    </Appear>
  );
}
