import { Link, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { cardSurface } from '@/components/card';
import { linkMenu, useCardMenu, type CardAction } from '@/components/card-menu';
import type { CampaignLook } from '@/components/campaign';
import { DealHem, GiveawayHem, useLargeText, type GiveawayWords } from '@/components/card-frame';
import { CrewSignal } from '@/components/crew-signal';
import { Media, type Credit, type Kind } from '@/components/media';
import type { Crop } from '@/utils/photo-fit';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { planCard, railCard, space, unfitOpacity } from '@/constants/theme';

/**
 * The small poster of a `Rail` (`railCard` wide): picture, why, title, one line, and a deal as a plum hem at its foot.
 * The feed's picks and the plans' rails.
 * iOS: the picture zooms into the detail page, long-press peeks it with its `actions` as a menu; Android opens them on a
 * long-press (`useCardMenu`). `dimmed`: outside the
 * viewer's age. `grow`: as tall as its neighbours, for a card wrapped in a `StaggerIn`.
 * @use The card of an event or place inside a `Rail`. Screens reach it through `PickCard` (feed) and `RailPoster` (plans), which fill it from their data.
 * @not A card in a vertical list (`EventCard`, `PlaceCard`, `FeedRow`). A link to an article or post (`LinkCard`). A poster rebuilt from `Media` and `Touchable`: extend this instead.
 * @limit Only in a `Rail`: its width is `railCard`. No `SwipeAction` on it, the rail scrolls sideways.
 */
export function RailCard({
  href,
  kind,
  id,
  title,
  image,
  credit,
  crop,
  noImage,
  categories,
  line,
  quote,
  reason,
  tier,
  brand,
  giveaway,
  signal,
  dimmed,
  label,
  grow,
  onOpen,
  actions,
}: {
  href: Href;
  kind: Kind;
  id: string;
  title: string;
  image: string | null;
  credit?: Credit | null;
  crop?: Crop | null;
  noImage: boolean;
  categories: string[];
  line: string;
  /** The house's tip on the entry, under the title on two lines at most (a pick whose reason is "Tipp der Redaktion"). */
  quote?: string;
  reason?: ReactNode;
  tier?: { minGroupSize: number; perk: string; pill?: string; note?: string } | null;
  /** A brand pays for the deal's round: the hem takes its look. */
  brand?: CampaignLook | null;
  /** An open giveaway: its hem takes the deal's place. */
  giveaway?: GiveawayWords | null;
  signal?: string[];
  dimmed?: boolean;
  /** What a screen reader hears instead of the card's text (the greyed card says why). */
  label?: string;
  grow?: boolean;
  onOpen?: () => void;
  actions?: readonly CardAction[];
}) {
  const dim = dimmed ? { opacity: unfitOpacity } : undefined;
  const large = useLargeText();
  const { onLongPress, menu: longPressMenu } = useCardMenu(actions ?? []);
  return (
    <>
      <Link href={href} onPress={onOpen} asChild>
        <Link.Trigger>
          <Touchable accessibilityRole="link" onLongPress={onLongPress} style={{ ...cardSurface, width: railCard, ...(grow && { flexGrow: 1 }) }} accessibilityLabel={label}>
            <Link.AppleZoom>
              <View style={dim}>
                <Media image={noImage ? null : image} credit={credit} crop={crop} kind={kind} seed={id} categories={categories} aspect={planCard.poster} />
              </View>
            </Link.AppleZoom>
            {/* It grows, so in a row of equally tall cards the hem sits on every card's foot. */}
            <View style={[{ flexGrow: 1, padding: space.md, gap: space.xxs }, dim]}>
              {reason}
              <ThemedText variant="headline" numberOfLines={2}>
                {title}
              </ThemedText>
              {quote ? (
                <ThemedText variant="subhead" tone="secondaryLabel" numberOfLines={2}>
                  {quote}
                </ThemedText>
              ) : null}
              {/* Large text: the line wraps once instead of losing its end. A place's tip says it instead: no line. */}
              {line ? (
                <ThemedText variant="subhead" tone="secondaryLabel" numberOfLines={large ? 2 : 1}>
                  {line}
                </ThemedText>
              ) : null}
              <CrewSignal names={signal} compact />
            </View>
            {giveaway || tier ? <View style={dim}>{giveaway ? <GiveawayHem compact {...giveaway} /> : tier ? <DealHem compact tier={tier} brand={brand} /> : null}</View> : null}
          </Touchable>
        </Link.Trigger>
        <Link.Preview />
        {actions ? linkMenu(actions) : null}
      </Link>
      {longPressMenu}
    </>
  );
}
