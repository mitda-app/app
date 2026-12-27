// The cards of the "Pläne" tab: what is next (the hero), a running vote, and the small poster of the rails.
import type { FunctionReturnType } from 'convex/server';
import { Link, useRouter, type Href } from 'expo-router';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import type { api } from '@convex/_generated/api';
import { CITY_TZ, endOf } from '@convex/lib/time';
import { isTonight, minutesUntil } from '@convex/lib/plan';
import { AddToCalendar } from '@/components/add-to-calendar';
import { AvatarStack } from '@/components/avatar-stack';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { cardSurface } from '@/components/card';
import { Icon } from '@/components/icon';
import { ShareButton } from '@/components/share-button';
import { stubLine } from '@/components/card-frame';
import { phaseLabel } from '@/hooks/use-tonight';
import type { Credit, Kind } from '@/components/media';
import type { Crop } from '@/utils/photo-fit';
import { Appear, Pop, slide, Swap } from '@/components/motion';
import { RailCard } from '@/components/rail-card';
import { RollingNumber } from '@/components/rolling-number';
import { StatusLine } from '@/components/status-line';
import { SwipeAction } from '@/components/swipe-action';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { useCity } from '@/hooks/use-city';
import { useNow } from '@/hooks/use-now';
import { useWayHome } from '@/hooks/use-home';
import { useShareLink } from '@/hooks/use-share-link';
import { colors, planCard, space, visitCard } from '@/constants/theme';
import { t } from '@/i18n';
import { people } from '@/screens/crew';
import { optionPath, optionWhere, useVote, VoteOptions } from '@/screens/vote/options';
import { eventHref, openPlaceInMaps, placeHref } from '@/utils/entry';
import { formatShort, formatTime } from '@/utils/format';

import { planEntry, type CalendarStop } from './calendar';
import { EveningRows } from './evening-rows';
import { Night } from './night';
import { perkText } from '@convex/lib/perk';
import { missingFor } from '@convex/lib/social';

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
  /** The Place's address, for the calendar and the kept night. */
  address?: string | null;
  /** A fixed evening plan: its stops in order. `title` is then the stops joined, `startsAt` the first stop's, `endsAt` the last one's end. */
  stops?: (CalendarStop & { _id: string; lat: number | null; lng: number | null })[] | null;
};

/**
 * Where a fixed thing opens: a round has its own page (`/r/<roundId>`, its `key`); a plan's winner its event or place;
 * a whole evening the plan itself, which lists its stops.
 */
