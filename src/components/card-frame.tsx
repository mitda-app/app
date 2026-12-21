// The body of the feed's cards (event, place) and of the dashboard's preview of them, plus the lines they share.
import { Link } from 'expo-router';
import type { ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { CampaignLogo, type CampaignLook } from '@/components/campaign';
import { CrewSignal } from '@/components/crew-signal';
import { Icon } from '@/components/icon';
import { KindPill, Media, type Credit, type Kind } from '@/components/media';
import type { Crop } from '@/utils/photo-fit';
import { Swap } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { brandSurface, space, stubMaxScale, unfitOpacity, useBrand } from '@/constants/theme';
import { phaseLabel } from '@/hooks/use-tonight';
import { t } from '@/i18n';
import { formatDay, formatRun, formatTime } from '@/utils/format';
import { perkText } from '@convex/lib/perk';

/** From this text size on, the feed's cards reflow instead of squeezing: rows stack, a meta line may wrap once. */
const LARGE_TEXT = 1.3;
export const useLargeText = () => useWindowDimensions().fontScale >= LARGE_TEXT;

export type Teaser = { firstTier: { minGroupSize: number; perk: string } | null; brand?: CampaignLook | null } | null;

/** The two halves of a card's ticket stub: "20:00" and "Fr.", or only "bis So." for an event that is simply on (`formatRun`). */
export const stubOf = (item: { startsAt: number; endsAt?: number | null; runsUntil?: number | null }) => {
  const run = formatRun(item);
  // Within the hour, and while it is on, the day is said as "Gleich los" / "Läuft gerade" (docs/tech/HYPE.md "Live signals").
  return run ? { time: run, day: null } : { time: formatTime(item.startsAt), day: phaseLabel(item) ?? formatDay(item.startsAt) };
};
/** The stub as one line, day first: "Fr., 20:00", "bis So.". */
export const stubLine = (item: Parameters<typeof stubOf>[0]) => {
  const stub = stubOf(item);
  return [stub.day, stub.time].filter(Boolean).join(', ');
};

/**
 * The time in the display font (it is what people scan for), then where: "20:00  Fr. · Lokomov · 4 Min.".
 * @use The when-and-where line of an event card, passed as `meta` to `CardFrame`. `stubOf` gives the time.
 * @not A detail page's deciding line (`DecisionLine`). A date or time tile leading a row (`StubTile`). A time set in the display font by hand.
 */
export function EventMeta({ time, where }: { time: string; where: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: space.sm }}>
      <ThemedText variant="displayStub" maxFontSizeMultiplier={stubMaxScale} style={{ fontVariant: ['tabular-nums'] }}>
        {time}
      </ThemedText>
      <ThemedText variant="subhead" tone="secondaryLabel" style={{ flexShrink: 1 }}>
        {where}
      </ThemedText>
    </View>
  );
}

/**
 * The deal line: what the deal is doing right now (`useDealState`), then the deal. `compact`: small, at most two lines (the feed's rows).
 * @use The deal in one line of a feed row (`FeedRow`, `compact`): its state, then the group size and the perk.
 * @not A card with a picture (`DealHem`; `CardFrame` renders it from `deal`). The deal on an event or place page (`DealBox`).
 */
export function DealLine({ tier, dealState, compact }: { tier: { minGroupSize: number; perk: string }; dealState?: string; compact?: boolean }) {
  const brand = useBrand();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
      <Icon name="deal" size="inline" color={brand.dealText} />
      {/* The deal's state arrives or changes with the clock: the line cross-fades in place. */}
      <Swap id={dealState ?? ''} style={{ flex: 1 }}>
        <ThemedText variant={compact ? 'captionStrong' : 'label'} tone="dealText" numberOfLines={compact ? 2 : undefined}>
          {[dealState, t('feed.deal', { count: tier.minGroupSize, perk: perkText(tier.perk) })].filter(Boolean).join(' · ')}
        </ThemedText>
      </Swap>
    </View>
  );
}

/**
 * The deal's hem (owner, 2026-12-01): a plum band across the foot of a card, "4+" in the display font, then the perk and
 * what the deal is doing right now. The card's own edge and corners clip it, so it reads as part of the card.
 * `brand`: a brand pays for the round (docs/tech/CAMPAIGNS.md): the hem takes the brand's colours (its data, checked for
 * contrast when saved), says "geht auf …" on a second line and ends with the brand's logo.
 * @use The group deal of an event or place card: `CardFrame` (from `deal`), `LeadCard` and `RailCard` (`compact`: one line, no state).
 * @not A feed row (`DealLine`). The deal on an event or place page (`DealBox`). Anything that is not a deal: plum is the deal's colour.
 * @limit Last child of the card's surface, edge to edge, so the card's corners round it. One per card.
 */
