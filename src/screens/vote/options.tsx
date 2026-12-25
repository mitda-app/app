// Voting on a plan, shared by the vote page and the card in the "Pläne" tab: the options with who would come, and the
// picking itself (docs/tech/SHARING.md "Voting").
import { useAuthToken } from '@convex-dev/auth/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useContext, useEffect, useRef, useState } from 'react';
import { View, type ColorValue, type TextStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import type { api } from '@convex/_generated/api';
import { dealFor } from '@convex/lib/age';
import { ladder, leading, MAX_VOTERS, planState } from '@convex/lib/plan';
import { CITY_TZ, DAY, sameNight } from '@convex/lib/time';
import { AvatarStack } from '@/components/avatar-stack';
import { Badge } from '@/components/badge';
import { cardSurface } from '@/components/card';
import { Icon } from '@/components/icon';
import { Media } from '@/components/media';
import { Appear, slide, Swap } from '@/components/motion';
import { OnSoft, ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { brandBody, brandBodyBold, brandSurface, colors, control, onSoft, planCard, radius, space, spring, touchTarget, useBrand, type icons } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { firstName, useMe } from '@/hooks/use-me';
import { useNudge } from '@/hooks/use-nudge';
import { t } from '@/i18n';
import { people } from '@/screens/crew';
import { perkFrom } from '@/utils/deal-note';
import { formatPrice, formatPriceLevel, formatShort } from '@/utils/format';
import { track } from '@/utils/funnel';
import { guestToken, saveName, savedName } from '@/utils/guest';
import { haptic } from '@/utils/haptics';
import { nightWeekday } from '@/utils/night';
import { postVote, type VoteError } from '@/utils/site';

export type PlanView = NonNullable<FunctionReturnType<typeof api.plans.get>>;

/**
 * The day word for an evening, the same on the vote page's headline and in the share sheet: "Heute", "Morgen", else the
 * weekday. By nights (a night runs to 06:00). Not for text or pictures that travel: those keep the weekday or date.
 */
export const eveningDay = (ms: number, now: number) =>
  sameNight(ms, now, CITY_TZ) ? t('feed.range.tonight') : sameNight(ms - DAY, now, CITY_TZ) ? t('feed.range.tomorrow') : nightWeekday(ms);

// An option is an event or a place (docs/tech/SHARING.md "Places in a plan"). What differs between the two, in one place:
type Kind = 'event' | 'place';
/** Its own page: "/e/<id>" or "/p/<id>". */
export const optionPath = (o: { _id: string; kind: Kind }) => `/${o.kind === 'place' ? 'p' : 'e'}/${o._id}`;
/** A price for an event, the price level ("€€") for a place. */
export const optionPrice = (o: { isFree: boolean; priceMin: number | null; tickets?: 'soldOut' | 'door' | null; priceLevel: number | null }, inLine = false) => formatPrice(o, inLine) ?? formatPriceLevel(o.priceLevel);
/** Where it is, by name: an event's place, or the place itself (whose `placeName` is empty: its name is the title). */
export const optionWhere = (o: { kind: Kind; title: string; placeName: string | null }) => o.placeName ?? (o.kind === 'place' ? o.title : null);

// Web is a brand surface (BRAND.md "Reference look": flamingo poster, DM Sans body). In the app everything stays native.
export const web = process.env.EXPO_OS === 'web';
const ios = process.env.EXPO_OS === 'ios';
export const body: TextStyle | undefined = brandBody;
export const bold: TextStyle | undefined = brandBodyBold;

/**
 * The options in front while the vote runs: the most votes, every one of them on a tie (`leading` alone picks the
 * earliest). Empty before the first vote. A cancelled one never leads.
 */
export function leaders(plan: PlanView) {
  const lead = plan.status === 'open' && plan.voters > 0 ? leading(plan.options) : null;
  return lead ? plan.options.filter((o) => !o.cancelled && o.votes === lead.votes) : [];
}

/** The plan's deal for this viewer: it follows its planner, and a guest known to be too young gets the alcohol-free variant. */
export const dealOf = (o: Pick<PlanView['options'][number], 'deal'>, age: number | undefined) => {
  const mine = o.deal && dealFor(o.deal, age);
  if (!mine) return null;
  // Worded here once, for every line of the vote and the plans that names a perk; alcohol says its age to someone who gave none.
  const word = (perk: string) => perkFrom(perk, mine.kind === 'full' && age === undefined ? mine.deal.ageMin : null);
  return { ...mine.deal, perk: word(mine.deal.perk), tiers: mine.deal.tiers.map((tier) => ({ ...tier, perk: word(tier.perk) })) };
};

/** Why the server did not take an answer, one honest line each: "try again" only where trying again can work. */
const refusal = (failed: VoteError) =>
  failed === 'rate limited'
    ? t('vote.rateLimited')
    : failed === 'plan closed'
      ? t('vote.closed')
      : failed === 'plan over'
        ? t('ask.refusedOver')
        : failed === 'plan full'
          ? t('ask.full', { count: MAX_VOTERS })
          : failed === 'name 1–30 chars'
            ? t('ask.badName')
            : failed === 'bad words' || failed === 'no contact'
              ? t(failed === 'bad words' ? 'social.names.rude' : 'social.names.contact')
            : failed === 'network'
              ? t('ask.offline')
              : t('vote.error');

/** What one person says to a plan: the options they would come to, or that they can't come at all. */
type Answer = { picks: string[]; out: boolean };

/**
 * Answering one plan. A tap shows at once and is sent as the whole answer; the last tap wins. The name comes from the
 * account, else from the device; without one the answer waits (`nameMissing`: the vote page's name bar) until
 * `submitName`, or `onNeedName` takes over (the tab's card has no name bar: it opens the vote page).
 */
export function useVote(token: string, plan: PlanView | null | undefined, onNeedName?: () => void) {
  const me = useMe();
  const { age } = useAge();
  const accessToken = useAuthToken();
  const nudge = useNudge();
  const [device] = useState(guestToken);
  const [typed, setName] = useState(savedName);
  const name = (firstName(me?.name) ?? typed).trim();
  // What the person tapped, shown before the server has it. Let go once the server says the same: from then on its
  // answer shows, so a vote from another device comes through too.
  const [tapped, setTapped] = useState<Answer>();
  if (tapped && plan && tapped.out === plan.myOut && tapped.picks.length === plan.myVotes.length && tapped.picks.every((id) => plan.myVotes.includes(id))) setTapped(undefined);
  const [nameMissing, setNameMissing] = useState(false);
  // The same as `nameMissing`, readable within one tick: `Field` reports "done" twice (return key, then blur).
  const waits = useRef(false);
  const [error, setError] = useState<string>();
  const [voted, setVoted] = useState(false);
  const sent = useRef(0);
  const begun = useRef(false);
  const picks = tapped?.picks ?? plan?.myVotes ?? [];
  const out = tapped?.out ?? plan?.myOut ?? false;

  const send = async (answer: Answer) => {
    const mine = ++sent.current;
    const failed = await postVote({ token, guestToken: device, displayName: name, eventIds: answer.picks, out: answer.out }, accessToken);
    if (mine !== sent.current) return;
    if (failed) {
      haptic.error();
      setTapped(undefined);
      return setError(refusal(failed));
    }
    saveName(name);
    if (answer.out) track('out');
    // Once per visit. No toast: the page's top line says what you answered.
    if (!voted && answer.picks.length > 0) {
      setVoted(true);
      track('voted');
      const front = plan ? leaders(plan) : [];
      nudge('vote', front.length === 1 ? { title: t('next.standingLead', { title: front[0].title }) } : undefined);
    }
  };

  const answer = (next: Answer) => {
    // Fixed, or its evening is past: the page says so, nothing is sent.
    if (plan?.status !== 'open' || planState(plan, Date.now()) === 'over') return;
    setError(undefined);
    if (!name && onNeedName) return onNeedName();
    if (!begun.current) track('tap');
    begun.current = true;
    // The check moves in the same frame (COMPONENTS.md "Feedback": pick). A pick that takes the group onto a deal's tier
    // is the success instead: the line under it says what you just got (SHARING.md "Deal progress"). Not while the
    // pick waits for a name: until then it isn't counted.
    const reaches =
      !!name &&
      plan.options.some((o) => {
        const deal = dealOf(o, age);
        if (!deal || o.cancelled || !next.picks.includes(o._id) || picks.includes(o._id)) return false;
        const after = o.votes - Number(plan.myVotes.includes(o._id)) + 1;
        return deal.tiers.some((tier) => tier.minGroupSize === after);
      });
    if (reaches) haptic.success();
    else haptic.select();
    setTapped(next);
    if (name) return void send(next);
    // Everything untapped again: nothing is left to wait for a name.
    waits.current = next.out || next.picks.length > 0;
    setNameMissing(waits.current);
  };

  return {
    picks,
    /** "Ich kann diesmal nicht." */
    out,
    /** The name this person's answer goes out under ('' while there is none, or it is still being typed). */
    who: nameMissing ? '' : name,
    name: typed,
    setName,
    /** An answer waits for a name: the vote page shows its name bar. */
    nameMissing,
    error,
    voted: voted || (plan?.myVotes.length ?? 0) > 0,
    toggle: (eventId: string) => answer({ picks: picks.includes(eventId) ? picks.filter((id) => id !== eventId) : [...picks, eventId], out: false }),
    toggleOut: () => answer({ picks: [], out: !out }),
    /** The name is typed: the answer that waited for it goes out. */
    submitName: () => {
      if (!waits.current || !name) return;
      waits.current = false;
      setNameMissing(false);
      track('name');
      send({ picks, out });
    },
  };
}

/** The names as they will read once the server has this person's tap: their own is added or taken out at once, never twice. */
export function withMe(names: string[], now: boolean, onServer: boolean, me: string) {
  if (now === onServer || !me) return names;
  if (now) return [...names, me];
  const i = names.indexOf(me);
  return names.filter((_, j) => j !== i);
}

/** A quiet text action under an option. Its own pressable next to the row's checkbox (not inside it), so it never picks. */
function RowAction({
  label,
  accessibilityLabel,
  role,
  icon,
  color,
  onPress,
}: {
  label: string;
  accessibilityLabel?: string;
  role: 'link' | 'button';
  icon: keyof typeof icons;
  color: ColorValue;
  onPress: () => void;
}) {
  return (
    <Touchable
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel}
      hitSlop={control.slop}
      onPress={onPress}
      // Android and web: the full touch target (the web ignores hitSlop).
      style={{ minHeight: ios ? control.sm : touchTarget, flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
      <ThemedText variant="label" style={[bold, { color }]}>
        {label}
      </ThemedText>
      <Icon name={icon} size="inline" color={color} />
    </Touchable>
  );
}

/**
 * How many of the voters would come. The fill is absolute and childless (MOTION.md §7), grows from the left with
 * `spring.default` and never past the track. Reduce Motion: Reanimated sets the new length at once.
 */
function ShareBar({ share, lead }: { share: number; lead: boolean }) {
  const brand = useBrand();
  const soft = useContext(OnSoft);
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withSpring(share, spring.default));
  }, [p, share]);
  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: Math.min(1, Math.max(0, p.get())) }] }));
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ height: planCard.bar, borderRadius: radius.full, overflow: 'hidden', backgroundColor: soft ? onSoft.fill : colors.fill }}>
      {/* Only the option in front wears the colour: one glance says where it is going. */}
      <Animated.View
        style={[{ position: 'absolute', top: 0, bottom: 0, left: 0, width: '100%', backgroundColor: lead ? (web ? brandSurface.blue : brand.selected) : colors.tertiaryLabel, transformOrigin: 'left' }, fill]}
      />
    </View>
  );
}

