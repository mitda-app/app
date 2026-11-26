import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { ListRow, Section } from '@/components/form';
import { Icon } from '@/components/icon';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { colors, radius, space, touchTarget } from '@/constants/theme';
import { i18n, t } from '@/i18n';

import { Block, Page, StubRow } from './page';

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

const number = (n: number) => n.toLocaleString(i18n.locale);

/** How redemption works, for whoever stands behind the bar. */
export function HowItWorks() {
  return (
    <View style={{ flexDirection: 'row', gap: space.md, padding: space.lg, borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: colors.surface }}>
      <Icon name="eye" color={colors.secondaryLabel} />
      <View style={{ flex: 1, gap: space.xxs }}>
        <ThemedText variant="headline">{t('manage.shell.redemptions.howTitle')}</ThemedText>
        <ThemedText variant="subhead" tone="secondaryLabel">
          {t('manage.shell.redemptions.how')}
        </ThemedText>
      </View>
    </View>
  );
}

/** Today's redemptions, newest first; the ones a guest is showing right now are marked. `limit` cuts the list on "Heute". */
export function RedemptionList({ rows, clock, limit }: { rows: Data['today']; clock: number; limit?: number }) {
  return (
    <Section>
      {rows.slice(0, limit).map((r) => (
        <StubRow
          key={r._id}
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
  if (tiles.length === 0) return <ThemedText tone="secondaryLabel">{t('manage.shell.redemptions.noNumbers')}</ThemedText>;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
      {tiles.map((tile) => (
        <View
          key={tile.key}
          accessible
          style={{ flexGrow: 1, flexBasis: '40%', gap: space.xxs, padding: space.lg, borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: colors.surface }}>
          <ThemedText variant="displaySmall" style={{ fontVariant: ['tabular-nums'] }}>
            {number(tile.value)}
          </ThemedText>
          <ThemedText variant="subhead" tone="secondaryLabel">
            {t(`manage.shell.redemptions.counts.${tile.key}`)}
          </ThemedText>
        </View>
      ))}
    </View>
  );
}

export function RedemptionsSkeleton() {
  return (
    <View style={{ gap: space.md }}>
      <Skeleton width="50%" height={28} />
      <Skeleton height={touchTarget * 3} />
    </View>
  );
}

/** /manage/[org]/redemptions: the numbers, everything redeemed today, and each deal's last 30 days. */
export function ManageRedemptions({ org }: { org: string }) {
  const { data, clock } = useRedemptions(org);
  const title = t('manage.shell.redemptions.title');
  if (!data) {
    return (
      <Page title={title}>
        <RedemptionsSkeleton />
        <RedemptionsSkeleton />
      </Page>
    );
  }
  return (
    <Page title={title}>
      <Block title={t('manage.shell.redemptions.numbers')} hint={data.truncated ? t('manage.shell.redemptions.truncated') : undefined}>
        <Counts counts={data.counts} />
      </Block>
      <Block title={t('manage.shell.redemptions.today')}>
        {data.today.length > 0 ? (
          <RedemptionList rows={data.today} clock={clock} />
        ) : (
          <ThemedText tone="secondaryLabel">{t('manage.shell.redemptions.emptyTitle')}</ThemedText>
        )}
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
                  <ThemedText variant="displayStub" style={{ fontVariant: ['tabular-nums'] }}>
                    {number(d.month)}
                  </ThemedText>
                }
              />
            ))}
          </Section>
        </Block>
      ) : null}
    </Page>
  );
}
