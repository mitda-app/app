import { Image } from 'expo-image';
import { openBrowserAsync } from 'expo-web-browser';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { brandArt, colors, duration, type icons, radius, shadow, space } from '@/constants/theme';
import { t } from '@/i18n';
import type { Strings } from '@/i18n/de';

export type Kind = 'event' | 'place';
/** Credit of a free stock photo (convex/lib/stock.ts). Required by CC BY, so it is shown wherever the photo is. */
export type Credit = { title: string; creator: string; license: string; licenseUrl: string; pageUrl: string };

// First known category wins; anything else gets the kind's default mark.
export const categoryIcons: Record<keyof Strings['category'], keyof typeof icons> = {
  quiz: 'catQuiz',
  music: 'catMusic',
  party: 'catParty',
  culture: 'catCulture',
  sport: 'catSport',
  games: 'catGames',
  activity: 'catActivity',
  market: 'catMarket',
  bar: 'catBar',
  club: 'catClub',
  beergarden: 'catBeergarden',
  cafe: 'catCafe',
};

/** Stable small number from an id, so an entry always gets the same art. */
const hash = (s: string) => [...s].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);

/**
 * The picture of a card or page: the entry's photo, or brand art (two circles and the category mark in the
 * brand colours) when there is none. Children are laid over it (kind pill, deal sticker).
 */
export function Media({
  image,
  kind,
  seed,
  categories,
  aspect = 2,
  rounded,
  credit,
  children,
}: {
  image: string | null;
  /** Set for stock photos: a small credit tag in the corner. The full, linked credit is PhotoCredit. */
  credit?: Credit | null;
  kind: Kind;
  /** The entry's id: picks the art variant. */
  seed: string;
  categories: readonly string[];
  /** Width / height. */
  aspect?: number;
  /** Own corners (detail pages). Cards clip it themselves. */
  rounded?: boolean;
  children?: ReactNode;
}) {
  const n = hash(seed);
  const art = brandArt[kind][n % brandArt[kind].length];
  const known = categories.find((c): c is keyof Strings['category'] => c in categoryIcons);
  const mark = known ? categoryIcons[known] : kind === 'event' ? 'calendar' : 'store';
  // The big circle leans out of a corner; which one varies per entry.
  const right = n % 2 === 0;

  return (
    <View
      style={[
        { aspectRatio: aspect, overflow: 'hidden', backgroundColor: image ? colors.fill : art.bg },
        rounded ? { borderRadius: radius.xl, borderCurve: 'continuous' } : null,
      ]}>
      {image ? (
        <Image source={image} style={{ flex: 1 }} contentFit="cover" transition={duration.image} accessibilityIgnoresInvertColors />
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View
            style={[
              { position: 'absolute', bottom: '-45%', height: '120%', aspectRatio: 1, borderRadius: radius.full, backgroundColor: art.shape },
              right ? { right: '-12%' } : { left: '-12%' },
            ]}
          />
          <View
            style={[
              // Below the pill and the sticker, which sit along the top edge.
              { position: 'absolute', top: '34%', height: '16%', aspectRatio: 1, borderRadius: radius.full, backgroundColor: art.dot },
              right ? { left: '14%' } : { right: '14%' },
            ]}
          />
          <Icon name={mark} size="art" color={art.icon} />
        </View>
      )}
      {image && credit ? (
        <View
          pointerEvents="none"
          style={{ position: 'absolute', right: 0, bottom: 0, maxWidth: '70%', paddingHorizontal: space.xs, borderTopLeftRadius: radius.xs, backgroundColor: brandArt.credit.bg }}>
          <ThemedText variant="caption" numberOfLines={1} style={{ color: brandArt.credit.fg }}>
            {t('event.photo', { credit: [credit.creator, credit.license].filter(Boolean).join(' · ') })}
          </ThemedText>
        </View>
      ) : null}
      {children ? (
        <View
          pointerEvents="box-none"
          style={{ position: 'absolute', top: space.md, left: space.md, right: space.md, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          {children}
        </View>
      ) : null}
    </View>
  );
}

/** "Event" or "Ort". On a picture it wears the poster colours; on a plain surface it stays quiet. */
export function KindPill({ kind, onMedia }: { kind: Kind; onMedia?: boolean }) {
  const pill = brandArt.pill[kind];
  const fg = onMedia ? pill.fg : colors.secondaryLabel;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: space.xs,
        paddingHorizontal: space.md,
        paddingVertical: space.xs,
        borderRadius: radius.full,
        backgroundColor: onMedia ? pill.bg : colors.fill,
      }}>
      <Icon name={kind === 'event' ? 'calendar' : 'place'} size="inline" color={fg} />
      <ThemedText variant="captionStrong" style={{ color: fg }}>
        {t(`kind.${kind}`)}
      </ThemedText>
    </View>
  );
}

/** The deal marker: a plum sticker with a white edge, slightly tilted. One per card or page. */
export function DealSticker({ minGroupSize }: { minGroupSize: number }) {
  const s = brandArt.sticker;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.xs,
        paddingHorizontal: space.md,
        paddingVertical: space.xs,
        borderRadius: radius.full,
        borderWidth: 2,
        borderColor: s.edge,
        backgroundColor: s.bg,
        boxShadow: shadow.sticker,
        transform: [{ rotate: '4deg' }],
      }}>
      <Icon name="deal" size="inline" color={s.fg} />
      <ThemedText variant="captionStrong" style={{ color: s.fg, fontVariant: ['tabular-nums'] }}>
        {t('feed.dealSticker', { count: minGroupSize })}
      </ThemedText>
    </View>
  );
}

/** Full credit of a stock photo for detail pages: the work links to its page, the licence to its text. */
export function PhotoCredit({ credit }: { credit: Credit }) {
  const { title, creator } = credit;
  const work = title && creator ? t('event.photoWork', { title, creator }) : title || creator || credit.pageUrl;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.xs }}>
      <Touchable accessibilityRole="link" onPress={() => openBrowserAsync(credit.pageUrl)} hitSlop={space.md}>
        <ThemedText variant="caption" tone="secondaryLabel" style={{ textDecorationLine: 'underline' }}>
          {t('event.photo', { credit: work })}
        </ThemedText>
      </Touchable>
      <Touchable accessibilityRole="link" onPress={() => openBrowserAsync(credit.licenseUrl)} hitSlop={space.md}>
        <ThemedText variant="caption" tone="secondaryLabel" style={{ textDecorationLine: 'underline' }}>
          {credit.license}
        </ThemedText>
      </Touchable>
    </View>
  );
}
