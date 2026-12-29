// "Heute unterwegs" and what the crew has planned (docs/tech/SOCIAL.md): Pläne's crew group and the top of /crew.
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { isOver, isTonight } from '@convex/lib/plan';
import { CITY_TZ } from '@convex/lib/time';
import type { Id } from '@convex/_generated/dataModel';
import { AvatarStack } from '@/components/avatar-stack';
import { Button } from '@/components/button';
import { Block } from '@/components/card';
import { ListRow, Section, SwitchRow } from '@/components/form';
import { Chip } from '@/components/chip';
import { Appear, Swap } from '@/components/motion';
import { useToast } from '@/components/toast';
import { avatar, space } from '@/constants/theme';
import { useKept } from '@/hooks/use-kept';
import { firstName, useMe } from '@/hooks/use-me';
import { shareHome, useSayHome } from '@/hooks/use-say-home';
import { t } from '@/i18n';
import { formatShort, formatTime } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { errorText } from '@/utils/manage-error';
import { people } from '@/utils/people';

type Out = NonNullable<FunctionReturnType<typeof api.crew.out>>;
type Upcoming = FunctionReturnType<typeof api.crew.upcoming>;
/** My event tonight (a fixed plan or a round): the switch sends it along, so the crew knows where. */
type Tonight = { _id: Id<'events'>; title: string; startsAt: number; placeName: string | null };

// The crew plans' stacks show up to three people; one box that wide, so the rows' titles line up.
const STACK = 3;
const stackWidth = avatar.size.sm * (1 + (STACK - 1) * (1 - avatar.overlap));

/** Of the things I am in on (fixed plans, rounds), my event tonight. A place that won a plan is no event. */
export function tonightOf(things: { kind: 'event' | 'place'; _id: string; title: string; startsAt: number; placeName: string | null; cancelled: boolean }[], now: number): Tonight | null {
  const x = things.find((x) => x.kind === 'event' && !x.cancelled && !isOver(x.startsAt, now) && isTonight(x.startsAt, now, CITY_TZ));
  return x ? { _id: x._id as Id<'events'>, title: x.title, startsAt: x.startsAt, placeName: x.placeName } : null;
}

/** The two queries of the block. `hour`: the clock by the hour, as the tab's other queries. */
export function useCrewTonight(hour: number, on: boolean) {
  // Kept: the next hour must not blink the rows away.
  const out = useKept(useQuery(api.crew.out, on ? { now: hour } : 'skip'), on);
  const upcoming = useKept(useQuery(api.crew.upcoming, on ? { now: hour } : 'skip'), on);
  return { out, upcoming };
}

/**
 * My "Ich bin heute unterwegs" switch, the crew members out tonight (each with "Bin dabei"), then the crew's fixed
 * plans of the next week. Late in the night, when I'm out or with someone, the switch makes way for "Bin daheim";
 * once said, a row offers the same news for WhatsApp, and crew I was with show as home. Everything optimistic: the server's answer only confirms it. `max`: how many crew plans
 * (Pläne shows a few, /crew all). `titled`: each part under its own group header (/crew; Pläne has one for all).
 */
