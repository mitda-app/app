// A film's page (/f/<id>): the same mould as an event or place page, the poster as its picture. A film that has run
// out, or an address we don't know, is never a dead end: what is on instead, and the app's own ways on.
import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { Stack, type Href } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { HOUR } from '@convex/lib/time';
import { Button } from '@/components/button';
import { Block } from '@/components/card';
import { AboutText } from '@/components/about-text';
import { DecisionLine, DetailChapter, DetailEyebrow, DetailFooter, DetailPage, DetailSkeleton, heroOf } from '@/components/detail';
import { ListRow, Section } from '@/components/form';
import { Swap } from '@/components/motion';
import { Page, PageTitle } from '@/components/page';
import { Rail } from '@/components/rail';
import { Message } from '@/components/screen-state';
import { ShareButton } from '@/components/share-button';
import { ThemedText } from '@/components/themed-text';
import { categoryColor, filmPoster, unfitOpacity } from '@/constants/theme';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { formatTime, nightKey } from '@/utils/format';

import { dayHead, FilmPoster, filmLine, nightsFrom, openEvening, useNextProgramme, type Film } from './parts';
import { FilmCard } from './rail';

export type FilmPageData = NonNullable<FunctionReturnType<typeof api.cinema.film>>;
const FILM = ['film'];
/** Films offered instead of one that has run out: a shelf, not a list to weigh. */
const INSTEAD = 6;

/** A night's times as one line, "18:40 · 19:30 · 19:50 OV"; with several cinemas one line each, under its name. */
function timesText(shows: FilmPageData['showings'], cinemas: FilmPageData['cinemas']) {
  const line = (list: typeof shows) => list.map((s) => (s.ov ? `${formatTime(s.startsAt)} ${t('kino.ov')}` : formatTime(s.startsAt))).join(' · ');
  if (cinemas.length < 2) return line(shows);
  return cinemas.flatMap((c) => {
    const at = shows.filter((s) => s.placeId === c._id);
    return at.length ? [`${c.name}: ${line(at)}`] : [];
  }).join('\n');
}

/**
 * `/f/<id>`. On: the poster, the title with the film's facts, "Wann" (a timetable:
 * each day with its times, to read, nothing to press; mock-up kino-3.html, screen 5), "Worum geht’s?" (the distributor's text, cut with "Mehr"), "Über den Film" (cast, director, age, year, country),
 * "Mehr bei CineStar" (their words on the film stay theirs, so it links), the source as small print. The bar is
 * split (owner, 2026-12-20): Tickets for the next showing, smaller and tonal, then "Wer ist mitda?", which opens the
 * evening sheet on "Wann?" (a time is chosen there, once), and Teilen as its icon.
 * Ended or unknown: `FilmEnded`. The skeleton fades into the page (MOTION.md §3).
 * `initial`: what the web server read for the first HTML (the route's `loader`), until the live query answers; null there is "not known".
 */
export function FilmPage({ id, initial }: { id: string; initial?: FilmPageData | null }) {
  // Fixed per mount so the subscription isn't recreated every render; the evening sheet asks with the same clock.
  const [now] = useState(() => queryClock());
  const live = useQuery(api.cinema.film, { id, now });
  const film = live === undefined ? (initial ?? undefined) : live;
  return (
    <Swap id={film === undefined ? 'loading' : film?.onNow ? 'film' : 'ended'} style={{ flex: 1 }}>
      {film === undefined ? <DetailSkeleton /> : film?.onNow ? <FilmOn film={film} now={now} /> : <FilmEnded film={film} />}
    </Swap>
  );
}

