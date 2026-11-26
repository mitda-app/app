import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { ListRow, Section } from '@/components/form';
import { Icon } from '@/components/icon';
import { Message } from '@/components/screen-state';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, radius, space, touchTarget } from '@/constants/theme';
import { t } from '@/i18n';
import { formatDay } from '@/utils/format';

import { AdminScreen, SECTIONS, useWide } from './panes';

type Overview = FunctionReturnType<typeof api.adminContent.overview>;

// A day with fewer published events than this reads as an empty feed.
const THIN = 3;
const BAR_HEIGHT = 96;
const BAR_WIDTH = 36;

const OPEN: { key: keyof Overview['open']; path: string }[] = [
  { key: 'requests', path: '/manage/admin/queue' },
  { key: 'events', path: '/manage/admin/queue' },
  { key: 'deals', path: '/manage/admin/queue' },
  { key: 'series', path: '/manage/admin/queue' },
  { key: 'placeChanges', path: '/manage/admin/queue' },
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
                maxWidth: BAR_WIDTH,
                height: Math.max(space.xs, (d.count / max) * BAR_HEIGHT),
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

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <View style={{ flexGrow: 1, flexBasis: '30%', minWidth: 96, gap: space.xxs }}>
      <ThemedText variant="title" style={{ fontVariant: ['tabular-nums'] }}>
        {value}
      </ThemedText>
      <ThemedText variant="caption" tone="secondaryLabel">
        {label}
      </ThemedText>
    </View>
  );
}

const statGrid = { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg, padding: space.lg } as const;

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
    <AdminScreen title={t('manage.admin.title')} section="overview">
      {!overview ? (
        <View style={{ gap: space.xl }}>
          <View style={{ flexDirection: 'row', gap: space.md }}>
            <Skeleton width="48%" height={touchTarget * 2} />
            <Skeleton width="48%" height={touchTarget * 2} />
          </View>
          <Skeleton height={BAR_HEIGHT + touchTarget * 2} />
          <Skeleton height={touchTarget * 3} />
        </View>
      ) : (
        <>
          {open.length === 0 ? (
            <Message icon="checked" title={t('manage.admin.emptyTitle')} body={t('manage.admin.empty')} />
          ) : (
            <View style={{ gap: space.sm }}>
              <ThemedText variant="headline" accessibilityRole="header" style={{ paddingHorizontal: space.xs }}>
                {t('manage.admin.needsYou')}
              </ThemedText>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
                {open.map((o) => (
                  <Touchable
                    key={o.key}
                    accessibilityRole="link"
                    onPress={go(o.path)}
                    style={{
                      flexGrow: 1,
                      flexBasis: '45%',
                      minHeight: touchTarget,
                      padding: space.lg,
                      gap: space.xs,
                      borderRadius: radius.xl,
                      borderCurve: 'continuous',
                      backgroundColor: colors.surface,
                    }}>
                    <ThemedText variant="displaySmall" style={{ fontVariant: ['tabular-nums'] }}>
                      {String(overview.open[o.key])}
                    </ThemedText>
                    <ThemedText variant="subhead" tone="secondaryLabel">
                      {t(`manage.admin.open.${o.key}`)}
                    </ThemedText>
                  </Touchable>
                ))}
              </View>
            </View>
          )}

          {overview.coverage.map((city) => (
            <Section
              key={city.cityId}
              title={overview.coverage.length > 1 ? `${t('manage.admin.coverage')}: ${city.cityName}` : t('manage.admin.coverage')}
              footer={t('manage.admin.coverageHint', { count: THIN })}>
              <Coverage days={city.days} />
            </Section>
          ))}

          <Section title={t('manage.admin.numbers')}>
            <View style={statGrid}>
              {(['users', 'organizers', 'places', 'publishedEvents', 'activeDeals', 'plans7d'] as const).map((key) => (
                <Stat key={key} label={t(`manage.admin.number.${key}`)} value={overview.numbers[key]} />
              ))}
            </View>
          </Section>

          <Section title={t('manage.admin.redemptions')} footer={stats?.truncated ? t('manage.admin.truncated') : undefined}>
            {stats ? (
              <View style={statGrid}>
                <Stat label={t('manage.admin.red.week')} value={stats.total.week} />
                <Stat label={t('manage.admin.red.month')} value={stats.total.month} />
                <Stat label={t('manage.admin.red.guestsMonth')} value={stats.total.guestsMonth} />
              </View>
            ) : (
              <View style={{ padding: space.lg }}>
                <Skeleton height={touchTarget} />
              </View>
            )}
            {(stats?.organizers ?? []).slice(0, 5).map((o) => (
              <ListRow
                key={o.organizerId ?? 'none'}
                title={o.name ?? t('manage.admin.noVenue')}
                subtitle={t('manage.admin.red.line', { week: o.week, month: o.month })}
                onPress={o.organizerId ? go(`/manage/admin/organizer/${o.organizerId}`) : undefined}
              />
            ))}
          </Section>
        </>
      )}

      {/* Wide screens have the section nav on the left. */}
      {wide ? null : (
        <Section title={t('manage.admin.sections')}>
          {SECTIONS.filter((s) => s.key !== 'overview').map((s) => (
            <ListRow key={s.key} icon={s.icon} title={t(`manage.admin.nav.${s.key}`)} onPress={go(s.path)} />
          ))}
        </Section>
      )}
    </AdminScreen>
  );
}
