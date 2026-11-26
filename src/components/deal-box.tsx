import { useConvexAuth } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { dealFor } from '@convex/lib/age';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { space, useBrand } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useNudge } from '@/hooks/use-nudge';
import { t } from '@/i18n';
import { setOffer, startsInMin, validNow } from '@/screens/redeem/offer';
import { formatWeekdays } from '@/utils/format';
import { formatEuro } from '@/utils/money';

type Deal = NonNullable<NonNullable<FunctionReturnType<typeof api.places.get>>['deal']>;

const NUDGE_DELAY = 1500;

/**
 * Brand content: the group deal with its tiers. Uses the accent container, never glass.
 * Age gate (docs/tech/AGE.md): an alcohol deal opens after the age question; too young gets the alcohol-free variant or nothing.
 * While the deal is valid, "Einlösen" starts the redemption (docs/tech/MANAGE.md "Redemption"): sign-in first, then the group-size sheet.
 */
export function DealBox({ deal }: { deal: Deal }) {
  const brand = useBrand();
  const nudge = useNudge();
  const router = useRouter();
  const { age } = useAge();
  const { isAuthenticated } = useConvexAuth();
  // Ticks each minute (the countdown); the server checks again at redemption.
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  const shown = dealFor(deal, age);
  const locked = age === undefined && deal.ageMin != null;
  const open = !!shown && !locked;
  // A moment after the deal is on screen, so it's seen before the sheet asks.
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => nudge('deal'), NUDGE_DELAY);
    return () => clearTimeout(timer);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps -- once per deal shown
  if (!shown) return null;
  const full = shown.kind === 'full' ? shown.deal : null;
  const tiers: { minGroupSize: number; perk: string; price?: number | null; regularPrice?: number | null }[] = shown.deal.tiers;
  const days = formatWeekdays(deal.validWeekdays);
  const redeemable = validNow(deal, now);
  const wait = redeemable ? null : startsInMin(deal, now);
  const redeem = () => {
    // Signed out: the existing sign-in path (the nudge sheet; web has no sheets, so the sign-in page).
    if (!isAuthenticated) return router.push((process.env.EXPO_OS === 'web' ? '/welcome' : '/nudge?from=deal') as Href);
    setOffer({ dealId: deal._id, title: shown.deal.title, tiers });
    router.push('/redeem' as Href);
  };
  const validity =
    deal.validFromTime && deal.validToTime
      ? t('deal.validTime', { days, from: deal.validFromTime, to: deal.validToTime })
      : t('deal.valid', { days });

  return (
    <Card style={{ backgroundColor: brand.accentContainer }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
        <Icon name="deal" size="inline" color={brand.onAccentContainer} />
        <ThemedText variant="label" tone="onAccentContainer">
          {t('deal.heading')}
        </ThemedText>
      </View>
      <ThemedText variant="displaySmall" tone="onAccentContainer">
        {shown.deal.title}
      </ThemedText>
      {locked ? (
        // Tonal: the page keeps its one filled button.
        <Button variant="tonal" label={t('deal.show')} onPress={() => router.push('/age' as Href)} />
      ) : (
        <>
          {full?.description ? <ThemedText tone="onAccentContainer">{full.description}</ThemedText> : null}

          <View style={{ gap: space.sm }}>
            {tiers.map((tier) => (
              <View
                key={tier.minGroupSize}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: space.md,
                  paddingTop: space.sm,
                  borderTopWidth: 1,
                  borderTopColor: brand.onAccentContainer + '33', // 20 % hairline
                }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, minWidth: 64 }}>
                  <Icon name="group" size="inline" color={brand.onAccentContainer} />
                  <ThemedText variant="headline" tone="onAccentContainer" style={{ fontVariant: ['tabular-nums'] }}>
                    {t('deal.tierShort', { count: tier.minGroupSize })}
                  </ThemedText>
                </View>
                <ThemedText tone="onAccentContainer" style={{ flex: 1 }}>
                  {tier.perk}
                </ThemedText>
                {tier.price == null ? null : (
                  <View style={{ alignItems: 'flex-end' }}>
                    <ThemedText variant="headline" tone="onAccentContainer" style={{ fontVariant: ['tabular-nums'] }}>
                      {formatEuro(tier.price)} €
                    </ThemedText>
                    {tier.regularPrice == null ? null : (
                      <ThemedText variant="caption" tone="onAccentContainer" style={{ fontVariant: ['tabular-nums'], textDecorationLine: 'line-through' }}>
                        {formatEuro(tier.regularPrice)} €
                      </ThemedText>
                    )}
                  </View>
                )}
              </View>
            ))}
          </View>

          <View style={{ gap: space.xxs }}>
            <ThemedText variant="caption" tone="onAccentContainer">
              {validity}
            </ThemedText>
            {full?.ageMin != null ? (
              <ThemedText variant="caption" tone="onAccentContainer">
                {t('deal.ageMin', { age: full.ageMin })}
              </ThemedText>
            ) : null}
            {full ? null : (
              <ThemedText variant="caption" tone="onAccentContainer">
                {t('deal.alcoholFree')}
              </ThemedText>
            )}
            <ThemedText variant="caption" tone="onAccentContainer">
              {redeemable ? t('deal.howTo') : t('redeem.notNow')}
            </ThemedText>
          </View>
          {/* Tonal, like "Deal ansehen": the page keeps its one filled button. */}
          {redeemable ? <Button variant="tonal" icon="deal" label={t('redeem.action')} onPress={redeem} /> : null}
          {wait ? <Button variant="tonal" icon="deal" disabled label={t('redeem.startsIn', { h: Math.floor(wait / 60), m: wait % 60 })} onPress={() => {}} /> : null}
        </>
      )}
    </Card>
  );
}
