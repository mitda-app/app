// Crew, friend signals and "Folgen" (docs/tech/SOCIAL.md). The pieces other screens mount, plus the crew screen at /crew.
import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { HOUR } from '@convex/lib/time';
import type { Names } from '@/components/crew-signal';
import { AvatarStack } from '@/components/avatar-stack';
import { Button } from '@/components/button';
import { Block } from '@/components/card';
import { ListRow, Section, SwitchRow } from '@/components/form';
import { Page } from '@/components/page';
import { Appear, skeletonOut } from '@/components/motion';
import { Message, VisibleCenter } from '@/components/screen-state';
import { StoryCard } from '@/components/story-card';
import { SignIn } from '@/components/sign-in';
import { Skeleton } from '@/components/skeleton';
import { StaggerIn } from '@/components/stagger-in';
import { useToast } from '@/components/toast';
import { space, touchTarget } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { guestToken, rememberedPlans } from '@/utils/guest';
import { queryClock } from '@/utils/clock';
import { haptic } from '@/utils/haptics';
import { errorCode } from '@/utils/manage-error';

import { CrewPlanned, CrewRequest, useCrewAsks } from './asks';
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

/** /crew: who asked me, tonight (my switch, who is out) and the crew's plans, who I could ask, who is in your crew, take someone out, the visibility switch. */
export function CrewScreen() {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useConvexAuth();
  const list = useQuery(api.crew.list, isAuthenticated ? {} : 'skip');
  const remove = useMutation(api.crew.remove);
  // New in the crew since the last look: marked "Neu" and first for this visit, and from now on known (`crew.seen`),
  // so each person is announced once. Kept here, because the server's answer drops the mark at once.
  const seen = useMutation(api.crew.seen);
  const [fresh, setFresh] = useState<Set<string>>();
  const hasFresh = !!list?.members.some((m) => m.fresh);
  if (hasFresh && !fresh) setFresh(new Set(list!.members.filter((m) => m.fresh).map((m) => m._id)));
  useEffect(() => {
    if (hasFresh) seen().catch(() => {});
  }, [hasFresh, seen]);
  const members = [...(list?.members ?? [])].sort((a, b) => Number(!!fresh?.has(b._id)) - Number(!!fresh?.has(a._id)));
  // The clock by the hour, as on Pläne: the same queries, so they come from its cache.
  const [now] = useState(Date.now);
  const hour = queryClock(now, HOUR);
  const hasCrew = !!list?.members.length;
  const crewNow = useCrewTonight(hour, hasCrew);
  const open = useCrewAsks(!!list && !list.young);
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
    <Page title={t('social.crew.strip')} subtitle={t('social.crew.intro')}>

      {isLoading || (isAuthenticated && (!list || (hasCrew && (!crewNow.out || !crewNow.upcoming)) || !open.ready)) ? (
        <Animated.View exiting={skeletonOut} style={{ gap: space.md }}>
          <Skeleton height={touchTarget * 3} />
          <Skeleton height={touchTarget * 2} />
        </Animated.View>
      ) : !list ? (
        <SignIn intro={t('social.crew.guest')} />
      ) : list.young ? (
        // Says they are under 14: the crew starts at 14 (docs/tech/AGE.md rule 11). Said once, here.
        <VisibleCenter tabBar={false}>
          <Message icon="crew" title={t('social.crew.young')} body={t('social.crew.youngBody')} action={{ label: t('common.toFeed'), onPress: () => router.navigate('/') }} />
        </VisibleCenter>
      ) : (
        <>
          {open.asks?.length ? <CrewRequest asks={open.asks} /> : null}
          {crewNow.out && crewNow.upcoming ? <CrewTonight out={crewNow.out} upcoming={crewNow.upcoming} tonight={tonight} titled /> : null}
          {open.planned?.length ? <CrewPlanned people={open.planned} /> : null}
          {list.members.length === 0 ? (
            // Nobody yet. A crew is not set up, it comes about: first what it is good for and the one thing to do,
            // then the three ways someone gets in (owner, 2026-12-13: a tester looked for "create a crew").
            <>
              <StoryCard crew={['smiling', 'cheering']} align="start" title={t('social.crew.emptyTitle')} body={t('social.crew.empty')}>
                <View style={{ flexDirection: 'row' }}>
                  <Button icon="qr" label={t('social.crew.link')} onPress={() => router.push('/crew-link' as Href)} />
                </View>
              </StoryCard>
              <Block title={t('social.crew.ways')}>
              <Section tiles footer={t('social.crew.waysNote')}>
                <ListRow icon="link" title={t('social.crew.wayLink')} subtitle={t('social.crew.wayLinkHint')} />
                <ListRow icon="vote" title={t('social.crew.wayVote')} subtitle={t('social.crew.wayVoteHint')} />
                <ListRow icon="thanks" title={t('social.crew.wayAgain')} subtitle={t('social.crew.wayAgainHint')} />
              </Section>
              </Block>
            </>
          ) : (
            <>
            <Section tiles>
              <ListRow accessibilityRole="link" icon="qr" title={t('social.crew.link')} subtitle={t('social.crew.linkHint')} onPress={() => router.push('/crew-link' as Href)} />
            </Section>
            <Block title={t('social.crew.members')}>
            <Section>
              {members.map((m, i) => (
                // Taken out: the row fades, the ones below slide up.
                <Appear key={m._id}>
                  <StaggerIn index={i}>
                    <ListRow
                      leading={<AvatarStack names={[m.name]} />}
                      title={m.name}
                      badge={fresh?.has(m._id) ? { label: t('social.crew.freshMark'), tone: 'default' } : undefined}
                      trailing={
                        <Button
                          variant="plain"
                          tone="destructive"
                          label={t('common.remove')}
                          accessibilityLabel={t('social.crew.removeLabel', { name: m.name })}
                          onPress={() =>
                            confirm({
                              title: t('social.crew.removeTitle'),
                              body: t('social.crew.removeConfirm', { name: m.name }),
                              action: t('common.remove'),
                              cancel: t('common.cancel'),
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
            </Block>
            </>
          )}

          <Section tiles>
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
