// Kino (docs/tech/CINEMA.md, mock-up docs/design/mockups/kino-2.html): what the page, the evening sheet, Entdecken's
// rail and a cinema's place page share. A film is no entry of its own: no page, its showings are the way in.
import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { router, type Href } from 'expo-router';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { clock } from '@convex/lib/hours';
import { DAY, HOUR } from '@convex/lib/time';
import { Chip } from '@/components/chip';
import { ListRow } from '@/components/form';
import { Media } from '@/components/media';
import { ThemedText } from '@/components/themed-text';
import { filmPoster, radius, space } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useCity } from '@/hooks/use-city';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { formatDay, formatTime } from '@/utils/format';

export type Programme = NonNullable<FunctionReturnType<typeof api.cinema.programme>>;
export type Film = Programme['films'][number];
export type Showing = Film['showings'][number];
export type Cinema = Programme['cinemas'][number];
export type Mood = 'all' | 'big' | 'laugh' | 'kids' | 'ov';
export const MOODS: Mood[] = ['all', 'big', 'laugh', 'kids', 'ov'];
/** The days the page offers: today and the week after it (the cinema publishes about two, mostly empty past one). */
export const DAYS = 7;
const FILM = ['film'];

/**
 * One day's programme. `now`: the page's clock, handed to the evening sheet so its query is the same one and comes from
 * the cache; without it the clock ticks each minute, rounded (`queryClock`), so showings that started drop out.
 */
export function useProgramme(offset: number | null, placeId?: Id<'places'>, now?: number) {
  const { slug } = useCity();
  const { age } = useAge();
  const tick = queryClock(useNow(60_000, now === undefined && offset !== null));
  const clockNow = now ?? tick;
  const args = offset === null ? 'skip' : { citySlug: slug, now: clockNow, offset, placeId, age };
  return { data: useKept(useQuery(api.cinema.programme, args), `${slug}:${offset}:${placeId}:${age}`), now: clockNow };
}

/** The films of a mood. "Original": only films with an OV showing, and of those only the OV times. */
export function byMood(films: readonly Film[], mood: Mood): Film[] {
  if (mood === 'all') return [...films];
  if (mood === 'ov') return films.flatMap((f) => (f.showings.some((s) => s.ov) ? [{ ...f, showings: f.showings.filter((s) => s.ov) }] : []));
  return films.filter((f) => (f.moods as string[]).includes(mood));
}

/** "Heute", then "Di.", "Mi.": the programme's day runs to 06:00, so after midnight "Heute" is still last evening. */
export function dayLabel(offset: number, now: number) {
  return offset === 0 ? t('kino.today') : formatDay(now - 6 * HOUR + offset * DAY);
}

/** "2 Std. 31 · ab 12 · mit Zendaya": only the parts that are known. */
export function filmLine(film: Pick<Film, 'minutes' | 'fsk' | 'cast'>) {
  const m = film.minutes;
  const runtime = !m ? null : m < 60 ? t('kino.runtimeMin', { m }) : m % 60 === 0 ? t('kino.runtimeHours', { h: m / 60 }) : t('kino.runtime', { h: Math.floor(m / 60), m: m % 60 });
  const fsk = film.fsk === null ? null : film.fsk === 0 ? t('kino.fskAll') : t('kino.fsk', { age: film.fsk });
  return [runtime, fsk, film.cast && t('kino.cast', { name: film.cast })].filter(Boolean).join(' · ') || undefined;
}

/** A closing minute of the day ("offen bis 1 Uhr"): may run past midnight (≥ 1440). As in the hours' lines: "1", "1:30". */
export const closingText = (minute: number) => {
  const m = minute % 1440;
  return m % 60 === 0 ? t('hours.hour', { h: m / 60 }) : clock(m);
};

/** The cheap day, said only on that day: "Heute Kinotag", "Mi. Kinotag", or at which cinema when not all are. */
export function kinotagText(cinemas: readonly Cinema[], offset: number, now: number) {
  const cheap = cinemas.filter((c) => c.kinotag);
  if (!cheap.length) return undefined;
  if (cheap.length < cinemas.length) return t('kino.kinotagAt', { name: cheap[0].name });
  return offset === 0 ? t('kino.kinotag') : t('kino.kinotagOn', { day: dayLabel(offset, now) });
}

/** Opens the evening around one showing (`/kino-evening`, a sheet). */
export function openEvening(showing: Showing, offset: number, now: number, placeId?: string) {
  router.push({ pathname: '/kino-evening', params: { showing: showing._id, day: String(offset), now: String(now), ...(placeId && { place: placeId }) } } as Href);
}

/**
 * A film's poster, 2:3 with the theme's corner; without one the film category's brand art, as every card has. Decorative:
 * the title beside or under it names the film.
 */
export function FilmPoster({ film, width }: { film: Pick<Film, '_id' | 'poster'>; width: number }) {
  return (
    <View style={{ width, alignSelf: 'flex-start', borderRadius: radius.md, borderCurve: 'continuous', overflow: 'hidden' }}>
      <Media image={film.poster} kind="event" seed={film._id} categories={FILM} aspect={filmPoster.aspect} mark={width < filmPoster.rail ? 'button' : 'art'} dot={false} />
    </View>
  );
}

/**
 * The times of a film as chips: the next one ink (the default the eye lands on), the others quiet, an OV showing with
 * its tag. With more than one cinema in the list the times stand under each cinema's name.
 */
export function Times({ film, cinemas, onPick }: { film: Film; cinemas: readonly Cinema[]; onPick: (showing: Showing) => void }) {
  const groups = cinemas.length > 1 ? cinemas.map((c) => ({ cinema: c, shows: film.showings.filter((s) => s.placeId === c._id) })).filter((g) => g.shows.length) : [{ cinema: null, shows: film.showings }];
  const next = film.showings[0]?._id;
  return (
    <View accessibilityLabel={t('kino.timesLabel', { title: film.title })} style={{ flex: 1, gap: space.sm }}>
      {groups.map(({ cinema, shows }) => (
        <View key={cinema?._id ?? ''} style={{ gap: space.xs }}>
          {cinema ? (
            <ThemedText variant="caption" tone="secondaryLabel">
              {cinema.name}
            </ThemedText>
          ) : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
            {shows.map((s) => (
              <Chip key={s._id} label={formatTime(s.startsAt)} tag={s.ov ? t('kino.ov') : undefined} selected={s._id === next} onPress={() => onPick(s)} />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

/** One film in a `Section`: its poster, title, the line that decides, "Neu", and its times. */
export function FilmRow({ film, cinemas, onPick }: { film: Film; cinemas: readonly Cinema[]; onPick: (showing: Showing) => void }) {
  return (
    <ListRow
      leading={<FilmPoster film={film} width={filmPoster.row} />}
      title={film.title}
      subtitle={filmLine(film)}
      badges={film.isNew ? [{ label: t('kino.isNew'), tone: 'default' }] : undefined}
      below={<Times film={film} cinemas={cinemas} onPick={onPick} />}
    />
  );
}