export function DealHem({ tier, dealState, compact, brand: look }: { tier: { minGroupSize: number; perk: string }; dealState?: string; compact?: boolean; brand?: CampaignLook | null }) {
  const brand = useBrand();
  const by = look ? t('campaign.guest.by', { brand: look.name }) : null;
  const on = look ? look.onColor : brand.onDeal;
  return (
    <View
      accessible
      accessibilityLabel={[dealState, t('feed.deal', { count: tier.minGroupSize, perk: perkText(tier.perk) }), by].filter(Boolean).join(', ')}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: compact ? space.md : space.lg, paddingVertical: compact ? space.sm : space.md, backgroundColor: look ? look.color : brand.deal }}>
      <ThemedText variant="displayStub" maxFontSizeMultiplier={stubMaxScale} style={{ color: look ? look.accent : brand.onDeal, fontVariant: ['tabular-nums'] }}>
        {t('deal.tierShort', { count: tier.minGroupSize })}
      </ThemedText>
      <View style={{ flex: 1 }}>
        <ThemedText variant={compact ? 'captionStrong' : 'label'} numberOfLines={compact ? 1 : 2} style={{ color: on }}>
          {perkText(tier.perk)}
        </ThemedText>
        {by ? (
          <ThemedText variant="caption" numberOfLines={1} style={{ color: on }}>
            {by}
          </ThemedText>
        ) : null}
      </View>
      {/* "Läuft jetzt", "Fast weg", "Heute ab 21 Uhr": arrives or changes with the clock, so it cross-fades in place. */}
      {compact || !dealState ? null : (
        <Swap id={dealState} style={{ flexShrink: 1, maxWidth: '40%' }}>
          <ThemedText variant="captionStrong" numberOfLines={2} style={{ color: look ? on : brandSurface.onDealMuted, textAlign: 'right' }}>
            {dealState}
          </ThemedText>
        </Swap>
      )}
      {look ? <CampaignLogo look={look} size="sm" /> : null}
    </View>
  );
}

/**
 * The shared card: picture on top (with the kind pill), then title, one meta line, and the deal as a plum hem at its foot.
 * Hierarchy: picture → title → when/where → deal → small facts. `noImage` entries get the same body without a picture.
 * @use The body of a card for an event or a place, inside the pressable that is the card: the feed's `EventCard` and `PlaceCard`, and the dashboard's preview of them.
 * @not In a screen: take the finished cards from `screens/feed/event-card.tsx` (`EventCard`, `PlaceCard`, `PickCard`, `LeadCard`, `FeedRow`). A box of text (`Card`). A link's card (`LinkCard`).
 * @limit It draws no surface: the caller spreads `cardSurface` on its `Touchable`. `zoom` only inside a `Link`.
 */
export function CardFrame({
  kind,
  id,
  title,
  image,
  credit,
  crop,
  noImage,
  categories,
  deal,
  meta,
  facts,
  signal,
  reason,
  dealState,
  trailing,
  dimmed,
  zoom,
}: {
  kind: Kind;
  id: string;
  title: string;
  image: string | null;
  credit?: Credit | null;
  crop?: Crop | null;
  noImage: boolean;
  categories: string[];
  deal: Teaser;
  meta: ReactNode;
  facts?: ReactNode;
  /** Crew members who have this on their radar (docs/tech/SOCIAL.md "Friend signals"). */
  signal?: string[];
  /** Why it ranks high for this viewer; only where the order is by ranking. */
  reason?: string;
  /** What the deal is doing right now, in front of its line: "Fast weg", "Läuft jetzt", "Heute ab 21 Uhr" (`useDealState`). */
  dealState?: string;
  trailing: ReactNode;
  /** Outside the viewer's age: picture and text are greyed, the + isn't. Not on the Touchable: its press feedback owns opacity on web. */
  dimmed?: boolean;
  /** iOS: the picture zooms into the detail page's hero. Only inside a `Link` (the dashboard preview has none). */
  zoom?: boolean;
}) {
  const tier = deal?.firstTier;
  const picture = (
    <View style={dimmed ? { opacity: unfitOpacity } : undefined}>
      <Media image={image} credit={credit} crop={crop} kind={kind} seed={id} categories={categories}>
        <KindPill kind={kind} onMedia />
      </Media>
    </View>
  );
  return (
    <>
      {noImage ? null : zoom ? <Link.AppleZoom>{picture}</Link.AppleZoom> : picture}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.lg, paddingRight: space.sm }}>
        <View style={{ flex: 1, gap: space.xs, opacity: dimmed ? unfitOpacity : 1 }}>
          {noImage ? <KindPill kind={kind} /> : null}
          {reason ? (
            // Live: the hype level can move up while the card is on screen.
            <Swap id={reason}>
              <ThemedText variant="captionStrong" tone="secondaryLabel">
                {reason}
              </ThemedText>
            </Swap>
          ) : null}
          <ThemedText variant="title">{title}</ThemedText>
          {meta}
          <CrewSignal names={signal} compact />
          {facts}
        </View>
        {trailing}
      </View>
      {tier ? (
        <View style={dimmed ? { opacity: unfitOpacity } : undefined}>
          <DealHem tier={tier} dealState={dealState} brand={deal?.brand} />
        </View>
      ) : null}
    </>
  );
}
