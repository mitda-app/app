// The evening sheet (/kino-evening, mock-up kino-4.html, screens 4 to 6): a film's evening in the plan's steps.
// "Wann?" (the day, the times up for the vote), "Euer Abend" (the evening around the first of them), then the plan's
// own sharing. One sheet for the flow, as making a plan or an invitation in Pläne.
import { useMutation, useQuery } from 'convex/react';
import { openBrowserAsync } from 'expo-web-browser';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { HOUR, MIN } from '@convex/lib/time';
import { Button } from '@/components/button';
import { DealLine } from '@/components/card-frame';
import { DayStrip } from '@/components/day-strip';
import { ListRow, Section } from '@/components/form';
import { IconButton } from '@/components/icon-button';
import { Swap } from '@/components/motion';
import { Sheet } from '@/components/sheet';
import { Skeleton } from '@/components/skeleton';
import { filmPoster, space, touchTarget } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useNear } from '@/hooks/use-near';
import { useSharePlan } from '@/hooks/use-share-plan';
import { i18n, t } from '@/i18n';
import { Stub } from '@/screens/manage/page';
import { Track } from '@/screens/plans/sheet';
import { useShareBody } from '@/screens/share';
import { queryClock } from '@/utils/clock';
import { ageNote } from '@/utils/deal-note';
import { formatDay, formatTime, nightKey } from '@/utils/format';
import { guestToken } from '@/utils/guest';
import { haptic } from '@/utils/haptics';
import { errorCode } from '@/utils/manage-error';
import { metersTo, near } from '@/utils/near';

import type { FilmPageData } from './film';
import { closingText, dayHead, FilmPoster, filmLine, nightsFrom } from './parts';

type Step = 'when' | 'evening';
/** How far the line has come on each step: a plan starts with a head start (`Track`), the evening is where it opens. */
const PROGRESS: Record<Step, number> = { when: 0.36, evening: 0.72 };
/** Most showings a plan takes (convex/cinema.ts `asEvents`). */
const PICK_MAX = 5;
/** Times ticked when a day opens: the group settles it in one round (default effect). */
const PRESET = 2;
// shortcut: a film of unknown length ends about this long after its start, for "Danach" only; the line says no end then.
const UNKNOWN_RUN = 2.5 * HOUR;

type Showing = FilmPageData['showings'][number];

/**
 * The evening of a film, in steps (owner, 2026-12-20: the steps of making a plan or an invitation).
 * 1. "Wann?": the film's poster beside the title, the plan's three points (`Track`), the days it runs (`DayStrip`,
 *    only with more than one), and that day's times as rows to tick, each with its end. The first two are ticked.
 *    Several make a vote, one is the time.
 * 2. "Euer Abend" (back leads to 1): the evening around the first ticked time: leaving (only with the device's
 *    position, within walking distance), the film with its end, where it goes on after (the nearest open bar, one with
 *    a deal first; ⇄ takes the next). "Wer ist mitda?" is the one filled action, Tickets the quiet one under it.
 * 3. The plan exists: the sheet turns into the plan's own sharing (`useShareBody`).
 * `now`: the film page's clock, so the film comes from its cache.
 * Motion: between the steps the title cross-fades and the content swaps (`Swap`), the line glides on.
 */
