// Kino (docs/tech/CINEMA.md, mock-up docs/design/mockups/kino-2.html): what the page, the evening sheet, Entdecken's
// rail and a cinema's place page share. A film is a poster on a shelf (`FilmShelf`, mock-up kino-4.html) that opens
// its page (/f/<id>); a time is chosen once, in the evening sheet's first step.
import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { router, type Href } from 'expo-router';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { clock } from '@convex/lib/hours';
import { DAY, HOUR } from '@convex/lib/time';
import { useLargeText } from '@/components/card-frame';
import { Media } from '@/components/media';
import { StaggerIn } from '@/components/stagger-in';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { filmPoster, radius, space } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useCity } from '@/hooks/use-city';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { formatDay, formatDayMonth, formatTime, nightKey } from '@/utils/format';

export type Programme = NonNullable<FunctionReturnType<typeof api.cinema.programme>>;
export type Film = Programme['films'][number];
type Cinema = Programme['cinemas'][number];
/** The days the page offers: today and the week after it (the cinema publishes about two, mostly empty past one). */
export const DAYS = 7;
const FILM = ['film'];
/** Minutes: a start this close reads as "in 45 Min.", a real option; a clock time further out doesn't. */
export const SOON = 60;
/** The programme day of Entdecken's day; only "tonight" and "tomorrow" have one. */
export const offsetOf = (range: string) => (range === 'tonight' ? 0 : range === 'tomorrow' ? 1 : null);
/** The day in the address (`?day=`), today for anything else. */
export const dayOf = (raw: string | undefined) => {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 && n < DAYS ? n : 0;
};
/** Showings by night (`nightKey`, the 06:00 rule), both in the order they came. */
export function byNight<T extends { startsAt: number }>(showings: readonly T[]) {
  const nights = new Map<string, T[]>();
  for (const s of showings) {
    const key = nightKey(s.startsAt);
    const night = nights.get(key);
    if (night) night.push(s);
    else nights.set(key, [s]);
  }
  return [...nights];
}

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

/** `useProgramme`, but a today with nothing left (late evening) gives tomorrow's: the rail and the place page never go blank. `offset` is the day shown. */
export function useNextProgramme(offset: number | null, placeId?: Id<'places'>) {
  const today = useProgramme(offset, placeId);
  const over = offset === 0 && !!today.data && !today.data.films.length;
  const next = useProgramme(over ? 1 : null, placeId);
  return over ? { ...next, offset: 1 } : { ...today, offset };
}

/** "Heute", then "Di.", "Mi.": the programme's day runs to 06:00, so after midnight "Heute" is still last evening. */
export function dayLabel(offset: number, now: number) {
  return offset === 0 ? t('kino.today') : formatDay(now - 6 * HOUR + offset * DAY);
}

/** How many programme nights after tonight's (the 06:00 rule) a showing is: the evening sheet's day. */
export const nightsFrom = (ms: number, now: number) => Math.round((Date.parse(nightKey(ms)) - Date.parse(nightKey(now))) / DAY);
/** "Heute", "Morgen", then "Di. 23.12." */
export function dayHead(offset: number, ms: number) {
  if (offset === 0) return t('kino.today');
  if (offset === 1) return t('kino.tomorrow');
  return `${formatDay(ms)} ${formatDayMonth(ms)}`;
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

/** A film's own page (`/f/<id>`), the one every film card opens. */
export const filmPath = (id: string) => `/f/${id}` as Href;

/** A fact said once and quietly, under a block's title: the cheap day. Never a pill above a list (owner, 2026-12-20). */
export function QuietLine({ text }: { text: string }) {
  return (
    <ThemedText variant="subhead" tone="secondaryLabel">
      {text}
    </ThemedText>
  );
}

/** Opens the evening sheet (`/kino-evening`) on its first step, "Wann?". `now`: the film page's clock, so the sheet asks the same query and it comes from the cache. */
export function openEvening(filmId: string, now: number) {
  router.push({ pathname: '/kino-evening', params: { film: filmId, now: String(now) } } as Href);
}

/**
 * A film's poster, 2:3 with the theme's corner; without one the film category's brand art, as every card has. Decorative:
 * the title beside or under it names the film.
 */
export function FilmPoster({ film, width }: { film: Pick<Film, '_id' | 'poster'>; /** Leave out to fill the column (a shelf's tile). */ width?: number }) {
  return (
    <View style={{ width, alignSelf: width === undefined ? 'stretch' : 'flex-start', borderRadius: radius.md, borderCurve: 'continuous', overflow: 'hidden' }}>
      <Media image={film.poster} kind="event" seed={film._id} categories={FILM} aspect={filmPoster.aspect} mark={width !== undefined && width < filmPoster.rail ? 'button' : 'art'} dot={false} />
    </View>
  );
}

/**
 * The one time under a poster, never cut: "in 45 Min." when the first start is within the hour (today only), "ab 19:00"
 * when there are several, the time itself when there is one, with "OV" when every showing left is in the original.
 * `soon`: whether it is the near one, which the tile says in the label colour.
 */
export function timeLine(film: Pick<Film, 'showings'>, now: number, offset: number) {
  const [first] = film.showings;
  const min = Math.round((first.startsAt - now) / 60_000);
  const soon = offset === 0 && min >= 0 && min <= SOON;
  const time = formatTime(first.startsAt);
  const text = soon ? t('kino.soon', { min }) : film.showings.length > 1 ? t('kino.from', { time }) : time;
  return { text: film.showings.every((s) => s.ov) ? `${text} · ${t('kino.ov')}` : text, soon };
}

/** One film on the shelf: its poster, the title on up to two lines, one time. The whole tile opens the film's page. */
function FilmTile({ film, now, offset }: { film: Film; now: number; offset: number }) {
  const line = timeLine(film, now, offset);
  return (
    <Touchable accessibilityRole="link" accessibilityLabel={`${film.title}, ${line.text}`} href={filmPath(film._id)} style={{ flex: 1, gap: space.xs }}>
      <FilmPoster film={film} />
      <ThemedText variant="label" numberOfLines={2}>
        {film.title}
      </ThemedText>
      <ThemedText variant="subhead" tone={line.soon ? 'label' : 'secondaryLabel'} numberOfLines={1} style={{ fontVariant: ['tabular-nums'] }}>
        {line.text}
      </ThemedText>
    </Touchable>
  );
}

/**
 * Films as a shelf of posters (mock-up kino-4.html, screen 1): three across, two at large text. A row is as tall as its
 * longest title, so every row starts level; a short last row keeps its columns. `max`: at most this many (a place page).
 * `stagger`: each tile staggers in (the Kino page; a block that arrives whole leaves it out).
 */
export function FilmShelf({ films, now, offset, stagger }: { films: readonly Film[]; now: number; offset: number; stagger?: boolean }) {
  const large = useLargeText();
  const across = large ? 2 : 3;
  const rows = Array.from({ length: Math.ceil(films.length / across) }, (_, r) => films.slice(r * across, r * across + across));
  return (
    <View style={{ gap: space.lg }}>
      {rows.map((row, r) => (
        <View key={row[0]._id} style={{ flexDirection: 'row', gap: space.md, alignItems: 'flex-start' }}>
          {Array.from({ length: across }, (_, i) => {
            const film = row[i];
            if (!film) return <View key={i} style={{ flex: 1 }} />;
            const tile = <FilmTile film={film} now={now} offset={offset} />;
            return (
              <View key={film._id} style={{ flex: 1 }}>
                {stagger ? <StaggerIn index={r * across + i}>{tile}</StaggerIn> : tile}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}
