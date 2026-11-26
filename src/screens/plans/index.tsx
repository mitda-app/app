import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import { api } from '@convex/_generated/api';
import { isOver, isTonight, leading, nextUp, planState } from '@convex/lib/plan';
import { rank } from '@convex/lib/rank';
import { wallClock } from '@convex/lib/time';
import { AvatarStack } from '@/components/avatar-stack';
import { Button } from '@/components/button';
import { cardSurface, SectionHeader } from '@/components/card';
import { ListRow, Section } from '@/components/form';
import { Appear } from '@/components/motion';
import { pageContent } from '@/components/page';
import { Rail } from '@/components/rail';
import { Message } from '@/components/screen-state';
import { TitledScreen } from '@/components/screen-title';
import { Skeleton } from '@/components/skeleton';
import { StaggerIn } from '@/components/stagger-in';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { colors, control, planCard, space, type } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useMe } from '@/hooks/use-me';
import { useSharePlan } from '@/hooks/use-share-plan';
import { useTabFocused } from '@/hooks/use-tab-focused';
import { t } from '@/i18n';
import { people } from '@/screens/crew';
import { confirm } from '@/utils/confirm';
import { formatDay, formatShort } from '@/utils/format';
import { rememberedPlans } from '@/utils/guest';
import { haptic } from '@/utils/haptics';
import { PLAN_MIN, usePlanTray } from '@/utils/plan-tray';

import { useKept } from '@/hooks/use-kept';
import { NextCard, RailPoster, TZ, VoteCard, type Fixed, type Plan, type PosterItem } from './cards';
import { landedOf, rememberOpen } from './fixed';

const HOUR = 3_600_000;
// A two-line row, for the skeleton.
const ROW = control.lg + space.lg;
// The tab is not a history: the newest few codes are enough to reopen tonight's.
const CODES_SHOWN = 5;
const SAVED_SHOWN = 8;
const STARTER_SHOWN = 3;

const eventHref = (id: string) => ({ pathname: '/e/[id]', params: { id } }) as const;
const voteHref = (token: string) => ({ pathname: '/v/[token]', params: { token } }) as const;
const when = (startsAt: number, placeName: string | null) => [formatShort(startsAt), placeName].filter(Boolean).join(' · ');

/** Same shape as the content (title, hero card, a group of rows), so loading → content doesn't jump. */
function PlansSkeleton() {
  return (
    <>
      <View style={{ gap: space.sm }}>
        <Skeleton width="40%" height={type.headline.lineHeight} />
        <View style={cardSurface}>
          <View style={{ aspectRatio: planCard.hero, backgroundColor: colors.fill }} />
          <View style={{ padding: space.lg, gap: space.sm }}>
            <Skeleton width="45%" height={type.subhead.lineHeight} />
            <Skeleton width="70%" height={type.title.lineHeight} />
          </View>
        </View>
      </View>
      <View style={{ gap: space.sm }}>
        <Skeleton width="30%" height={type.headline.lineHeight} />
        <Skeleton height={ROW * 2} />
      </View>
    </>
  );
}

/**
 * "Pläne" tab: what you are in on, ordered by state (docs/tech/SOCIAL.md). A plan has a life: collected (the tray) →
 * voting → fixed → tonight → over, and each thing shows where it stands: the next fixed thing as the hero, what needs
 * an answer, the running votes, what you saved, your deal codes, then crew, followed places and what is over.
 * Groups without content are hidden. With nothing planned the tab is a starter: tonight's picks and "Überrasch mich".
 * Votes work without an account (tokens kept on the device); everything else needs one and is simply absent for guests.
 */
