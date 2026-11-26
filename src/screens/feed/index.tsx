import { useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, ScrollView, View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { MenuPill } from '@/components/menu-pill';
import { Message } from '@/components/screen-state';
import { ScreenTitle, useTitleInset } from '@/components/screen-title';
import { StaggerIn } from '@/components/stagger-in';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, space, tabBarInset } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { firstName, useMe } from '@/hooks/use-me';
import { useTabFocused } from '@/hooks/use-tab-focused';
import { t } from '@/i18n';
import { DropTeaser } from '@/screens/drop';
import { ageCardDismissed, dismissAgeCard } from '@/utils/guest';
import { usePlanTray } from '@/utils/plan-tray';

import { AgeCard } from './age-card';
import { EventCard, EventCardSkeleton, PlaceCard, type FeedItem, type FeedPlace } from './event-card';
import { CATEGORIES, FLAGS, KINDS, WHEN_SECTIONS, pickRange, useWhen, type Flag, type KindFilter, type Range } from './filters';
import { PlanBar } from './plan-bar';

type Row = { key: string; event: FeedItem } | { key: string; place: FeedPlace } | { key: 'places-title'; noEvents: boolean } | { key: 'age-card' };

// The age card comes after the first cards, never on top.
const AGE_CARD_AFTER = 3;

const WHAT_SECTIONS = [
  { title: t('filter.kind'), options: KINDS.map((k) => ({ value: k, label: t(`filter.${k}`) })) },
  { title: t('filter.category'), options: CATEGORIES.map((c) => ({ value: c, label: t(`category.${c}`) })) },
];
const EXTRA_SECTIONS = [{ options: FLAGS.map((f) => ({ value: f, label: t(`filter.${f}`) })) }];

/**
 * Discover. The title names the time, three menus hold every filter (Wann / Was / Extras),
 * then events by start time and below them the places that fit the same filters.
 */
