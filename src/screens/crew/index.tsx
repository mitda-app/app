// Crew, friend signals and "Folgen" (docs/tech/SOCIAL.md). The pieces other screens mount, plus the crew screen at /crew.
import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import * as Notifications from 'expo-notifications';
import { Stack, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { AvatarStack } from '@/components/avatar-stack';
import { Button } from '@/components/button';
import { ListRow, Section, SwitchRow } from '@/components/form';
import { Page, PageTitle } from '@/components/page';
import { Message } from '@/components/screen-state';
import { Skeleton } from '@/components/skeleton';
import { StaggerIn } from '@/components/stagger-in';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { space, touchTarget } from '@/constants/theme';
import { useGate } from '@/hooks/use-nudge';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { haptic } from '@/utils/haptics';
import { syncPushToken } from '@/utils/push';

type Signals = { events: Record<string, string[]>; places: Record<string, string[]> };
// One object for "nothing yet", so memoised feed cards don't re-render while it loads.
const NO_SIGNALS: Signals = { events: {}, places: {} };

/** "Lena", "Lena und Max", "Lena, Max und 3 weitere". */
/** `total`: how many there are in all, when `names` holds only the first few. */
export function people(names: string[], total = names.length) {
  const [a, b] = names;
  if (names.length <= 1) return a ?? '';
  return names.length === 2 ? t('social.crew.two', { a, b }) : t('social.crew.more', { a, b, count: Math.max(total, names.length) - 2 });
}

/** Which crew members have an event or place "auf dem Schirm", by item id. One subscription for the whole feed. */
export function useSignals(): Signals {
  const { isAuthenticated } = useConvexAuth();
  return useQuery(api.crew.signals, isAuthenticated ? {} : 'skip') ?? NO_SIGNALS;
}

/** The friend-signal line: "Lena und Max haben’s auf dem Schirm". `compact` for feed cards (one line). */
export function CrewSignal({ names, compact }: { names: string[] | undefined; compact?: boolean }) {
  if (!names?.length) return null;
  const sentence = t('social.crew.signal', { who: people(names), count: names.length });
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={sentence} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <AvatarStack names={names} size="sm" max={3} />
      <ThemedText variant={compact ? 'caption' : 'subhead'} tone={compact ? 'secondaryLabel' : 'label'} numberOfLines={compact ? 1 : undefined} style={{ flex: 1 }}>
        {sentence}
      </ThemedText>
    </View>
  );
}

/** The places you follow, or where to follow one (the /following page). Nothing signed out: the account row asks to sign in first. */
export function Following() {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useConvexAuth();
  const follows = useQuery(api.follows.mine, isAuthenticated ? {} : 'skip');
  if (isLoading || (isAuthenticated && !follows)) return <Skeleton height={touchTarget * 3} />;
  if (!follows) return null;
  if (follows.length === 0) {
    return (
      <Message
        icon="following"
        title={t('social.crew.followingEmptyTitle')}
        body={t('social.crew.followingEmpty')}
        action={{ label: t('social.lists.toFeed'), onPress: () => router.navigate('/') }}
      />
    );
  }
  return (
    <Section>
      {follows.map((p, i) => (
        <StaggerIn key={p._id} index={i}>
          <ListRow icon="place" title={p.name} onPress={() => router.push({ pathname: '/p/[id]', params: { id: p._id } })} />
        </StaggerIn>
      ))}
    </Section>
  );
}

/** Whether your crew sees what you save and vote for. Here and in Einstellungen. */
export function CrewVisibleSwitch({ visible }: { visible: boolean }) {
  // The switch follows the finger: the server's answer only confirms it.
  const update = useMutation(api.users.updateProfile).withOptimisticUpdate((store, { crewVisible }) => {
    const current = store.getQuery(api.crew.list, {});
    if (current && crewVisible !== undefined) store.setQuery(api.crew.list, {}, { ...current, visible: crewVisible });
  });
  return (
    <SwitchRow
      label={t('social.crew.visible')}
      hint={t('social.crew.visibleHint')}
      value={visible}
      onValueChange={(crewVisible) => update({ crewVisible }).catch(() => {})}
    />
  );
}

