/**
 * What guests see, as a picture: the feed card of an event or place and the deal box, built from plain values.
 * Pure: no queries, links, plan tray or age gate. The dashboard forms and the admin queue show them live.
 */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { LayoutAnimationConfig } from 'react-native-reanimated';

import { Badge } from '@/components/badge';
import { cardSurface } from '@/components/card';
import { Icon } from '@/components/icon';
import { Appear } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { colors, radius, space, touchTarget, useBrand } from '@/constants/theme';
import { t } from '@/i18n';
import type { Strings } from '@/i18n/de';
import { CardFrame } from '@/screens/feed/event-card';
import { formatDay, formatPrice, formatTime } from '@/utils/format';
import { formatEuro } from '@/utils/money';

// shortcut: a guest's card picks its brand art from the entry's id; the preview has none, so the art variant can differ.
const SEED = 'preview';

/** One screen-reader element, not pressable. */
function Picture({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} pointerEvents="none">
      {children}
    </View>
  );
}

export function EventPreview({
  title,
  startsAt,
  placeName,
  image,
  noImage,
  categories,
  isFree,
  priceMin,
  priceMax,
  ageMin,
  ageMax,
  deal,
}: {
  title: string;
  startsAt: number;
  placeName?: string | null;
  image: string | null;
  noImage: boolean;
  categories: string[];
  isFree: boolean;
  priceMin?: number | null;
  priceMax?: number | null;
  ageMin?: number | null;
  ageMax?: number | null;
  deal?: { minGroupSize: number; perk: string } | null;
}) {
  const price = formatPrice({ isFree, priceMin: priceMin ?? null, priceMax });
  const when = [formatDay(startsAt), placeName].filter(Boolean).join(' · ');
  return (
    <Picture label={[t('kind.event'), title, formatTime(startsAt), when, price].filter(Boolean).join(', ')}>
      {/* What the form loaded with is just there; only later edits fade. */}
      <LayoutAnimationConfig skipEntering>
        <View style={cardSurface}>
          <CardFrame
            kind="event"
            id={SEED}
            title={title}
            image={image}
            noImage={noImage}
            categories={categories}
            deal={deal ? { firstTier: deal } : null}
            meta={
              <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: space.sm }}>
                <ThemedText variant="displayStub" maxFontSizeMultiplier={1.4} style={{ fontVariant: ['tabular-nums'] }}>
                  {formatTime(startsAt)}
                </ThemedText>
                <ThemedText variant="subhead" tone="secondaryLabel" style={{ flexShrink: 1 }}>
                  {when}
                </ThemedText>
              </View>
            }
            facts={
              price != null || ageMin != null || ageMax != null ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginTop: space.xxs }}>
                  {/* Set in the form beside it: a fact fades in or out, the others slide over. */}
                  {price != null ? (
                    <Appear>
                      <Badge label={price} />
                    </Appear>
                  ) : null}
                  {ageMin != null ? (
                    <Appear>
                      <Badge label={t('feed.age', { age: ageMin })} />
                    </Appear>
                  ) : null}
                  {ageMax != null ? (
                    <Appear>
                      <Badge label={t('feed.ageMax', { age: ageMax })} />
                    </Appear>
                  ) : null}
                </View>
              ) : null
            }
            trailing={
              <View style={{ width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="addToPlan" size="hero" color={colors.secondaryLabel} />
              </View>
            }
          />
        </View>
      </LayoutAnimationConfig>
    </Picture>
  );
}

export function PlacePreview({
  name,
  image,
  noImage,
  categories,
  priceLevel,
}: {
  name: string;
  image: string | null;
  noImage: boolean;
  categories: string[];
  priceLevel: number;
}) {
  const meta = [...categories.map((c) => t(`category.${c as keyof Strings['category']}`, { defaultValue: c })), '€'.repeat(priceLevel)]
    .filter(Boolean)
    .join(' · ');
  return (
    <Picture label={[t('kind.place'), name, meta].filter(Boolean).join(', ')}>
      <View style={cardSurface}>
        <CardFrame
          kind="place"
          id={SEED}
          title={name}
          image={image}
          noImage={noImage}
          categories={categories}
          deal={null}
          meta={
            <ThemedText variant="subhead" tone="secondaryLabel">
              {meta}
            </ThemedText>
          }
          trailing={
            // The + of the real card: a place goes into a plan like an event.
            <View style={{ width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="addToPlan" size="hero" color={colors.secondaryLabel} />
            </View>
          }
        />
      </View>
    </Picture>
  );
}

/** The deal box of a place page (src/components/deal-box.tsx), without the validity lines and the age gate. */
export function DealPreview({
  title,
  description,
  tiers,
}: {
  title: string;
  description?: string | null;
  tiers: { minGroupSize: number; perk: string; price?: number | null; regularPrice?: number | null }[];
}) {
  const brand = useBrand();
  const euro = (cents: number) => `${formatEuro(cents)} €`;
  return (
    <Picture
      label={[t('deal.heading'), title, ...tiers.map((tier) => `${t('deal.tierShort', { count: tier.minGroupSize })}: ${tier.perk}`)].filter(Boolean).join(', ')}>
      <LayoutAnimationConfig skipEntering>
        <View style={{ backgroundColor: brand.accentContainer, borderRadius: radius.xl, borderCurve: 'continuous', padding: space.lg, gap: space.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
            <Icon name="deal" size="inline" color={brand.onAccentContainer} />
            <ThemedText variant="label" tone="onAccentContainer">
              {t('deal.heading')}
            </ThemedText>
          </View>
          <ThemedText variant="displaySmall" tone="onAccentContainer">
            {title}
          </ThemedText>
          {description ? (
            <Appear>
              <ThemedText tone="onAccentContainer">{description}</ThemedText>
            </Appear>
          ) : null}
          <View style={{ gap: space.sm }}>
            {tiers.map((tier, i) => (
              <Appear
                key={i}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: space.md,
                  paddingTop: space.sm,
                  borderTopWidth: 1,
                  borderTopColor: brand.onAccentContainer + '33', // 20 % hairline, as in deal-box.tsx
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
                      {euro(tier.price)}
                    </ThemedText>
                    {tier.regularPrice == null ? null : (
                      <ThemedText variant="caption" tone="onAccentContainer" style={{ fontVariant: ['tabular-nums'], textDecorationLine: 'line-through' }}>
                        {euro(tier.regularPrice)}
                      </ThemedText>
                    )}
                  </View>
                )}
              </Appear>
            ))}
          </View>
        </View>
      </LayoutAnimationConfig>
    </Picture>
  );
}