export function CrewTonight({ out, upcoming, tonight, max, titled }: { out: Out; upcoming: Upcoming; tonight?: Tonight | null; max?: number; titled?: boolean }) {
  const router = useRouter();
  const toast = useToast();
  // A switch or a row button has no form to carry a status line: the reason shows as a toast (COMPONENTS.md "Feedback").
  const fail = (e: unknown) => {
    haptic.error();
    toast.show(errorText(e));
  };
  // Every cached `out` (each with its own `now`), so the args always match the screen's subscription.
  const setOut = useMutation(api.crew.setOut).withOptimisticUpdate((store, { on }) => {
    for (const { args, value: shown } of store.getAllQueries(api.crew.out)) {
      if (shown) store.setQuery(api.crew.out, args, { ...shown, mine: on ? { event: shown.mine?.event ?? tonight ?? null, joined: shown.mine?.joined ?? [] } : null });
    }
  });
  const sayHome = useSayHome();
  const myName = firstName(useMe()?.name);
  const join = useMutation(api.crew.joinOut).withOptimisticUpdate((store, { userId, on }) => {
    for (const { args, value: shown } of store.getAllQueries(api.crew.out)) {
      if (shown) store.setQuery(api.crew.out, args, { ...shown, others: shown.others.map((o) => (o.userId === userId ? { ...o, iJoined: on } : o)) });
    }
  });

  const joined = (names: string[]) => (names.length ? t('social.crew.joinedOut', { who: people(names), count: names.length }) : null);
  const mine = out.mine;
  const where = mine?.event ? (mine.event.placeName ?? mine.event.title) : null;
  const hint = mine ? [where ? t('social.crew.outToldAt', { where }) : t('social.crew.outTold'), joined(mine.joined)].filter(Boolean).join(' · ') : t('social.crew.outHint');
  const plans = max ? upcoming.slice(0, max) : upcoming;
  // "Bin daheim" (convex/home.ts): instead of the switch once the night winds down and I'm out or with someone.
  const home = out.home;
  const homeRow = home !== null || (out.homeLeads && (!!mine || out.with.length > 0));
  const told = out.with.length ? t('social.home.youHomeTold', { time: home ? formatTime(home) : '', who: people(out.with), count: out.with.length }) : home ? formatTime(home) : undefined;

  // /crew: each group under its block title.
  const block = (title: string, node: ReactNode) => (titled ? <Block title={title}>{node}</Block> : node);
  return (
    <View style={{ gap: titled ? space.xl : space.sm }}>
      {block(
        t('social.crew.tonightTitle'),
        <Section tiles>
          {/* The other one's yes can come any time: Pläne says who is new, once, and where to take someone out. /crew marks them itself. */}
          {!titled && out.fresh?.length ? (
            <ListRow
              key="fresh"
              accessibilityRole="link"
              icon="crew"
              title={t('social.crew.fresh', { who: people(out.fresh), count: out.fresh.length })}
              subtitle={t('social.crew.freshHint')}
              onPress={() => router.push('/crew' as Href)}
            />
          ) : null}
          {homeRow ? (
            // Its title and line cross-fade from "unterwegs" to "daheim"; once said, the button turns into the same news for WhatsApp.
            <ListRow
              key="home"
              leading={<AvatarStack names={[myName || t('social.rounds.me')]} />}
              title={t(home ? 'social.home.youHome' : 'social.home.youOut')}
              subtitle={home ? told : out.with.length ? t('social.home.youOutWith', { who: people(out.with) }) : hint}
              below={
                <Swap id={home ? 'told' : 'say'}>
                  {home ? (
                    <Button variant="tonal" icon="share" label={t('social.home.whatsapp')} onPress={() => void shareHome()} />
                  ) : (
                    <Button
                      variant="tonal"
                      icon="home"
                      label={t('social.home.say')}
                      onPress={() => {
                        haptic.success();
                        sayHome().catch(fail);
                      }}
                    />
                  )}
                </Swap>
              }
            />
          ) : (
            // The native switch owns its haptic.
            <SwitchRow key="out" label={t('social.crew.out')} hint={hint} value={!!mine} onValueChange={(on) => setOut({ on, eventId: on ? tonight?._id : undefined }).catch(fail)} />
          )}
          {out.others.map((o) => {
            const line = o.event ? [o.event.title, o.event.placeName].filter(Boolean).join(' · ') : null;
            // Home: only the people who were with them see the row, so there is nothing left to join.
            if (o.home !== null) {
              return <ListRow key={o.userId} leading={<AvatarStack names={[o.name]} />} title={t('social.home.isHome', { name: o.name })} subtitle={formatTime(o.home)} />;
            }
            return (
              <ListRow
                key={o.userId}
                accessibilityRole={o.event ? 'link' : undefined}
                leading={<AvatarStack names={[o.name]} />}
                title={t('social.crew.isOut', { name: o.name })}
                subtitle={[line, joined(o.joined)].filter(Boolean).join(' · ') || undefined}
                onPress={o.event ? () => router.push(`/e/${o.event!._id}` as Href) : undefined}
                // A toggle, so a chip: picked is ink, and it owns its haptic.
                below={<Chip label={t('social.crew.join')} selected={o.iJoined} onPress={() => join({ userId: o.userId, on: !o.iJoined }).catch(fail)} />}
              />
            );
          })}
        </Section>,
      )}
      {plans.length > 0 ? (
        // Comes later than the switch or goes with the last plan: it fades, and what is below slides.
        <Appear>
          {block(
            t('social.crew.plansTitle'),
            <Section>
              {plans.map((p) => (
                <ListRow
                  key={p.eventId}
                  accessibilityRole="link"
                  leading={
                    <View style={{ width: stackWidth }}>
                      <AvatarStack names={p.names} size="sm" max={STACK} />
                    </View>
                  }
                  meta={[formatShort(p.startsAt), p.placeName].filter(Boolean).join(' · ')}
                  title={p.title}
                  subtitle={t('social.crew.going', { who: people(p.names), count: p.names.length })}
                  onPress={() => router.push(`/e/${p.eventId}` as Href)}
                />
              ))}
            </Section>,
          )}
        </Appear>
      ) : null}
    </View>
  );
}
