// The cards of the "Pläne" tab: what is next (the hero), a running vote, and the small poster of the rails.
import type { FunctionReturnType } from 'convex/server';
import { Link, useRouter, type Href } from 'expo-router';
// design-ok: SymbolView for a symbol effect, which Icon does not have; names still come from `icons`
import { SymbolView } from 'expo-symbols';
import { View, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import type { api } from '@convex/_generated/api';
import { CITY_TZ, endOf } from '@convex/lib/time';
import { isTonight, minutesUntil } from '@convex/lib/plan';
import { AddToCalendar } from '@/components/add-to-calendar';
import { AvatarStack } from '@/components/avatar-stack';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { LiveBlob } from '@/components/blob';
import { cardSurface } from '@/components/card';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { stubLine } from '@/components/card-frame';
import { phaseLabel } from '@/hooks/use-tonight';
import { Media, type Credit, type Kind } from '@/components/media';
import type { Crop } from '@/utils/photo-fit';
import { Appear, Pop, slide, Swap } from '@/components/motion';
import { RailCard } from '@/components/rail-card';
import { RollingNumber } from '@/components/rolling-number';
import { StatusLine } from '@/components/status-line';
import { SwipeAction } from '@/components/swipe-action';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { useCity } from '@/hooks/use-city';
import { useWayHome } from '@/hooks/use-home';
import { useShareLink } from '@/hooks/use-share-link';
import { blob, brandArt, colors, icons, iconSize, planCard, radius, space, stubMaxScale, usePoster } from '@/constants/theme';
import { t } from '@/i18n';
import { people } from '@/screens/crew';
import { optionPath, optionWhere, useVote, VoteOptions } from '@/screens/vote/options';
import { eventHref, openPlaceInMaps, placeHref } from '@/utils/entry';
import { formatDay, formatShort, formatTime } from '@/utils/format';

import { planEntry, type CalendarStop } from './calendar';
import { EveningRows } from './evening-rows';
import { perkText } from '@convex/lib/perk';

export type Plan = FunctionReturnType<typeof api.plans.mine>[number];
/** What `Media` needs of an entry, as the queries hand it out. */
type Picture = { image: string | null; credit?: Credit | null; crop?: Crop | null; noImage: boolean; categories: string[] };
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
  /** Rounds only: how I am in it, and when it meets. */
  my?: 'host' | 'accepted';
  meetAt?: number;
  /** Plans only: where and until when, for the last connection home. */
  lat?: number | null;
  lng?: number | null;
  endsAt?: number | null;
  /** Plans only: the Place's address, for the calendar. */
  address?: string | null;
  /** A fixed evening plan: its stops in order. `title` is then the stops joined, `startsAt` the first stop's, `endsAt` the last one's end. */
  stops?: (CalendarStop & { _id: string; lat: number | null; lng: number | null })[] | null;
};

/**
 * Where a fixed thing opens: a round has its own page (`/r/<roundId>`, its `key`); a plan's winner its event or place;
 * a whole evening the plan itself, which lists its stops.
 */
export const fixedPath = (x: Fixed) => (x.my ? `/r/${x.key}` : x.stops ? `/v/${x.key}` : optionPath(x));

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
  const { answer } = useWayHome(item.cancelled ? undefined : from, endOf(item));
  return answer?.kind === 'last' ? t('evening.lastHome', { time: formatTime(answer.last.departs) }) : null;
}

/**
 * "Als Nächstes": the one thing that stands and starts first. The picture and text open the event, or the place that
 * won a plan (iOS: the picture zooms into its hero, long-press peeks); below them the quiet actions the app really has:
 * share and maps.
 * A fixed evening reads as one: its stops in order with their times instead of one title, and it opens the plan.
 * The card is a poster (owner, 2026-11-27): the brand surface under the text, so its texts take the poster's colours.
 * `celebrate`: the vote result just landed, so the card pops once (MOTION.md "Delight moments") and the blob cheers in the
 * picture's corner (BRAND.md "The blob"); Reduce Motion: it is just there.
 */
