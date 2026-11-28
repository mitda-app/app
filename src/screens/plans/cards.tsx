// The cards of the "Pläne" tab: what is next (the hero), a running vote, and the small poster of the rails.
import type { FunctionReturnType } from 'convex/server';
import { Link, useRouter, type Href } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { View, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import type { api } from '@convex/_generated/api';
import { DEFAULT_EVENT_MS } from '@convex/lib/weather';
import { isTonight, minutesUntil } from '@convex/lib/plan';
import { AddToCalendar } from '@/components/add-to-calendar';
import { AvatarStack } from '@/components/avatar-stack';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { cardSurface } from '@/components/card';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { Media, type Credit, type Kind } from '@/components/media';
import { Appear, Pop, slide, Swap } from '@/components/motion';
import { RollingNumber } from '@/components/rolling-number';
import { StatusLine } from '@/components/status-line';
import { SwipeAction } from '@/components/swipe-action';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { Touchable } from '@/components/touchable';
import { useCity } from '@/hooks/use-city';
import { useWayHome } from '@/hooks/use-home';
import { brandArt, colors, icons, iconSize, planCard, radius, railCard, space, usePoster } from '@/constants/theme';
import { t } from '@/i18n';
import { people } from '@/screens/crew';
import { optionPath, optionWhere, useVote, VoteOptions } from '@/screens/vote/options';
import { formatDay, formatRun, formatShort, formatTime } from '@/utils/format';
import { openInMaps, shareLink } from '@/utils/share';

/** The city's timezone, as in src/utils/format.ts. */
export const TZ = 'Europe/Berlin';

export type Plan = FunctionReturnType<typeof api.plans.mine>[number];
/** What `Media` needs of an entry, as the queries hand it out. */
type Picture = { image: string | null; credit?: Credit | null; noImage: boolean; categories: string[] };
/** A saved event or place, or something on tonight (a feed row: `runsUntil` set = simply on, `startsAt` is no time to print). */
export type PosterItem = Picture & { kind: Kind; _id: string; title: string; startsAt: number | null; runsUntil?: number | null; placeName: string | null };
/**
 * Something that stands: the winner of a fixed plan (an event or a place), or a round you are in. `key` = the plan's
 * token or the round's id; `_id` = the event or place it goes to.
 */
export type Fixed = Picture & {
  key: string;
  kind: Kind;
  _id: string;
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
  /** Plans only: where and until when, for the last connection home. */
  lat?: number | null;
  lng?: number | null;
  endsAt?: number | null;
};

const eventHref = (id: string) => ({ pathname: '/e/[id]', params: { id } }) as const;
// shortcut: plan payloads carry no town, so a place outside the city is searched with the region's city name (the pin, where known, keeps it right); add `town` to them once plans span towns.
const mapsQuery = (place: string, city: string | undefined) => `${place}, ${city ?? 'Chemnitz'}`;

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
function StartsIn({ startsAt, now, color }: { startsAt: number; now: number; color: string }) {
  const min = minutesUntil(startsAt, now);
  const hours = Math.round(min / 60);
  return (
    <RollingNumber value={min < 60 ? min : hours * 60} variant="label" style={{ color }}>
      {min === 0 ? t('plans.now') : min < 60 ? t('plans.inMin', { count: min }) : t('plans.inHours', { count: hours })}
    </RollingNumber>
  );
}

/**
 * "Letzte Bahn heim 23:35" on the hero (docs/tech/TRANSIT.md "Plans"): only with a home on this device and a real last
 * connection; everything else (no home, walking, no data) stays off the card. The event page has the whole answer.
 */
function useHomeHint(item: Fixed) {
  const from = item.lat != null && item.lng != null ? { lat: item.lat, lng: item.lng } : undefined;
  const { answer } = useWayHome(item.cancelled ? undefined : from, item.endsAt ?? item.startsAt + DEFAULT_EVENT_MS);
  return answer?.kind === 'last' ? t('evening.lastHome', { time: formatTime(answer.last.departs) }) : null;
}

/**
 * "Als Nächstes": the one thing that stands and starts first. The picture and text open the event, or the place that
 * won a plan (iOS: the picture zooms into its hero, long-press peeks); below them the quiet actions the app really has:
 * share and maps.
 * The card is a poster (owner, 2026-11-27): the brand surface under the text, so its texts take the poster's colours.
 * `celebrate`: the vote result just landed, so the card pops once (MOTION.md "Delight moments"); Reduce Motion: it is just there.
 */
export function NextCard({ item, now, celebrate }: { item: Fixed; now: number; celebrate: boolean }) {
  const poster = usePoster();
  const toast = useToast();
  const tonight = isTonight(item.startsAt, now, TZ);
  const who = item.names.length > 0 ? t('plans.in', { who: people(item.names, item.people), count: item.names.length }) : null;
  const homeHint = useHomeHint(item);
  const share = async () => {
    // `shareLink` fires the haptic of a copy itself.
    if ((await shareLink(optionPath(item), item.title)) === 'copied') toast.show(t('action.copied'));
  };
  const where = optionWhere(item);
  const { city } = useCity();
  const maps = where ? () => openInMaps(mapsQuery(where, city?.name), item.lat != null && item.lng != null ? { lat: item.lat, lng: item.lng } : undefined) : undefined;

  return (
    <Pop play={celebrate}>
      {/* As `PosterCard` paints it; that one pads its content, and the picture here runs to the edge. */}
      <View style={[cardSurface, { backgroundColor: poster.bg, backgroundImage: poster.gradient } as ViewStyle]}>
        <Link href={optionPath(item) as Href} asChild>
          <Link.Trigger>
            <Touchable
              accessibilityRole="link"
              accessibilityLabel={[tonight ? t('plans.today') : null, item.title, formatShort(item.startsAt), item.placeName, who, homeHint].filter(Boolean).join(', ')}>
              <Link.AppleZoom>
                <View>
                  <Media image={item.noImage ? null : item.image} credit={item.credit} kind={item.kind} seed={item._id} categories={item.categories} aspect={planCard.hero}>
                    {tonight ? <TodayPill /> : null}
                  </Media>
                </View>
              </Link.AppleZoom>
              <View style={{ padding: space.lg, gap: space.xs }}>
                {/* The time in the display font, as on the feed's cards: it is what people scan for. */}
                <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: space.sm }}>
                  <ThemedText variant="displayStub" maxFontSizeMultiplier={1.4} style={{ color: poster.fg, fontVariant: ['tabular-nums'] }}>
                    {formatTime(item.startsAt)}
                  </ThemedText>
                  <ThemedText variant="subhead" style={{ color: poster.muted, flexShrink: 1 }}>
                    {[formatDay(item.startsAt), item.placeName].filter(Boolean).join(' · ')}
                  </ThemedText>
                </View>
                <ThemedText variant="title" style={{ color: poster.fg }}>
                  {item.title}
                </ThemedText>
                {tonight ? <StartsIn startsAt={item.startsAt} now={now} color={poster.fg} /> : null}
                {who ? (
                  <Appear style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                    <AvatarStack names={item.names} size="sm" />
                    {/* Live: someone else joins, the line cross-fades. */}
                    <Swap id={who} style={{ flex: 1 }}>
                      <ThemedText variant="subhead" style={{ color: poster.fg }}>
                        {who}
                      </ThemedText>
                    </Swap>
                  </Appear>
                ) : null}
                {homeHint ? (
                  <Appear style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
                    <Icon name="transit" size="inline" color={poster.muted} />
                    <ThemedText variant="label" style={{ color: poster.muted, flex: 1, fontVariant: ['tabular-nums'] }}>
                      {homeHint}
                    </ThemedText>
                  </Appear>
                ) : null}
                {item.deal ? (
                  // The way home above it comes late: this line and the actions below slide to their place.
                  <Animated.View layout={slide} style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
                    {/* Not plum: it is 3.8:1 on flamingo. The icon says "deal". */}
                    <Icon name="deal" size="inline" color={poster.fg} />
                    <ThemedText variant="label" style={{ color: poster.fg, flex: 1 }}>
                      {t('feed.deal', { count: item.deal.minGroupSize, perk: item.deal.perk })}
                    </ThemedText>
                  </Animated.View>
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
        <Animated.View layout={slide} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, paddingHorizontal: space.lg, paddingBottom: space.lg }}>
          <Button variant="tonal" icon="share" label={t('action.share')} onPress={share} style={{ flexGrow: 1 }} />
          {maps ? <Button variant="tonal" icon="directions" label={t('action.maps')} onPress={maps} style={{ flexGrow: 1 }} /> : null}
          {/* It stands, so it can go into the calendar. The plan knows no end and no address: 3 h, and the place by name. */}
          {item.cancelled ? null : (
            <AddToCalendar
              variant="tonal"
              id={item._id}
              path={optionPath(item)}
              title={item.title}
              startsAt={item.startsAt}
              location={where ? mapsQuery(where, city?.name) : undefined}
              style={{ flexGrow: 1 }}
            />
          )}
        </Animated.View>
      </View>
    </Pop>
  );
}

