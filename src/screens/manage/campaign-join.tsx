// Joining a brand's campaign (docs/design/mockups/brand-deals.html "2 · The venue joins"): one sheet, opened from the
// offer card on "Heute". What it is → which nights (and which Place) → a last look → done. The terms are the
// campaign's; the venue only picks its nights.
import { useMutation } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { CampaignLogo } from '@/components/campaign';
import { ChoiceChips, ListRow, Section, ThumbIcon } from '@/components/form';
import { Icon } from '@/components/icon';
import { Swap } from '@/components/motion';
import { RouteSheet } from '@/components/route-sheet';
import { Sheet } from '@/components/sheet';
import { colors, radius, space, spring, useBrand } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { formatDate, formatWeekdays, weekdayName } from '@/utils/format';
import { isoWeekday, nightDay } from '@/utils/manage-dates';
import { errorCode, errorKey, errorText } from '@/utils/manage-error';

import { firstNight } from './campaign-start';
import { WEEKDAYS } from './content/shared';

export type Offer = FunctionReturnType<typeof api.campaigns.offers>[number];

const j = (key: string, options?: Record<string, unknown>) => t<string>(`campaign.join.${key}`, options);
/** "Mo., Di. · 18:00–22:00": the nights and, when the round has hours, the hours. */
export const nightsText = (days: number[], from: string | null, to: string | null) => [formatWeekdays(days), from && to ? `${from}–${to}` : null].filter(Boolean).join(' · ');

// The three steps before "done"; the dot of the open one is the long one.
const STEPS = [0, 1, 2] as const;

function Dot({ on }: { on: boolean }) {
  const brand = useBrand();
  const grow = useAnimatedStyle(() => ({ width: withSpring(on ? space.xl : space.sm, spring.fast) }));
  return <Animated.View style={[{ height: space.sm, borderRadius: radius.full, backgroundColor: on ? brand.selected : colors.fill }, grow]} />;
}

/** Where the sheet stands, as dots: no words, the title says the step. */
function Dots({ at }: { at: number }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', justifyContent: 'center', gap: space.xs }}>
      {STEPS.map((i) => (
        <Dot key={i} on={i === at} />
      ))}
    </View>
  );
}

/**
 * The join sheet. `offer` is the offer as it was when the sheet opened: joining takes it off "Heute" (no Place left
 * to join with), and the sheet still has to say "Du bist dabei."
 */
export function CampaignJoin({ org, offer, onClose }: { org: string; offer: Offer; onClose: () => void }) {
  const join = useMutation(api.campaigns.join);
  // The campaign's own words for its codes; anything else gets the dashboard's line.
  const { busy, error, run } = useRun((e) => j(`error.${errorKey(errorCode(e))}`, { defaultValue: errorText(e) }));
  const [step, setStep] = useState(0);
  // +1: the next step comes from the right; -1: back, from the left.
  const [dir, setDir] = useState(1);
  const [days, setDays] = useState(offer.validWeekdays);
  const [placeId, setPlaceId] = useState<string | undefined>(offer.places[0]?._id);
  const [now] = useState(() => Date.now());
  const go = (to: number) => {
    setDir(to > step ? 1 : -1);
    setStep(to);
  };

  const { look, delivery } = offer;
  const several = offer.places.length > 1;
  const place = offer.places.find((p) => p._id === placeId);
  const until = formatDate(offer.validToDate);
  // This night still counts until the morning, like the deal form's "today".
  const start = firstNight(Math.max(nightDay(now), offer.validFromDate), days);
  const done = [start <= now ? j('doneToday') : j('doneFrom', { day: `${weekdayName(isoWeekday(start), 'long')}, ${formatDate(start)}` }), delivery === 'us' ? j('handover') : null].filter(Boolean).join(' ');

  return (
    <RouteSheet onClose={onClose}>
      <Sheet
        title={j(['title', 'nights', 'check', 'done'][step])}
        body={
          step === 1
            ? offer.validFromTime && offer.validToTime
              ? j('nightsBodyTime', { days: formatWeekdays(offer.validWeekdays), from: offer.validFromTime, to: offer.validToTime, until })
              : j('nightsBody', { days: formatWeekdays(offer.validWeekdays), until })
            : step === 3
              ? done
              : undefined
        }
        onBack={(step === 1 || step === 2) && !busy ? () => go(step - 1) : undefined}
        status={step === 2 ? { text: error, error: true } : undefined}
        actions={
          step < 2 ? (
            <Button label={j('next')} disabled={!placeId} onPress={() => go(step + 1)} />
          ) : step === 2 ? (
            <Button
              label={j('submit')}
              busy={busy}
              onPress={() => placeId && run(() => join({ organizerId: org, campaignId: offer._id, placeId, weekdays: days }), () => go(3))}
            />
          ) : (
            <Button label={j('finish')} onPress={onClose} />
          )
        }>
        <Dots at={Math.min(step, 2)} />
        <Swap id={step} dx={dir * space.lg} style={{ gap: space.md }}>
          {step === 0 ? (
            <Section>
              <ListRow
                leading={<CampaignLogo look={look} size="lg" />}
                title={j('pays', { brand: look.name })}
                subtitle={j(offer.perkAlcoholFree ? 'paysHintFree' : 'paysHint', { count: offer.minGroupSize, perk: offer.perk, free: offer.perkAlcoholFree })}
              />
              <ListRow leading={<ThumbIcon icon="car" family="orange" />} title={j(`goods.${delivery}`)} subtitle={j('goodsHint', { count: offer.perPlace })} />
              <ListRow leading={<ThumbIcon icon="checked" family="green" />} title={j('noFee')} subtitle={j('noFeeHint')} />
            </Section>
          ) : step === 1 ? (
            <>
              <Section>
                {/* Only the campaign's nights, all on; the last one stays on. */}
                <ChoiceChips options={WEEKDAYS.filter((w) => offer.validWeekdays.includes(w.value))} value={days} onChange={(next) => next.length > 0 && setDays(next)} />
              </Section>
              {several ? (
                <Section title={j('place')}>
                  {offer.places.map((p) => (
                    <ListRow
                      key={p._id}
                      leading={<ThumbIcon icon="store" family="orange" />}
                      title={p.name}
                      accessibilityRole="checkbox"
                      selected={p._id === placeId}
                      accessory={null}
                      trailing={<Icon name={p._id === placeId ? 'checked' : 'unchecked'} size="button" color={p._id === placeId ? undefined : colors.tertiaryLabel} />}
                      onPress={() => setPlaceId(p._id)}
                    />
                  ))}
                </Section>
              ) : null}
            </>
          ) : step === 2 ? (
            <Section>
              <ListRow title={j('sumRound', { perk: offer.perk, count: offer.minGroupSize })} subtitle={offer.perkAlcoholFree ? j('sumFree', { free: offer.perkAlcoholFree }) : undefined} />
              {several && place ? <ListRow meta={j('sumPlace')} title={place.name} /> : null}
              <ListRow meta={j('sumNights')} title={nightsText(days, offer.validFromTime, offer.validToTime)} />
              <ListRow meta={j('sumUntil')} title={until} />
              <ListRow meta={j('sumRounds')} title={String(offer.perPlace)} />
              <ListRow meta={j('sumGoods')} title={j(`sumGoodsValue.${delivery}`)} />
            </Section>
          ) : null}
        </Swap>
      </Sheet>
    </RouteSheet>
  );
}