export function Feed() {
  const { range, now } = useWhen();
  const [kind, setKind] = useState<KindFilter>('all');
  const [category, setCategory] = useState<string>();
  const [flags, setFlags] = useState<Partial<Record<Flag, boolean>>>({});
  const paddingTop = useTitleInset();
  const planOpen = usePlanTray().length > 0;
  const me = useMe();
  const router = useRouter();
  const name = firstName(me?.name);
  const { age } = useAge();
  const [ageCardGone, setAgeCardGone] = useState(ageCardDismissed);
  // Not while the account is still loading: its answer may be on the way.
  const askAge = me !== undefined && age === undefined && !ageCardGone;

  const filters = { citySlug: 'chemnitz', category, ...flags };
  const events = useQuery(api.feed.list, kind === 'places' ? 'skip' : { ...filters, range, now });
  const places = useQuery(api.feed.places, kind === 'events' ? 'skip' : { ...filters, now });
  // Rain tonight: the places (indoor first) become the "Regenplan".
  const weather = useQuery(api.weather.tonight, { citySlug: 'chemnitz', now });
  const loading = (kind !== 'places' && events === undefined) || (kind !== 'events' && places === undefined);

  const rows = useMemo<Row[]>(() => {
    if (loading) return [];
    const e = events ?? [];
    const p = places ?? [];
    const list: Row[] = [
      ...e.map((event) => ({ key: event._id, event })),
      // The heading only separates the two kinds; a places-only list needs none.
      ...(p.length > 0 && kind === 'all' ? [{ key: 'places-title' as const, noEvents: e.length === 0 }] : []),
      ...p.map((place) => ({ key: place._id, place })),
    ];
    if (askAge && list.length > 0) list.splice(Math.min(AGE_CARD_AFTER, list.length), 0, { key: 'age-card' });
    return list;
  }, [loading, events, places, kind, askAge]);

  const activeFlags = FLAGS.filter((f) => flags[f]);
  const filterKey = [range, kind, category, ...activeFlags].join();
  const tabFocused = useTabFocused();
  const filtered = activeFlags.length > 0 || category !== undefined || kind !== 'all';
  const reset = () => {
    setFlags({});
    setCategory(undefined);
    setKind('all');
  };

  const whatLabel = [category ? t(`category.${category as (typeof CATEGORIES)[number]}`) : null, kind !== 'all' ? t(`filter.${kind}`) : null]
    .filter(Boolean)
    .join(' · ');

  const header = (
    <View style={{ gap: space.md, paddingBottom: space.xs }}>
      <ScreenTitle>{name ? t(`feed.heroNamed.${range}`, { name }) : t(`feed.hero.${range}`)}</ScreenTitle>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        // Bleed to the screen edge so the pills scroll under it, aligned with the content edge at rest.
        style={{ marginHorizontal: -space.lg }}
        contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg, alignItems: 'center' }}>
        <MenuPill
          label={t(`feed.range.${range}`)}
          active={range !== 'tonight'}
          sections={WHEN_SECTIONS}
          selected={[range]}
          onSelect={(v) => pickRange(v as Range)}
        />
        <MenuPill
          label={whatLabel || t('filter.what')}
          active={!!whatLabel}
          sections={WHAT_SECTIONS}
          selected={[kind, ...(category ? [category] : [])]}
          onSelect={(v) => ((KINDS as string[]).includes(v) ? setKind(v as KindFilter) : setCategory(category === v ? undefined : v))}
        />
        <MenuPill
          label={
            activeFlags.length === 0
              ? t('filter.extras')
              : activeFlags.length === 1
                ? t(`filter.${activeFlags[0]}`)
                : t('filter.extrasCount', { count: activeFlags.length })
          }
          active={activeFlags.length > 0}
          sections={EXTRA_SECTIONS}
          selected={activeFlags}
          onSelect={(v) => setFlags({ ...flags, [v]: !flags[v as Flag] })}
          keepOpen
        />
        {filtered ? <Button variant="plain" label={t('filter.reset')} onPress={reset} /> : null}
      </ScrollView>
      {/* Always visible when there is fresh data, so the weather ranking is never a silent effect. */}
      {weather ? (
        <ThemedText variant="subhead" tone="secondaryLabel">
          {t('feed.weatherLine', { temp: weather.temp, what: t(`feed.weatherKind.${weather.kind}`) })}
        </ThemedText>
      ) : null}
      <Button variant="tonal" icon="drop" label={t('feed.surprise')} onPress={() => router.push('/surprise' as Href)} />
      {/* This week's Wochenend-Drop; nothing when there is none. */}
      <DropTeaser />
    </View>
  );

  return (
    <ThemedView style={{ flex: 1 }}>
      <FlatList
        data={rows}
        // New filters, new rows: they mount fresh, so the first ones stagger in again.
        keyExtractor={(row) => `${filterKey}:${row.key}`}
        renderItem={({ item, index }) => (
          <StaggerIn index={index} play={tabFocused}>
            {'event' in item ? (
              <EventCard item={item.event} age={age} />
            ) : 'place' in item ? (
              <PlaceCard item={item.place} age={age} />
            ) : !('noEvents' in item) ? (
              <AgeCard
                onDismiss={() => {
                  dismissAgeCard();
                  setAgeCardGone(true);
                }}
              />
            ) : (
              <View style={{ gap: space.xs, paddingTop: space.lg }}>
                {item.noEvents ? <ThemedText tone="secondaryLabel">{t('feed.noEvents')}</ThemedText> : null}
                <ThemedText variant="displaySmall" accessibilityRole="header">
                  {weather?.kind === 'bad' ? t('feed.rainPlan') : t('feed.placesTitle')}
                </ThemedText>
              </View>
            )}
          </StaggerIn>
        )}
        ListHeaderComponent={header}
        // DWD terms: credit the source wherever its data changes what people see.
        ListFooterComponent={
          weather && rows.length > 0 ? (
            <ThemedText variant="caption" tone="tertiaryLabel">
              {t('feed.weatherSource')}
            </ThemedText>
          ) : undefined
        }
        ListEmptyComponent={
          loading ? (
            <View style={{ gap: space.lg }}>
              <EventCardSkeleton />
              <EventCardSkeleton />
            </View>
          ) : (
            <Message
              icon={filtered ? 'empty' : 'hand'}
              title={t('feed.emptyTitle')}
              body={
                filtered
                  ? t('feed.emptyFiltered')
                  : range === 'tonight'
                    ? t('feed.emptyTonight')
                    : range === 'weekend'
                      ? t('feed.empty')
                      : t('feed.emptyOther')
              }
              action={
                filtered
                  ? { label: t('feed.resetFilters'), onPress: reset }
                  : range === 'tonight'
                    ? { label: t('feed.showWeekend'), onPress: () => pickRange('weekend') }
                    : undefined
              }
            />
          )
        }
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          padding: space.lg,
          paddingTop,
          // Room for the plan bar so the last card can scroll above it.
          paddingBottom: (planOpen ? space.xxxl * 2 : space.lg) + tabBarInset,
          gap: space.lg,
          maxWidth: MaxContentWidth,
          width: '100%',
          alignSelf: 'center',
        }}
      />
      <PlanBar />
    </ThemedView>
  );
}
