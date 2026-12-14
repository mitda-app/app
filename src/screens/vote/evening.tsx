// A yes/no on one built evening (docs/tech/SHARING.md "One evening, yes or no"): the stops in order, then the two
// answers. The plan's one option stands for the whole evening, so "Bin dabei" is a pick of it (`useVote`).
import { useRouter, type Href } from 'expo-router';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { ladder, shortOf } from '@convex/lib/plan';
import { AvatarStack } from '@/components/avatar-stack';
import { Badge } from '@/components/badge';
import { Card, cardSurface } from '@/components/card';
import { Icon } from '@/components/icon';
import { Media } from '@/components/media';
import { Appear, slide, Swap } from '@/components/motion';
import { OnSoft, ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, planCard, radius, space, touchTarget, useBrand } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { t } from '@/i18n';
import { people } from '@/screens/crew';
import { formatTime } from '@/utils/format';
import { track } from '@/utils/funnel';

import { body, bold, dealOf, optionPath, optionPrice, OutRow, usePick, web, withMe, type PlanView, type useVote } from './options';

type Stop = NonNullable<PlanView['evening']>['stops'][number];

/** One stop: its picture, "Stopp 2 · ab 20:30", its name, its group deal and what it costs. A tap opens its page. Also the rows of the Pläne tab's card. */
export function StopRow({ stop, n }: { stop: Stop; n: number }) {
  const router = useRouter();
  const brand = useBrand();
  const { age } = useAge();
  const deal = dealOf(stop, age);
  const price = stop.gone ? null : optionPrice(stop);
  // A place is open from then on, an event starts then.
  const when = t(stop.kind === 'place' ? 'surprise.stopFrom' : 'surprise.stopAt', { n, time: formatTime(stop.at) });
  const dealLine = deal ? t('feed.deal', { count: deal.minGroupSize, perk: deal.perk }) : null;
  const title = stop.title ?? t('planPlace.gone');
  return (
    <Touchable
      row
      ownOff
      disabled={stop.gone}
      accessibilityRole="link"
      accessibilityLabel={[when, title, dealLine, price].filter(Boolean).join(', ')}
      onPress={() => {
        track('details');
        router.push(optionPath(stop) as Href);
      }}
      style={{ minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <View style={{ width: planCard.thumb, borderRadius: radius.md, borderCurve: 'continuous', overflow: 'hidden' }}>
        {/* As the options' thumbs: a stock photo's credit is unreadable this small, so those get the brand art. */}
        <Media image={stop.noImage || stop.credit?.license ? null : stop.image} crop={stop.crop} kind={stop.kind} seed={stop._id} categories={stop.categories} aspect={1} />
      </View>
      <View style={{ flex: 1, gap: space.xs }}>
        <ThemedText variant="subhead" tone="secondaryLabel" style={[body, { fontVariant: ['tabular-nums'] }]}>
          {when}
        </ThemedText>
        <ThemedText variant="headline" tone={stop.gone ? 'secondaryLabel' : 'label'} style={bold}>
          {title}
        </ThemedText>
        {dealLine ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
            <Icon name="deal" size="inline" color={brand.dealText} />
            <ThemedText variant="captionStrong" tone="dealText" style={[bold, { flex: 1 }]}>
              {dealLine}
            </ThemedText>
          </View>
        ) : null}
        {price != null ? (
          <View style={{ flexDirection: 'row' }}>
            <Badge label={price} />
          </View>
        ) : null}
      </View>
    </Touchable>
  );
}

/**
 * The evening's stops in one card, "Bin dabei" with who is in and how far the evening's deal is, and "Ich kann diesmal
 * nicht". A tap answers and shows at once, as on any vote. Fixed or past (`over`): the same without the checks.
 */
export function EveningVote({ plan, vote, over }: { plan: PlanView; vote: ReturnType<typeof useVote>; over?: boolean }) {
  const { age } = useAge();
  const { selectedBg, selectedFg, check } = usePick();
  const open = plan.status === 'open' && !over;
  // Missing once the first stop was taken down: there is nothing left to say yes to.
  const option = plan.options.at(0);
  const mine = !!option && vote.picks.includes(option._id);
  const names = option ? withMe(option.voters, mine, plan.myVotes.includes(option._id), vote.who) : [];
  const who = names.length > 0 ? t('plans.in', { who: people(names), count: names.length }) : null;
  // The evening's deal counts everyone who says yes, your own tap at once.
  const deal = option && !option.cancelled ? dealOf(option, age) : null;
  const step = deal ? ladder(deal.tiers, names.length) : null;
  const short = shortOf(deal?.tiers, names.length);
  const progress = !step
    ? null
    : !open
      ? step.reached && t('vote.dealHave', { perk: step.reached.perk })
      : short
        ? t('ask.short', short)
        : step.next
          ? t('vote.dealNext', { count: step.missing, perk: step.next.perk, got: step.reached?.perk })
          : t('vote.dealReached', { perk: step.reached?.perk });
  const tone = mine ? selectedFg : 'secondaryLabel';

  return (
    <Animated.View layout={slide} style={{ gap: space.md }}>
      <Card>
        {(plan.evening?.stops ?? []).map((stop, i) => (
          <StopRow key={`${stop._id}${i}`} stop={stop} n={i + 1} />
        ))}
      </Card>
      {option && (open || names.length > 0) ? (
        <Animated.View layout={slide} style={[cardSurface, { backgroundColor: mine ? selectedBg : colors.surface }]}>
          <Touchable
            row
            ownOff
            disabled={!open}
            onPress={() => vote.toggle(option._id)}
            accessibilityRole={open ? 'checkbox' : 'text'}
            accessibilityState={open ? { checked: mine } : undefined}
            accessibilityLabel={[t('ask.in'), who, progress].filter(Boolean).join(', ')}
            style={{ minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md }}>
            {/* The web's picked card is white: ink tints keep what sits on it (as the options do). */}
            <OnSoft.Provider value={web && mine}>
              <View style={{ flex: 1, gap: space.xs }}>
                <ThemedText variant="subhead" tone={tone} style={mine ? bold : body}>
                  {t('ask.in')}
                </ThemedText>
                {who ? (
                  <Appear style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                    <AvatarStack names={names} size="sm" max={5} />
                    <Swap id={who} style={{ flex: 1 }}>
                      <ThemedText variant="caption" tone={tone} numberOfLines={2} style={body}>
                        {who}
                      </ThemedText>
                    </Swap>
                  </Appear>
                ) : null}
                {progress ? (
                  // "Für 4+ fehlt noch einer." counts down with every yes: it cross-fades.
                  <Swap id={progress}>
                    <ThemedText variant="captionStrong" tone={mine ? selectedFg : 'label'} style={bold}>
                      {progress}
                    </ThemedText>
                  </Swap>
                ) : null}
              </View>
            </OnSoft.Provider>
            {open ? (
              <Appear>
                <Swap id={mine ? 'on' : 'off'}>
                  <Icon name={mine ? 'checked' : 'unchecked'} color={mine ? check : colors.tertiaryLabel} />
                </Swap>
              </Appear>
            ) : null}
          </Touchable>
        </Animated.View>
      ) : null}
      {open ? <OutRow plan={plan} vote={vote} /> : null}
    </Animated.View>
  );
}
