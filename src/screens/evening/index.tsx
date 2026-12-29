// A saved "Überrasch mich" evening by its link (/a/<token>, convex/evenings.ts `get`): public like a vote link, so it
// works on the web without an account. The same timeline as the surprise screen (src/screens/surprise/timeline.tsx).
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Mode } from '@convex/lib/surprise';
import { CITY_TZ, sameNight } from '@convex/lib/time';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { LegalNote } from '@/components/legal';
import { useLinkFrame } from '@/components/link-frame';
import { Appear, Swap } from '@/components/motion';
import { Page, PageTitle } from '@/components/page';
import { DetailMissing } from '@/components/detail';
import { SaveShareRow } from '@/components/save-share-row';
import { useGoBack } from '@/components/sheet';
import { Skeleton } from '@/components/skeleton';
import { StaggerIn } from '@/components/stagger-in';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { WebHomeMark } from '@/components/web-home-mark';
import { space, type } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useLegs } from '@/hooks/use-legs';
import { useRun } from '@/hooks/use-run';
import { useShareLink } from '@/hooks/use-share-link';
import { t } from '@/i18n';
import { useSignals } from '@/screens/crew';
import { EventCard, EventCardSkeleton, PlaceCard } from '@/screens/feed/event-card';
import { arrival, smartMode } from '@/screens/surprise/legs';
import { LegRow, spotOf, StopLabel } from '@/screens/surprise/timeline';
import { queryClock } from '@/utils/clock';
import { confirm } from '@/utils/confirm';
import { formatTime } from '@/utils/format';
import { forgetEvening, guestToken, rememberEvening } from '@/utils/guest';
import { haptic } from '@/utils/haptics';
import { errorText } from '@/utils/manage-error';
import { nightWeekday } from '@/utils/night';

type Evening = NonNullable<FunctionReturnType<typeof api.evenings.get>>;
type Stop = Evening['stops'][number];

/** Where a stop is and what it is called; null once it was taken down. */
const spot = (s: Stop) => (s.kind === 'place' ? s.place && spotOf({ kind: 'place', place: s.place }) : s.event && spotOf({ kind: 'event', event: s.event }));

/** "Lenas Abend" ("Jonas’ Abend"), or "Euer Abend" for the saver themself and for evenings saved without a name. */
export function eveningTitle(creatorName: string | null, mine: boolean) {
  if (!creatorName || mine) return t('eveningPage.title');
  return t(/[sßxz]$/i.test(creatorName) ? 'eveningPage.titleByS' : 'eveningPage.titleBy', { name: creatorName });
}

/** The share text, as on the surprise screen: "Unser Abend:" and a line per stop. */
const shareText = (stops: Stop[]) =>
  [
    t('surprise.shareHead'),
    ...stops.flatMap((s) => {
      const where = spot(s);
      return where ? [`${formatTime(s.at)} ${where.name}`] : [];
    }),
  ].join('\n');

/**
 * The evening page. Opening it keeps the link on this device (Pläne → "Eure Abende"), as the vote page does with plans;
 * a visitor's "Gemerkt" forgets it again (with undo). The saver (account or device) switches the ways between stops and
 * can delete the evening; everyone can share it. A stop taken down keeps its seat as "Nicht mehr verfügbar".
 */
