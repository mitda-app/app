import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { missingFor } from '@convex/lib/social';
import { AvatarStack } from '@/components/avatar-stack';
import { Button } from '@/components/button';
import { ListRow, Section } from '@/components/form';
import { Icon } from '@/components/icon';
import { Appear, Swap, skeletonOut, slide } from '@/components/motion';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { space, type, useBrand } from '@/constants/theme';
import { useGate } from '@/hooks/use-nudge';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { confirm } from '@/utils/confirm';

import { useRoundAction } from './action';

const HOUR = 3_600_000;
const pad = { paddingHorizontal: space.lg, paddingVertical: space.md } as const;
// A plain button has no fill but keeps a button's side padding (`space.xl`): in a card its label lines up with the text edge.
const flushStart = { marginLeft: -space.xl } as const;
const flushEnd = { marginRight: -space.xl } as const;

type Round = FunctionReturnType<typeof api.rounds.forEvent>['rounds'][number];
type Deal = { minGroupSize: number; perk: string } | null;
type Run = ReturnType<typeof useRoundAction>['run'];

function RoundRow({ round, deal, run, busy }: { round: Round; deal: Deal; run: Run; busy: boolean }) {
  const brand = useBrand();
  const join = useMutation(api.rounds.join);
  const leave = useMutation(api.rounds.leave);
  const answer = useMutation(api.rounds.answer);
  const report = useMutation(api.rounds.report);
  const [reported, setReported] = useState(false);

  const { my } = round;
  const inside = my === 'host' || my === 'accepted';
  const others = round.people - 1;
  const missing = deal ? missingFor(deal.minGroupSize, round.people) : 0;
  const quit = () => run(() => leave({ roundId: round._id }));
  // Everything about the round is one column next to the faces: the seats, and for people in it who comes and where to meet.
  const facts = [
    round.spotsLeft > 0 ? t('social.rounds.spots', { count: round.spotsLeft }) : t('social.rounds.full'),
    inside && round.members.length > 0 ? t('social.rounds.names', { names: [round.host, ...round.members].join(', ') }) : null,
    inside ? t('social.rounds.meet') : null,
  ].filter(Boolean);

  return (
    <View>
      <ListRow
        leading={<AvatarStack names={[round.host, ...round.members]} />}
        title={my === 'host' ? t('social.rounds.yours') : others > 0 ? t('social.rounds.title', { name: round.host, count: others }) : round.host}
        subtitle={facts.join('\n')}
        badge={my === 'pending' ? { label: t('social.rounds.pending'), tone: 'default' } : my === 'accepted' ? { label: t('social.rounds.accepted'), tone: 'default' } : undefined}
      />

      <View style={[pad, { paddingTop: 0, gap: space.sm }]}>
        {deal ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
            <Icon name="deal" size="inline" color={brand.dealText} />
            {/* Counts down as people join: it cross-fades. */}
            <Swap id={missing} style={{ flex: 1 }}>
              <ThemedText variant="subhead" tone="dealText">
                {missing > 0 ? t('social.rounds.dealMissing', { count: missing, perk: deal.perk }) : t('social.rounds.dealReached', { perk: deal.perk })}
              </ThemedText>
            </Swap>
          </View>
        ) : null}

        {round.requests.map((request) => (
          <Appear key={request._id} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm }}>
            <ThemedText style={{ flex: 1 }}>{t('social.rounds.wants', { name: request.name })}</ThemedText>
            <Button
              variant="tonal"
              icon="check"
              label={t('social.rounds.yes')}
              accessibilityLabel={t('social.rounds.yesLabel', { name: request.name })}
              disabled={busy}
              onPress={() => run(() => answer({ memberId: request._id, accept: true }))}
            />
            <Button
              variant="plain"
              label={t('social.rounds.no')}
              accessibilityLabel={t('social.rounds.noLabel', { name: request.name })}
              disabled={busy}
              onPress={() => run(() => answer({ memberId: request._id, accept: false }))}
            />
          </Appear>
        ))}

        {/* A request answered (or a new one) changes the lines above: the actions slide to their place. */}
        <Animated.View layout={slide} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.sm }}>
          {my === null ? (
            <Button
              variant="tonal"
              label={t('social.rounds.join')}
              accessibilityLabel={t('social.rounds.joinLabel', { name: round.host })}
              disabled={busy}
              onPress={() => run(() => join({ roundId: round._id }))}
            />
          ) : my === 'host' ? (
            <Button
              variant="plain"
              tone="destructive"
              label={t('social.rounds.cancel')}
              style={flushStart}
              disabled={busy}
              // Closing a round tells everyone in it, so it asks first.
              onPress={() =>
                confirm({ title: t('social.rounds.cancel'), body: t('social.rounds.cancelConfirm'), action: t('social.rounds.cancel'), cancel: t('social.rounds.keep'), onConfirm: quit })
              }
            />
          ) : (
            <Button variant="plain" label={t(my === 'pending' ? 'social.rounds.withdraw' : 'social.rounds.leave')} style={flushStart} disabled={busy} onPress={quit} />
          )}
          {my === 'host' ? null : reported ? (
            <Appear>
              <ThemedText variant="caption" tone="secondaryLabel" accessibilityLiveRegion="polite">
                {t('social.rounds.reported')}
              </ThemedText>
            </Appear>
          ) : (
            <Button
              variant="plain"
              tone="secondaryLabel"
              icon="flag"
              label={t('social.rounds.report')}
              style={flushEnd}
              accessibilityLabel={t('social.rounds.reportLabel', { name: round.host })}
              disabled={busy}
              onPress={async () => {
                if (await run(() => report({ roundId: round._id }))) setReported(true);
              }}
            />
          )}
        </Animated.View>
      </View>
    </View>
  );
}

