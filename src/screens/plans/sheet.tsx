import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { Button } from '@/components/button';
import { ListRow, Section } from '@/components/form';
import { Icon } from '@/components/icon';
import { Appear, slide, Swap } from '@/components/motion';
import { Sheet, useGoBack } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { colors, control, radius, space, spring, useBrand } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useSharePlan } from '@/hooks/use-share-plan';
import { t } from '@/i18n';
import { faceOf, teaserFor, type FeedItem, type FeedPlace } from '@/screens/feed/event-card';
import { useFeed } from '@/screens/feed/use-feed';
import { useShareBody } from '@/screens/share';
import { addToPlan } from '@/utils/add-to-plan';
import { perkText } from '@convex/lib/perk';
import { clearPlan, PLAN_MAX, planFace, planKinds, restorePlan, usePlanTray } from '@/utils/plan-tray';
import { learn, useTip } from '@/utils/tips';

import { PlanThumb } from './items';
import { PickRows } from './tray';

/** How far the line has come when the sheet opens: past the first point and well on the way to the second. */
const HEAD_START = 0.72;
/** Picks and suggestions together: more rows than this and the sheet outgrows a small phone. */
const ROWS = 4;

/**
 * The way from a pick to the evening, as three points on a line: collected (done as soon as the sheet can open), ask
 * the group (the next thing to do, the only bold one), and the evening itself, which is the deal when a pick has one.
 * The line starts out filled past the first point: a task that is already under way gets finished more often than one
 * at "step 1 of 3", and the reward is named where the line ends.
 * `progress`: how far the line has come, for a sheet whose questions fill it on the way (an invitation's); it glides to each new value.
 * Motion: the line runs out to its head start when the sheet opens (`spring.slow`); the goal's words swap in place.
 * Reduce Motion: the line is simply there.
 */
