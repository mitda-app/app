// "Im Kino" on Entdecken (mock-up kino-2.html, screen 1): three posters, the next start close in time.
import type { Href } from 'expo-router';
import { View } from 'react-native';

import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { Appear } from '@/components/motion';
import { Rail } from '@/components/rail';
import { StaggerIn } from '@/components/stagger-in';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { filmPoster, space } from '@/constants/theme';
import { useLargeText } from '@/components/card-frame';
import { t } from '@/i18n';
import { formatTime } from '@/utils/format';

import { FilmPoster, kinotagText, openEvening, useProgramme, type Film } from './parts';

/** Three posters: more is a list to weigh, three are a choice. */
const SHOWN = 3;
const SOON = 60; // minutes: "in 45 Min." reads as a real option, a clock time further out doesn't

/** The card: poster, title, and when. A tap opens the evening around its next showing. */
function FilmCard({ film, line, onPress }: { film: Film; line: string; onPress: () => void }) {
  const large = useLargeText();
  return (
    <Touchable accessibilityRole="button" accessibilityLabel={`${film.title}, ${line}`} onPress={onPress} style={{ width: filmPoster.rail, gap: space.xs }}>
      <FilmPoster film={film} width={filmPoster.rail} />
      <ThemedText variant="label" numberOfLines={large ? 2 : 1}>
        {film.title}
      </ThemedText>
      <ThemedText variant="subhead" tone="secondaryLabel" numberOfLines={large ? 2 : 1}>
        {line}
      </ThemedText>
    </Touchable>
  );
}

/**
 * "Im Kino" with "Alle N" to /kino, then three poster cards by next start. Only the very next start within the hour
 * says "in 45 Min."; the others say their next two times. The cheap day, when it is one, once under the title.
 * `range`: Entdecken's day; only "tonight" and "tomorrow" have one. Nothing for other ranges, while loading, or without films.
 */
export function KinoRail({ range, play = true }: { range: string; /** False while the tab is in the background. */ play?: boolean }) {
  const offset = range === 'tonight' ? 0 : range === 'tomorrow' ? 1 : null;
  const { data, now } = useProgramme(offset);
  if (offset === null || !data?.films.length) return null;
  const cheap = kinotagText(data.cinemas, offset, now);
  const lineOf = (film: Film, i: number) => {
    const [first, second] = film.showings;
    const min = Math.round((first.startsAt - now) / 60_000);
    if (i === 0 && offset === 0 && min >= 0 && min <= SOON) return `${t('kino.soon', { min })} · ${formatTime(first.startsAt)}`;
    return [first, second].flatMap((s) => (s ? [formatTime(s.startsAt)] : [])).join(' · ');
  };
  return (
    <Appear style={{ gap: space.sm }}>
      <SectionHeader level="editorial" title={t('kino.rail')} accessory={<Button variant="plain" label={t('kino.all', { count: data.films.length })} href={{ pathname: '/kino', params: { day: String(offset) } } as Href} />} />
      {cheap ? (
        <View style={{ flexDirection: 'row' }}>
          <Badge label={cheap} />
        </View>
      ) : null}
      <Rail itemWidth={filmPoster.rail}>
        {data.films.slice(0, SHOWN).map((film, i) => (
          <StaggerIn key={film._id} index={i} play={play}>
            <FilmCard film={film} line={lineOf(film, i)} onPress={() => openEvening(film.showings[0], offset, now)} />
          </StaggerIn>
        ))}
      </Rail>
    </Appear>
  );
}