/**
 * "Offene Runden" on the event page (docs/tech/SOCIAL.md). Guests and people without an age only learn that there
 * are rounds, which is the reason to sign in or answer; everyone else sees the rounds of their age pool.
 */
export function RoundSection({ eventId, startsAt, deal }: { eventId: string; startsAt: number; deal: Deal }) {
  const router = useRouter();
  const gate = useGate();
  const toast = useToast();
  const [now] = useState(() => queryClock());
  const over = startsAt < now - 2 * HOUR;
  const data = useQuery(api.rounds.forEvent, over ? 'skip' : { eventId, now });
  const { run, busy, error } = useRoundAction();
  // Row actions in a list have no form to carry a status line: the reason shows as a toast (COMPONENTS.md "Feedback").
  useEffect(() => {
    if (error) toast.show(error);
  }, [error, toast]);
  if (over) return null;
  if (!data) {
    return (
      <Section title={t('social.rounds.heading')}>
        <Animated.View exiting={skeletonOut} style={pad}>
          {/* One line of text: with the padding, as tall as the one row most people get (guest, no round yet). */}
          <Skeleton height={type.headline.lineHeight} />
        </Animated.View>
      </Section>
    );
  }

  const { viewer, hasRounds, rounds } = data;
  const openNew = () => router.push(`/round/new?event=${eventId}` as Href);
  const line = t(hasRounds ? 'social.rounds.guestHas' : 'social.rounds.guestNone');
  const label = t(hasRounds ? 'social.rounds.join' : 'social.rounds.open');
  const icon = hasRounds ? 'group' : 'solo';
  const accessory = hasRounds ? 'chevron' : 'add';

  return (
    <Section title={t('social.rounds.heading')}>
      {/* One row that is its own action, for guests, people without an age, and an event without rounds. A button
          beside the line squeezed the text into a narrow column. */}
      {viewer === 'guest' ? (
        <ListRow icon={icon} title={line} accessory={accessory} accessibilityLabel={`${line} ${label}`} onPress={() => gate('round')} />
      ) : viewer === 'noAge' ? (
        <ListRow icon={icon} title={line} subtitle={t('social.rounds.ageHint')} accessory={accessory} accessibilityLabel={`${line} ${label}`} onPress={() => router.push('/age?from=round' as Href)} />
      ) : rounds.length === 0 ? (
        <ListRow icon="solo" title={t('social.rounds.guestNone')} accessory="add" accessibilityLabel={`${t('social.rounds.guestNone')} ${t('social.rounds.open')}`} onPress={openNew} />
      ) : null}
      {/* Live: a round that opens or closes fades, the ones below slide. */}
      {rounds.map((round) => (
        <Appear key={round._id}>
          <RoundRow round={round} deal={deal} run={run} busy={busy} />
        </Appear>
      ))}
      {rounds.length > 0 && !rounds.some((r) => r.my === 'host') ? (
        <View style={[pad, { alignItems: 'flex-start' }]}>
          <Button variant="plain" icon="add" label={t('social.rounds.open')} onPress={openNew} />
        </View>
      ) : null}
    </Section>
  );
}
