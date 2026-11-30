import { Image } from 'expo-image';
import { openBrowserAsync } from 'expo-web-browser';
import type { Href } from 'expo-router';
import { useReducer, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Pop } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { brandArt, brandArtFor, colors, duration, type icons, photoBackdrop, radius, shadow, space, stickerTilt } from '@/constants/theme';
import { t } from '@/i18n';
import type { Strings } from '@/i18n/de';
import { hashString } from '@/utils/hash';
import { showsWhole } from '@/utils/photo-fit';

export type Kind = 'event' | 'place';
/** Credit of a free stock photo (convex/lib/stock.ts). Required by CC BY, so it is shown wherever the photo is. */
export type Credit = { title: string; creator: string; license: string; licenseUrl: string; pageUrl: string };

// First known category wins; anything else gets the kind's default mark.
export const categoryIcons: Record<keyof Strings['category'], keyof typeof icons> = {
  quiz: 'catQuiz',
  music: 'catMusic',
  party: 'catParty',
  culture: 'catCulture',
  comedy: 'catComedy',
  film: 'catFilm',
  sport: 'catSport',
  games: 'catGames',
  activity: 'catActivity',
  market: 'catMarket',
  food: 'catFood',
  bar: 'catBar',
  club: 'catClub',
  beergarden: 'catBeergarden',
  cafe: 'catCafe',
};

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
  dot = true,
  popMark,
  alt,
  children,
}: {
  image: string | null;
  /** What the photo shows, for screen readers and the web's `alt` (the page's title). Unset: decorative, as on a card next to its title. */
  alt?: string;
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
  /** The small second circle of the art. Off on a detail page's band, where it would read as a button by the back button. */
  dot?: boolean;
  /** The category mark pops once on arrival (detail pages): brand art is the one thing that may overshoot. */
  popMark?: boolean;
  children?: ReactNode;
}) {
  const n = hashString(seed);
  const art = brandArtFor(kind, categories);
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
        <Photo uri={image} frame={aspect} alt={alt} />
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View
            style={[
              { position: 'absolute', bottom: '-45%', height: '120%', aspectRatio: 1, borderRadius: radius.full, backgroundColor: art.shape },
              right ? { right: '-12%' } : { left: '-12%' },
            ]}
          />
          {dot ? (
            <View
              style={[
                // Below the pill and the sticker, which sit along the top edge.
                { position: 'absolute', top: '34%', height: '16%', aspectRatio: 1, borderRadius: radius.full, backgroundColor: art.dot },
                right ? { left: '14%' } : { right: '14%' },
              ]}
            />
          ) : null}
          <Pop play={!!popMark} art>
            <Icon name={mark} size="art" color={art.icon} />
          </Pop>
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

// Each photo's real shape (width / height) once loaded: a frame that mounts again (lists recycle, pages reopen) fits it on its first frame.
const shapes = new Map<string, number>();

/**
 * A photo filling its frame (the parent sets the frame's size), whatever shape the source sent. Close to the frame's
 * shape it is cropped to fill; far off (a portrait flyer in a 2:1 card, a square logo, a panorama) it shows whole, over
 * a blurred, filled copy of itself, so nothing is cut off and no bars show. The frame never changes size.
 */
export function Photo({ uri, frame, alt }: { uri: string; /** The frame's width / height. */ frame: number; alt?: string }) {
  const [, loaded] = useReducer((n: number) => n + 1, 0);
  const whole = showsWhole(shapes.get(uri) ?? 0, frame);
  return (
    <View style={{ flex: 1 }}>
      {whole ? (
        <Image
          source={uri}
          accessible={false}
          contentFit="cover"
          blurRadius={photoBackdrop.blur}
          transition={duration.image}
          style={[StyleSheet.absoluteFill, { transform: [{ scale: photoBackdrop.zoom }] }]}
        />
      ) : null}
      <Image
        source={uri}
        alt={alt ?? ''}
        style={{ flex: 1 }}
        contentFit={whole ? 'contain' : 'cover'}
        transition={duration.image}
        accessibilityIgnoresInvertColors
        onLoad={({ source: { width, height } }) => {
          if (!width || !height || shapes.get(uri) === width / height) return;
          shapes.set(uri, width / height);
          loaded();
        }}
      />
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

/** A tilted sticker on a picture: a white edge so it holds on any photo or art. */
function Sticker({ tone, tilt, icon, label }: { tone: { bg: string; fg: string; edge: string }; tilt: string; icon?: keyof typeof icons; label: string }) {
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
        borderColor: tone.edge,
        backgroundColor: tone.bg,
        boxShadow: shadow.sticker,
        transform: [{ rotate: tilt }],
      }}>
      {icon ? <Icon name={icon} size="inline" color={tone.fg} /> : null}
      <ThemedText variant="captionStrong" style={{ color: tone.fg, fontVariant: ['tabular-nums'] }}>
        {label}
      </ThemedText>
    </View>
  );
}

/** The deal marker: a plum sticker, tilted right. One per card or page. */
export function DealSticker({ minGroupSize }: { minGroupSize: number }) {
  return <Sticker tone={brandArt.sticker} tilt={stickerTilt[3]} icon="deal" label={t('feed.dealSticker', { count: minGroupSize })} />;
}

/** Social proof on a detail page's picture ("Neu", "Geheimtipp"): flamingo, tilted left, so next to a deal the two sit crooked. */
export function ProofSticker({ label }: { label: string }) {
  return <Sticker tone={brandArt.proofSticker} tilt={stickerTilt[0]} label={label} />;
}

/** Full credit of a stock photo for detail pages: the work links to its page, the licence to its text. */
export function PhotoCredit({ credit }: { credit: Credit }) {
  const { title, creator } = credit;
  const work = title && creator ? t('event.photoWork', { title, creator }) : title || creator || credit.pageUrl;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.xs }}>
      <Touchable accessibilityRole="link" href={credit.pageUrl as Href} onPress={() => openBrowserAsync(credit.pageUrl)} hitSlop={space.md}>
        <ThemedText variant="caption" tone="secondaryLabel" style={{ textDecorationLine: 'underline' }}>
          {t('event.photo', { credit: work })}
        </ThemedText>
      </Touchable>
      <Touchable accessibilityRole="link" href={credit.licenseUrl as Href} onPress={() => openBrowserAsync(credit.licenseUrl)} hitSlop={space.md}>
        <ThemedText variant="caption" tone="secondaryLabel" style={{ textDecorationLine: 'underline' }}>
          {credit.license}
        </ThemedText>
      </Touchable>
    </View>
  );
}
