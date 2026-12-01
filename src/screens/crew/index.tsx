// Crew, friend signals and "Folgen" (docs/tech/SOCIAL.md). The pieces other screens mount, plus the crew screen at /crew.
import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import { Stack, useRouter, type Href } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { HOUR } from '@convex/lib/time';
import type { Names } from '@/components/crew-signal';
import { AvatarStack } from '@/components/avatar-stack';
import { Button } from '@/components/button';
import { ListRow, Section, SwitchRow } from '@/components/form';
import { Page, PageTitle } from '@/components/page';
import { Appear, skeletonOut } from '@/components/motion';
import { Message, VisibleCenter } from '@/components/screen-state';
import { Skeleton } from '@/components/skeleton';
import { StaggerIn } from '@/components/stagger-in';
import { useToast } from '@/components/toast';
import { noBarTitle, space, touchTarget } from '@/constants/theme';
import { useGate } from '@/hooks/use-nudge';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { guestToken, rememberedPlans } from '@/utils/guest';
import { queryClock } from '@/utils/clock';
import { haptic } from '@/utils/haptics';
import { errorCode } from '@/utils/manage-error';

import { CrewTonight, tonightOf, useCrewTonight } from './tonight';


type Signals = { events: Record<string, Names>; places: Record<string, Names> };
// One object for "nothing yet", so memoised feed cards don't re-render while it loads.
const NO_SIGNALS: Signals = { events: {}, places: {} };

// "Lena und Max" and the friend-signal line live in utils and components; screens keep importing them from here.
export { people } from '@/utils/people';
export { CrewSignal } from '@/components/crew-signal';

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
      icon="crew"
      label={t('social.crew.visible')}
      hint={t('social.crew.visibleHint')}
      value={visible}
      onValueChange={(crewVisible) => update({ crewVisible }).catch(() => {})}
    />
  );
}

/** /crew: tonight (my switch, who is out) and the crew's plans, who is in your crew, take someone out, the visibility switch. */
export function CrewScreen() {
  const router = useRouter();
  const gate = useGate();
  const { isAuthenticated, isLoading } = useConvexAuth();
  const list = useQuery(api.crew.list, isAuthenticated ? {} : 'skip');
  const remove = useMutation(api.crew.remove);
  // The clock by the hour, as on Pläne: the same queries, so they come from its cache.
  const [now] = useState(Date.now);
  const hour = queryClock(now, HOUR);
  const hasCrew = !!list?.members.length;
  const crewNow = useCrewTonight(hour, hasCrew);
  // My event tonight (a fixed plan or a round), so the switch tells the crew where.
  const [mine] = useState(() => ({ tokens: rememberedPlans(), guestToken: guestToken() }));
  const plans = useQuery(api.plans.mine, hasCrew ? mine : 'skip');
  const rounds = useQuery(api.rounds.mine, hasCrew ? { now: hour } : 'skip');
  const tonight = tonightOf(
    [
      ...(plans ?? []).flatMap((p) => p.options.filter((o) => p.status === 'locked' && o._id === p.winnerId)),
      ...(rounds ?? []).flatMap((r) => (r.my === 'pending' ? [] : [{ ...r, kind: 'event' as const, _id: r.eventId }])),
    ],
    now,
  );
  const toast = useToast();
  const { run, error } = useRun();
  // A row action in a list has no form to carry a status line: the reason shows as a toast (COMPONENTS.md "Feedback").
  useEffect(() => {
    if (error) toast.show(error);
  }, [error, toast]);

  return (
    <Page>
      <Stack.Screen options={{ title: t('social.crew.title'), headerTitle: noBarTitle }} />
      <PageTitle title={t('social.crew.hero')} subtitle={t('social.crew.intro')} />

      {isLoading || (isAuthenticated && (!list || (hasCrew && (!crewNow.out || !crewNow.upcoming)))) ? (
        <Animated.View exiting={skeletonOut} style={{ gap: space.md }}>
          <Skeleton height={touchTarget * 3} />
          <Skeleton height={touchTarget * 2} />
        </Animated.View>
      ) : !list ? (
        <VisibleCenter tabBar={false}>
          <Message
            icon="lips-sofa"
            title={t('social.crew.guestTitle')}
            body={t('social.crew.guest')}
            action={{ label: t('social.crew.signIn'), onPress: () => gate('plan'), variant: 'filled' }}
          />
        </VisibleCenter>
      ) : (
        <>
          {crewNow.out && crewNow.upcoming ? <CrewTonight out={crewNow.out} upcoming={crewNow.upcoming} tonight={tonight} titled /> : null}
          <Section>
            <ListRow accessibilityRole="link" icon="qr" title={t('social.crew.link')} subtitle={t('social.crew.linkHint')} onPress={() => router.push('/crew-link' as Href)} />
          </Section>
          {list.members.length === 0 ? (
            <VisibleCenter tabBar={false}>
              <Message
                icon="lips-sofa"
                title={t('social.crew.emptyTitle')}
                body={t('social.crew.empty')}
                action={{ label: t('social.crew.toFeed'), onPress: () => router.navigate('/') }}
              />
            </VisibleCenter>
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
      if (errorCode(e) === 'rate limited') toast.show(t('social.crew.tooMany'));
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