/** How a picked answer looks: the card's fill, the text on it and the check. The web poster has its own. */
export function usePick() {
  const brand = useBrand();
  return {
    selectedBg: web ? brandSurface.cardSelected : brand.accentContainer,
    selectedFg: web ? ('label' as const) : ('onAccentContainer' as const),
    // A state, not an action: ink / flamingo on native, readable on the pink container in both schemes.
    check: web ? brandSurface.blue : brand.selected,
  };
}

/** "Ich kann diesmal nicht": the other answer, a card like the ones above it but one quiet line, with who can't come. */
export function OutRow({ plan, vote }: { plan: PlanView; vote: ReturnType<typeof useVote> }) {
  const { selectedBg, selectedFg, check } = usePick();
  const outNames = withMe(plan.out, vote.out, plan.myOut, vote.who);
  return (
    <Appear style={cardSurface}>
      <Touchable
        row
        onPress={vote.toggleOut}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: vote.out }}
        style={{ minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, backgroundColor: vote.out ? selectedBg : colors.surface }}>
        <View style={{ flex: 1, gap: space.xxs }}>
          <ThemedText variant="subhead" tone={vote.out ? selectedFg : 'secondaryLabel'} style={vote.out ? bold : body}>
            {t('vote.out')}
          </ThemedText>
          {outNames.length > 0 ? (
            <Appear>
              <Swap id={outNames.join()}>
                <ThemedText variant="caption" tone="secondaryLabel" style={body}>
                  {t('vote.outWho', { who: people(outNames), count: outNames.length })}
                </ThemedText>
              </Swap>
            </Appear>
          ) : null}
        </View>
        <Animated.View layout={slide}>
          <Swap id={vote.out ? 'on' : 'off'}>
            <Icon name={vote.out ? 'checked' : 'unchecked'} color={vote.out ? check : colors.tertiaryLabel} />
          </Swap>
        </Animated.View>
      </Touchable>
    </Appear>
  );
}