export function Track({ goal, deal, steps = [t('plan.step.done'), t('plan.step.ask'), t('plan.step.set')], progress = HEAD_START }: { /** The reward where the line ends, when there is one (a deal). No sentence otherwise: the points say it (owner, 2026-12-15). */ goal?: string; deal: boolean; /** The three points' words; the plan's by default (an invitation has its own). */ steps?: [string, string, string]; /** 0 to 1 of the way to the second point. */ progress?: number }) {
  const brand = useBrand();
  const fill = useSharedValue(0);
  useEffect(() => {
    fill.set(withSpring(progress, spring.slow));
  }, [fill, progress]);
  const run = useAnimatedStyle(() => ({ width: `${fill.get() * 100}%` }));
  const point = { width: space.xl, height: space.xl, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' } as const;
  const line = { flex: 1, height: space.xs, borderRadius: radius.full, backgroundColor: colors.fill, overflow: 'hidden' } as const;
  return (
    <View accessible accessibilityLabel={[steps[0], steps[1], goal ?? steps[2]].join(', ')} style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
        <View style={[point, { backgroundColor: brand.selected }]}>
          <Icon name="check" size="inline" color={brand.onSelected} />
        </View>
        <View style={line}>
          <Animated.View style={[{ height: '100%', borderRadius: radius.full, backgroundColor: brand.selected }, run]} />
        </View>
        <View style={[point, { borderWidth: space.xs, borderColor: brand.selected }]} />
        <View style={line} />
        {/* Plum is the deal's colour: the last point wears it only when a deal waits there. */}
        <View style={[point, { backgroundColor: deal ? brand.deal : colors.fill }]}>{deal ? <Icon name="deal" size="inline" color={brand.onDeal} /> : null}</View>
      </View>
      {/* Three equal columns, so the middle word sits under the middle point whatever the words' lengths. */}
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <ThemedText variant="caption" tone="secondaryLabel" style={{ flex: 1 }}>
          {steps[0]}
        </ThemedText>
        <ThemedText variant="captionStrong" style={{ flex: 1, textAlign: 'center' }}>
          {steps[1]}
        </ThemedText>
        <ThemedText variant="caption" tone="secondaryLabel" style={{ flex: 1, textAlign: 'right' }}>
          {steps[2]}
        </ThemedText>
      </View>
      {goal ? (
        <Swap id={goal}>
          <ThemedText variant="subhead" tone="secondaryLabel">
            {goal}
          </ThemedText>
        </Swap>
      ) : null}
    </View>
  );
}

/** What happens after the tap, in three plain lines: shown until the first plan has gone out, then never again. */
export function NextSteps({ lines }: { lines: string[] }) {
  const brand = useBrand();
  return (
    <View style={{ gap: space.sm }}>
      {lines.map((text, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <View style={{ width: space.xl, height: space.xl, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: i === 0 ? brand.selected : colors.fill }}>
            <ThemedText variant="captionStrong" style={{ color: i === 0 ? brand.onSelected : colors.secondaryLabel }}>
              {String(i + 1)}
            </ThemedText>
          </View>
          <Swap id={text} style={{ flex: 1 }}>
            <ThemedText variant="subhead" tone={i === 0 ? undefined : 'secondaryLabel'}>
              {text}
            </ThemedText>
          </Swap>
        </View>
      ))}
    </View>
  );
}

/**
 * `/plan`: the one sheet of the plan tray, opened by a tap anywhere on the plan bar. Two steps in the same sheet
 * (owner, 2026-12-13: never two sheets for one thing).
 * Step 1, "Dein Plan": the way to the evening (`Track`), the picks with their remove buttons, one or two more things
 * from the day the feed shows ("Noch was zur Wahl?", a tap adds), the action, and "Plan leeren" with an undo. The first
 * time, three lines under the action say what happens next.
 * Step 2, after "Wer ist mitda?": the plan exists and the sheet turns into its sharing (`useShareBody`, the same
 * content as `/share/<token>`).
 * It closes itself when the last pick is taken out.
 * Motion: a pick that leaves or arrives is a row of its group (`Section`), the groups under it glide (`slide`), the
 * small print swaps in place; between the steps the title cross-fades and the content swaps (`Swap`).
 */
export function PlanSheet() {
  const back = useGoBack();
  const toast = useToast();
  const tray = usePlanTray();
  const { age } = useAge();
  const firstTime = useTip('ask');
  // Made: the sheet shows its sharing from here on.
  const [token, setToken] = useState<string>();
  const { share, busy, error } = useSharePlan({ onMade: setToken });
  const sharing = useShareBody(token);
  const count = tray.length;
  // Making the plan empties the tray: that must not close the sheet.
  const making = useRef(false);
  useEffect(() => {
    if (count === 0 && !token && !making.current) back();
  }, [count, token, back]);

  // One or two more from what Entdecken lists right now, deals first: the same subscription, so nothing loads.
  const { events, places } = useFeed();
  const pool: (FeedItem | FeedPlace)[] = [...(events ?? []), ...(places ?? [])];
  const more = pool
    .filter((x) => !tray.includes(x._id))
    .sort((a, b) => Number(!!b.deal) - Number(!!a.deal))
    .slice(0, Math.max(0, Math.min(2, ROWS - count, PLAN_MAX - count)));

  // The reward at the end of the line: the first pick's deal that this viewer gets (docs/tech/AGE.md).
  const tier = tray.map((id) => teaserFor(planFace(id)?.deal as FeedItem['deal'], age)?.firstTier).find(Boolean);
  const goal = tier ? t('plan.goalDeal', { perk: perkText(tier.perk), count: tier.minGroupSize }) : undefined;

  const ask = async () => {
    making.current = true;
    learn('ask');
    if (!(await share())) making.current = false;
  };
  const clear = () => {
    const kept = { list: tray, placeIds: planKinds().placeIds };
    clearPlan();
    toast.show(t('plan.cleared'), { undo: () => restorePlan(kept.list, kept.placeIds) });
  };
  const fine = [firstTime ? null : t(count === 1 ? 'plan.fineOne' : 'plan.fine'), t('plan.fineCrew')].filter(Boolean).join(' ');
  // Each step's blocks in one column of their own, so the swap takes them as one piece and the sheet's spacing stays.
  const column = { gap: space.lg } as const;
  const actions = { gap: space.sm } as const;

  return (
    <Sheet
      kind={token ? sharing.kind : 'ask'}
      hero={token ? sharing.hero : undefined}
      title={token ? sharing.title : t('plan.yours')}
      body={token ? sharing.body : undefined}
      status={token ? sharing.status : { text: error ? t(error) : undefined, error: true }}
      footnote={token ? undefined : fine}
      actions={
        <Swap id={token ? 'share' : 'plan'}>
          {token ? (
            <View style={actions}>{sharing.actions}</View>
          ) : (
            <View style={actions}>
              <Button icon="share" label={t('plan.ask')} busy={busy} onPress={ask} />
              {firstTime ? (
                <Appear>
                  <NextSteps lines={[t('plan.next.send'), t(count === 1 ? 'plan.next.answerOne' : 'plan.next.answer'), t('plan.next.fix')]} />
                </Appear>
              ) : null}
              <Animated.View layout={slide}>
                <Button variant="plain" tone="destructive" label={t('plan.clear')} onPress={clear} />
              </Animated.View>
            </View>
          )}
        </Swap>
      }>
      <Swap id={token ? 'share' : 'plan'}>
        {token ? (
          <View style={column}>{sharing.children}</View>
        ) : (
          <View style={column}>
            <Track goal={goal} deal={!!tier} />
            <Animated.View layout={slide}>
              <PickRows titleLines={2} />
            </Animated.View>
            {more.length > 0 ? (
              <Appear>
                <Section title={t(count === 1 ? 'plan.moreOne' : 'plan.more')}>
                  {more.map((item) => {
                    const event = 'title' in item;
                    const face = faceOf(item);
                    return (
                      <ListRow
                        key={item._id}
                        leading={<PlanThumb item={{ id: item._id, kind: event ? 'event' : 'place', image: face.image, categories: face.categories, crop: face.crop }} size={control.md} />}
                        title={face.title}
                        titleLines={1}
                        subtitle={event ? item.place?.name : undefined}
                        accessory="addToPlan"
                        accessibilityLabel={`${face.title}, ${t('plan.add')}`}
                        onPress={() => addToPlan(item._id, event ? undefined : 'place', face)}
                      />
                    );
                  })}
                </Section>
              </Appear>
            ) : null}
          </View>
        )}
      </Swap>
    </Sheet>
  );
}