export function EveningPage({ token }: { token: string }) {
  // Opened cold from the link (web): the page's foot has the legal pages.
  const framed = useLinkFrame();
  const goBack = useGoBack();
  const signals = useSignals();
  const toast = useToast();
  const shareLink = useShareLink();
  const { age } = useAge();
  const [device] = useState(guestToken);
  // Fixed per mount: a moving clock would resubscribe the query on every render.
  const [now] = useState(Date.now);
  const evening = useQuery(api.evenings.get, {
    token,
    // Rounded (utils/clock.ts): everyone opening the link in the same two minutes shares one cached answer.
    now: queryClock(now),
    guestToken: device,
  });
  const setMode = useMutation(api.evenings.setMode);
  const remove = useMutation(api.evenings.remove);
  const { run, busy, error, setError } = useRun();
  // The owner's picks show at once; the query's saved mode follows.
  const [modes, setModes] = useState<Record<number, Mode | undefined>>({});
  const [kept, setKept] = useState(true);
  const [leaving, setLeaving] = useState(false);

  const found = !!evening;
  useEffect(() => {
    if (found) rememberEvening(token);
  }, [found, token]);

  const stops = evening?.stops ?? [];
  // The way into stop i, live from the planner: leaving after the stop before, arriving by its time. None into stop 1 or
  // next to a stop that is gone. Its mode is the saved one (the saver's pick or the smart one at saving time).
  const legs = useLegs(
    stops.map((s, i) => {
      const [a, b] = [i > 0 ? spot(stops[i - 1]) : null, spot(s)];
      return a && b ? { from: a.at, to: b.at, arriveBy: s.at, leaveAfter: stops[i - 1].end ?? undefined } : null;
    }),
  );
  const modeOf = (i: number): Mode => modes[i] ?? stops[i]?.leg?.mode ?? smartMode(legs[i], stops[i]?.at ?? 0, 'walk');
  const arrived = stops.map((s, i) => (i === 0 ? { at: s.at, late: 0 } : arrival(legs[i]?.[modeOf(i)], s.at, s.kind)));

  // `leaving`: the deleted evening turns null a moment before the screen is gone; keep the skeleton instead of "not found".
  if (evening === null && !leaving) {
    return <DetailMissing title={t('eveningPage.notFound')} />;
  }

  const title = evening ? eveningTitle(evening.creatorName, evening.mine) : t('eveningPage.title'); // loading: the generic title holds the line, the real one cross-fades in
  const first = stops[0]?.at;
  const subtitle =
    first === undefined
      ? undefined
      : sameNight(first, now, CITY_TZ)
        ? t('eveningPage.today', { time: formatTime(first) })
        : // The weekday of the evening, also for a first stop after midnight (a night runs to 06:00).
          t('eveningPage.day', { day: nightWeekday(first), time: formatTime(first) });

  const pickMode = (i: number, mode: Mode) => {
    const before = modes[i];
    setModes((m) => ({ ...m, [i]: mode }));
    setMode({ token, index: i, mode, guestToken: device }).catch((e) => {
      // Not saved: nobody else sees it, so it goes back (unless it was picked again meanwhile).
      setModes((m) => (m[i] === mode ? { ...m, [i]: before } : m));
      haptic.error();
      setError(errorText(e));
    });
  };
  const share = () => void shareLink(`/a/${token}`, shareText(stops));
  const keep = () => {
    haptic.select();
    if (!kept) {
      rememberEvening(token);
      setKept(true);
      return toast.show(t('surprise.savedToast'));
    }
    forgetEvening(token);
    setKept(false);
    toast.show(t('eveningPage.forgotten'), {
      undo: () => {
        rememberEvening(token);
        setKept(true);
      },
    });
  };
  const removeEvening = async () => {
    setLeaving(true);
    if (await run(() => remove({ token, guestToken: device }), t('eveningPage.removed'))) {
      forgetEvening(token);
      goBack();
    } else setLeaving(false);
  };

  const last = stops.length - 1;
  const ready = evening && !leaving;

  return (
    <Page>
      <Stack.Screen options={{ title }} />
      <PageTitle title={title} subtitle={subtitle} eyebrow={<WebHomeMark spaced />} />
      {/* Loading → the evening: the skeleton cross-fades into the stops, in the same column. */}
      <Swap id={ready ? 'evening' : 'loading'} style={{ gap: space.lg }}>
        {!ready ? (
          <>
            <Skeleton width="30%" height={type.label.lineHeight} />
            <EventCardSkeleton />
            <EventCardSkeleton />
          </>
        ) : (
          <>
            {stops.map((stop, i) => {
              const here = spot(stop);
              const before = i > 0 ? spot(stops[i - 1]) : null;
              return (
                <StaggerIn key={i} index={i}>
                  <View style={{ gap: space.sm }}>
                    {before && here ? (
                      <LegRow
                        mode={modeOf(i)}
                        options={legs[i]}
                        arriveBy={stop.at}
                        late={arrived[i].late}
                        moved={arrived[i].at !== stop.at ? { n: i + 1, at: arrived[i].at } : undefined}
                        estimate={stop.leg}
                        from={before.at}
                        to={here.at}
                        onMode={evening.mine ? (m) => pickMode(i, m) : undefined}
                      />
                    ) : null}
                    <View style={{ gap: space.xs }}>
                      <StopLabel n={i + 1} kind={stop.kind} at={arrived[i].at} until={i === last && stops.length > 1 ? (stop.end ?? undefined) : undefined} />
                      {stop.kind === 'event' && stop.event ? (
                        <EventCard item={stop.event} age={age} signal={signals.events[stop.event._id]} />
                      ) : stop.kind === 'place' && stop.place ? (
                        <PlaceCard item={stop.place} age={age} signal={signals.places[stop.place._id]} />
                      ) : (
                        <Card>
                          <ThemedText tone="secondaryLabel">{t('eveningPage.gone')}</ThemedText>
                        </Card>
                      )}
                    </View>
                  </View>
                </StaggerIn>
              );
            })}
            <SaveShareRow error={error} saved={kept} onSave={evening.mine ? undefined : keep} onShare={share} />
            {evening.mine ? (
              <Appear style={{ alignItems: 'center' }}>
                <Button
                  variant="plain"
                  icon="trash"
                  tone="destructive"
                  label={t('common.delete')}
                  busy={busy}
                  onPress={() =>
                    confirm({
                      title: t('eveningPage.removeTitle'),
                      body: t('eveningPage.removeBody'),
                      action: t('common.delete'),
                      onConfirm: removeEvening,
                    })
                  }
                />
              </Appear>
            ) : null}
          </>
        )}
      </Swap>
      {framed ? null : <LegalNote />}
    </Page>
  );
}
