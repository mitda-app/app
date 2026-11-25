import type { FunctionReturnType } from 'convex/server';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { radius, space, useBrand } from '@/constants/theme';
import { t } from '@/i18n';
import { formatWeekdays } from '@/utils/format';
import { formatEuro } from '@/utils/money';

type Deal = NonNullable<NonNullable<FunctionReturnType<typeof api.places.get>>['deal']>;

/** Brand content: the group deal with its tiers. Uses the accent container, never glass. */
export function DealBox({ deal }: { deal: Deal }) {
  const brand = useBrand();
  const days = formatWeekdays(deal.validWeekdays);
  const validity =
    deal.validFromTime && deal.validToTime
      ? t('deal.validTime', { days, from: deal.validFromTime, to: deal.validToTime })
      : t('deal.valid', { days });

  return (
    <View
      style={{
        backgroundColor: brand.accentContainer,
        borderRadius: radius.xl,
        borderCurve: 'continuous',
        padding: space.lg,
        gap: space.md,
      }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
        <Icon name="deal" size="inline" color={brand.onAccentContainer} />
        <ThemedText variant="label" tone="onAccentContainer">
          {t('deal.heading')}
        </ThemedText>
      </View>
      <ThemedText variant="displaySmall" tone="onAccentContainer">
        {deal.title}
      </ThemedText>
      {deal.description ? <ThemedText tone="onAccentContainer">{deal.description}</ThemedText> : null}

      <View style={{ gap: space.sm }}>
        {deal.tiers.map((tier) => (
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
        {deal.requiresAge18 ? (
          <ThemedText variant="caption" tone="onAccentContainer">
            {t('deal.age18')}
          </ThemedText>
        ) : null}
        <ThemedText variant="caption" tone="onAccentContainer">
          {t('deal.howTo')}
        </ThemedText>
      </View>
    </View>
  );
}
