// The body of the feed's cards (event, place) and of the dashboard's preview of them, plus the lines they share.
import { Link } from 'expo-router';
import type { ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { CrewSignal } from '@/components/crew-signal';
import { Icon } from '@/components/icon';
import { DealSticker, KindPill, Media, type Credit, type Kind } from '@/components/media';
import { Swap } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { space, stubMaxScale, unfitOpacity, useBrand } from '@/constants/theme';
import { phaseLabel } from '@/hooks/use-tonight';
import { t } from '@/i18n';
import { formatDay, formatRun, formatTime } from '@/utils/format';

/** From this text size on, the feed's cards reflow instead of squeezing: rows stack, a meta line may wrap once. */
const LARGE_TEXT = 1.3;
export const useLargeText = () => useWindowDimensions().fontScale >= LARGE_TEXT;

export type Teaser = { firstTier: { minGroupSize: number; perk: string } | null } | null;

/** The two halves of a card's ticket stub: "20:00" and "Fr.", or only "bis So" for an event that is simply on (`formatRun`). */
export const stubOf = (item: { startsAt: number; endsAt?: number | null; runsUntil?: number | null }) => {
  const run = formatRun(item);
  // Within the hour, and while it is on, the day is said as "Gleich los" / "Läuft gerade" (docs/tech/HYPE.md "Live signals").
  return run ? { time: run, day: null } : { time: formatTime(item.startsAt), day: phaseLabel(item) ?? formatDay(item.startsAt) };
};
/** The stub as one line, day first: "Fr. 20:00", "bis So". */
export const stubLine = (item: Parameters<typeof stubOf>[0]) => {
  const stub = stubOf(item);
  return [stub.day, stub.time].filter(Boolean).join(' ');
};

/** The time in the display font (it is what people scan for), then where: "20:00  Fr. · Lokomov · 4 Min.". */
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

/** The deal line: what the deal is doing right now (`useDealState`), then the deal. `compact`: one small line (the feed's rows). */
export function DealLine({ tier, dealState, compact }: { tier: { minGroupSize: number; perk: string }; dealState?: string; compact?: boolean }) {
  const brand = useBrand();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
      <Icon name="deal" size="inline" color={brand.dealText} />
      {/* The deal's state arrives or changes with the clock: the line cross-fades in place. */}
      <Swap id={dealState ?? ''} style={{ flex: 1 }}>
        <ThemedText variant={compact ? 'captionStrong' : 'label'} tone="dealText" numberOfLines={compact ? 1 : undefined}>
          {[dealState, t('feed.deal', { count: tier.minGroupSize, perk: tier.perk })].filter(Boolean).join(' · ')}
        </ThemedText>
      </Swap>
    </View>
  );
}

/**
 * The shared card: picture on top (with the kind pill and the deal sticker), then title, one meta line, the deal.
 * Hierarchy: picture → title → when/where → deal → small facts. `noImage` entries get the same body without a picture.
 */
export function CardFrame({
  kind,
  id,
  title,
  image,
  credit,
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
      <Media image={image} credit={credit} kind={kind} seed={id} categories={categories}>
        <KindPill kind={kind} onMedia />
        {tier ? <DealSticker minGroupSize={tier.minGroupSize} /> : null}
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
          {tier ? <DealLine tier={tier} dealState={dealState} /> : null}
          <CrewSignal names={signal} compact />
          {facts}
        </View>
        {trailing}
      </View>
    </>
  );
}
