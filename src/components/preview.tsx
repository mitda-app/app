/**
 * What guests see, as a picture: the feed card of an event or place and the deal box, built from plain values.
 * Pure: no queries, links, plan tray or age gate. The dashboard forms and the admin queue show them live.
 */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { LayoutAnimationConfig } from 'react-native-reanimated';

import { Badge } from '@/components/badge';
import { cardSurface } from '@/components/card';
import { CardFrame, EventMeta } from '@/components/card-frame';
import { DealTicket, DealTiers } from '@/components/deal-box';
import { Icon } from '@/components/icon';
import { Appear } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { colors, space, touchTarget } from '@/constants/theme';
import { t } from '@/i18n';
import { categoryWords } from '@/utils/categories';
import { formatDay, formatPrice, formatTime } from '@/utils/format';
import type { Crop } from '@/utils/photo-fit';

// shortcut: a guest's card picks its brand art from the entry's id; the preview has none, so the art variant can differ.
const SEED = 'preview';

/** Two lines of the description, so the form shows it is there; a guest's card leaves it out (DESCRIPTIONS.md). */
function Excerpt({ text }: { text?: string | null }) {
  const shown = text?.trim();
  return shown ? (
    <Appear>
      <ThemedText variant="subhead" tone="secondaryLabel" numberOfLines={2}>
        {shown}
      </ThemedText>
    </Appear>
  ) : null;
}

/** One screen-reader element, not pressable. */
function Picture({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} pointerEvents="none">
      {children}
    </View>
  );
}

/**
 * The feed card of an event as a picture, built from a form's values: one screen-reader element, not pressable.
 * @use Next to a dashboard or admin form that edits an event (the admin queue, the Drop editor), so the editor sees the guest's card while typing.
 * @not A card guests tap (`EventCard`, `PickCard`, `FeedRow`). Anything that needs a query, a link, the plan tray or the age gate.
 * @limit The brand art variant can differ from the guest's card: the preview has no entry id to pick it from.
 */
export function EventPreview({
  title,
  startsAt,
  placeName,
  image,
  crop,
  noImage,
  categories,
  isFree,
  priceMin,
  priceMax,
  ageMin,
  ageMax,
  deal,
  description,
}: {
  title: string;
  startsAt: number;
  placeName?: string | null;
  image: string | null;
  /** How the form frames the picture. */
  crop?: Crop | null;
  noImage: boolean;
  categories: string[];
  isFree: boolean;
  priceMin?: number | null;
  priceMax?: number | null;
  ageMin?: number | null;
  ageMax?: number | null;
  deal?: { minGroupSize: number; perk: string } | null;
  description?: string | null;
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
            crop={crop}
            noImage={noImage}
            categories={categories}
            deal={deal ? { firstTier: deal } : null}
            meta={<EventMeta time={formatTime(startsAt)} where={when} />}
            facts={
              <>
                {price != null || ageMin != null || ageMax != null ? (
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
                ) : null}
                <Excerpt text={description} />
              </>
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

/**
 * The feed card of a place as a picture, built from a form's values: one screen-reader element, not pressable.
 * @use Next to a dashboard or admin form that edits a place (the admin place form, the admin queue, the Drop editor), so the editor sees the guest's card while typing.
 * @not A card guests tap (`PlaceCard`, `PickCard`). Anything that needs a query, a link or the plan tray.
 * @limit The brand art variant can differ from the guest's card: the preview has no entry id to pick it from.
 */
export function PlacePreview({
  name,
  image,
  crop,
  noImage,
  categories,
  priceLevel,
  description,
}: {
  name: string;
  image: string | null;
  /** How the form frames the picture. */
  crop?: Crop | null;
  noImage: boolean;
  categories: string[];
  priceLevel: number;
  description?: string | null;
}) {
  const meta = [...categoryWords(categories), '€'.repeat(priceLevel)]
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
            crop={crop}
          noImage={noImage}
          categories={categories}
          deal={null}
          facts={<Excerpt text={description} />}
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

/**
 * The deal box of a place page: the same ticket and tier rows (src/components/deal-box.tsx), without validity, terms, age gate and action.
 * @use Next to the dashboard's deal form and in the admin queue, so the editor sees the guest's deal box while typing.
 * @not The deal on an event or place page (`DealBox`). A new ticket look: it is built from `DealTicket` and `DealTiers`, change those.
 */
export function DealPreview({
  title,
  description,
  tiers,
}: {
  title: string;
  description?: string | null;
  tiers: { minGroupSize: number; perk: string; condition?: string | null; price?: number | null; regularPrice?: number | null }[];
}) {
  return (
    <Picture
      label={[t('deal.heading'), title, ...tiers.map((tier) => `${t('deal.tierShort', { count: tier.minGroupSize })}: ${tier.perk}`)].filter(Boolean).join(', ')}>
      <LayoutAnimationConfig skipEntering>
        <DealTicket heading={t('deal.heading')} title={title}>
          {description ? (
            <Appear>
              <ThemedText tone="onAccentContainer">{description}</ThemedText>
            </Appear>
          ) : null}
          <DealTiers tiers={tiers} />
        </DealTicket>
      </LayoutAnimationConfig>
    </Picture>
  );
}
