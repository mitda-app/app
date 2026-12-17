// "Folgen" (docs/tech/SOCIAL.md): the button on place and event pages, the sheet of an event with two things to follow,
// and the "Folge ich" list. You follow a place or an organizer, nothing else.
import type { ReactNode } from 'react';
import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import * as Notifications from 'expo-notifications';
import { useRouter, type Href } from 'expo-router';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { wants } from '@convex/lib/pushKinds';
import { AvatarStack } from '@/components/avatar-stack';
import { Button } from '@/components/button';
import { ListRow, Section, SwitchRow } from '@/components/form';
import { Appear, skeletonOut } from '@/components/motion';
import { Message, VisibleCenter } from '@/components/screen-state';
import { Sheet } from '@/components/sheet';
import { SignIn } from '@/components/sign-in';
import { Skeleton } from '@/components/skeleton';
import { StaggerIn } from '@/components/stagger-in';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { radius, space, touchTarget } from '@/constants/theme';
import { useMe } from '@/hooks/use-me';
import { useGate } from '@/hooks/use-nudge';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';
import { syncPushToken } from '@/utils/push';

type Target = { placeId: string } | { organizerId: string };
type Named = { _id: string; name: string };

/**
 * Whether you follow a place or an organizer, and the flip for it. `onFollowed` runs once a follow (not an unfollow)
 * went through, with whether a push can reach this phone (never on the web, not after a refused permission).
 */
function useFollow(target: Target, onFollowed?: (reachable: boolean, undo: () => void) => void, onUnfollowed?: (undo: () => void) => void) {
  const following = useQuery(api.follows.state, target) ?? false;
  // Flips with the tap, so the haptic and the new label land in the same frame.
  const set = useMutation(api.follows.toggle).withOptimisticUpdate((store, args) => {
    const current = store.getQuery(api.follows.state, args);
    if (current !== undefined) store.setQuery(api.follows.state, args, !current);
  });
  const toggle = async () => {
    // The toast's "Zurück": the bare flip, so taking it back says nothing more.
    const flip = () => void set(target as { placeId: Id<'places'> } | { organizerId: Id<'organizers'> }).catch(() => {});
    const now = await set(target as { placeId: Id<'places'> } | { organizerId: Id<'organizers'> }).catch(() => undefined);
    if (now === false) onUnfollowed?.(flip);
    if (!now) return;
    // A refusal changes nothing: still following, and the "Folge ich" filter works without pushes.
    const reachable = process.env.EXPO_OS !== 'web' && (await Notifications.requestPermissionsAsync().catch(() => ({ granted: false }))).granted;
    if (reachable) syncPushToken();
    onFollowed?.(reachable, flip);
  };
  return { following, toggle };
}

/**
 * The one look of "Folgen" / "Folge ich": the bell rings when it changes. Beside it, on the same line, which crew
 * members follow it too ("Maya folgt", "3 Freunde folgen"); it fades in when that arrives, nothing moves.
 */
/** `render`: the caller draws the control itself (a tile of `DetailActions`) from the state and the tap. */
type Render = (following: boolean, onPress: () => void) => ReactNode;

function FollowRow({ following, onPress, name, style, render, ...target }: { following: boolean; onPress: () => void; name?: string; style?: StyleProp<ViewStyle>; render?: Render; placeId?: string; organizerId?: string }) {
  if (render) return render(following, onPress);
  return <FollowLine following={following} onPress={onPress} name={name} style={style} {...target} />;
}

function FollowLine({ following, onPress, name, style, ...target }: { following: boolean; onPress: () => void; name?: string; style?: StyleProp<ViewStyle>; placeId?: string; organizerId?: string }) {
  const { isAuthenticated } = useConvexAuth();
  const names = useQuery(api.follows.crew, isAuthenticated ? target : 'skip') ?? [];
  const sentence = names.length > 2 ? t('social.crew.followedByMany', { count: names.length }) : t('social.crew.followedBy', { who: names.length === 2 ? t('social.crew.two', { a: names[0], b: names[1] }) : names[0], count: names.length });
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <Bell following={following} onPress={onPress} name={name} style={style} />
      {names.length ? (
        <Appear style={{ flex: 1, minWidth: 0 }}>
          <View accessible accessibilityRole="text" accessibilityLabel={sentence} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <AvatarStack names={names} size="sm" max={3} />
            <ThemedText variant="caption" tone="secondaryLabel" numberOfLines={1} style={{ flexShrink: 1 }}>
              {sentence}
            </ThemedText>
          </View>
        </Appear>
      ) : null}
    </View>
  );
}

