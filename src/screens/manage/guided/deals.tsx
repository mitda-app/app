// The deals half of Programm: every deal with its switch in the same row. Before 2026-12-29 this was a block of "Heute".
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { usePathname, useRouter, type Href } from 'expo-router';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { MIN } from '@convex/lib/time';
import { Button } from '@/components/button';
import { CampaignLogo } from '@/components/campaign';
import { DealMark } from '@/components/deal-box';
import { ListRow, reviewBadge, Section, SwitchRow } from '@/components/form';
import { Swap } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { Segmented } from '@/components/segmented';
import { useToast } from '@/components/toast';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { formatDate, formatTime, formatWeekdays } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { errorText } from '@/utils/manage-error';

import { offerPauseUntilMorning } from '../content/deal';
import { Hero, Page, PageSkeleton } from '../page';

export type Deal = FunctionReturnType<typeof api.manage.home>['deals'][number];
const p = (key: string) => t(`manage.guided.program.${key}`);

/** Programm's two halves. The pick is in the address, so a link can lead to the deals. */
export function ProgramTabs({ tab }: { tab: 'events' | 'deals' }) {
  const router = useRouter();
  return <Segmented options={(['events', 'deals'] as const).map((value) => ({ value, label: p(value) }))} value={tab} onChange={(next) => router.setParams({ tab: next })} />;
}

/** Running = guests get it tonight: not past its last date, not before its first, not behind another deal of the place. */
export const runs = (d: Deal) => d.status === 'active' && !d.review && !d.phase && !d.behind;

/** Where a deal stands in time, for its row: past its last date, not begun, paused until the morning, or behind another deal tonight. */
const dealNote = (d: Deal) =>
  d.phase === 'ended' && d.validToDate != null
    ? t('manage.shell.dealEndedOn', { date: formatDate(d.validToDate) })
    : d.phase === 'upcoming' && d.validFromDate != null
      ? t('manage.shell.dealFrom', { date: formatDate(d.validFromDate) })
      : d.status === 'paused' && d.resumeAt != null
        ? t('manage.shell.dealResumes', { time: formatTime(d.resumeAt) })
        : d.behind
          ? t('manage.shell.dealBehind', { title: d.behind })
          : undefined;

/** The switch of a deal: on and off at once, with "Pause bis morgen" and the way back. */
function useDealSwitch(org: string, now: number) {
  const toast = useToast();
  const setDealStatus = useMutation(api.manage.setDealStatus).withOptimisticUpdate((store, { dealId, status }) => {
    const cur = store.getQuery(api.manage.home, { organizerId: org, now });
    if (cur) store.setQuery(api.manage.home, { organizerId: org, now }, { ...cur, deals: cur.deals.map((d) => (d._id === dealId ? { ...d, status } : d)) });
  });
  // What to say once the confirm sheet (a route) is gone again, however it was closed.
  const afterSheet = useRef<{ open: boolean; run: () => void } | null>(null);
  const pathname = usePathname();
  useEffect(() => {
    const wait = afterSheet.current;
    if (!wait) return;
    if (pathname === '/confirm') wait.open = true;
    else if (wait.open) {
      afterSheet.current = null;
      wait.run();
    }
  }, [pathname]);

  return (d: Deal, on: boolean) => {
    // The iOS switch brings its own haptic.
    if (process.env.EXPO_OS !== 'ios') haptic.toggle(on);
    const fail = (e: unknown) => {
      // Convex has already rolled the optimistic switch back.
      haptic.error();
      toast.show(errorText(e));
    };
    // Only the plain pause switch can be taken back; a draft or a hidden deal goes to review instead.
    const plain = !d.review && d.status !== 'draft';
    setDealStatus({ organizerId: org, dealId: d._id, status: on ? 'active' : 'paused' }).then((r) => {
      const key = r.review === 'pending' ? 'dealSubmitted' : r.status === 'active' ? 'dealOn' : 'dealOff';
      const undo = () => void setDealStatus({ organizerId: org, dealId: d._id, status: on ? 'paused' : 'active' }).catch(fail);
      const said = () => toast.show(t(`manage.shell.${key}`, { title: d.title }), plain ? { undo } : undefined);
      if (on || !plain || r.status !== 'paused') return said();
      // Paused in one tap; the sheet then offers to have it come back by itself ("Pause bis morgen"). Whatever the
      // answer, the toast with its undo follows once the sheet is gone (under the sheet nobody would see it).
      let until = false;
      afterSheet.current = { open: false, run: () => until || said() };
      offerPauseUntilMorning(d.title, () => {
        until = true;
        void setDealStatus({ organizerId: org, dealId: d._id, status: 'paused', untilMorning: true }).then(
          (x) => (x.resumeAt ? toast.show(t('manage.shell.dealOffUntil', { title: d.title, time: formatTime(x.resumeAt) }), { undo }) : said()),
          fail,
        );
      });
    }, fail);
  };
}

