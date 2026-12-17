import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { missingFor } from '@convex/lib/social';
import { HOUR } from '@convex/lib/time';
import { AvatarStack } from '@/components/avatar-stack';
import { Button } from '@/components/button';
import { DetailChapter } from '@/components/detail';
import { ListRow, Section, type BadgeSpec } from '@/components/form';
import { Icon } from '@/components/icon';
import { Appear, Swap, skeletonOut } from '@/components/motion';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { space, type, useBrand } from '@/constants/theme';
import { useGate } from '@/hooks/use-nudge';
import { t } from '@/i18n';
import { roundHref } from '@/utils/entry';
import { queryClock } from '@/utils/clock';

import { useRoundAction } from './action';
import { tagWords } from './parts';
import { perkText } from '@convex/lib/perk';

// No new rounds this long after the start: the night has moved on.
const ROUNDS_UNTIL_MS = 2 * HOUR;
const pad = { paddingHorizontal: space.lg, paddingVertical: space.md } as const;

type Round = FunctionReturnType<typeof api.rounds.forEvent>['rounds'][number];
type Deal = { minGroupSize: number; perk: string } | null;
type Run = ReturnType<typeof useRoundAction>['run'];

/** One round, compact: who, what kind of round, the seats. Everything else (meeting point, people, requests) is on its page. */
function RoundRow({ round, deal, run, busy }: { round: Round; deal: Deal; run: Run; busy: boolean }) {
  const router = useRouter();
  const brand = useBrand();
  const join = useMutation(api.rounds.join);
  const { my } = round;
  const others = round.people - 1;
  const missing = deal ? missingFor(deal.minGroupSize, round.people) : 0;
  const tags = tagWords(round.tags).join(' · ');
  const seats = round.spotsLeft > 0 ? t('social.rounds.spots', { count: round.spotsLeft }) : t('social.rounds.full');
  const badges: BadgeSpec[] = [
    round.crewOnly || round.crew ? { label: t('social.rounds.crewBadge'), tone: 'default' as const } : null,
    my === 'pending' ? { label: t('social.rounds.pending'), tone: 'default' as const } : my === 'accepted' ? { label: t('social.rounds.accepted'), tone: 'default' as const } : null,
    my === 'host' && round.requests.length ? { label: t('social.rounds.requests', { count: round.requests.length }), tone: 'default' as const } : null,
  ].filter((b) => b !== null);

  return (
    <View>
      <ListRow
        leading={<AvatarStack names={[round.host, ...round.members]} />}
        title={my === 'host' ? t('social.rounds.yours') : others > 0 ? t('social.rounds.title', { name: round.host, count: others }) : round.host}
        subtitle={[tags, seats].filter(Boolean).join('\n')}
        badges={badges}
        onPress={() => router.push(roundHref(round._id))}
      />
      {deal || my === null ? (
        <View style={[pad, { paddingTop: 0, gap: space.sm, alignItems: 'flex-start' }]}>
          {deal ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, alignSelf: 'stretch' }}>
              <Icon name="deal" size="inline" color={brand.dealText} />
              {/* Counts down as people join: it cross-fades. */}
              <Swap id={missing} style={{ flex: 1 }}>
                <ThemedText variant="subhead" tone="dealText">
                  {missing > 0 ? t('social.rounds.dealMissing', { count: missing, perk: perkText(deal.perk) }) : t('social.rounds.dealReached', { perk: perkText(deal.perk) })}
                </ThemedText>
              </Swap>
            </View>
          ) : null}
          {my === null ? (
            <Button
              variant="tonal"
              label={t('social.rounds.join')}
              accessibilityLabel={t('social.rounds.joinLabel', { name: round.host })}
              disabled={busy || round.spotsLeft <= 0}
              onPress={() => run(() => join({ roundId: round._id }), { done: t('social.rounds.done.joined', { name: round.host }) })}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/**
 * "Offene Runden" on the event page (docs/tech/SOCIAL.md). Guests and people without an age only learn that there
 * are rounds, which is the reason to sign in or answer; everyone else sees the rounds of their age pool, each opening
 * its own page (/r/<id>).
 */
export function RoundSection({ eventId, startsAt, deal }: { eventId: string; startsAt: number; deal: Deal }) {
  const router = useRouter();
  const gate = useGate();
  const toast = useToast();
  const [now] = useState(() => queryClock());
  const over = startsAt < now - ROUNDS_UNTIL_MS;
  const data = useQuery(api.rounds.forEvent, over ? 'skip' : { eventId, now });
  const { run, busy, error } = useRoundAction();
  // Row actions in a list have no form to carry a status line: the reason shows as a toast (COMPONENTS.md "Feedback").
  useEffect(() => {
    if (error) toast.show(error);
  }, [error, toast]);
  if (over) return null;
  if (!data) {
    return (
      <Section>
        <Animated.View exiting={skeletonOut} style={pad}>
          {/* One line of text: with the padding, as tall as the one row most people get (guest, no round yet). */}
          <Skeleton height={type.headline.lineHeight} />
        </Animated.View>
      </Section>
    );
  }

  const { viewer, hasRounds, rounds } = data;
  // Says they are under 14: rounds start at 14 (docs/tech/AGE.md rule 11). No row that offers what they can't have;
  // the age sheet and a round link say why.
  if (viewer === 'young') return null;
  const openNew = () => router.push(`/round/new?event=${eventId}` as Href);
  // No round yet: the row is the way to open one, and no "Offene Runden" header over nothing.
  const line = t(hasRounds ? 'social.rounds.guestHas' : 'social.rounds.open');
  const label = hasRounds ? ` ${t('social.rounds.join')}` : '';
  const icon = hasRounds ? 'group' : 'solo';
  const accessory = hasRounds ? 'chevron' : 'add';
  const titled = viewer === 'guest' || viewer === 'noAge' ? hasRounds : rounds.length > 0;

  return (
    <>
      {/* A chapter of the event page like the others (owner, 2026-12-09: one header size). */}
      {titled ? <DetailChapter title={t('social.rounds.heading')} /> : null}
      <Section tiles>
      {/* One row that is its own action, for guests, people without an age, and an event without rounds. A button
          beside the line squeezed the text into a narrow column. */}
      {viewer === 'guest' ? (
        <ListRow icon={icon} title={line} subtitle={hasRounds ? undefined : t('social.rounds.openHint')} accessory={accessory} accessibilityLabel={`${line}${label}`} onPress={() => gate('round')} />
      ) : viewer === 'noAge' ? (
        <ListRow icon={icon} title={line} subtitle={t('social.rounds.ageHint')} accessory={accessory} accessibilityLabel={`${line}${label}`} href={'/age?from=round' as Href} />
      ) : rounds.length === 0 ? (
        <ListRow icon="solo" title={t('social.rounds.open')} subtitle={t('social.rounds.openHint')} accessory="add" onPress={openNew} />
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
    </>
  );
}