function Bell({ following, onPress, name, style }: { following: boolean; onPress: () => void; name?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <Button
      variant="tonal"
      icon={following ? 'following' : 'follow'}
      label={following ? t('social.crew.followed') : name ? t('social.crew.followNamed', { name }) : t('social.crew.follow')}
      accessibilityState={{ checked: following }}
      onPress={onPress}
      style={style}
      wiggle
    />
  );
}

/**
 * Follow a place (one push per new event and deal there) or an organizer (per new event of theirs). Guests get the
 * sign-in sheet. `name`: the button and toast say whom, where the page is not the thing followed (an event page). `gateName`: whom,
 * for the web's welcome page only (a place page's own name).
 */
export function FollowButton({ name, gateName = name, style, render, ...target }: Target & { name?: string; gateName?: string; style?: StyleProp<ViewStyle>; render?: Render }) {
  const gate = useGate();
  const toast = useToast();
  // A friendly moment, once per follow: the hand waves in the toast.
  const me = useMe();
  // "Wir melden uns" only where a push will arrive (the phone allows it, and "Places und Events" is on); else where the news shows.
  const { following, toggle } = useFollow(
    target,
    (reachable, undo) => {
      const key = reachable && !!me && wants(me, 'places') ? 'followToast' : 'followToastQuiet';
      toast.show(name ? t(`social.crew.${key}Named`, { name }) : t(`social.crew.${key}`), { hand: true, undo });
    },
    (undo) => toast.show(name ? t('social.crew.unfollowed', { name }) : t('social.crew.unfollowedHere'), { undo }),
  );
  const follow = () => {
    haptic.select();
    toggle();
  };
  // A guest's tap is kept: it follows once they are signed in.
  const onPress = () => {
    if (gate('follow', gateName, following ? undefined : follow)) follow();
  };
  return <FollowRow following={following} onPress={onPress} name={name} style={style} render={render} {...target} />;
}

/**
 * The one "Folgen" of an event page. With one thing to follow (the place, or an organizer whose event has no place) it
 * toggles like on a place page; a place and an organizer of its own open the sheet with a switch each. Nothing to
 * follow: no button. `organizer` is only set when it is not simply the business behind the place (`events.get`).
 */
export function EventFollowButton({ eventId, place, organizer, style, render }: { eventId: string; place: Named | null; organizer: Named | null; style?: StyleProp<ViewStyle>; render?: Render }) {
  if (place && organizer) return <FollowEither eventId={eventId} placeId={place._id} organizerId={organizer._id} name={place.name} style={style} render={render} />;
  if (place) return <FollowButton placeId={place._id} name={place.name} style={style} render={render} />;
  return organizer ? <FollowButton organizerId={organizer._id} name={organizer.name} style={style} render={render} /> : null;
}

function FollowEither({ eventId, placeId, organizerId, name, style, render }: { eventId: string; placeId: string; organizerId: string; name: string; style?: StyleProp<ViewStyle>; render?: Render }) {
  const gate = useGate();
  const router = useRouter();
  const place = useQuery(api.follows.state, { placeId }) ?? false;
  const organizer = useQuery(api.follows.state, { organizerId }) ?? false;
  return (
    <FollowRow
      following={place || organizer}
      onPress={() => {
        const open = () => router.push(`/follow?id=${eventId}` as Href);
        if (gate('follow', name, open)) open();
      }}
      style={style}
      render={render}
      placeId={placeId}
      organizerId={organizerId}
    />
  );
}