export function PlansScreen() {
  const router = useRouter();
  const toast = useToast();
  const { isAuthenticated, isLoading } = useConvexAuth();
  const focused = useTabFocused();
  const tray = usePlanTray();
  const draft = useSharePlan();
  const me = useMe();
  const { age } = useAge();

  // Tabs stay mounted: on focus re-read the device's plans (one may have been made in the feed) and the clock.
  const [tokens, setTokens] = useState(rememberedPlans);
  const [now, setNow] = useState(Date.now);
  useFocusEffect(
    useCallback(() => {
      const next = rememberedPlans();
      setTokens((prev) => (prev.join() === next.join() ? prev : next));
      setNow(Date.now());
    }, []),
  );
  // "in 3 Std" counts down while the tab is on screen.
  useEffect(() => {
    if (!focused) return;
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, [focused]);
  // Queries take the hour, not the minute: they stay cached and don't resubscribe with every tick.
  const hour = Math.floor(now / HOUR) * HOUR;

  const account = isAuthenticated ? {} : 'skip';
  const plans = useQuery(api.plans.mine, { tokens });
  const rounds = useKept(useQuery(api.rounds.mine, isAuthenticated ? { now: hour } : 'skip'), isAuthenticated);
  const lists = useQuery(api.lists.mine, account);
  const codes = useQuery(api.redemptions.mine, account);
  const crew = useQuery(api.crew.list, account);
  const follows = useQuery(api.follows.mine, account);
  const lock = useMutation(api.plans.lock);
  const [pastOpen, setPastOpen] = useState(false);

  const ready = plans !== undefined && !isLoading && (!isAuthenticated || (rounds !== undefined && lists !== undefined && codes !== undefined && crew !== undefined && follows !== undefined));

  // Every plan in its state, and every round by what it asks of me.
  const byState = (state: ReturnType<typeof planState>) => (plans ?? []).filter((p) => planState(p, now) === state);
  const voting = byState('voting');
  const past = byState('over');
  const fixed: Fixed[] = [
    ...byState('fixed').flatMap((p) => {
      const w = p.options.find((o) => o._id === p.winnerId);
      return w ? [{ ...w, key: p.token, eventId: w._id, names: w.voters, people: w.votes, deal: p.deal }] : [];
    }),
    ...(rounds ?? []).flatMap((r) => (r.my === 'pending' ? [] : [{ ...r, key: r._id, deal: null, my: r.my }])),
  ].sort((a, b) => a.startsAt - b.startsAt);
  const next = nextUp(fixed, now);
  const later = fixed.filter((x) => x !== next);
  const asking = (rounds ?? []).filter((r) => r.requests > 0);
  const waiting = (rounds ?? []).filter((r) => r.my === 'pending');
  const savedCount = (lists ?? []).reduce((n, l) => n + l.count, 0);
  const saved: PosterItem[] = [...new Map((lists ?? []).flatMap((l) => l.preview).map((x) => [x._id, x])).values()]
    .filter((x) => x.startsAt == null || !isOver(x.startsAt, now))
    .slice(0, SAVED_SHOWN);
  const names = crew?.members.map((m) => m.name) ?? [];

  // Nothing planned, collected or saved: the tab offers a start instead (PRODUCT: useful to one person alone).
  const starter = ready && fixed.length + asking.length + waiting.length + voting.length + tray.length + savedCount === 0;
  const tonight = useQuery(api.feed.list, starter ? { citySlug: 'chemnitz', range: 'tonight', now: hour } : 'skip');
  // The feed's own ranking (docs/tech/RANKING.md): what fits this viewer best; outside their age (score 0) never.
  const interests = me && !me.allInterests && me.interests?.length ? me.interests : undefined;
  const picks: PosterItem[] = (tonight ?? [])
    .map((e) => ({ e, score: rank({ ...e, deal: !!e.deal }, { age, interests }).score }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, STARTER_SHOWN)
    .map(({ e }) => ({ ...e, kind: 'event', placeName: e.place?.name ?? null }));

  // The vote result lands: a plan seen open is fixed now. Once per plan, and only while the tab is on screen,
  // so the haptic always has its visual: the card arriving under "Als Nächstes" (with a pop when it is the hero).
  const openTokens = voting.map((p) => p.token).join();
  const fixedTokens = byState('fixed').map((p) => p.token).join();
  const landed = useMemo(() => (ready && focused && fixedTokens ? landedOf(fixedTokens.split(',')) : []), [ready, focused, fixedTokens]);
  useEffect(() => {
    if (landed.length > 0) haptic.success();
  }, [landed]);
  useEffect(() => {
    if (ready && focused) rememberOpen(openTokens ? openTokens.split(',') : []);
  }, [ready, focused, openTokens]);

  const fix = (plan: Plan) =>
    confirm({
      title: t('plans.fix'),
      body: t('plans.fixConfirm', { title: leading(plan.options)?.title }),
      action: t('plans.fix'),
      destructive: false,
      // A row action without a form: a refusal shows as a toast (COMPONENTS.md "Feedback"). Success is the card moving up.
      onConfirm: () =>
        lock({ token: plan.token }).catch(() => {
          haptic.error();
          toast.show(t('plans.fixError'));
        }),
    });

  // The pinned title names the state.
  const title = !ready
    ? t('plans.title')
    : next
      ? isTonight(next.startsAt, now, TZ)
        ? // An evening starts at 17:00 (and runs past midnight).
          t(wallClock(next.startsAt, TZ).h >= 17 || wallClock(next.startsAt, TZ).h < 6 ? 'plans.hero.tonight' : 'plans.hero.today')
        : t('plans.hero.day', { day: formatDay(next.startsAt) })
      : voting.length > 0
        ? t('plans.hero.voting')
        : tray.length > 0
          ? t('plans.hero.draft')
          : t('plans.hero.none');

  const fixedRow = (x: Fixed) => (
    <ListRow
      key={x.key}
      accessibilityRole="link"
      meta={when(x.startsAt, x.placeName)}
      title={x.title}
      badge={
        x.cancelled
          ? { label: t('event.cancelled'), tone: 'muted' }
          : x.my
            ? { label: t(x.my === 'host' ? 'social.rounds.yours' : 'social.rounds.inBadge'), tone: 'muted' }
            : undefined
      }
      onPress={() => router.push(eventHref(x.eventId))}
    />
  );

  // The groups in the order of a plan's life. Each is only there when it has something to show.
  const groups: { key: string; node: ReactNode }[] = [];
  const group = (key: string, show: boolean, node: () => ReactNode) => show && groups.push({ key, node: node() });

  group('next', fixed.length > 0, () => (
    <View style={{ gap: space.sm }}>
      <SectionHeader title={t('plans.next')} />
      {next ? (
        // Keyed: when another thing becomes the next one, the cards cross-fade.
        <Appear key={next.key}>
          <NextCard item={next} now={now} celebrate={landed.includes(next.key)} />
        </Appear>
      ) : null}
      {later.length > 0 ? (
        <Appear>
          <Section>{later.map(fixedRow)}</Section>
        </Appear>
      ) : null}
    </View>
  ));

  group('needs', asking.length + tray.length > 0, () => (
    <View style={{ gap: space.sm }}>
      <SectionHeader title={t('plans.needs')} />
      <StatusLine text={draft.error ? t('plan.error') : undefined} error />
      <Section>
        {asking.map((r) => (
          <ListRow
            key={r._id}
            accessibilityRole="link"
            meta={when(r.startsAt, r.placeName)}
            title={r.title}
            // The one filled badge of the tab: someone is waiting for your answer.
            badge={{ label: t('social.rounds.requests', { count: r.requests }), tone: 'default' }}
            onPress={() => router.push(eventHref(r.eventId))}
          />
        ))}
        {tray.length >= PLAN_MIN ? (
          <ListRow
            icon="addToPlan"
            title={t('plans.draft', { count: tray.length })}
            subtitle={t('plans.draftReady')}
            trailing={<Button label={t('plan.ask')} busy={draft.busy} onPress={draft.share} />}
          />
        ) : tray.length > 0 ? (
          <ListRow icon="addToPlan" title={t('plans.draft', { count: tray.length })} subtitle={t('plans.draftMore')} onPress={() => router.navigate('/')} />
        ) : null}
      </Section>
    </View>
  ));

  group('running', voting.length + waiting.length > 0, () => (
    <View style={{ gap: space.sm }}>
      <SectionHeader title={t('plans.running')} />
      {voting.map((plan) => (
        <Appear key={plan.token}>
          <VoteCard plan={plan} onFix={plan.mine && plan.voters > 0 ? () => fix(plan) : undefined} />
        </Appear>
      ))}
      {waiting.length > 0 ? (
        <Appear>
          <Section>
            {waiting.map((r) => (
              <ListRow
                key={r._id}
                accessibilityRole="link"
                meta={when(r.startsAt, r.placeName)}
                title={r.title}
                badge={{ label: t(r.cancelled ? 'event.cancelled' : 'social.rounds.pending'), tone: 'muted' }}
                onPress={() => router.push(eventHref(r.eventId))}
              />
            ))}
          </Section>
        </Appear>
      ) : null}
    </View>
  ));

  group('saved', savedCount > 0, () => (
    <View style={{ gap: space.sm }}>
      {saved.length > 0 ? (
        <>
          <SectionHeader title={t('plans.saved')} accessory={<Button variant="plain" label={t('plans.savedAll')} accessibilityLabel={t('social.lists.mine')} onPress={() => router.push('/saved' as Href)} />} />
          <Rail>
            {saved.map((item) => (
              <RailPoster key={item._id} item={item} />
            ))}
          </Rail>
        </>
      ) : (
        // Saved things, but none to picture (all over or taken down): still one tap to the lists.
        <Section title={t('plans.saved')}>
          <ListRow icon="saved" accessibilityRole="link" title={t('plans.savedCount', { count: savedCount })} onPress={() => router.push('/saved' as Href)} />
        </Section>
      )}
    </View>
  ));

  group('starter', starter, () => (
    <View style={{ gap: space.lg }}>
      <Message icon="hand" title={t('plans.emptyTitle')} body={t('plans.empty')} />
      {picks.length > 0 ? (
        <Appear style={{ gap: space.sm }}>
          <SectionHeader title={t('plans.tonight')} />
          <Rail>
            {picks.map((item) => (
              <RailPoster key={item._id} item={item} />
            ))}
          </Rail>
        </Appear>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm }}>
        <Button variant="tonal" icon="shuffle" label={t('feed.surprise')} onPress={() => router.push('/surprise' as Href)} />
        <Button variant="plain" label={t('plans.toFeed')} onPress={() => router.navigate('/')} />
      </View>
    </View>
  ));

  // Each row reopens its screen: live while it counts down, a receipt after.
  group('codes', !!codes?.length, () => (
    <Section title={t('redeem.mine')}>
      {codes!.slice(0, CODES_SHOWN).map((r) => (
        <ListRow
          key={r._id}
          icon="deal"
          accessibilityRole="link"
          title={r.perk}
          subtitle={[r.placeName, formatShort(r.time)].filter(Boolean).join(' · ')}
          onPress={() => router.push(`/redeem/${r._id}` as Href)}
        />
      ))}
    </Section>
  ));

  // Quiet doors at the bottom. Signed in only: the crew and following need an account.
  group('people', !!crew && !!follows, () => (
    <Section>
      <ListRow
        accessibilityRole="link"
        icon="crew"
        leading={names.length > 0 ? <AvatarStack names={names} /> : undefined}
        title={t('social.crew.strip')}
        subtitle={names.length > 0 ? people(names) : t('plans.crewHint')}
        onPress={() => router.push('/crew' as Href)}
      />
      <ListRow
        accessibilityRole="link"
        icon="following"
        title={t('social.crew.following')}
        subtitle={follows!.length > 0 ? people(follows!.map((p) => p.name)) : t('plans.followingHint')}
        onPress={() => router.push('/following' as Href)}
      />
    </Section>
  ));

  group('past', past.length > 0, () => (
    <View style={{ gap: space.sm, alignItems: 'flex-start' }}>
      <Button
        variant="plain"
        tone="secondaryLabel"
        icon={pastOpen ? 'chevronDown' : 'history'}
        label={t('plans.past', { count: past.length })}
        accessibilityState={{ expanded: pastOpen }}
        onPress={() => setPastOpen(!pastOpen)}
      />
      {pastOpen ? (
        <Appear style={{ alignSelf: 'stretch' }}>
          <Section>
            {past.map((plan) => {
              const top = plan.options.find((o) => o._id === plan.winnerId) ?? leading(plan.options);
              return (
                <ListRow
                  key={plan.token}
                  accessibilityRole="link"
                  meta={top ? when(top.startsAt, top.placeName) : undefined}
                  title={top?.title ?? t('plans.closed')}
                  badge={top ? { label: t('plans.closed'), tone: 'muted' } : undefined}
                  onPress={() => router.push(voteHref(plan.token))}
                />
              );
            })}
          </Section>
        </Appear>
      ) : null}
    </View>
  ));

  return (
    <TitledScreen title={title}>
      {(inset) => (
        <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ ...pageContent, paddingTop: inset.scrollTop }}>
          {!ready ? (
            <PlansSkeleton />
          ) : (
            // Arrive: the groups come in one after the other when the tab is opened. Live updates: a group that comes or
            // goes fades, and the ones below slide to their place (`Appear`).
            groups.map(({ key, node }, i) => (
              <Appear key={key}>
                <StaggerIn index={i} play={focused}>
                  {node}
                </StaggerIn>
              </Appear>
            ))
          )}

          {ready && plans.length > 0 && !isAuthenticated ? (
            <ThemedText variant="caption" tone="secondaryLabel">
              {t('plans.signInHint')}
            </ThemedText>
          ) : null}
        </ScrollView>
      )}
    </TitledScreen>
  );
}