/** /crew: who is in your crew, take someone out, the visibility switch. */
export function CrewScreen() {
  const router = useRouter();
  const gate = useGate();
  const { isAuthenticated, isLoading } = useConvexAuth();
  const list = useQuery(api.crew.list, isAuthenticated ? {} : 'skip');
  const remove = useMutation(api.crew.remove);
  const toast = useToast();
  const { run, error } = useRun();
  // A row action in a list has no form to carry a status line: the reason shows as a toast (COMPONENTS.md "Feedback").
  useEffect(() => {
    if (error) toast.show(error);
  }, [error, toast]);

  return (
    <Page>
      <Stack.Screen options={{ title: t('social.crew.title'), headerTitle: '' }} />
      <PageTitle title={t('social.crew.hero')} subtitle={t('social.crew.intro')} />

      {isLoading || (isAuthenticated && !list) ? (
        <View style={{ gap: space.md }}>
          <Skeleton height={touchTarget * 3} />
          <Skeleton height={touchTarget * 2} />
        </View>
      ) : !list ? (
        <Message
          icon="crew"
          title={t('social.crew.guestTitle')}
          body={t('social.crew.guest')}
          action={{ label: t('social.crew.signIn'), onPress: () => gate('plan') }}
        />
      ) : (
        <>
          {list.members.length === 0 ? (
            <Message
              icon="hand"
              title={t('social.crew.emptyTitle')}
              body={t('social.crew.empty')}
              action={{ label: t('social.crew.toFeed'), onPress: () => router.navigate('/') }}
            />
          ) : (
            <Section title={t('social.crew.members')}>
              {list.members.map((m, i) => (
                <StaggerIn key={m._id} index={i}>
                  <ListRow
                    leading={<AvatarStack names={[m.name]} />}
                    title={m.name}
                    trailing={
                      <Button
                        variant="plain"
                        tone="destructive"
                        label={t('social.crew.remove')}
                        accessibilityLabel={t('social.crew.removeLabel', { name: m.name })}
                        onPress={() =>
                          confirm({
                            title: t('social.crew.removeTitle'),
                            body: t('social.crew.removeConfirm', { name: m.name }),
                            action: t('social.crew.remove'),
                            cancel: t('social.crew.cancel'),
                            onConfirm: () => run(() => remove({ userId: m._id }), t('social.crew.removed', { name: m.name })),
                          })
                        }
                      />
                    }
                  />
                </StaggerIn>
              ))}
            </Section>
          )}

          <Section>
            <CrewVisibleSwitch visible={list.visible} />
          </Section>
        </>
      )}
    </Page>
  );
}

/** Place page: follow a place for one push per new event and deal there. Guests get the sign-in sheet. */
export function FollowButton({ placeId, style }: { placeId: string; style?: StyleProp<ViewStyle> }) {
  const gate = useGate();
  const following = useQuery(api.follows.state, { placeId }) ?? false;
  // Flips with the tap, so the haptic and the new label land in the same frame.
  const toggle = useMutation(api.follows.toggle).withOptimisticUpdate((store, args) => {
    const current = store.getQuery(api.follows.state, { placeId: args.placeId });
    if (current !== undefined) store.setQuery(api.follows.state, { placeId: args.placeId }, !current);
  });
  const onPress = async () => {
    if (!gate('follow')) return;
    haptic.select();
    const now = await toggle({ placeId: placeId as Id<'places'> }).catch(() => undefined);
    // A refusal changes nothing: still following, and the "Folge ich" filter works without pushes.
    if (now && process.env.EXPO_OS !== 'web' && (await Notifications.requestPermissionsAsync().catch(() => ({ granted: false }))).granted) syncPushToken();
  };
  return (
    <Button
      variant="tonal"
      icon={following ? 'following' : 'follow'}
      label={t(following ? 'social.crew.followed' : 'social.crew.follow')}
      accessibilityState={{ checked: following }}
      onPress={onPress}
      style={style}
    />
  );
}

/** Share sheet: one push per plan to the planner's crew. Nothing for guests and for people without a crew. */
export function CrewNotifyButton({ token }: { token: string }) {
  const { isAuthenticated } = useConvexAuth();
  const list = useQuery(api.crew.list, isAuthenticated ? {} : 'skip');
  const notify = useMutation(api.crew.notifyPlan);
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  if (!list?.members.length) return null;
  const onPress = async () => {
    setState('busy');
    try {
      // 0 = the push for this plan already went out: the same done state. One quiet retry, then the button is back.
      await notify({ token }).catch(() => notify({ token }));
      haptic.success();
      setState('done');
    } catch {
      setState('idle');
    }
  };
  return (
    <Button
      variant="tonal"
      icon={state === 'done' ? 'check' : 'crew'}
      label={t(state === 'done' ? 'social.crew.notified' : 'social.crew.notify')}
      busy={state === 'busy'}
      disabled={state === 'done'}
      onPress={onPress}
    />
  );
}