export function NextCard({ item, now, celebrate }: { item: Fixed; now: number; celebrate: boolean }) {
  const poster = usePoster();
  const shareLink = useShareLink();
  const tonight = isTonight(item.startsAt, now, CITY_TZ);
  const who = item.names.length > 0 ? t('plans.in', { who: people(item.names, item.people), count: item.names.length }) : null;
  const homeHint = useHomeHint(item);
  const share = () => void shareLink(item.stops ? fixedPath(item) : optionPath(item), item.title);
  // An evening starts at its first stop that is still there; the option's own pin is the last one (the way home).
  const start = item.stops?.find((s) => !s.gone && s.title) ?? item;
  const where = start.title ? optionWhere({ ...start, title: start.title }) : null;
  const { city } = useCity();
  // shortcut: plan payloads carry no town, so a place outside the city is searched with the region's city name (the pin,
  // where known, keeps it right); add `town` to them once plans span towns.
  const maps = where ? () => void openPlaceInMaps(where, null, start.lat != null && start.lng != null ? { lat: start.lat, lng: start.lng } : undefined) : undefined;

  return (
    <Pop play={celebrate}>
      {/* As `PosterCard` paints it; that one pads its content, and the picture here runs to the edge. */}
      <View style={[cardSurface, { backgroundColor: poster.bg, backgroundImage: poster.gradient } as ViewStyle]}>
        <Link href={fixedPath(item) as Href} asChild>
          <Link.Trigger>
            <Touchable
              accessibilityRole="link"
              accessibilityLabel={[tonight ? t('plans.today') : null, item.title, formatShort(item.startsAt), item.placeName, item.meetAt ? t('plans.meet', { time: formatTime(item.meetAt) }) : null, who, homeHint].filter(Boolean).join(', ')}>
              <Link.AppleZoom>
                <View>
                  <Media image={item.noImage ? null : item.image} credit={item.credit} crop={item.crop} kind={item.kind} seed={item._id} categories={item.categories} aspect={planCard.hero}>
                    {tonight ? <TodayPill /> : null}
                  </Media>
                  {celebrate ? (
                    // Inside the picture and inert: the whole card is a link, a tap on him opens the plan.
                    <View pointerEvents="none" style={{ position: 'absolute', right: space.xs, bottom: 0 }}>
                      <LiveBlob size={blob.size.visit} act="cheer" inert />
                    </View>
                  ) : null}
                </View>
              </Link.AppleZoom>
              <View style={{ padding: space.lg, gap: space.xs }}>
                {/* The time in the display font, as on the feed's cards: it is what people scan for. */}
                <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: space.sm }}>
                  <ThemedText variant="displayStub" maxFontSizeMultiplier={stubMaxScale} style={{ color: poster.fg, fontVariant: ['tabular-nums'] }}>
                    {formatTime(item.startsAt)}
                  </ThemedText>
                  <ThemedText variant="subhead" style={{ color: poster.muted, flexShrink: 1 }}>
                    {[formatDay(item.startsAt), item.placeName, item.meetAt ? t('plans.meet', { time: formatTime(item.meetAt) }) : null].filter(Boolean).join(' · ')}
                  </ThemedText>
                </View>
                {item.stops ? (
                  <View style={{ gap: space.xxs }}>
                    {item.stops.map((s, i) => (
                      <View key={`${s._id}${i}`} style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}>
                        <ThemedText variant="label" style={{ color: poster.muted, fontVariant: ['tabular-nums'] }}>
                          {formatTime(s.at)}
                        </ThemedText>
                        <ThemedText variant="headline" style={{ color: poster.fg, flex: 1 }}>
                          {s.title ?? t('planPlace.gone')}
                        </ThemedText>
                      </View>
                    ))}
                  </View>
                ) : (
                  <ThemedText variant="title" style={{ color: poster.fg }}>
                    {item.title}
                  </ThemedText>
                )}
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
                      {t('feed.deal', { count: item.deal.minGroupSize, perk: perkText(item.deal.perk) })}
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
          {maps ? <Button variant="tonal" icon="directions" label={t('action.route')} onPress={maps} style={{ flexGrow: 1 }} /> : null}
          {/* It stands, so it can go into the calendar: a plan links back to itself, a round to its event. */}
          {item.cancelled ? null : <AddToCalendar variant="tonal" {...planEntry(item.my ? null : item.key, item, item.stops, city?.name)} style={{ flexGrow: 1 }} />}
        </Animated.View>
      </View>
    </Pop>
  );
}

