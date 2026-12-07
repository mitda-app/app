// A yes/no on one evening inside the tab's vote card (docs/tech/SHARING.md "One evening, yes or no"): the day, the
// stops in order as the vote page lists them, then the two answers as rows of the card.
import type { ReactNode } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { ladder, shortOf } from '@convex/lib/plan';
import { AvatarStack } from '@/components/avatar-stack';
import { Icon } from '@/components/icon';
import { Appear, slide, Swap } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, space, touchTarget } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { t } from '@/i18n';
import { people } from '@/screens/crew';
import { StopRow } from '@/screens/vote/evening';
import { dealOf, usePick, withMe, type PlanView, type useVote } from '@/screens/vote/options';
import { formatDayDate } from '@/utils/format';

/** One answer as a row of the card: a checkbox that wears the pick, with what belongs to it underneath. */
function Answer({ label, quiet, on, onPress, heard, children }: { label: string; quiet?: boolean; on: boolean; onPress: () => void; heard: (string | null)[]; children?: ReactNode }) {
  const { selectedBg, selectedFg, check } = usePick();
  return (
    <Animated.View layout={slide} style={{ backgroundColor: on ? selectedBg : 'transparent' }}>
      {/* A line of its own, not a border: on an animated view the platform colour gets lost on iOS (as in `VoteOptions`). */}
      <View style={{ height: 1, backgroundColor: colors.separator }} />
      <Touchable
        row
        onPress={onPress}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: on }}
        accessibilityLabel={[label, ...heard].filter(Boolean).join(', ')}
        style={{ minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md }}>
        <View style={{ flex: 1, gap: space.xs }}>
          <ThemedText variant={quiet ? 'subhead' : 'label'} tone={on ? selectedFg : quiet ? 'secondaryLabel' : 'label'}>
            {label}
          </ThemedText>
          {children}
        </View>
        <Swap id={on ? 'on' : 'off'}>
          <Icon name={on ? 'checked' : 'unchecked'} color={on ? check : colors.tertiaryLabel} />
        </Swap>
      </Touchable>
    </Animated.View>
  );
}

/**
 * The body of the tab's card for an evening plan, between its header and its foot. Only open plans get here (the tab
 * files a fixed one under "Als Nächstes" and a past one away), so both answers can always be tapped.
 */
export function EveningRows({ plan, vote }: { plan: PlanView; vote: ReturnType<typeof useVote> }) {
  const { age } = useAge();
  const { selectedFg } = usePick();
  const stops = plan.evening?.stops ?? [];
  const option = plan.options.at(0);
  if (!option) return null;
  // As on the vote page (`EveningVote`): the names and the deal count your own tap at once.
  const mine = vote.picks.includes(option._id);
  const names = withMe(option.voters, mine, plan.myVotes.includes(option._id), vote.who);
  const who = names.length > 0 ? t('plans.in', { who: people(names), count: names.length }) : null;
  const deal = option.cancelled ? null : dealOf(option, age);
  const step = deal ? ladder(deal.tiers, names.length) : null;
  const short = shortOf(deal?.tiers, names.length);
  const progress = !step
    ? null
    : short
      ? t('ask.short', short)
      : step.next
        ? t('vote.dealNext', { count: step.missing, perk: step.next.perk, got: step.reached?.perk })
        : t('vote.dealReached', { perk: step.reached?.perk });
  const outNames = withMe(plan.out, vote.out, plan.myOut, vote.who);
  const outWho = outNames.length > 0 ? t('vote.outWho', { who: people(outNames), count: outNames.length }) : null;

  return (
    <Animated.View layout={slide}>
      <View style={{ height: 1, backgroundColor: colors.separator }} />
      <View style={{ padding: space.lg, gap: space.md }}>
        <ThemedText variant="subhead" tone="secondaryLabel" style={{ fontVariant: ['tabular-nums'] }}>
          {formatDayDate(option.startsAt)}
        </ThemedText>
        {stops.map((stop, i) => (
          <StopRow key={`${stop._id}${i}`} stop={stop} n={i + 1} />
        ))}
      </View>
      <Answer label={t('ask.in')} on={mine} onPress={() => vote.toggle(option._id)} heard={[who, progress]}>
        {who ? (
          <Appear style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <AvatarStack names={names} size="sm" max={5} />
            <Swap id={who} style={{ flex: 1 }}>
              <ThemedText variant="caption" tone={mine ? selectedFg : 'secondaryLabel'} numberOfLines={2}>
                {who}
              </ThemedText>
            </Swap>
          </Appear>
        ) : null}
        {progress ? (
          // "Für 4+ fehlt noch einer." counts down with every yes: it cross-fades.
          <Swap id={progress}>
            <ThemedText variant="captionStrong" tone={mine ? selectedFg : 'label'}>
              {progress}
            </ThemedText>
          </Swap>
        ) : null}
      </Answer>
      <Answer label={t('vote.out')} quiet on={vote.out} onPress={vote.toggleOut} heard={[outWho]}>
        {outWho ? (
          <Appear>
            <Swap id={outWho}>
              <ThemedText variant="caption" tone="secondaryLabel">
                {outWho}
              </ThemedText>
            </Swap>
          </Appear>
        ) : null}
      </Answer>
    </Animated.View>
  );
}