function FilmOn({ film, now }: { film: FilmPageData; now: number }) {
  const path = `/f/${film._id}`;
  const next = film.showings[0];
  // The showings by night.
  const nights = new Map<string, FilmPageData['showings']>();
  for (const s of film.showings) nights.set(nightKey(s.startsAt), [...(nights.get(nightKey(s.startsAt)) ?? []), s]);
  // Under the title only the runtime, which plans the evening; the rest is its own chapter (owner, 2026-12-20).
  const runtime = filmLine({ minutes: film.minutes, fsk: null, cast: null });
  const about = [
    [t('kino.people'), film.people.join(', ')],
    [t('kino.director'), film.director],
    [t('kino.age'), filmLine({ minutes: null, fsk: film.fsk, cast: null })],
    [t('kino.year'), film.year ? String(film.year) : null],
    [t('kino.country'), film.country],
  ].filter((f): f is [string, string] => !!f[1]);

  return (
    <DetailPage
      title={film.title}
      {...heroOf('event', { _id: film._id, title: film.title, image: film.poster, noImage: false, categories: FILM }, true)}
      tint={categoryColor(FILM).soft}
      bar={
        <>
          {/* Owner, 2026-12-20: the bar is split, Tickets the smaller tonal button beside the filled one. */}
          {next.ticketUrl ? <Button variant="tonal" icon="tickets" label={t('kino.tickets')} onPress={() => openBrowserAsync(next.ticketUrl!)} /> : null}
          <Button icon="share" label={t('plan.ask')} style={{ flex: 1 }} onPress={() => openEvening(film._id, now)} />
          {/* With Tickets in the bar Teilen would be a row of one tile: the bar keeps it. */}
          <ShareButton compact path={path} title={film.title} />
        </>
      }
      head={
        <PageTitle fit title={film.title} eyebrow={<DetailEyebrow badge={film.isNew ? t('kino.isNew') : null} words={film.genres} />}>
          {runtime ? <DecisionLine parts={[runtime]} /> : null}
        </PageTitle>
      }>
      {/* What decides first: when. To read; the sheet is where a time is chosen. */}
      <DetailChapter title={t('kino.when')} />
      <Section>
        {[...nights].map(([key, shows]) => (
          <ListRow key={key} title={dayHead(nightsFrom(shows[0].startsAt, now), Date.parse(key) + 12 * HOUR)} subtitle={timesText(shows, film.cinemas)} />
        ))}
      </Section>

      {/* The distributor's words, as CineStar shows them, with their source. Not translated: the feed is German only. */}
      {film.about ? <DetailChapter title={t('kino.story')} /> : null}
      <AboutText text={film.about ?? undefined} />

      {about.length ? <DetailChapter title={t('kino.about')} /> : null}
      {about.length ? (
        <Section>
          {about.map(([label, value]) => (
            <ListRow key={label} meta={label} title={value} />
          ))}
        </Section>
      ) : null}
      {film.url ? (
        <Section tiles>
          <ListRow accessibilityRole="link" icon="link" title={t('kino.more')} accessory="external" onPress={() => openBrowserAsync(film.url!)} />
        </Section>
      ) : null}

      <DetailFooter>
        <ThemedText variant="caption" tone="secondaryLabel">
          {t('kino.source')}
        </ThemedText>
        {film.aboutBy ? (
          <ThemedText variant="caption" tone="secondaryLabel">
            {t('kino.storyBy', { by: film.aboutBy })}
          </ThemedText>
        ) : null}
      </DetailFooter>
    </DetailPage>
  );
}

/** Films like this one first (a mood or a genre in common), then the rest, by next start. */
function instead(films: readonly Film[], like: FilmPageData | null) {
  const near = (f: Film) => !!like && (f.moods.some((m) => (like.moods as string[]).includes(m)) || f.genres.some((g) => like.genres.includes(g)));
  return films
    .filter((f) => f._id !== like?._id)
    .map((f, i) => ({ f, rank: (near(f) ? 0 : 1) * 1000 + i }))
    .sort((a, b) => a.rank - b.rank)
    .map((x) => x.f)
    .slice(0, INSTEAD);
}

/**
 * A film that is not on any more (`onNow` false), or an address we don't know (null): the poster dimmed, a friend with
 * one line, "Stattdessen im Kino" (tonight's, or tomorrow's once tonight is over), and the ways on that Entdecken
 * offers itself: "Überrasch mich" and tonight's feed.
 */
function FilmEnded({ film }: { film: FilmPageData | null }) {
  const { data, offset } = useNextProgramme(0);
  const others = instead(data?.films ?? [], film);
  return (
    <Page title={film?.title ?? t('kino.title')}>
      {/* The route's bar has no title (a film's page has its own); this page's title is the bar's. */}
      <Stack.Screen options={{ headerTitle: undefined }} />
      {film?.poster ? (
        <View style={{ alignItems: 'center', opacity: unfitOpacity }}>
          <FilmPoster film={film} width={filmPoster.rail} />
        </View>
      ) : null}
      {film ? (
        <Message icon="calm-blob" title={t('kino.ended', { title: film.title })} body={t('kino.endedBody')} />
      ) : (
        <Message icon="cheeky-blob" title={t('kino.unknown')} body={t('kino.unknownBody')} />
      )}
      {others.length ? (
        <Block title={t(offset === 1 ? 'kino.insteadTomorrow' : 'kino.instead')}>
          <Rail itemWidth={filmPoster.rail}>
            {others.map((f) => (
              <FilmCard key={f._id} film={f} line={f.showings.slice(0, 2).map((s) => formatTime(s.startsAt)).join(' · ')} />
            ))}
          </Rail>
        </Block>
      ) : null}
      <Block title={t('kino.orElse')}>
        <Section tiles>
          <ListRow icon="shuffle" title={t('feed.surprise')} subtitle={t('feed.surpriseAsk')} href={'/surprise' as Href} />
          {/* The web's link frame already ends the page with the way to the feed. */}
          {process.env.EXPO_OS === 'web' ? null : <ListRow icon="explore" title={t('common.toFeed')} href={'/' as Href} />}
        </Section>
      </Block>
    </Page>
  );
}