export function ManageDeals({ org }: { org: string }) {
  const router = useRouter();
  // The same clock as "Heute", so both read one subscription.
  const now = queryClock(useNow(MIN), 15 * MIN);
  const home = useKept(useQuery(api.manage.home, { organizerId: org, now }), org);
  const offers = useKept(useQuery(api.campaigns.offers, { organizerId: org, now }), org);
  const toggle = useDealSwitch(org, now);
  const title = `${t('manage.content.program')}.`;
  const top = (
    <>
      <Hero title={title} />
      <ProgramTabs tab="deals" />
    </>
  );
  if (!home || !offers) {
    return (
      <Page title="">
        {top}
        <PageSkeleton />
      </Page>
    );
  }
  const { deals, places } = home;
  // A joined campaign's deal: how many of its rounds are gone and whether the goods are there.
  const rounds = new Map(offers.flatMap((o) => o.joined.map((x) => [x.dealId as string, { ...x, total: x.share }] as const)));
  const line = (d: Deal) => {
    const r = rounds.get(d._id);
    return [
      places.length > 1 ? d.placeName : null,
      dealNote(d) ?? formatWeekdays(d.validWeekdays),
      r ? t('campaign.join.given', { given: r.given, total: r.total }) : null,
      d.stock ? t(`campaign.join.${d.stock === 'out' ? 'stockOut' : d.stock === 'there' ? 'stockThere' : 'stockOpen'}`) : null,
    ]
      .filter(Boolean)
      .join(' · ');
  };
  const add = () => router.push(`/manage/${org}/deal/new` as Href);
  return (
    <Page title="">
      {top}
      {deals.length === 0 ? (
        <Message icon="cheering-blob" title={p('noDeals')} body={p('noDealsBody')} action={{ label: p('newDeal'), onPress: add, variant: 'filled' }} />
      ) : (
        <>
          <Section>
            {deals.map((d) => (
              <View key={d._id}>
                {/* Its line changes with the clock and the switch (paused until the morning, ended) and, for a brand's round, when the goods arrive: it cross-fades. */}
                <Swap id={`${dealNote(d) ?? ''}${d.stock ?? ''}`}>
                  <ListRow
                    // A brand's round wears the brand's logo, and its line counts the rounds given.
                    leading={d.brand ? <CampaignLogo look={d.brand} size="lg" /> : d.tiers[0] ? <DealMark minGroupSize={d.tiers[0].minGroupSize} /> : undefined}
                    title={d.title}
                    subtitle={line(d)}
                    badge={d.phase === 'ended' ? { label: t('manage.shell.dealEnded'), tone: 'muted' } : reviewBadge(d.review, d.status, runs(d), d.publishAt)}
                    onPress={() => router.push(`/manage/${org}/deal/${d._id}` as Href)}
                  />
                </Swap>
                {/* Waiting for review: nothing to switch until an admin has decided. Ended: it needs a new date first (the row leads there). A brand's round without its goods: the row leads to "Ware ist da". */}
                {d.review === 'pending' || d.phase === 'ended' || (d.stock && d.stock !== 'there') ? null : (
                  <SwitchRow label={t('manage.content.active')} accessibilityLabel={d.title} value={d.status === 'active'} onValueChange={(on) => toggle(d, on)} />
                )}
              </View>
            ))}
          </Section>
          {places.length > 0 ? <Button icon="add" label={p('newDeal')} onPress={add} /> : null}
        </>
      )}
    </Page>
  );
}
