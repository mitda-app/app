import { useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';

import { api } from '@convex/_generated/api';
import { ListRow, Section } from '@/components/form';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, control, radius, space } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { formatDayDate } from '@/utils/format';

import { Block } from '../page';
import { dollars } from './ai/kit';
import { StateBadge } from './list';
import { GROUPS, PAGES, type PageKey } from './pages';
import { AdminScreen, ThumbIcon } from './panes';
import { signalText, useSignals } from './signals';
import { useMisses } from './watch';

type Page = (typeof PAGES)[number];
const REST = GROUPS.filter((g) => g !== 'daily');

/**
 * /manage/admin/more: the phone's way to every page that is no tab (the desk has them in its sidebar). First the pages
 * where something broke or waits, then all of them in their groups, each with the one thing worth knowing at its end.
 */
export function AdminMore() {
  const router = useRouter();
  const { slug } = useCity();
  const now = useNow();
  const { signals, ai, jobs } = useSignals();
  const drops = useQuery(api.drop.adminList, { citySlug: slug });
  const links = useQuery(api.links.adminList, { citySlug: slug });
  const replies = useQuery(api.replies.list, {});
  const { misses } = useMisses();

  const next = drops?.filter((d) => d.status === 'scheduled' && d.publishAt > now).sort((a, b) => a.publishAt - b.publishAt)[0];
  const facts: Partial<Record<PageKey, string | number | undefined>> = {
    drop: next && formatDayDate(next.publishAt),
    links: links?.length,
    replies: replies?.length,
    misses: misses?.length,
    jobs: jobs?.length,
    ai: ai && (ai.on ? dollars(ai.today) : t('manage.ai.switchedOff')),
  };

  const row = (page: Page) => {
    const signal = signals[page.key];
    const fact = facts[page.key];
    return (
      <ListRow
        key={page.key}
        leading={<ThumbIcon icon={page.icon} light={signal?.kind} />}
        title={t(page.label)}
        trailing={
          signal ? (
            <StateBadge badge={{ label: signalText(signal), tone: signal.kind === 'act' ? 'alert' : 'wait' }} />
          ) : fact ? (
            <ThemedText variant="subhead" tone="secondaryLabel" style={{ fontVariant: ['tabular-nums'] }}>
              {fact}
            </ThemedText>
          ) : undefined
        }
        href={page.path as Href}
      />
    );
  };
  const rest = PAGES.filter((p) => p.group !== 'daily' || p.key === 'talk');
  const needs = rest.filter((p) => signals[p.key]).sort((a, b) => Number(signals[b.key]!.kind === 'act') - Number(signals[a.key]!.kind === 'act'));

  return (
    <AdminScreen title={t('manage.frame.nav.more')} section="more">
      {/* The search everywhere, as large as it is useful here: it finds every page by name too. */}
      <Touchable
        accessibilityRole="search"
        accessibilityLabel={t('manage.search.label')}
        onPress={() => router.push('/manage/admin/search' as Href)}
        style={{ minHeight: control.md, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, borderRadius: radius.full, backgroundColor: colors.fill }}>
        <Icon name="search" size="inline" color={colors.secondaryLabel} />
        <ThemedText tone="secondaryLabel">{t('manage.search.label')}</ThemedText>
      </Touchable>
      {needs.length > 0 ? (
        <Block title={t('manage.frame.more.needs')}>
          <Section>{needs.map(row)}</Section>
        </Block>
      ) : null}
      {REST.map((g) => (
        <Block key={g} title={t(`manage.frame.group.${g}`)}>
          <Section>{rest.filter((p) => p.group === g).map(row)}</Section>
        </Block>
      ))}
    </AdminScreen>
  );
}
