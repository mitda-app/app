// The cards of the "Pläne" tab: what is next (the hero), a running vote, and the small poster of the rails.
import type { FunctionReturnType } from 'convex/server';
import { Link, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import type { api } from '@convex/_generated/api';
import { isTonight, leading, minutesUntil } from '@convex/lib/plan';
import { AvatarStack } from '@/components/avatar-stack';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { cardSurface } from '@/components/card';
import { Icon } from '@/components/icon';
import { Media, type Credit, type Kind } from '@/components/media';
import { Appear, Pop } from '@/components/motion';
import { RollingNumber } from '@/components/rolling-number';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { Touchable } from '@/components/touchable';
import { brandArt, colors, icons, iconSize, planCard, radius, railCard, space, spring, useBrand } from '@/constants/theme';
import { t } from '@/i18n';
import { people } from '@/screens/crew';
import { formatDay, formatShort, formatTime } from '@/utils/format';
import { openInMaps, shareLink } from '@/utils/share';

/** The city's timezone, as in src/utils/format.ts. */
export const TZ = 'Europe/Berlin';

export type Plan = FunctionReturnType<typeof api.plans.mine>[number];
/** What `Media` needs of an entry, as the queries hand it out. */
type Picture = { image: string | null; credit?: Credit | null; noImage: boolean; categories: string[] };
/** A saved event or place, or something on tonight. */
export type PosterItem = Picture & { kind: Kind; _id: string; title: string; startsAt: number | null; placeName: string | null };
/** Something that stands: the winner of a fixed plan, or a round you are in. `key` = the plan's token or the round's id. */
export type Fixed = Picture & {
  key: string;
  eventId: string;
  title: string;
  startsAt: number;
  placeName: string | null;
  cancelled: boolean;
  /** Who is in, by first name (the first few), and how many in all. */
  names: string[];
  people: number;
  deal: { minGroupSize: number; perk: string } | null;
  /** Rounds only: how I am in it. */
  my?: 'host' | 'accepted';
};

const eventHref = (id: string) => ({ pathname: '/e/[id]', params: { id } }) as const;
const mapsQuery = (place: string) => `${place}, Chemnitz`;

/**
 * "Heute": the pill on the hero's picture while its evening is today. iOS: the symbol pulses (MOTION.md "Symbol
 * effects": ongoing activity). Android, web and Reduce Motion: the same symbol, still.
 */
function TodayPill() {
  const reduce = useReducedMotion();
  const pill = brandArt.pill.event;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.md, paddingVertical: space.xs, borderRadius: radius.full, backgroundColor: pill.bg }}>
      {/* Not `Icon`: it has no symbol effect. The name still comes from the one icon map. */}
      <SymbolView
        name={icons.live}
        size={iconSize.inline}
        tintColor={pill.fg}
        animationSpec={reduce ? undefined : { effect: { type: 'pulse' }, repeating: true }}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
      <ThemedText variant="captionStrong" style={{ color: pill.fg }}>
        {t('plans.today')}
      </ThemedText>
    </View>
  );
}

/** "in 3 Std", "in 40 Min", "Läuft gerade": rolls when it changes (by the minute in the last hour, by the hour before). */
function StartsIn({ startsAt, now }: { startsAt: number; now: number }) {
  const min = minutesUntil(startsAt, now);
  const hours = Math.round(min / 60);
  return (
    <RollingNumber value={min < 60 ? min : hours * 60} variant="label">
      {min === 0 ? t('plans.now') : min < 60 ? t('plans.inMin', { count: min }) : t('plans.inHours', { count: hours })}
    </RollingNumber>
  );
}

/**
 * "Als Nächstes": the one thing that stands and starts first. The picture and text open the event (iOS: the picture
 * zooms into its hero, long-press peeks); below them the quiet actions the app really has: share and maps.
 * `celebrate`: the vote result just landed, so the card pops once (MOTION.md "Delight moments"); Reduce Motion: it is just there.
 */
