// "Dein Abend mit <Film>" (/kino-evening, mock-up kino-2.html, screen 3): the whole evening before it happens, and the
// group's vote between a few times. One sheet for the flow: after "Wer ist mitda?" it turns into the plan's sharing.
import { useMutation, useQuery } from 'convex/react';
import { openBrowserAsync } from 'expo-web-browser';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { HOUR, MIN } from '@convex/lib/time';
import { Button } from '@/components/button';
import { DealLine } from '@/components/card-frame';
import { Chip } from '@/components/chip';
import { ListRow, Section } from '@/components/form';
import { IconButton } from '@/components/icon-button';
import { Swap } from '@/components/motion';
import { Sheet } from '@/components/sheet';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { space, touchTarget } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useNear } from '@/hooks/use-near';
import { useSharePlan } from '@/hooks/use-share-plan';
import { i18n, t } from '@/i18n';
import { Stub } from '@/screens/manage/page';
import { useShareBody } from '@/screens/share';
import { formatTime } from '@/utils/format';
import { guestToken } from '@/utils/guest';
import { haptic } from '@/utils/haptics';
import { errorCode } from '@/utils/manage-error';
import { metersTo, near } from '@/utils/near';

import { closingText, useProgramme } from './parts';

/** Most showings a plan takes (convex/cinema.ts `asEvents`). */
const PICK_MAX = 5;
// shortcut: a film of unknown length ends about this long after its start, for "Danach" only; the line says no end then.
const UNKNOWN_RUN = 2.5 * HOUR;

/**
 * The evening around one showing: leaving (only with the device's position, and only within walking distance), the
 * film with its estimated end, where it goes on after (the nearest open bar, one with a deal first; ⇄ takes the next),
 * the times up for the vote (the tapped one and the next preset, at most five), "Wer ist mitda?" and the tickets.
 * `now`: the Kino page's clock, so the programme comes from its cache.
 * Motion: a new place after the swap cross-fades in its row (`ListRow`'s own `Swap`); the step to the sharing swaps.
 */
export function EveningSheet({ showingId, offset, now, placeId }: { showingId?: string; offset: number; now?: number; placeId?: Id<'places'> }) {
  const { age } = useAge();
  const { pos } = useNear();
  const { data } = useProgramme(offset, placeId, now);
  const film = data?.films.find((f) => f.showings.some((s) => s._id === showingId));
  const showing = film?.showings.find((s) => s._id === showingId);
  const cinema = data?.cinemas.find((c) => c._id === showing?.placeId);
  const at = showing ? (showing.endsAt ?? showing.startsAt + UNKNOWN_RUN) : 0;
  const after = useQuery(api.cinema.after, showing ? { placeId: showing.placeId, at, age } : 'skip');
  const [turn, setTurn] = useState(0);
  const spot = after?.length ? after[turn % after.length] : undefined;

  // The tapped time and the one after it: the group settles it in one round (default effect).
  const [picked, setPicked] = useState<string[]>();
  const shows = film?.showings ?? [];
  const tapped = shows.findIndex((s) => s._id === showingId);
  const chosen = picked ?? shows.slice(Math.max(0, tapped), tapped + 2).map((s) => s._id);
  const toggle = (id: string) => setPicked(chosen.includes(id) ? chosen.filter((x) => x !== id) : chosen.length < PICK_MAX ? [...chosen, id] : chosen);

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
      // In time order, so the vote lists them as the evening runs.
      const ids = shows.filter((s) => chosen.includes(s._id)).map((s) => s._id);
      const eventIds = await toEvents({ showingIds: ids, guestToken: guestToken() });
      await shareOffer({ eventIds, placeIds: [] });
    } catch (e) {
      haptic.error();
      const code = errorCode(e);
      setFailed(code === 'gone' ? t('kino.gone') : code === 'rate limited' ? t('plan.tooMany') : t('plan.error'));
    } finally {
      setMaking(false);
    }
  };

  if (data !== undefined && !showing) return <Sheet title={t('kino.missing')} />;
  if (!film || !showing) {
    return (
      <Sheet title={t('kino.evening')} body={t('kino.estimated')}>
        <Skeleton height={touchTarget * 3} />
      </Sheet>
    );
  }

  const walk = pos && cinema ? near(metersTo(pos, cinema), i18n.locale) : undefined;
  const walkMin = walk && 'walkMin' in walk ? walk.walkMin : undefined;
  const status = failed ?? (error ? t(error) : undefined);

  return (
    <Sheet
      kind={token ? sharing.kind : 'ask'}
      hero={token ? sharing.hero : undefined}
      title={token ? sharing.title : t('kino.eveningWith', { title: film.title })}
      body={token ? sharing.body : t('kino.estimated')}
      status={token ? sharing.status : { text: status, error: true }}
      actions={
        <Swap id={token ? 'share' : 'evening'}>
          {token ? (
            <View style={{ gap: space.sm }}>{sharing.actions}</View>
          ) : (
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              {showing.ticketUrl ? <Button variant="tonal" icon="tickets" label={t('kino.tickets')} onPress={() => openBrowserAsync(showing.ticketUrl!)} /> : null}
              <Button icon="share" label={t('plan.ask')} busy={busy || making} disabled={!chosen.length} onPress={ask} style={{ flex: 1 }} />
            </View>
          )}
        </Swap>
      }>
      <Swap id={token ? 'share' : 'evening'}>
        {token ? (
          <View style={{ gap: space.lg }}>{sharing.children}</View>
        ) : (
          <View style={{ gap: space.lg }}>
            <Section>
              {walkMin !== undefined && cinema ? (
                <ListRow leading={<Stub time={showing.startsAt - walkMin * MIN} />} title={t('kino.leave')} subtitle={t('kino.walkTo', { walk: t('near.walk', { min: walkMin }), name: cinema.name })} />
              ) : null}
              <ListRow
                selected
                leading={<Stub time={showing.startsAt} />}
                title={showing.ov ? `${film.title} · ${t('kino.ov')}` : film.title}
                subtitle={showing.endsAt ? t('kino.ads', { time: formatTime(showing.endsAt) }) : undefined}
              />
              {spot ? (
                <ListRow
                  leading={<Stub time={at + spot.min * MIN} />}
                  title={t('kino.afterAt', { name: spot.name })}
                  subtitle={[t('kino.afterWalk', { min: spot.min }), spot.until === null ? null : t('kino.openUntil', { time: closingText(spot.until) })].filter(Boolean).join(' · ')}
                  below={spot.deal ? <DealLine compact tier={{ minGroupSize: spot.deal.minGroupSize, perk: spot.deal.perk }} /> : undefined}
                  trailing={after && after.length > 1 ? <IconButton icon="shuffle" label={t('kino.swap')} onPress={() => setTurn((n) => n + 1)} /> : undefined}
                />
              ) : null}
            </Section>
            {shows.length > 1 ? (
              <View style={{ gap: space.sm }}>
                <ThemedText variant="subhead" tone="secondaryLabel">
                  {t('kino.pick')}
                </ThemedText>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
                  {shows.map((s) => (
                    <Chip key={s._id} label={formatTime(s.startsAt)} tag={s.ov ? t('kino.ov') : undefined} selected={chosen.includes(s._id)} onPress={() => toggle(s._id)} />
                  ))}
                </View>
              </View>
            ) : null}
          </View>
        )}
      </Swap>
    </Sheet>
  );
}