/**
 * A running vote, live: every option with who would come (a tap picks it right here, several are fine), how many have
 * voted, and what can be done with the plan. The header opens the vote page. These are your own plan's voters (your
 * friends), so the number is shown (PRODUCT §4). `onFix`: you are its planner and someone has voted, so you may close it.
 * `ready`: it is time to (`needOf`), which the badge says. An evening plan shows its stops and the two answers instead
 * of options (`EveningRows`), and counts everyone who answered.
 */
export function VoteCard({ plan, ready, onFix, onRemove }: { plan: Plan; ready?: boolean; onFix?: () => void; onRemove: () => void }) {
  const router = useRouter();
  const page = () => router.push({ pathname: '/v/[token]', params: { token: plan.token } });
  // The card has no name field: without a name on this device the vote page asks for it.
  const vote = useVote(plan.token, plan, page);
  // An evening counts everyone who answered, a vote who picked something: the number that rolls is the one shown.
  const counted = plan.evening ? plan.answered : plan.voters;
  const count = counted > 0 ? t(plan.evening ? 'planTab.answered' : 'plans.voted', { count: counted }) : t('plans.noVotes');
  // "Ich kann diesmal nicht" is an answer too.
  const due = vote.picks.length === 0 && !vote.out;
  // One badge: what the card asks of you first.
  const badge = ready ? 'planTab.ready' : due ? 'plans.yourTurn' : 'plans.voting';

  return (
    // Swipe left: the trash without aiming for it; it still asks first.
    <SwipeAction edge="end" tone="destructive" icon="trash" label={t(plan.mine ? 'common.delete' : 'common.remove')} onAction={onRemove}>
      <View style={cardSurface}>
        <Touchable
          accessibilityRole="link"
          accessibilityLabel={[t(badge), count].join(', ')}
          onPress={page}
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.lg }}>
          {/* Filled while it waits for you (your pick, or your "Festmachen"): that is what the card asks of you. */}
          <Swap id={badge}>
            <Badge label={t(badge)} muted={!ready && !due} />
          </Swap>
          <View style={{ flex: 1 }}>
            <RollingNumber value={counted} variant="subhead" tone="secondaryLabel">
              {count}
            </RollingNumber>
          </View>
          <Icon name="chevron" size="inline" color={colors.tertiaryLabel} />
        </Touchable>
        {plan.evening ? <EveningRows plan={plan} vote={vote} /> : <VoteOptions plan={plan} vote={vote} flat />}
        {/* An option that grows with a name pushes the foot: it slides. The border stays on a plain view: on an animated one its platform colour gets lost on iOS (as in `Section`). */}
        <Animated.View layout={slide}>
          <View style={{ borderTopWidth: 1, borderTopColor: colors.separator, padding: space.sm, gap: space.xs }}>
            {vote.error ? (
              <Appear style={{ paddingHorizontal: space.sm }}>
                <StatusLine text={vote.error} error />
              </Appear>
            ) : null}
            <Animated.View layout={slide} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>
              <Button variant="plain" icon="share" label={t('action.shareLink')} onPress={() => router.push({ pathname: '/share/[token]', params: { token: plan.token } })} />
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
  const place = event ? item.placeName : item.title;
  const share = useShareLink();
  // While it is on (or about to be), the state stands alone: "Läuft gerade · Transit", not "Läuft gerade 23:00".
  const when = item.startsAt != null ? (phaseLabel({ startsAt: item.startsAt, runsUntil: item.runsUntil }) ?? stubLine({ startsAt: item.startsAt, runsUntil: item.runsUntil })) : null;
  return (
    <RailCard
      href={event ? eventHref(item._id) : placeHref(item._id)}
      kind={item.kind}
      id={item._id}
      title={item.title}
      image={item.image}
      credit={item.credit}
      crop={item.crop}
      noImage={item.noImage}
      categories={item.categories}
      line={when ? [when, item.placeName].filter(Boolean).join(' · ') : t('kind.place')}
      actions={[
        { title: t('action.share'), icon: 'square.and.arrow.up', onPress: () => void share(`/${event ? 'e' : 'p'}/${item._id}`, item.title) },
        ...(place ? [{ title: t('action.maps'), icon: 'map' as const, onPress: () => void openPlaceInMaps(place, null) }] : []),
      ]}
    />
  );
}