/**
 * A running vote, live: every option with who would come (a tap picks it right here, several are fine), how many have
 * voted, and what can be done with the plan. The header opens the vote page. These are your own plan's voters (your
 * friends), so the number is shown (PRODUCT §4). `onFix`: you are its planner and someone has voted, so you may close it.
 */
export function VoteCard({ plan, onFix, onRemove }: { plan: Plan; onFix?: () => void; onRemove: () => void }) {
  const router = useRouter();
  const page = () => router.push({ pathname: '/v/[token]', params: { token: plan.token } });
  // The card has no name field: without a name on this device the vote page asks for it.
  const vote = useVote(plan.token, plan, page);
  const count = plan.voters > 0 ? t('plans.voted', { count: plan.voters }) : t('plans.noVotes');
  // "Ich kann diesmal nicht" is an answer too.
  const due = vote.picks.length === 0 && !vote.out;

  return (
    // Swipe left: the trash without aiming for it; it still asks first.
    <SwipeAction edge="end" tone="destructive" icon="trash" label={t(plan.mine ? 'plans.swipeDelete' : 'plans.swipeLeave')} onAction={onRemove}>
      <View style={cardSurface}>
        <Touchable
          accessibilityRole="link"
          accessibilityLabel={[t(due ? 'plans.yourTurn' : 'plans.voting'), count].join(', ')}
          onPress={page}
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.lg }}>
          {/* Filled while your own pick is missing: that is what the card asks of you. */}
          <Swap id={due ? 'due' : 'voting'}>
            <Badge label={t(due ? 'plans.yourTurn' : 'plans.voting')} muted={!due} />
          </Swap>
          <View style={{ flex: 1 }}>
            <RollingNumber value={plan.voters} variant="subhead" tone="secondaryLabel">
              {count}
            </RollingNumber>
          </View>
          <Icon name="chevron" size="inline" color={colors.tertiaryLabel} />
        </Touchable>
        <VoteOptions plan={plan} vote={vote} flat />
        {/* An option that grows with a name pushes the foot: it slides. The border stays on a plain view: on an animated one its platform colour gets lost on iOS (as in `Section`). */}
        <Animated.View layout={slide}>
          <View style={{ borderTopWidth: 1, borderTopColor: colors.separator, padding: space.sm, gap: space.xs }}>
            {vote.error ? (
              <Appear style={{ paddingHorizontal: space.sm }}>
                <StatusLine text={vote.error} error />
              </Appear>
            ) : null}
            <Animated.View layout={slide} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>
              <Button variant="plain" icon="share" label={t('plans.reshare')} onPress={() => router.push({ pathname: '/share/[token]', params: { token: plan.token } })} />
              {/* The first vote makes the plan fixable. */}
              {onFix ? (
                <Appear>
                  <Button variant="plain" icon="check" label={t('plans.fix')} onPress={onFix} />
                </Appear>
              ) : null}
              <View style={{ flex: 1 }} />
              <IconButton variant="plain" icon="trash" color={colors.secondaryLabel} label={t(plan.mine ? 'plans.delete' : 'plans.leave')} onPress={onRemove} />
            </Animated.View>
          </View>
        </Animated.View>
      </View>
    </SwipeAction>
  );
}

/** A small poster for a rail: picture, title, one line. iOS: the picture zooms into the detail page, long-press peeks. */
export function RailPoster({ item }: { item: PosterItem }) {
  const event = item.kind === 'event';
  const path = `/${event ? 'e' : 'p'}/${item._id}`;
  const place = event ? item.placeName : item.title;
  const { city } = useCity();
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
              {item.startsAt != null
                ? [formatRun({ startsAt: item.startsAt, runsUntil: item.runsUntil }) ?? `${formatDay(item.startsAt)} ${formatTime(item.startsAt)}`, item.placeName].filter(Boolean).join(' · ')
                : t('kind.place')}
            </ThemedText>
          </View>
        </Touchable>
      </Link.Trigger>
      <Link.Preview />
      <Link.Menu>
        <Link.MenuAction title={t('action.share')} icon="square.and.arrow.up" onPress={() => shareLink(path, item.title)} />
        {place ? <Link.MenuAction title={t('action.maps')} icon="map" onPress={() => openInMaps(mapsQuery(place, city?.name))} /> : null}
      </Link.Menu>
    </Link>
  );
}
