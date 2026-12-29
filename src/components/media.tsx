import { Image } from 'expo-image';
import { openBrowserAsync } from 'expo-web-browser';
import { useReducer, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Pop } from '@/components/motion';
import { Sheen } from '@/components/sheen';
import { ThemedText } from '@/components/themed-text';
import { brandArt, brandArtFor, colors, duration, type icons, type iconSize, photoBackdrop, radius, shadow, space, stickerTilt } from '@/constants/theme';
import type { Group } from '@convex/lib/categories';
import { t } from '@/i18n';
import type { Strings } from '@/i18n/de';
import { hashString } from '@/utils/hash';
import { fitsWhole, placement, type Crop } from '@/utils/photo-fit';

export type Kind = 'event' | 'place';
/** Credit of a free stock photo (convex/lib/stock.ts). Required by CC BY, so it is shown wherever the photo is. */
export type Credit = { title: string; creator: string; license: string; licenseUrl: string; pageUrl: string };

// First known category wins; anything else gets the kind's default mark.
export const categoryIcons: Record<keyof Strings['category'], keyof typeof icons> = {
  restaurant: 'catRestaurant',
  snack: 'catSnack',
  cafe: 'catCafe',
  food: 'catFood',
  bar: 'catBar',
  pub: 'catPub',
  shisha: 'catShisha',
  beergarden: 'catBeergarden',
  club: 'catClub',
  party: 'catParty',
  festival: 'catFestival',
  music: 'catMusic',
  venue: 'catVenue',
  theater: 'catTheater',
  comedy: 'catComedy',
  show: 'catShow',
  talk: 'catTalk',
  film: 'catFilm',
  museum: 'catMuseum',
  culture: 'catCulture',
  play: 'catPlay',
  sport: 'catSport',
  park: 'catPark',
  quiz: 'catQuiz',
  games: 'catGames',
  workshop: 'catWorkshop',
  market: 'catMarket',
};
/** A group's mark: the one of the category that names it best. */
export const groupIcons: Record<Group, keyof typeof icons> = { eat: 'catRestaurant', bars: 'catBar', night: 'catParty', live: 'catMusic', stage: 'catTheater', cinema: 'catFilm', art: 'catMuseum', todo: 'catPlay' };

/**
 * The picture of a card or page: the entry's photo, or brand art (two circles and the category mark in the
 * brand colours) when there is none. Children are laid over it (kind pill, deal sticker).
 * @use The picture of an event or place on a card or page: its photo, or brand art in the category's colours when there is none. Pills and stickers are laid over it as children.
 * @not A photo with no entry behind it, like a link's picture or the crop preview (`Photo`). A bare `Image` in a screen. Decoration behind titles or content: there is none ("Bubble Wallpaper").
 * @limit Cards clip its corners themselves; `rounded` and `popMark` are for detail pages. `dot` is off on a detail page's band.
 */
export function Media({
  image,
  kind,
  seed,
  categories,
  aspect = 2,
  crop,
  rounded,
  credit,
  creditTop,
  dot = true,
  popMark,
  mark: markSize = 'art',
  alt,
  children,
}: {
  image: string | null;
  /** What the photo shows, for screen readers and the web's `alt` (the page's title). Unset: decorative, as on a card next to its title. */
  alt?: string;
  /** Set for stock photos: a small credit tag in the corner. The full, linked credit is PhotoCredit. */
  credit?: Credit | null;
  /** The credit tag sits in the top corner: the bottom edge carries a title ("Wie war's?"). */
  creditTop?: boolean;
  kind: Kind;
  /** The entry's id: picks the art variant. */
  seed: string;
  categories: readonly string[];
  /** Width / height. */
  aspect?: number;
  /** How the owner framed the photo (`crop` from the server). */
  crop?: Crop | null;
  /** Own corners (detail pages). Cards clip it themselves. */
  rounded?: boolean;
  /** The small second circle of the art. Off on a detail page's band, where it would read as a button by the back button. */
  dot?: boolean;
  /** The category mark pops once on arrival (detail pages): brand art is the one thing that may overshoot. */
  popMark?: boolean;
  /** The category mark's size on the brand art: smaller on a picture too small for the full one (a list's fan). */
  mark?: keyof typeof iconSize;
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
        <Photo uri={image} frame={aspect} crop={crop} alt={alt} />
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
            <Icon name={mark} size={markSize} color={art.icon} />
          </Pop>
        </View>
      )}
      {image && credit ? (
        // A small chip off the corner. A long name gives way, never the licence: a credit without it is no credit.
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            right: space.sm,
            ...(creditTop ? { top: space.sm } : { bottom: space.sm }),
            maxWidth: '70%',
            flexDirection: 'row',
            paddingHorizontal: space.sm,
            borderRadius: radius.full,
            backgroundColor: brandArt.credit.bg,
          }}>
          <ThemedText variant="caption" numberOfLines={1} style={{ flexShrink: 1, color: brandArt.credit.fg }}>
            {t('event.photo', { credit: credit.creator || credit.license })}
          </ThemedText>
          {credit.creator && credit.license ? (
            <ThemedText variant="caption" numberOfLines={1} style={{ flexShrink: 0, color: brandArt.credit.fg }}>
              {` · ${credit.license}`}
            </ThemedText>
          ) : null}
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
 * @use A photo that fills a frame its parent sizes, whatever shape the source sent: inside `Media`, a link card's picture, the dashboard's crop preview.
 * @not The picture of an event or place (`Media`: it brings the brand art when there is no photo). A bare `Image` for a photo from outside: it would crop flyers and logos.
 * @limit The parent sets the frame's size and passes its width / height as `frame`. The frame never changes size.
 */