export function EveningSheet({ filmId, now: given }: { filmId?: string; now?: number }) {
  const { age } = useAge();
  const { pos } = useNear();
  const [now] = useState(() => given ?? queryClock());
  const film = useQuery(api.cinema.film, filmId ? { id: filmId, now } : 'skip');
  const [step, setStep] = useState<Step>('when');

  // The film's showings by night, in time order.
  const nights = useMemo(() => {
    const by = new Map<string, Showing[]>();
    for (const s of film?.showings ?? []) by.set(nightKey(s.startsAt), [...(by.get(nightKey(s.startsAt)) ?? []), s]);
    return [...by];
  }, [film]);
  const [night, setNight] = useState<string>();
  const shows = (nights.find(([key]) => key === night) ?? nights[0])?.[1] ?? [];
  const [picked, setPicked] = useState<string[]>();
  const chosen = picked ?? shows.slice(0, PRESET).map((s) => s._id);
  const toggle = (id: string) => setPicked(chosen.includes(id) ? chosen.filter((x) => x !== id) : chosen.length < PICK_MAX ? [...chosen, id] : chosen);
  // Another day starts over with its own first two.
  const pickNight = (key: string) => {
    setNight(key);
    setPicked(undefined);
  };
  // In time order, so the vote lists them as the evening runs.
  const ids = shows.filter((s) => chosen.includes(s._id)).map((s) => s._id);
  const showing = shows.find((s) => s._id === ids[0]);
  const cinema = film?.cinemas.find((c) => c._id === showing?.placeId);
  const at = showing ? (showing.endsAt ?? showing.startsAt + UNKNOWN_RUN) : 0;
  // Asked from step 1 on, so the evening is there when the step opens.
  const after = useQuery(api.cinema.after, showing ? { placeId: showing.placeId, at, age } : 'skip');
  const [turn, setTurn] = useState(0);
  const spot = after?.length ? after[turn % after.length] : undefined;

  const toEvents = useMutation(api.cinema.asEvents);
  const [token, setToken] = useState<string>();
  const { shareOffer, busy, error } = useSharePlan({ onMade: setToken });
  const sharing = useShareBody(token);
  const [making, setMaking] = useState(false);
  const [failed, setFailed] = useState<string>();
  const ask = async () => {
    setFailed(undefined);
    setMaking(true);
    try {
      const eventIds = await toEvents({ showingIds: ids, guestToken: guestToken() });
      await shareOffer({ eventIds, placeIds: [] });
    } catch (e) {
      haptic.error();
      const code = errorCode(e);
      setFailed(code === 'gone' ? t('kino.gone') : code === 'rate limited' ? t('plan.tooMany') : t('plan.error'));
    }
    setMaking(false); // not in a `finally`: the compiler skips a component with one
  };

  if (film === null || (film && !film.onNow)) return <Sheet title={film ? t('kino.ended', { title: film.title }) : t('kino.unknown')} />;
  if (!film || !shows.length) {
    return (
      <Sheet title={t('kino.evening')}>
        <Skeleton height={touchTarget * 3} />
      </Sheet>
    );
  }
  if (token) {
    return (
      <Sheet kind={sharing.kind} hero={sharing.hero} title={sharing.title} body={sharing.body} status={sharing.status} actions={<View style={{ gap: space.sm }}>{sharing.actions}</View>}>
        <View style={{ gap: space.lg }}>{sharing.children}</View>
      </Sheet>
    );
  }

  const walk = pos && cinema ? near(metersTo(pos, cinema), i18n.locale) : undefined;
  const walkMin = walk && 'walkMin' in walk ? walk.walkMin : undefined;
  const status = failed ?? (error ? t(error) : undefined);
  const offsetOf = (s: Showing) => nightsFrom(s.startsAt, now);
  // "Heute · 18:40 oder 19:30": the day and the times up for the vote, under "Euer Abend".
  const picks = shows.filter((s) => chosen.includes(s._id)).map((s) => formatTime(s.startsAt));
  const dayWord = dayHead(offsetOf(shows[0]), shows[0].startsAt);
  const track = <Track deal={false} steps={[t('kino.step.done'), t('plan.step.ask'), t('plan.step.set')]} progress={PROGRESS[step]} />;

  const body = {
    when: {
      title: t('kino.whenAsk'),
      line: [film.title, filmLine({ minutes: film.minutes, fsk: null, cast: null })].filter(Boolean).join(' · '),
      actions: <Button label={t('kino.onward')} disabled={!ids.length} onPress={() => setStep('evening')} />,
      footnote: t('kino.voteNote'),
      children: (
        <View style={{ gap: space.lg }}>
          {track}
          {nights.length > 1 ? (
            <DayStrip
              label={t('kino.day')}
              options={nights.map(([key, list]) => {
                const offset = offsetOf(list[0]);
                return { value: key, label: offset === 0 ? t('kino.today') : offset === 1 ? t('kino.tomorrow') : formatDay(list[0].startsAt), accessibilityLabel: dayHead(offset, list[0].startsAt) };
              })}
              value={nightKey(shows[0].startsAt)}
              onChange={pickNight}
            />
          ) : null}
          <Swap id={nightKey(shows[0].startsAt)}>
            <Section>
              {shows.map((s) => {
                const on = chosen.includes(s._id);
                const time = s.ov ? `${formatTime(s.startsAt)} · ${t('kino.ov')}` : formatTime(s.startsAt);
                return (
                  <ListRow
                    key={s._id}
                    accessibilityRole="checkbox"
                    meta={film.cinemas.length > 1 ? film.cinemas.find((c) => c._id === s.placeId)?.name : undefined}
                    title={time}
                    subtitle={s.endsAt ? t('kino.ends', { time: formatTime(s.endsAt) }) : undefined}
                    selected={on}
                    accessory={on ? 'check' : null}
                    onPress={() => toggle(s._id)}
                  />
                );
              })}
            </Section>
          </Swap>
        </View>
      ),
    },
    evening: {
      title: t('kino.eveningTitle'),
      line: `${dayWord} · ${picks.join(` ${t('kino.or')} `)}`,
      actions: (
        <View style={{ gap: space.sm }}>
          <Button icon="share" label={t('plan.ask')} busy={busy || making} onPress={ask} />
          {showing?.ticketUrl ? <Button variant="plain" icon="tickets" label={t('kino.tickets')} onPress={() => openBrowserAsync(showing.ticketUrl!)} /> : null}
        </View>
      ),
      footnote: undefined,
      children: showing ? (
        <View style={{ gap: space.lg }}>
          {track}
          <Section>
            {walkMin !== undefined && cinema ? (
              <ListRow leading={<Stub time={showing.startsAt - walkMin * MIN} />} title={t('kino.leave')} subtitle={t('near.walk', { min: walkMin })} />
            ) : null}
            <ListRow leading={<Stub time={showing.startsAt} />} title={film.title} subtitle={showing.endsAt ? t('kino.ends', { time: formatTime(showing.endsAt) }) : undefined} />
            {spot ? (
              <ListRow
                leading={<Stub time={at + spot.min * MIN} />}
                title={t('kino.afterAt', { name: spot.name })}
                subtitle={[t('kino.afterWalk', { min: spot.min }), spot.until === null ? null : t('kino.openUntil', { time: closingText(spot.until) })].filter(Boolean).join(' · ')}
                below={spot.deal ? <DealLine compact tier={{ minGroupSize: spot.deal.minGroupSize, perk: spot.deal.perk, ...ageNote(spot.deal.ageMin, spot.deal.alcoholFree?.perk, age) }} /> : undefined}
                trailing={after && after.length > 1 ? <IconButton icon="shuffle" label={t('kino.swap')} onPress={() => setTurn((n) => n + 1)} /> : undefined}
              />
            ) : null}
          </Section>
        </View>
      ) : null,
    },
  }[step];

  return (
    <Sheet
      title={body.title}
      titleLines={1}
      body={body.line}
      art={step === 'when' ? <FilmPoster film={film} width={filmPoster.row} /> : undefined}
      onBack={step === 'evening' ? () => setStep('when') : undefined}
      status={{ text: status, error: true }}
      footnote={body.footnote}
      actions={<Swap id={step}>{body.actions}</Swap>}>
      <Swap id={step}>{body.children}</Swap>
    </Sheet>
  );
}