export function NextCard({ item, now, celebrate }: { item: Fixed; now: number; celebrate: boolean }) {
  const brand = useBrand();
  const toast = useToast();
  const tonight = isTonight(item.startsAt, now, TZ);
  const who = item.names.length > 0 ? t('plans.in', { who: people(item.names, item.people), count: item.names.length }) : null;
  const share = async () => {
    // `shareLink` fires the haptic of a copy itself.
    if ((await shareLink(`/e/${item.eventId}`, item.title)) === 'copied') toast.show(t('action.copied'));
  };
  const maps = item.placeName ? () => openInMaps(mapsQuery(item.placeName!)) : undefined;

  return (
    <Pop play={celebrate}>
      <View style={cardSurface}>
        <Link href={eventHref(item.eventId)} asChild>
          <Link.Trigger>
            <Touchable
              accessibilityRole="link"
              accessibilityLabel={[tonight ? t('plans.today') : null, item.title, formatShort(item.startsAt), item.placeName, who].filter(Boolean).join(', ')}>
              <Link.AppleZoom>
                <View>
                  <Media image={item.noImage ? null : item.image} credit={item.credit} kind="event" seed={item.eventId} categories={item.categories} aspect={planCard.hero}>
                    {tonight ? <TodayPill /> : null}
                  </Media>
                </View>
              </Link.AppleZoom>
              <View style={{ padding: space.lg, gap: space.xs }}>
                {/* The time in the display font, as on the feed's cards: it is what people scan for. */}
                <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: space.sm }}>
                  <ThemedText variant="displayStub" maxFontSizeMultiplier={1.4} style={{ fontVariant: ['tabular-nums'] }}>
                    {formatTime(item.startsAt)}
                  </ThemedText>
                  <ThemedText variant="subhead" tone="secondaryLabel" style={{ flexShrink: 1 }}>
                    {[formatDay(item.startsAt), item.placeName].filter(Boolean).join(' · ')}
                  </ThemedText>
                </View>
                <ThemedText variant="title">{item.title}</ThemedText>
                {tonight ? <StartsIn startsAt={item.startsAt} now={now} /> : null}
                {who ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                    <AvatarStack names={item.names} size="sm" />
                    <ThemedText variant="subhead" style={{ flex: 1 }}>
                      {who}
                    </ThemedText>
                  </View>
                ) : null}
                {item.deal ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
                    <Icon name="deal" size="inline" color={brand.dealText} />
                    <ThemedText variant="label" tone="dealText" style={{ flex: 1 }}>
                      {t('feed.deal', { count: item.deal.minGroupSize, perk: item.deal.perk })}
                    </ThemedText>
                  </View>
                ) : null}
              </View>
            </Touchable>
          </Link.Trigger>
          <Link.Preview />
          <Link.Menu>
            <Link.MenuAction title={t('action.share')} icon="square.and.arrow.up" onPress={share} />
            {maps ? <Link.MenuAction title={t('action.maps')} icon="map" onPress={maps} /> : null}
          </Link.Menu>
        </Link>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, paddingHorizontal: space.lg, paddingBottom: space.lg }}>
          <Button variant="tonal" icon="share" label={t('action.share')} onPress={share} style={{ flexGrow: 1 }} />
          {maps ? <Button variant="tonal" icon="directions" label={t('action.maps')} onPress={maps} style={{ flexGrow: 1 }} /> : null}
        </View>
      </View>
    </Pop>
  );
}

/**
 * The leading option's share of the votes. The fill is absolute and childless (MOTION.md §7), grows from the left with
 * `spring.default` and never past the track. Reduce Motion: Reanimated sets the new length at once.
 */
function ShareBar({ share }: { share: number }) {
  const brand = useBrand();
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withSpring(share, spring.default));
  }, [p, share]);
  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: Math.min(1, Math.max(0, p.get())) }] }));
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ height: planCard.bar, borderRadius: radius.full, overflow: 'hidden', backgroundColor: colors.fill }}>
      <Animated.View style={[{ position: 'absolute', top: 0, bottom: 0, left: 0, width: '100%', backgroundColor: brand.accent, transformOrigin: 'left' }, fill]} />
    </View>
  );
}

/**
 * A running vote: the options as a strip of pictures, who is in front, how many have voted. Opens the vote page.
 * These are your own plan's voters (your friends), so the number is shown (PRODUCT §4).
 * `onFix`: you made the plan and someone has voted, so you may close it ("Festmachen").
 */
