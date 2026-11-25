import { useQuery } from 'convex/react';
import { useState } from 'react';
import { FlatList, ScrollView, View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Chip } from '@/components/chip';
import { Message } from '@/components/screen-state';
import { Segmented } from '@/components/segmented';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, space } from '@/constants/theme';
import { t } from '@/i18n';
import type { Strings } from '@/i18n/de';

import { EventCard, EventCardSkeleton } from './event-card';

type Range = 'tonight' | 'weekend';
type Flag = 'free' | 'deals' | 'indoor' | 'alcoholFree';
const FLAGS: Flag[] = ['free', 'deals', 'indoor', 'alcoholFree'];
const CATEGORIES = ['quiz', 'music', 'party', 'culture', 'sport', 'games'] as (keyof Strings['category'])[];
const RANGES = [
  { value: 'tonight', label: t('feed.tonight') },
  { value: 'weekend', label: t('feed.weekend') },
] as const;

export function Feed() {
  const [range, setRange] = useState<Range>('tonight');
  const [flags, setFlags] = useState<Partial<Record<Flag, boolean>>>({});
  const [category, setCategory] = useState<string>();
  // Fixed per range switch so the subscription isn't recreated every render.
  const [now, setNow] = useState(() => Date.now());

  const items = useQuery(api.feed.list, { citySlug: 'chemnitz', range, now, category, ...flags });
  const filtered = Object.values(flags).some(Boolean) || category !== undefined;

  const header = (
    <View style={{ gap: space.md, paddingBottom: space.xs }}>
      <Segmented
        options={RANGES}
        value={range}
        onChange={(r) => {
          setRange(r);
          setNow(Date.now());
        }}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        // Bleed to the screen edge so chips scroll under it, aligned with the content edge at rest.
        style={{ marginHorizontal: -space.lg }}
        contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg }}>
        {FLAGS.map((f) => (
          <Chip key={f} label={t(`filter.${f}`)} selected={!!flags[f]} onPress={() => setFlags({ ...flags, [f]: !flags[f] })} />
        ))}
        {CATEGORIES.map((c) => (
          <Chip key={c} label={t(`category.${c}`)} selected={category === c} onPress={() => setCategory(category === c ? undefined : c)} />
        ))}
      </ScrollView>
    </View>
  );

  return (
    <ThemedView style={{ flex: 1 }}>
      <FlatList
        data={items ?? []}
        keyExtractor={(item) => item._id}
        renderItem={({ item }) => <EventCard item={item} />}
        ListHeaderComponent={header}
        ListEmptyComponent={
          items === undefined ? (
            <View style={{ gap: space.md }}>
              <EventCardSkeleton />
              <EventCardSkeleton />
              <EventCardSkeleton />
            </View>
          ) : (
            <Message
              icon="empty"
              title={t('feed.emptyTitle')}
              body={filtered ? t('feed.emptyFiltered') : range === 'tonight' ? t('feed.emptyTonight') : t('feed.empty')}
              action={
                filtered
                  ? {
                      label: t('feed.resetFilters'),
                      onPress: () => {
                        setFlags({});
                        setCategory(undefined);
                      },
                    }
                  : range === 'tonight'
                    ? { label: t('feed.showWeekend'), onPress: () => setRange('weekend') }
                    : undefined
              }
            />
          )
        }
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          padding: space.lg,
          gap: space.md,
          maxWidth: MaxContentWidth,
          width: '100%',
          alignSelf: 'center',
        }}
      />
    </ThemedView>
  );
}
