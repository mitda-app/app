// Curated lists ("Listen", docs/tech/GUIDES.md): a list as a card and as a row, who wrote it, the tip on a page.
import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { Image } from 'expo-image';
import type { Href } from 'expo-router';
import { useState } from 'react';
import { View, type ColorValue } from 'react-native';
import { LayoutAnimationConfig } from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { pictureFor } from '@/components/avatar-stack';
import { BrandMark } from '@/components/brand-mark';
import { cardSurface } from '@/components/card';
import { DetailChapter } from '@/components/detail';
import { ListRow, Section } from '@/components/form';
import { Media } from '@/components/media';
import { Appear } from '@/components/motion';
import { Rail } from '@/components/rail';
import { StaggerIn } from '@/components/stagger-in';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { avatar, brandSurface, colors, duration, guideArt, radius, space, stickerTilt, useBrand } from '@/constants/theme';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { byText, countWord, guidePath } from '@/utils/guide';

/** A list as cards and rows get it (`guides.list`, `guides.forItem`, an author's `guides`). `events`: how many entries are events. */
export type GuideCardData = FunctionReturnType<typeof api.guides.list>['house'][number];

/** A list's second line: who wrote it (`by`), else how much is on it. */
const lineOf = (guide: GuideCardData, by?: boolean) => (by ? byText(guide.author) : t(`guides.count.${countWord(guide.events)}`, { count: guide.count }));

/**
 * A list's first three pictures lying fanned, the middle one on top: what a list looks like before it is opened.
 * A missing photo is the category's brand art, as on every card.
 * @use The picture of a curated list: `lg` on its rail card (`GuideCard`), `sm` leading its row (`GuideRow`), and on the web's list cards.
 * @not The picture of one event or place (`Media`). A stack of cards somebody answers ("Wie war's?", `VisitCards`). People (`AvatarStack`, `AuthorAvatar`).
 * @limit Decorative: the title beside it names the list. `on` is the colour of the surface under it when that is not a card's or a `Section`'s.
 */
export function GuideFan({ pictures, seed, size = 'lg', on = colors.surface }: { pictures: GuideCardData['pictures']; /** The list's slug: picks the art variants. */ seed: string; size?: keyof typeof guideArt.fan; on?: ColorValue }) {
  const fan = guideArt.fan[size];
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: fan.side + fan.step * (guideArt.tilt.length - 1), height: fan.side + fan.pad * 2 }}>
      {pictures.slice(0, guideArt.tilt.length).map((picture, i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: i * fan.step,
            top: i === 1 ? fan.pad - fan.lift : fan.pad,
            zIndex: i === 1 ? 1 : 0,
            width: fan.side,
            height: fan.side,
            borderRadius: fan.radius,
            borderCurve: 'continuous',
            overflow: 'hidden',
            // The ring separates the pictures on any surface.
            borderWidth: fan.ring,
            borderColor: on,
            transform: [{ rotate: guideArt.tilt[i] }],
          }}>
          <Media image={picture.image} kind={picture.kind} seed={`${seed}:${i}`} categories={picture.categories} aspect={1} mark={fan.mark} />
        </View>
      ))}
    </View>
  );
}

/**
 * Who wrote a list, as a round picture: their portrait, the bush picked from their name without one, and for the house
 * the brand symbol on flamingo.
 * @use The author of a curated list: beside their name in a list's byline, at the head of the author sheet, on the web's list and profile pages.
 * @not Crew members, a round's people or voters (`AvatarStack`). The logo on a brand surface (`BrandMark`). A venue's picture (`Media`).
 * @limit Decorative: always next to the author's name in words.
 */
export function AuthorAvatar({ author, size = 'md' }: { author: { name: string; house: boolean; image: string | null }; size?: keyof typeof avatar.size }) {
  const brand = useBrand();
  const d = avatar.size[size];
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: d, height: d, borderRadius: radius.full, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: author.house ? brandSurface.flamingo : brand.accentContainer }}>
      {author.house ? (
        // Flamingo in light and dark: the light symbol.
        <BrandMark kind="symbol" scheme="light" size={d * guideArt.mark} />
      ) : author.image ? (
        <Image source={author.image} style={{ width: d, height: d }} contentFit="cover" transition={duration.image} />
      ) : (
        <Image source={pictureFor(author.name)} style={{ width: '80%', height: '80%' }} contentFit="contain" />
      )}
    </View>
  );
}

/**
 * A curated list as a card of a rail: the fan, the title on two lines, one line under it (how much is on it, or with
 * `by` who wrote it). Opens the list's page.
 * @use A curated list in a `Rail` (`itemWidth={guideArt.card}`): Entdecken's "Von der Redaktion".
 * @not A list in a vertical group (`GuideRow` in a `Section`). An event or a place (`PickCard`). A person's saved list (`ListRow` on /saved). A link (`LinkCard`).
 * @limit Only in a `Rail`, `guideArt.card` wide. It grows to its neighbours' height when its wrapper stretches (`StaggerIn`).
 */