/** "Wem folgen?" (/follow?id=<event>, a formSheet): the event's place and its organizer, a switch each; the event gone, the way to the feed. Swiping down closes. */
export function FollowSheet({ eventId }: { eventId?: string }) {
  const router = useRouter();
  // The event page under the sheet holds this subscription, so the answer is there on the first frame.
  // No id: no query (its argument check would throw and take the screen below down with it).
  const event = useQuery(api.events.get, eventId ? { id: eventId } : 'skip');
  if (!eventId || event === null || (event && !event.place && !event.organizer)) {
    return (
      <Sheet
        title={t('social.crew.followGoneTitle')}
        body={t('social.crew.followGone')}
        actions={<Button label={t('common.toFeed')} onPress={() => router.replace('/')} />}
      />
    );
  }
  return (
    <Sheet title={t('social.crew.followSheetTitle')} body={t(process.env.EXPO_OS === 'web' ? 'social.crew.followSheetBodyQuiet' : 'social.crew.followSheetBody')}>
      {event ? (
        <Section>
          {event.place ? <FollowSwitch label={t('social.crew.followPlace', { name: event.place.name })} placeId={event.place._id} /> : null}
          {event.organizer ? <FollowSwitch label={t('social.crew.followOrganizer', { name: event.organizer.name })} organizerId={event.organizer._id} /> : null}
        </Section>
      ) : (
        <Animated.View exiting={skeletonOut} style={{ borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden' }}>
          <Skeleton height={touchTarget * 2} />
        </Animated.View>
      )}
    </Sheet>
  );
}

// The native switch fires the system's haptic and is its own feedback: no toast.
function FollowSwitch({ label, ...target }: Target & { label: string }) {
  const { following, toggle } = useFollow(target);
  return <SwitchRow label={label} value={following} onValueChange={(on) => (on === following ? undefined : toggle())} />;
}

/** The places and organizers you follow, or where to follow one (the /following page). Signed out: why, and the sign-in. */
export function Following() {
  const router = useRouter();
  const toast = useToast();
  const { isAuthenticated, isLoading } = useConvexAuth();
  const follows = useQuery(api.follows.mine, isAuthenticated ? {} : 'skip');
  const toggle = useMutation(api.follows.toggle);
  if (isLoading || (isAuthenticated && !follows)) {
    return (
      <Animated.View exiting={skeletonOut}>
        <Skeleton height={touchTarget * 3} />
      </Animated.View>
    );
  }
  if (!follows) {
    // Signed out (W14): what following is for, and the sign-in.
    return <SignIn intro={t('social.crew.followingGuest')} />;
  }
  if (follows.length === 0) {
    return (
      <VisibleCenter tabBar={false}>
        <Message
          icon="message-bottle"
          title={t('social.crew.followingEmptyTitle')}
          body={t('social.crew.followingEmpty')}
          action={{ label: t('common.toFeed'), onPress: () => router.navigate('/') }}
        />
      </VisibleCenter>
    );
  }
  // An organizer has no page of its own, so its row lets go of it; the toast takes that back.
  const unfollow = (organizerId: Id<'organizers'>, name: string) => {
    const flip = () => toggle({ organizerId });
    haptic.select();
    flip()
      .then(() => toast.show(t('social.crew.unfollowed', { name }), { undo: () => flip().catch(() => {}) }))
      .catch(() => {});
  };
  return (
    <Section tiles>
      {follows.map((f, i) => (
        <StaggerIn key={f._id} index={i}>
          {f.kind === 'place' ? (
            <ListRow icon="place" title={f.name} href={{ pathname: '/p/[id]', params: { id: f._id } }} />
          ) : (
            <ListRow
              icon="crew"
              title={f.name}
              subtitle={t('social.crew.organizer')}
              trailing={
                <Button variant="plain" label={t('social.crew.unfollow')} accessibilityLabel={t('social.crew.unfollowLabel', { name: f.name })} onPress={() => unfollow(f._id, f.name)} />
              }
            />
          )}
        </StaggerIn>
      ))}
    </Section>
  );
}