export function Photo({ uri, frame, crop, alt }: { uri: string; /** The frame's width / height. */ frame: number; /** How the owner framed it. */ crop?: Crop | null; alt?: string }) {
  const [, loaded] = useReducer((n: number) => n + 1, 0);
  const shape = shapes.get(uri) ?? 0;
  // The address that ended without a shape (a broken picture): nothing more to wait for.
  const [ended, setEnded] = useState<string>();
  const whole = fitsWhole(shape, frame, crop);
  // Framed: placed by hand once its shape is known; until then filled around the focus point.
  const box = !whole && crop ? placement(shape, frame, crop) : null;
  return (
    <View style={{ flex: 1, overflow: 'hidden' }}>
      {shape || ended === uri ? null : <Sheen />}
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
        style={box ? { position: 'absolute', ...box } : { flex: 1 }}
        contentFit={whole ? 'contain' : box ? 'fill' : 'cover'}
        contentPosition={crop && !box ? { left: `${crop.x * 100}%`, top: `${crop.y * 100}%` } : undefined}
        transition={duration.image}
        accessibilityIgnoresInvertColors
        onLoad={({ source: { width, height } }) => {
          if (!width || !height || shapes.get(uri) === width / height) return;
          shapes.set(uri, width / height);
          loaded();
        }}
        onLoadEnd={() => shapes.has(uri) || setEnded(uri)}
      />
    </View>
  );
}

/**
 * "Event" or "Place". On a picture it wears the poster colours; on a plain surface it stays quiet.
 * @use "Event" or "Place" on a card in a list that mixes both (search, the Drop, lists): `onMedia` over the picture, quiet on a plain surface.
 * @not Event and place pages: the page says what it is. A category, a state or another tag (`Badge`). A deal (`DealHem`) or social proof (`ProofSticker`).
 */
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
        // The sticker's edge width in its own colour, so pill and sticker are one height on a picture.
        borderWidth: stickerEdge,
        borderColor: onMedia ? pill.bg : colors.fill,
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

/** A sticker's white edge, in points. */
const stickerEdge = 2;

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
        borderWidth: stickerEdge,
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

/**
 * Social proof on a detail page's picture ("Neu", "Geheimtipp"): flamingo, tilted left.
 * @use Social proof on a detail page's picture ("Neu", "Geheimtipp", "Heute was los"): flamingo, tilted left.
 * @not Cards: there the proof is the card's one label line. A page without a picture: the proof goes in the eyebrow (`DetailEyebrow`). A deal (`DealBox` on the page, `DealHem` on a card).
 * @limit One per page. Words only, never a count of people.
 */
export function ProofSticker({ label }: { label: string }) {
  return <Sticker tone={brandArt.proofSticker} tilt={stickerTilt[0]} label={label} />;
}

/** A link inside text: web, a real `<a>` to a new tab (react-native-web renders a `Text` with `href` so); native, the in-app browser. */
const link = (href: string) => (process.env.EXPO_OS === 'web' ? ({ href, hrefAttrs: { target: '_blank', rel: 'noopener' } } as object) : { onPress: () => void openBrowserAsync(href).catch(() => {}) });

/**
 * Full credit of a stock photo for detail pages: the work links to its page, the licence to its text.
 * @use The full, linked credit of a stock photo in the small print at the end of an event or place page.
 * @not The small tag in the picture's corner (`Media` with `credit`). The map's credit (`MapChrome`). Legal lines (`LegalNote`).
 */
export function PhotoCredit({ credit }: { credit: Credit }) {
  const { title, creator } = credit;
  const work = title && creator ? t('event.photoWork', { title, creator }) : title || creator || credit.pageUrl;
  // One line of text that wraps as one, the licence running on after the work: two separate links broke it onto a line of its own.
  return (
    <ThemedText variant="caption" tone="secondaryLabel">
      <ThemedText variant="caption" tone="secondaryLabel" accessibilityRole="link" {...link(credit.pageUrl)} style={{ textDecorationLine: 'underline' }}>
        {t('event.photo', { credit: work })}
      </ThemedText>
      {' · '}
      <ThemedText variant="caption" tone="secondaryLabel" accessibilityRole="link" {...link(credit.licenseUrl)} style={{ textDecorationLine: 'underline' }}>
        {credit.license}
      </ThemedText>
    </ThemedText>
  );
}