export const fixedPath = (x: Fixed) => (x.my ? `/r/${x.key}` : x.stops ? `/v/${x.key}` : optionPath(x));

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
 * The hero of Pläne: the one thing that stands and starts first. On its picture (the shared `Night`) where, the title and
 * when, white on the ink fade; the picture opens the event, or the place that won a plan (iOS: it zooms into its hero,
 * long-press peeks). Under it who is in, the last way home and the deal as quiet lines, then one row of actions: Teilen as
 * an icon and the one that fits the moment, the route on the day (the page's one filled button), else the calendar.
 * A fixed evening reads as one: its stops in order with their times under the picture, and it opens the plan.
 * `celebrate`: the vote result just landed, so the card pops once (MOTION.md "Delight moments"); Reduce Motion: it is just there.
 */
export function NextCard({ item, now, celebrate }: { item: Fixed; now: number; celebrate: boolean }) {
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
  const meet = item.meetAt ? t('plans.meet', { time: formatTime(item.meetAt) }) : null;

  return (
    <Pop play={celebrate}>
      <View style={cardSurface}>
        <Link href={fixedPath(item) as Href} asChild>
          <Link.Trigger>
            <Touchable accessibilityRole="link" accessibilityLabel={[item.title, formatShort(item.startsAt), item.placeName, meet].filter(Boolean).join(', ')}>
              <Link.AppleZoom>
                <View>
                  <Night
                    picture={{ image: item.noImage ? null : item.image, credit: item.credit, crop: item.crop, kind: item.kind, seed: item._id, categories: item.categories }}
                    eyebrow={[item.placeName, meet].filter(Boolean).join(' · ')}
                    title={item.title}
                    minHeight={planCard.heroMin}>
                    {/* When, in the words of the event page: the time tonight with how long until it starts, else the day. */}
                    <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: space.sm }}>
                      <ThemedText variant="title" style={{ color: visitCard.title, fontVariant: ['tabular-nums'] }}>
                        {tonight ? formatTime(item.startsAt) : formatShort(item.startsAt)}
                      </ThemedText>
                      {tonight ? <StartsIn startsAt={item.startsAt} now={now} color={visitCard.meta} /> : null}
                    </View>
                  </Night>
                </View>
              </Link.AppleZoom>
            </Touchable>
          </Link.Trigger>
          <Link.Preview />
          <Link.Menu>
            <Link.MenuAction title={t('action.share')} icon="square.and.arrow.up" onPress={share} />
            {maps ? <Link.MenuAction title={t('action.maps')} icon="map" onPress={maps} /> : null}
          </Link.Menu>
        </Link>
        <View style={{ padding: space.lg, gap: space.md }}>
          {item.stops ? (
            <View style={{ gap: space.xxs }}>
              {item.stops.map((s, i) => (
                <View key={`${s._id}${i}`} style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}>
                  <ThemedText variant="label" tone="secondaryLabel" style={{ fontVariant: ['tabular-nums'] }}>
                    {formatTime(s.at)}
                  </ThemedText>
                  <ThemedText variant="headline" style={{ flex: 1 }}>
                    {s.title ?? t('planPlace.gone')}
                  </ThemedText>
                </View>
              ))}
            </View>
          ) : null}
          {who ? (
            <Appear style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <AvatarStack names={item.names} size="sm" />
              {/* Live: someone else joins, the line cross-fades. */}
              <Swap id={who} style={{ flex: 1 }}>
                <ThemedText variant="subhead">{who}</ThemedText>
              </Swap>
            </Appear>
          ) : null}
          {homeHint ? (
            <Appear style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
              <Icon name="transit" size="inline" color={colors.secondaryLabel} />
              <ThemedText variant="label" tone="secondaryLabel" style={{ flex: 1, fontVariant: ['tabular-nums'] }}>
                {homeHint}
              </ThemedText>
            </Appear>
          ) : null}
          {item.deal ? (
            // The way home above it comes late: this line and the actions below slide to their place.
            <Animated.View layout={slide} style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
              <Icon name="deal" size="inline" />
              <ThemedText variant="label" style={{ flex: 1 }}>
                {/* Still counting once the plan stands: one more friend can still pay off (PSYCHOLOGY.md G3). */}
                {missingFor(item.deal.minGroupSize, item.people) > 0
                  ? t('vote.dealMore', { count: missingFor(item.deal.minGroupSize, item.people), perk: perkText(item.deal.perk) })
                  : t('vote.dealHave', { perk: perkText(item.deal.perk) })}
              </ThemedText>
            </Animated.View>
          ) : null}
          {/* Teilen, then the one action of the moment: the route on the day, the calendar before it (a plan links back to itself, a round to its event). */}
          <Animated.View layout={slide} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            {/* The event pages' Teilen: the link, or with Instagram the menu with "In deine Story" (only an event the server can draw). */}
            <ShareButton compact path={item.stops ? fixedPath(item) : optionPath(item)} title={item.title} story={!item.stops && item.kind === 'event' && !item.cancelled ? { kind: 'e', id: item._id } : undefined} />
            {tonight && maps ? (
              <Button icon="directions" label={t('action.route')} onPress={maps} style={{ flex: 1 }} />
            ) : item.cancelled ? null : (
              <AddToCalendar variant="tonal" {...planEntry(item.my ? null : item.key, item, item.stops, city?.name)} style={{ flex: 1 }} />
            )}
          </Animated.View>
        </View>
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
            {/* The one step the card asks for is the one that stands out (PSYCHOLOGY.md V1): "Festmachen" once it is
                time, the link while nobody has voted on my plan. Removing is the swipe and the vote page's last line. */}
            <Animated.View layout={slide} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: space.xs }}>
              <Button variant={plan.mine && counted === 0 ? 'tonal' : 'plain'} icon="share" label={t('action.shareLink')} onPress={() => router.push({ pathname: '/share/[token]', params: { token: plan.token } })} />
              {/* The first vote makes the plan fixable. */}
              {onFix ? (
                <Appear>
                  <Button variant={ready ? 'filled' : 'plain'} icon="check" label={t('plans.fix')} onPress={onFix} />
                </Appear>
              ) : null}
            </Animated.View>
          </View>
        </Animated.View>
      </View>
    </SwipeAction>
  );
}

/** A small poster for a rail: picture, title, one line. iOS: the picture zooms into the detail page, long-press peeks. */
export function RailPoster({ item, signal }: { item: PosterItem; signal?: string[] }) {
  const event = item.kind === 'event';
  const place = event ? item.placeName : item.title;
  const share = useShareLink();
  // While it is on (or about to be), the state stands alone: "Läuft gerade · Transit", not "Läuft gerade 23:00".
  // A moving clock, so "Gleich los" turns into "Läuft gerade" on a rail left on screen.
  const clock = useNow();
  const when = item.startsAt != null ? (phaseLabel({ startsAt: item.startsAt, runsUntil: item.runsUntil }, clock) ?? stubLine({ startsAt: item.startsAt, runsUntil: item.runsUntil })) : null;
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
      signal={signal}
      actions={[
        { title: t('action.share'), icon: 'square.and.arrow.up', onPress: () => void share(`/${event ? 'e' : 'p'}/${item._id}`, item.title) },
        ...(place ? [{ title: t('action.maps'), icon: 'map' as const, onPress: () => void openPlaceInMaps(place, null) }] : []),
      ]}
    />
  );
}
