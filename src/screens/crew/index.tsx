// Crew, friend signals and "Folgen" (docs/tech/SOCIAL.md). The pieces other screens mount, plus the crew screen at /crew.
import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import { ConvexError } from 'convex/values';
import { Stack, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { AvatarStack } from '@/components/avatar-stack';
import { Button } from '@/components/button';
import { ListRow, Section, SwitchRow } from '@/components/form';
import { Page, PageTitle } from '@/components/page';
import { Appear, skeletonOut } from '@/components/motion';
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

/**
 * The crew members one line names. `how`: they have been there and said so the morning after (docs/tech/VISITS.md);
 * unset = they have it "auf dem Schirm". A tag on the array, so everything that hands "the names" on stays as it is.
 */
type Names = string[] & { how?: 'super' | 'been' };
type Signals = { events: Record<string, Names>; places: Record<string, Names> };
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
  const raw = useQuery(api.crew.signals, isAuthenticated ? {} : 'skip');
  return useMemo(() => {
    if (!raw) return NO_SIGNALS;
    // One line per item, the strongest: "fand's super", then "war schon da", then "auf dem Schirm".
    const merged = (kind: 'events' | 'places') => {
      const out: Record<string, Names> = { ...raw[kind] };
      for (const [how, map] of [['been', raw.been[kind]], ['super', raw.loved[kind]]] as const) for (const id in map) out[id] = Object.assign([...map[id]], { how });
      return out;
    };
    return { events: merged('events'), places: merged('places') };
  }, [raw]);
}

/** The friend-signal line: "Lena und Max haben’s auf dem Schirm". `compact` for feed cards (one line). */
export function CrewSignal({ names, compact }: { names: Names | undefined; compact?: boolean }) {
  if (!names?.length) return null;
  const sentence = t(names.how === 'super' ? 'visits.crew.super' : names.how === 'been' ? 'visits.crew.been' : 'social.crew.signal', { who: people(names), count: names.length });
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={sentence} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <AvatarStack names={names} size="sm" max={3} />
      <ThemedText variant={compact ? 'caption' : 'subhead'} tone={compact ? 'secondaryLabel' : 'label'} numberOfLines={compact ? 1 : undefined} style={{ flex: 1 }}>
        {sentence}
      </ThemedText>
    </View>
  );
}

// "Folgen" has its own file; screens keep importing it from here.
export { EventFollowButton, FollowButton, Following, FollowSheet } from './follow';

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
        <Animated.View exiting={skeletonOut} style={{ gap: space.md }}>
          <Skeleton height={touchTarget * 3} />
          <Skeleton height={touchTarget * 2} />
        </Animated.View>
      ) : !list ? (
        <Message
          icon="lips-sofa"
          title={t('social.crew.guestTitle')}
          body={t('social.crew.guest')}
          action={{ label: t('social.crew.signIn'), onPress: () => gate('plan') }}
        />
      ) : (
        <>
          {list.members.length === 0 ? (
            <Message
              icon="lips-sofa"
              title={t('social.crew.emptyTitle')}
              body={t('social.crew.empty')}
              action={{ label: t('social.crew.toFeed'), onPress: () => router.navigate('/') }}
            />
          ) : (
            <Section title={t('social.crew.members')}>
              {list.members.map((m, i) => (
                // Taken out: the row fades, the ones below slide up.
                <Appear key={m._id}>
                  <StaggerIn index={i}>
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
                </Appear>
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

/** Share sheet: one push per plan to the planner's crew. Nothing for guests and for people without a crew. */
export function CrewNotifyButton({ token }: { token: string }) {
  const { isAuthenticated } = useConvexAuth();
  const list = useQuery(api.crew.list, isAuthenticated ? {} : 'skip');
  const notify = useMutation(api.crew.notifyPlan);
  const toast = useToast();
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  if (!list?.members.length) return null;
  const onPress = async () => {
    setState('busy');
    try {
      // 0 = the push for this plan already went out: the same done state. One quiet retry, then the button is back.
      await notify({ token }).catch(() => notify({ token }));
      haptic.success();
      setState('done');
    } catch (e) {
      setState('idle');
      if (e instanceof ConvexError && e.data === 'rate limited') toast.show(t('social.crew.tooMany'));
    }
  };
  return (
    // The crew loads after the sheet is open: the button fades in instead of popping.
    <Appear>
      <Button
        variant="tonal"
        icon={state === 'done' ? 'check' : 'crew'}
        label={t(state === 'done' ? 'social.crew.notified' : 'social.crew.notify')}
        busy={state === 'busy'}
        disabled={state === 'done'}
        onPress={onPress}
      />
    </Appear>
  );
}
