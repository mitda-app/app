import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { ListRow, Section } from '@/components/form';
import { Icon } from '@/components/icon';
import { Message } from '@/components/screen-state';
import { StatTile, StatTiles } from '@/components/stat-tile';
import { ThemedText } from '@/components/themed-text';
import { colors, manageLayout, radius, space } from '@/constants/theme';
import { t } from '@/i18n';
import { formatDay } from '@/utils/format';

import { Block, PageSkeleton } from '../page';
import { AdminScreen, SECTIONS, useWide } from './panes';

type Overview = FunctionReturnType<typeof api.adminContent.overview>;

// A day with fewer published events than this reads as an empty feed.
const THIN = 3;

const OPEN: { key: keyof Overview['open']; path: string }[] = [
  { key: 'requests', path: '/manage/admin/queue' },
  { key: 'events', path: '/manage/admin/queue' },
  { key: 'deals', path: '/manage/admin/queue' },
  { key: 'series', path: '/manage/admin/queue' },
  { key: 'placeChanges', path: '/manage/admin/queue' },
  { key: 'awareness', path: '/manage/admin/queue' },
  { key: 'finds', path: '/manage/admin/finds' },
  { key: 'stalePlaces', path: '/manage/admin/content?filter=stale' },
];

/** One bar per day; the count sits on the bar, thin days carry a warning mark (never colour alone). */
function Coverage({ days }: { days: Overview['coverage'][number]['days'] }) {
  const max = Math.max(THIN, ...days.map((d) => d.count));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, padding: space.lg }}>
      {days.map((d) => {
        const thin = d.count < THIN;
        return (
          <View
            key={d.date}
            accessible
            accessibilityLabel={[formatDay(d.from), t('manage.admin.eventCount', { count: d.count }), thin && t('manage.admin.thin')].filter(Boolean).join(', ')}
            style={{ flex: 1, alignItems: 'center', gap: space.xs }}>
            {thin ? <Icon name="warning" size="inline" color={colors.destructive} /> : null}
            <ThemedText variant="caption" style={{ fontVariant: ['tabular-nums'] }}>
              {d.count}
            </ThemedText>
            <View
              style={{
                width: '100%',
                maxWidth: manageLayout.bar.width,
                height: Math.max(space.xs, (d.count / max) * manageLayout.bar.height),
                borderTopLeftRadius: radius.xs,
                borderTopRightRadius: radius.xs,
                backgroundColor: thin ? colors.destructive : colors.secondaryLabel,
              }}
            />
            <ThemedText variant="caption" tone="secondaryLabel">
              {formatDay(d.from)}
            </ThemedText>
          </View>
        );
      })}
    </View>
  );
}

/** /manage/admin: what needs an admin, how full the feed is this week, raw numbers, and the ways into every section. */
export function AdminOverview() {
  const router = useRouter();
  const wide = useWide();
  // Fixed per mount so the subscriptions aren't recreated every render.
  const [now] = useState(() => Date.now());
  const overview = useQuery(api.adminContent.overview, { now });
  const stats = useQuery(api.redemptions.adminStats, { now });
  const go = (path: string) => () => router.push(path as Href);
  const open = overview ? OPEN.filter((o) => overview.open[o.key] > 0) : [];

  return (
    <AdminScreen title={t('manage.admin.title')} section="overview" hero>
      {!overview ? (
        <PageSkeleton />
      ) : (
        <>
          {open.length === 0 ? (
            <Message icon="checked" title={t('manage.admin.emptyTitle')} body={t('manage.admin.empty')} />
          ) : (
            <Block title={t('manage.admin.needsYou')}>
              <StatTiles>
                {open.map((o) => (
                  <StatTile key={o.key} value={overview.open[o.key]} label={t(`manage.admin.open.${o.key}`)} onPress={go(o.path)} />
                ))}
              </StatTiles>
            </Block>
          )}

          {overview.coverage.map((city) => (
            <Block key={city.cityId} title={overview.coverage.length > 1 ? `${t('manage.admin.coverage')}: ${city.cityName}` : t('manage.admin.coverage')}>
              <Section footer={t('manage.admin.coverageHint', { count: THIN })}>
                <Coverage days={city.days} />
              </Section>
            </Block>
          ))}

          <Block title={t('manage.admin.numbers')}>
            <StatTiles>
              {(['users', 'organizers', 'places', 'publishedEvents', 'activeDeals', 'plans7d'] as const).map((key) => (
                <StatTile key={key} value={overview.numbers[key]} label={t(`manage.admin.number.${key}`)} />
              ))}
            </StatTiles>
          </Block>

          <Block title={t('manage.admin.redemptions')} hint={stats?.truncated ? t('manage.admin.truncated') : undefined}>
            {stats ? (
              <StatTiles>
                <StatTile value={stats.total.week} label={t('manage.admin.red.week')} />
                <StatTile value={stats.total.month} label={t('manage.admin.red.month')} />
                <StatTile value={stats.total.guestsMonth} label={t('manage.admin.red.guestsMonth')} />
              </StatTiles>
            ) : (
              <PageSkeleton />
            )}
            {stats && stats.organizers.length > 0 ? (
              <Section>
                {stats.organizers.slice(0, 5).map((o) => (
                  <ListRow
                    key={o.organizerId ?? 'none'}
                    title={o.name ?? t('manage.admin.noVenue')}
                    subtitle={t('manage.admin.red.line', { week: o.week, month: o.month })}
                    onPress={o.organizerId ? go(`/manage/admin/organizer/${o.organizerId}`) : undefined}
                  />
                ))}
              </Section>
            ) : null}
          </Block>
        </>
      )}

      {/* Wide screens have every section in the nav on the left. */}
      {wide ? null : (
        <Block title={t('manage.admin.sections')}>
          <Section>
            {SECTIONS.filter((s) => s.key !== 'overview').map((s) => (
              <ListRow key={s.key} icon={s.icon} title={t(`manage.admin.nav.${s.key}`)} onPress={go(s.path)} />
            ))}
          </Section>
        </Block>
      )}
    </AdminScreen>
  );
}