/**
 * The options of a plan, live: picture, when and where, what it costs, a bar and the names of who would come (your own
 * at once), how far a group deal is, and a check for each one you picked (several are fine). Open: a tap picks, "Details"
 * opens the event (or the place) without picking, and "Ich kann diesmal nicht" sits below as the quiet other answer.
 * Closed: the winner is marked and a tap opens its page. A place as an option reads the same: the plan's time, its name. `flat`: only the rows, inside a card (the tab), instead of one card each (the
 * vote page). `onShare`: "Leute dazuholen" under an option you picked whose deal has a tier still ahead; it gets the
 * message to send, which carries that goal.
 */
export function VoteOptions({ plan, vote, flat, onShare, over }: { plan: PlanView; vote: ReturnType<typeof useVote>; flat?: boolean; onShare?: (text: string) => void; over?: boolean }) {
  const router = useRouter();
  const brand = useBrand();
  const { age } = useAge();
  // `over`: the evening is past, so nothing can be picked any more (the vote page; the tab files such plans away).
  const open = plan.status === 'open' && !over;
  // On a tie every option in front wears the colour: the bars say it is open.
  const front = open ? leaders(plan).map((o) => o._id) : [plan.winnerId];
  // Fixed: the winner first, the rest as they were.
  const options = open ? plan.options : [...plan.options].sort((a, b) => Number(b._id === plan.winnerId) - Number(a._id === plan.winnerId));
  const { selectedBg, selectedFg, check } = usePick();
  const accent = web ? brandSurface.blue : brand.accent;

  return (
    // Nothing in here jumps: a name line that comes or goes grows its option, and everything below slides (`slide`).
    // What only an open vote has (checks, actions, the other answer) fades out when the plan is fixed (`Appear`).
    <Animated.View layout={slide} style={flat ? undefined : { gap: space.md }}>
      {options.map((o) => {
        const mine = vote.picks.includes(o._id);
        const won = !open && plan.winnerId === o._id;
        const on = open ? mine : won;
        const price = optionPrice(o);
        const page = () => router.push(optionPath(o) as Href);
        // A place taken down is not "abgesagt"; one that is closed at the plan's time says so, and stays votable.
        const off = !o.cancelled ? null : t(o.kind === 'place' ? 'planPlace.gone' : 'event.cancelled');
        const closed = o.closed && !o.cancelled ? t('planPlace.closedThen') : null;
        const deal = dealOf(o, age);
        const meta = [formatShort(o.startsAt), o.placeName].filter(Boolean).join(' · ');
        const voters = withMe(o.voters, mine, plan.myVotes.includes(o._id), vote.who);
        const who = voters.length > 0 ? t('plans.in', { who: people(voters), count: voters.length }) : null;
        // While the vote runs the deal is a ladder: what the group has, how many are missing for the next tier, counted
        // with your own tap. Fixed: what the winner's voters got.
        const step = deal && ladder(deal.tiers, open ? o.votes + (voters.length - o.voters.length) : o.votes);
        const missing = open && step ? step.missing : 0;
        const progress = !open || !step
          ? null
          : step.next
            ? t(step.reached ? 'vote.dealNext' : 'vote.dealMore', { count: step.missing, perk: step.next.perk, got: step.reached?.perk })
            : t('vote.dealReached', { perk: step.reached?.perk });
        const tone = on ? selectedFg : 'secondaryLabel';
        const actions = open && !flat;
        return (
          // The whole card wears the pick, the actions under the row included.
          <Animated.View key={o._id} layout={slide} style={[flat ? undefined : cardSurface, { backgroundColor: on ? selectedBg : flat ? 'transparent' : colors.surface }]}>
            {/* A line of its own, not a border: on an animated view the platform colour gets lost on iOS (as in `Section`). */}
            {flat ? <View style={{ height: 1, backgroundColor: colors.separator }} /> : null}
            <Touchable
              row
              onPress={() => (open ? vote.toggle(o._id) : page())}
              accessibilityRole={open ? 'checkbox' : 'link'}
              accessibilityState={open ? { checked: mine } : undefined}
              accessibilityLabel={[won ? t('vote.winner') : null, o.title, meta, off, closed, price, progress, who].filter(Boolean).join(', ')}
              style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, paddingBottom: actions ? (ios ? space.sm : 0) : space.lg }}>
              <Animated.View layout={slide} style={{ width: planCard.thumb, borderRadius: radius.md, borderCurve: 'continuous', overflow: 'hidden' }}>
                {/* A stock photo needs its credit, unreadable on a picture this small: those get the brand art (as the feed's rows do). */}
                <Media image={o.noImage || o.credit?.license ? null : o.image} crop={o.crop} kind={o.kind} seed={o._id} categories={o.categories} aspect={1} />
              </Animated.View>
              {/* The web's picked card is white, where the page's white fills vanish: ink tints keep the pills and the bar's track. */}
              <OnSoft.Provider value={web && on}>
                <View style={{ flex: 1, gap: space.xs }}>
                  <ThemedText variant="subhead" tone={tone} style={[body, { fontVariant: ['tabular-nums'] }]}>
                    {meta}
                  </ThemedText>
                  <ThemedText variant="headline" tone={on ? selectedFg : 'label'} style={[bold, o.cancelled ? { textDecorationLine: 'line-through' } : undefined]}>
                    {o.title}
                  </ThemedText>
                  {won || off || closed || o.moved || price != null || (deal && !open) ? (
                    <Appear style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
                        {won ? <Badge label={t('vote.winner')} /> : null}
                        {off ? <Badge label={off} /> : null}
                        {closed ? <Badge label={closed} muted /> : null}
                        {!o.cancelled && o.moved?.time ? <Badge label={t('changes.newTime')} /> : null}
                        {!o.cancelled && o.moved?.place ? <Badge label={t('changes.newPlace')} /> : null}
                        {price != null ? <Badge label={price} /> : null}
                        {/* Open: the progress line below says it, with how many are missing. */}
                        {deal && !open ? <Badge label={won && step?.reached ? t('vote.dealHave', { perk: step.reached.perk }) : t('feed.deal', { count: deal.minGroupSize, perk: deal.perk })} /> : null}
                    </Appear>
                  ) : null}
                  {progress ? (
                    // "Noch 2 bis …" counts down with every vote: it cross-fades.
                    <Swap id={progress}>
                      <ThemedText variant="captionStrong" tone={on ? selectedFg : 'label'} style={bold}>
                        {progress}
                      </ThemedText>
                    </Swap>
                  ) : null}
                  {/* Nothing while nobody has voted: an empty bar per option would only say "dead" (PRODUCT §4). */}
                  {plan.voters > 0 ? (
                    <Appear>
                      <ShareBar share={o.votes / plan.voters} lead={front.includes(o._id)} />
                    </Appear>
                  ) : null}
                  {who ? (
                    <Appear style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                      <AvatarStack names={voters} size="sm" max={5} />
                      <Swap id={who} style={{ flex: 1 }}>
                        <ThemedText variant="caption" tone={tone} numberOfLines={2} style={body}>
                          {who}
                        </ThemedText>
                      </Swap>
                    </Appear>
                  ) : null}
                </View>
              </OnSoft.Provider>
              {/* Select (MOTION.md): the check cross-fades. Centred in a row that grows: it slides there. */}
              {open ? (
                <Appear>
                  <Swap id={mine ? 'on' : 'off'}>
                    <Icon name={mine ? 'checked' : 'unchecked'} color={mine ? check : colors.tertiaryLabel} />
                  </Swap>
                </Appear>
              ) : null}
            </Touchable>
            {actions ? (
              // Under the text column, so they read as part of the option.
              <Appear style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg, paddingLeft: space.lg + planCard.thumb + space.md, paddingRight: space.lg, paddingBottom: ios ? space.sm : space.xs }}>
                <RowAction
                  role="link"
                  label={t('vote.details')}
                  accessibilityLabel={`${t('vote.details')}: ${o.title}`}
                  icon="chevron"
                  color={on ? (web ? colors.label : brand.onAccentContainer) : colors.secondaryLabel}
                  onPress={() => {
                    track('details');
                    page();
                  }}
                />
                {onShare && mine && missing > 0 && step?.next ? (
                  <Appear>
                    <RowAction
                      role="button"
                      label={t('vote.invite')}
                      icon="share"
                      color={accent}
                      onPress={() => onShare(t('vote.inviteText', { title: o.title, count: missing, perk: step.next!.perk }))}
                    />
                  </Appear>
                ) : null}
              </Appear>
            ) : null}
          </Animated.View>
        );
      })}
      {/* The other answer, last of the cards. */}
      {open && !flat ? <OutRow plan={plan} vote={vote} /> : null}
    </Animated.View>
  );
}
