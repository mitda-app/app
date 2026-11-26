import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useEffect, useState } from 'react';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { ListRow, Section } from '@/components/form';
import { Pop } from '@/components/motion';
import { RollingNumber } from '@/components/rolling-number';
import { Message } from '@/components/screen-state';
import { StaggerIn } from '@/components/stagger-in';
import { stagger } from '@/constants/theme';
import { i18n, t } from '@/i18n';
import { haptic } from '@/utils/haptics';

import { Block, InfoCard, Page, PageSkeleton, StatTile, StatTiles, StubRow } from './page';

type Data = FunctionReturnType<typeof api.redemptions.forOrganizer>;

const LIVE_TICK = 15_000;

/**
 * Today's redemptions and the counts, live. Staff may read this. `clock` moves while a redemption is on a guest's
 * screen, so its "live" mark ends on time without the server sending anything.
 */
export function useRedemptions(org: string) {
  // Fixed per mount so the subscription isn't recreated every render.
  // shortcut: "today" and the 30-day window are those of the moment the screen opened; reopen after midnight.
  const [now] = useState(() => Date.now());
  const data = useQuery(api.redemptions.forOrganizer, { organizerId: org as Id<'organizers'>, now });
  const [clock, setClock] = useState(now);
  const anyLive = data?.today.some((r) => r.showUntil > clock) ?? false;
  useEffect(() => {
    if (!anyLive) return;
    const id = setInterval(() => setClock(Date.now()), LIVE_TICK);
    return () => clearInterval(id);
  }, [anyLive]);
  return { data, clock };
}

/** How redemption works, for whoever stands behind the bar. */
export function HowItWorks() {
  return <InfoCard icon="eye" title={t('manage.shell.redemptions.howTitle')} hint={t('manage.shell.redemptions.how')} />;
}

/**
 * Today's redemptions, newest first; the ones a guest is showing right now are marked. `limit` cuts the list on "Heute".
 * A redemption that comes in while the list is open pops (with a haptic): a guest is at the bar right now.
 */
export function RedemptionList({ rows, clock, limit }: { rows: Data['today']; clock: number; limit?: number }) {
  // What was there when the list opened arrives as a list; only what comes after is news.
  const [initial] = useState(() => new Set<string>(rows.map((r) => r._id)));
  const newest = rows[0]?._id;
  const arrived = newest !== undefined && !initial.has(newest);
  useEffect(() => {
    if (arrived) haptic.success();
  }, [arrived, newest]);
  return (
    <Section>
      {rows.slice(0, limit).map((r, i) => (
        <StaggerIn key={r._id} index={initial.has(r._id) ? i : stagger.max}>
          <Pop play={i === 0 && arrived}>
            <StubRow
              time={r.time}
              marked={r.showUntil > clock}
              title={r.perk}
              subtitle={[
                r.dealTitle ?? t('manage.shell.redemptions.deletedDeal'),
                t('manage.shell.redemptions.group', { count: r.groupSize }),
                r.alcoholFree ? t('manage.shell.redemptions.alcoholFree') : null,
              ]
                .filter(Boolean)
                .join(' · ')}
              badge={r.showUntil > clock ? { label: t('manage.shell.redemptions.live'), tone: 'default' } : undefined}
            />
          </Pop>
        </StaggerIn>
      ))}
    </Section>
  );
}

/** Today / 7 days / 30 days / average group. A number that is still zero is left out; with nothing at all, one friendly line. */
export function Counts({ counts }: { counts: Data['counts'] }) {
  const tiles = [
    { key: 'today', value: counts.today },
    { key: 'week', value: counts.week },
    { key: 'month', value: counts.month },
    { key: 'avg', value: counts.avgGroupSize ?? 0 },
  ].filter((tile) => tile.value > 0) as { key: 'today' | 'week' | 'month' | 'avg'; value: number }[];
  if (tiles.length === 0) return <Message icon="chart" title={t('manage.shell.redemptions.noNumbers')} />;
  return (
    <StatTiles>
      {tiles.map((tile) => (
        <StatTile key={tile.key} value={tile.value} label={t(`manage.shell.redemptions.counts.${tile.key}`)} />
      ))}
    </StatTiles>
  );
}

/** /manage/[org]/redemptions: the numbers, everything redeemed today, and each deal's last 30 days. */
export function ManageRedemptions({ org }: { org: string }) {
  const { data, clock } = useRedemptions(org);
  const title = t('manage.shell.redemptions.title');
  if (!data) {
    return (
      <Page title={title}>
        <PageSkeleton />
        <PageSkeleton />
      </Page>
    );
  }
  return (
    <Page title={title}>
      <Block title={t('manage.shell.redemptions.numbers')} hint={data.truncated ? t('manage.shell.redemptions.truncated') : undefined}>
        <Counts counts={data.counts} />
      </Block>
      <Block title={t('manage.shell.redemptions.today')}>
        {data.today.length > 0 ? <RedemptionList rows={data.today} clock={clock} /> : <Message icon="deal" title={t('manage.shell.redemptions.emptyTitle')} />}
        <HowItWorks />
      </Block>
      {data.deals.length > 0 ? (
        <Block title={t('manage.shell.redemptions.perDeal')}>
          <Section>
            {data.deals.map((d) => (
              <ListRow
                key={d.dealId}
                icon="deal"
                title={d.title ?? t('manage.shell.redemptions.deletedDeal')}
                subtitle={[d.placeName, t('manage.shell.redemptions.guests', { count: d.guestsMonth })].filter(Boolean).join(' · ')}
                trailing={
                  <RollingNumber value={d.month} variant="displayStub">
                    {d.month.toLocaleString(i18n.locale)}
                  </RollingNumber>
                }
              />
            ))}
          </Section>
        </Block>
      ) : null}
    </Page>
  );
}