export function VoteCard({ plan, onFix }: { plan: Plan; onFix?: () => void }) {
  const router = useRouter();
  const lead = plan.voters > 0 ? leading(plan.options) : null;
  const names = plan.options.flatMap((o) => o.voters);
  const titles = plan.options.map((o) => o.title).join(' · ');
  const count = plan.voters > 0 ? t('plans.voted', { count: plan.voters }) : t('plans.noVotes');

  return (
    <View style={cardSurface}>
      <Touchable
        accessibilityRole="link"
        accessibilityLabel={[t('plans.voting'), titles, lead ? t('plans.lead', { title: lead.title }) : null, count].filter(Boolean).join(', ')}
        onPress={() => router.push({ pathname: '/v/[token]', params: { token: plan.token } })}>
        <View style={{ flexDirection: 'row', gap: space.xxs, aspectRatio: planCard.strip, overflow: 'hidden' }}>
          {plan.options.map((o) => (
            <View key={o._id} style={{ flex: 1 }}>
              {/* A stock photo needs its credit, unreadable on a tile this narrow: those get the brand art (as the feed's rows do). */}
              <Media image={o.noImage || o.credit ? null : o.image} kind="event" seed={o._id} categories={o.categories} aspect={planCard.strip / plan.options.length} />
            </View>
          ))}
        </View>
        <View style={{ padding: space.lg, gap: space.sm }}>
          <View style={{ flexDirection: 'row' }}>
            <Badge label={t('plans.voting')} />
          </View>
          <View style={{ gap: space.xxs }}>
            <ThemedText variant="headline" numberOfLines={2}>
              {lead ? t('plans.lead', { title: lead.title }) : titles}
            </ThemedText>
            {lead ? (
              <ThemedText variant="subhead" tone="secondaryLabel" style={{ fontVariant: ['tabular-nums'] }}>
                {[formatShort(lead.startsAt), lead.placeName].filter(Boolean).join(' · ')}
              </ThemedText>
            ) : null}
          </View>
          {lead ? <ShareBar share={lead.votes / plan.voters} /> : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            {names.length > 0 ? (
              <Appear>
                <AvatarStack names={names} size="sm" max={5} />
              </Appear>
            ) : null}
            <RollingNumber value={plan.voters} variant="subhead" tone="secondaryLabel">
              {count}
            </RollingNumber>
          </View>
        </View>
      </Touchable>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingHorizontal: space.sm, paddingBottom: space.sm }}>
        <Button variant="plain" icon="share" label={t('plans.reshare')} onPress={() => router.push({ pathname: '/share/[token]', params: { token: plan.token } })} />
        {onFix ? <Button variant="plain" icon="check" label={t('plans.fix')} onPress={onFix} /> : null}
      </View>
    </View>
  );
}

/** A small poster for a rail: picture, title, one line. iOS: the picture zooms into the detail page, long-press peeks. */
export function RailPoster({ item }: { item: PosterItem }) {
  const event = item.kind === 'event';
  const path = `/${event ? 'e' : 'p'}/${item._id}`;
  const place = event ? item.placeName : item.title;
  return (
    <Link href={event ? eventHref(item._id) : { pathname: '/p/[id]', params: { id: item._id } }} asChild>
      <Link.Trigger>
        <Touchable accessibilityRole="link" style={{ ...cardSurface, width: railCard }}>
          <Link.AppleZoom>
            <View>
              <Media image={item.noImage ? null : item.image} credit={item.credit} kind={item.kind} seed={item._id} categories={item.categories} aspect={planCard.poster} />
            </View>
          </Link.AppleZoom>
          <View style={{ padding: space.md, gap: space.xxs }}>
            <ThemedText variant="headline" numberOfLines={2}>
              {item.title}
            </ThemedText>
            <ThemedText variant="subhead" tone="secondaryLabel" numberOfLines={1}>
              {item.startsAt != null ? [`${formatDay(item.startsAt)} ${formatTime(item.startsAt)}`, item.placeName].filter(Boolean).join(' · ') : t('kind.place')}
            </ThemedText>
          </View>
        </Touchable>
      </Link.Trigger>
      <Link.Preview />
      <Link.Menu>
        <Link.MenuAction title={t('action.share')} icon="square.and.arrow.up" onPress={() => shareLink(path, item.title)} />
        {place ? <Link.MenuAction title={t('action.maps')} icon="map" onPress={() => openInMaps(mapsQuery(place))} /> : null}
      </Link.Menu>
    </Link>
  );
}
