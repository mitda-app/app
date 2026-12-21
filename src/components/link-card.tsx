import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { openBrowserAsync } from 'expo-web-browser';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useContext, useEffect, useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import { LayoutAnimationConfig } from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { cardSurface } from '@/components/card';
import { DetailChapter, DetailScroll } from '@/components/detail';
import { Photo } from '@/components/media';
import { Appear, Spotlight } from '@/components/motion';
import { Rail } from '@/components/rail';
import { StaggerIn } from '@/components/stagger-in';
import { ThemedText } from '@/components/themed-text';
import { SocialMark } from '@/components/social-links';
import { Touchable } from '@/components/touchable';
import { colors, duration, railCard, space } from '@/constants/theme';
import { t } from '@/i18n';

type Platform = 'instagram' | 'tiktok' | 'web';
/** The picture's width / height. */
const PICTURE = 1.6;
export type LinkCardData = FunctionReturnType<typeof api.links.forItem>[number] & {
  about?: { kind: 'event' | 'place'; _id: string; name: string } | null;
};

/**
 * Opens a "Presse & Posts" link. Instagram and TikTok go to the OS (universal links / app links hand them to the
 * installed app, else the browser); articles open in the in-app browser, as tickets do.
 */
export function openLink(link: { url: string; platform: string }) {
  // A link the OS cannot open: nothing happens, rather than an unhandled rejection in the error tracker.
  if (link.platform === 'web') return openBrowserAsync(link.url).catch(() => undefined);
  return Linking.openURL(link.url).catch(() => undefined);
}

/** "@handle auf Instagram": whose post and where. Articles and posts without a handle: the source alone. */
export function sourceText(link: { source: string; platform: string }) {
  const platform = t(`links.platform.${link.platform}`);
  return link.platform === 'web' || link.source === platform ? link.source : t('links.by', { source: link.source, platform });
}

/**
 * The poster card of a link (docs/tech/LINKS.md): our copy of its picture, the source with the platform's mark, the
 * title, and what it is about (the "Aus Chemnitz" rail). Sits in a `Rail`, `railCard` wide. No picture: text only.
 */
/**
 * `href`: the feed's rail opens our page instead of the platform (owner, 2026-11-27). `wide`: the only card of its
 * rail, as wide as the column.
 * @use The poster card of a press article or a post, in a `Rail`: "Presse & Posts" on event and place pages (through `LinkRail`) and the feed's "Aus Chemnitz" rail (with `href`).
 * @not An event or a place (`PickCard`, `EventCard`, `PlaceCard`). A link in a list of facts (`ListRow` with `href`). Anywhere outside a `Rail`.
 * @limit `railCard` wide; `wide` only when it is the only card of its rail.
 */
export function LinkCard({ link, href, wide }: { link: LinkCardData; href?: Href; wide?: boolean }) {
  const platform = link.platform as Platform;
  const title = link.title ?? t(`links.untitled.${platform}`);
  const platformName = t(`links.platform.${platform}`);
  const source = sourceText(link);
  return (
    <Touchable
      style={{ ...cardSurface, width: wide ? undefined : railCard, flexGrow: 1 }}
      accessibilityRole="link"
      accessibilityLabel={[title, source, link.about ? t('links.about', { name: link.about.name }) : null].filter(Boolean).join(', ')}
      accessibilityHint={t('links.open', { platform: platformName })}
      // Web: a real link to the post, in a new tab (the feed's rail opens our page instead: `href`).
      href={href ?? (link.url as Href)}
      onPress={href ? undefined : () => openLink(link)}>
      {link.image ? (
        <View style={{ aspectRatio: PICTURE, backgroundColor: colors.fill }}>
          <Photo uri={link.image} frame={PICTURE} />
        </View>
      ) : null}
      <View style={{ padding: space.md, gap: space.xxs }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
          {/* The platform's own logo for a post; an article keeps the link icon (both from the address). */}
          <SocialMark url={link.url} size="inline" />
          <ThemedText variant="captionStrong" tone="secondaryLabel" numberOfLines={1} style={{ flexShrink: 1 }}>
            {source}
          </ThemedText>
        </View>
        <ThemedText variant="headline" numberOfLines={2}>
          {title}
        </ThemedText>
        {link.about ? (
          <ThemedText variant="subhead" tone="secondaryLabel" numberOfLines={1}>
            {t('links.about', { name: link.about.name })}
          </ThemedText>
        ) : null}
      </View>
    </Touchable>
  );
}

/**
 * "Presse & Posts" on an event or place page. Nothing while loading or without links: it is an extra.
 * `?link=<id>` (a card in the feed's "Aus Chemnitz" rail): that post comes first, the page scrolls to the section and
 * lights it up once, like Pläne's `?focus=people`.
 * @use The chapter "Presse & Posts" on an event or place page, right before the `DetailFooter`.
 * @not The feed's "Aus Chemnitz" rail (a `Rail` of `LinkCard`s with `href`). A page that is not a `DetailPage`: it scrolls and lights up through that page's context.
 * @limit Once per page. Nothing while loading or without links. It brings its own `DetailChapter` title.
 */
export function LinkRail(target: { eventId: string } | { placeId: string }) {
  const links = useQuery(api.links.forItem, target);
  const { link: focus } = useLocalSearchParams<{ link?: string }>();
  const router = useRouter();
  const scrollTo = useContext(DetailScroll);
  const y = useRef<number | undefined>(undefined);
  const [spot, setSpot] = useState(0);
  // The post that came first stays first once the param is cleared, so the rail doesn't reshuffle under the light.
  const [lead, setLead] = useState<string>();
  const found = !!focus && !!links?.some((l) => l._id === focus);
  useEffect(() => {
    if (!found) return;
    // After the page has laid out and arrived.
    const id = setTimeout(() => {
      if (y.current !== undefined) scrollTo(y.current);
      setSpot((n) => n + 1);
      setLead(focus);
      router.setParams({ link: undefined });
    }, duration.enter);
    return () => clearTimeout(id);
  }, [found, focus, scrollTo, router]);
  const first = found ? focus : lead;
  const ordered = links && first ? [...links].sort((a, b) => Number(b._id === first) - Number(a._id === first)) : links;
  return (
    // There with the page it is just there; arriving after it, it fades in and the blocks below glide (MOTION.md "No layout shift").
    <LayoutAnimationConfig skipEntering>
      {ordered?.length ? (
        <Appear onLayout={(e) => (y.current = e.nativeEvent.layout.y)}>
          <Spotlight play={spot}>
            {/* A chapter of the page like the others: its title brings its own room above and below. */}
            <View style={{ gap: space.xl }}>
              <DetailChapter title={t('links.section')} />
              <Rail>
                {ordered.map((link, i) => (
                  <StaggerIn key={link._id} index={i}>
                    <LinkCard link={link} />
                  </StaggerIn>
                ))}
              </Rail>
            </View>
          </Spotlight>
        </Appear>
      ) : null}
    </LayoutAnimationConfig>
  );
}
