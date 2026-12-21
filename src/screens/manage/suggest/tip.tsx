// The deal tip (docs/design/mockups/ai-place.html, section 2): the last in line for the one card on "Heute", and the first
// quick start of the deal form. Day, numbers and deal are picked by code (convex/dealTip.ts); it opens the deal form filled in.
import { useMutation } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import type { Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { DealHem } from '@/components/card-frame';
import { DealMark } from '@/components/deal-box';
import { ListRow, Section, thumbTile } from '@/components/form';
import { PosterCard } from '@/components/poster';
import { RouteSheet } from '@/components/route-sheet';
import { Sheet } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { categoryColors, radius, space, usePoster } from '@/constants/theme';
import { t } from '@/i18n';
import { weekdayName } from '@/utils/format';

import { Actions } from '../page';
import { useSuggestRun } from './run';
import { WeekBars } from './week';
import { onDays } from './words';

export type Tip = NonNullable<FunctionReturnType<typeof api.dealTip.current>>;

const p = (key: string, options?: Record<string, unknown>) => t<string>(`manage.suggest.tip.${key}`, options);

// The first step of a template (content/deal.tsx PRESETS): its group size, for a tip that is one.
const SIZE: Record<string, number> = { stairs: 4, entry: 4, shots: 4, snack: 5 };

/** The deal the tip stands for, in the words the form will open with. */
export const tipDeal = (tip: Tip) => ({
  title: p('name', { day: weekdayName(tip.weekday, 'long') }),
  perk: tip.from?.perk ?? t<string>(`manage.content.preset.${tip.deal}.perk1`),
  size: tip.size ?? SIZE[tip.deal] ?? 4,
});

/** The deal form, filled in: the Place's own deal or a template, on the tip's day. */
export const tipHref = (org: string, tip: Tip) =>
  `/manage/${org}/deal/new?${new URLSearchParams({
    ...(tip.from ? { from: tip.deal } : { preset: tip.deal }),
    ...{ tip: tip.deal, place: tip.placeId, day: String(tip.weekday), start: tip.start, end: tip.end, size: String(tipDeal(tip).size) },
  })}` as Href;

const whyOf = (tip: Tip) => {
  const own = tip.from ? p(tip.from.most ? 'why.most' : 'why.own', { title: tip.from.title }) : p('why.template');
  return tip.taught ? `${p('why.size', { size: tipDeal(tip).size })} ${tip.from ? own : ''}`.trim() : own;
};

/** Why, what, yes or no, top to bottom. The deal is the guests' own card with its hem, lying on the flamingo as paper. */
export function TipCard({ tip, onTake }: { tip: Tip; onTake: () => void }) {
  const poster = usePoster();
  const toast = useToast();
  const answer = useMutation(api.dealTip.answer);
  const undo = useMutation(api.dealTip.undo);
  const [asking, setAsking] = useState(false);
  const { run, busy } = useSuggestRun();
  const deal = tipDeal(tip);
  const day = weekdayName(tip.weekday, 'long');
  const say = (why: 'day' | 'deal') =>
    run(
      () => answer({ placeId: tip.placeId, weekday: tip.weekday, deal: tip.deal, answer: why }),
      (answerId) => {
        setAsking(false);
        toast.show(p('noted'), answerId ? { undo: () => void undo({ placeId: tip.placeId, answerId }).catch(() => {}) } : undefined);
      },
    );
  return (
    <PosterCard>
      <View style={{ gap: space.xs }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.lg }}>
          <ThemedText variant="displayStub" accessibilityRole="header" aria-level={3} style={{ flex: 1, color: poster.fg }}>
            {p('title', { day: onDays(tip.weekday) })}
          </ThemedText>
          <WeekBars bars={tip.bars} quiet={tip.weekday} color={poster.fg} label={p('bars', { day: onDays(tip.weekday, true) })} />
        </View>
        <ThemedText variant="caption" style={{ color: poster.muted }}>
          {p(tip.groups ? 'source' : 'sourceNoGroups')}
        </ThemedText>
      </View>
      <View style={{ borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: poster.paper }}>
        <View style={{ paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.xxs }}>
          <ThemedText variant="headline" style={{ color: poster.onPaper }}>
            {deal.title}
          </ThemedText>
          <ThemedText variant="subhead" style={{ color: poster.onPaperMuted }}>
            {p('where', { place: tip.placeName, day: weekdayName(tip.weekday), from: tip.start, to: tip.end })}
          </ThemedText>
        </View>
        <DealHem tier={{ minGroupSize: deal.size, perk: deal.perk }} />
      </View>
      <ThemedText variant="subhead" style={{ color: poster.muted }}>
        {whyOf(tip)}
      </ThemedText>
      <Actions>
        <Button label={p('take')} onPress={onTake} />
        <Button variant="plain" color={poster.fg} label={p('no')} onPress={() => setAsking(true)} />
      </Actions>
      {asking ? (
        <RouteSheet onClose={() => setAsking(false)}>
          <Sheet title={p('noTitle')}>
            <Section>
              <ListRow
                leading={
                  <View style={[thumbTile, { backgroundColor: categoryColors.pink.soft }]}>
                    <WeekBars tile bars={tip.bars} quiet={tip.weekday} color={categoryColors.on} />
                  </View>
                }
                title={p('day', { day })}
                subtitle={p('dayHint', { day, days: onDays(tip.weekday, true) })}
                accessory={null}
                onPress={() => !busy && void say('day')}
              />
              <ListRow leading={<DealMark minGroupSize={deal.size} />} title={p('deal')} subtitle={p('dealHint')} accessory={null} onPress={() => !busy && void say('deal')} />
            </Section>
          </Sheet>
        </RouteSheet>
      ) : null}
    </PosterCard>
  );
}

/** The tip as the first quick start of a new deal, for as long as it holds. */
export function TipRow({ tip, onPress }: { tip: Tip; onPress: () => void }) {
  const deal = tipDeal(tip);
  return (
    <ListRow
      leading={
        <View style={[thumbTile, { backgroundColor: categoryColors.pink.soft }]}>
          <WeekBars tile bars={tip.bars} quiet={tip.weekday} color={categoryColors.on} />
        </View>
      }
      title={p('row', { day: weekdayName(tip.weekday, 'long') })}
      subtitle={p('rowHint', { perk: deal.perk, size: deal.size, from: tip.start, to: tip.end })}
      onPress={onPress}
    />
  );
}