export function GuideCard({ guide, by }: { guide: GuideCardData; /** The second line names the author instead of the count. */ by?: boolean }) {
  return (
    <Touchable accessibilityRole="link" href={guidePath(guide.slug) as Href} style={{ ...cardSurface, width: guideArt.card, flexGrow: 1, padding: space.md, gap: space.xxs }}>
      <GuideFan pictures={guide.pictures} seed={guide.slug} />
      <ThemedText variant="headline" numberOfLines={2}>
        {guide.title}
      </ThemedText>
      <ThemedText variant="subhead" tone="secondaryLabel" numberOfLines={1}>
        {lineOf(guide, by)}
      </ThemedText>
    </Touchable>
  );
}

/**
 * The house's lists under a header the caller brings: a rail, or a row when there is one list.
 * @use Entdecken's "Von der Redaktion" and the Pläne tab's chapter of the same name.
 * @not Every list ("Alle Listen", `GuideRow`s in a `Section`). The lists an entry is on (`GuidesOn`).
 * @limit Under a header with "Alle Listen" as its accessory. `play`: the tab is in front.
 */
export function GuideRail({ guides, play }: { guides: GuideCardData[]; play: boolean }) {
  // One alone would leave the rail's row half empty: it is a row instead.
  return guides.length === 1 ? (
    <Section>
      <GuideRow guide={guides[0]} />
    </Section>
  ) : (
    <Rail itemWidth={guideArt.card}>
      {guides.map((guide, i) => (
        <StaggerIn key={guide.slug} index={i} play={play}>
          <GuideCard guide={guide} />
        </StaggerIn>
      ))}
    </Rail>
  );
}

/**
 * A curated list as a row: the small fan, the title, one line under it (how much is on it, or with `by` who wrote it)
 * and the chevron. Opens the list's page, or does `onPress` instead.
 * @use A curated list in a `Section`: "Alle Listen", "Steht auf" on event and place pages (`GuidesOn`), an author's lists in their sheet.
 * @not A list in a rail (`GuideCard`). A person's saved list (`ListRow` on /saved). An entry of a list (`FeedRow` with `why`).
 * @limit `onPress` only where the row must leave a sheet first (the author sheet).
 */
export function GuideRow({ guide, by, onPress }: { guide: GuideCardData; /** The second line names the author instead of the count. */ by?: boolean; onPress?: () => void }) {
  return (
    <ListRow
      leading={<GuideFan size="sm" pictures={guide.pictures} seed={guide.slug} />}
      title={guide.title}
      titleLines={2}
      subtitle={lineOf(guide, by)}
      {...(onPress ? { onPress, accessibilityRole: 'link' as const } : { href: guidePath(guide.slug) as Href })}
    />
  );
}

/**
 * "Der Tipp": the house's one insider line on a place or event, under a tilted sticker on the brand surface.
 * @use On an event or place page, directly under the quick actions (`DetailActions`), when the entry has a `tip`.
 * @not The reason line of a card (`PickCard` shows the tip itself). A deal (`DealBox`). A tip on how the app works (`TipSpot`). Any other note (`Card`).
 * @limit One per page. The sentence comes from the backend as written.
 */
export function GuideTip({ tip }: { tip: string }) {
  const brand = useBrand();
  return (
    // The sticker hangs over the card's top edge: the room above is its own.
    <View style={{ marginTop: space.sm, padding: space.lg, paddingTop: space.xl, gap: space.xs, borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: brand.accentContainer }}>
      <View style={{ position: 'absolute', top: -space.sm, left: space.lg, paddingHorizontal: space.md, paddingVertical: space.xs, borderRadius: radius.sm, borderCurve: 'continuous', backgroundColor: brand.selected, transform: [{ rotate: stickerTilt[0] }] }}>
        <ThemedText variant="captionStrong" style={{ color: brand.onSelected }}>
          {t('guides.sticker')}
        </ThemedText>
      </View>
      <ThemedText variant="headline" tone="onAccentContainer">
        {tip}
      </ThemedText>
      <ThemedText variant="caption" tone="onAccentContainer">
        {t('guides.house')}
      </ThemedText>
    </View>
  );
}

/**
 * "Steht auf": the curated lists that hold this event or place, as a chapter of its page.
 * @use On an event or place page, after the way there and home and before "Presse & Posts" (`LinkRail`) and the small print.
 * @not A page that is not a `DetailPage`. A person's own saved lists (the bookmark, `SaveButton`). Lists in general ("Alle Listen", `/lists`).
 * @limit Once per page. Nothing while loading or when no list holds it. It brings its own `DetailChapter` title.
 */
export function GuidesOn(item: { kind: 'event' | 'place'; id: string }) {
  // Fixed per mount: a moving clock would resubscribe the query on every render.
  const [now] = useState(() => queryClock());
  const guides = useQuery(api.guides.forItem, { ...item, now });
  return (
    // There with the page it is just there; arriving after it, it fades in and the blocks below glide.
    <LayoutAnimationConfig skipEntering>
      {guides?.length ? (
        <Appear style={{ gap: space.xl }}>
          <DetailChapter title={t('guides.on')} />
          <Section>
            {guides.map((guide) => (
              <GuideRow key={guide.slug} guide={guide} by />
            ))}
          </Section>
        </Appear>
      ) : null}
    </LayoutAnimationConfig>
  );
}
