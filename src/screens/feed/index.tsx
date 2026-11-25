import { useMutation, useQuery } from 'convex/react';
import { Stack, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Message } from '@/components/screen-state';
import { Segmented } from '@/components/segmented';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { colors, MaxContentWidth, space } from '@/constants/theme';
import { t } from '@/i18n';
import type { Strings } from '@/i18n/de';
import { haptic } from '@/utils/haptics';
import { pinsOf } from '@/utils/map-pins';

import { EventCard, EventCardSkeleton } from './event-card';
import { MapTile } from './map-tile';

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
  const pins = useMemo(() => pinsOf(items ?? []), [items]);

  // Compose mode (PRODUCT §3 P2): pick 2–5 events, share a vote link.
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const createPlan = useMutation(api.plans.create);
  const [picked, setPicked] = useState<Id<'events'>[] | null>(null);
  const [composeError, setComposeError] = useState<string>();
  const [sharing, setSharing] = useState(false);
  const toggleCompose = () => {
    setPicked(picked ? null : []);
    setComposeError(undefined);
  };
  const togglePick = (id: Id<'events'>) => {
    if (!picked) return;
    if (picked.includes(id)) return setPicked(picked.filter((p) => p !== id));
    if (picked.length >= 5) {
      haptic.error();
      return setComposeError(t('compose.max'));
    }
    haptic.select();
    setComposeError(undefined);
    setPicked([...picked, id]);
  };
  const share = async () => {
    if (!picked || picked.length < 2 || sharing) return;
    setSharing(true);
    try {
      const token = await createPlan({ eventIds: picked });
      setPicked(null);
      router.push({ pathname: '/share/[token]', params: { token } });
    } catch {
      haptic.error();
      setComposeError(t('compose.error'));
    } finally {
      setSharing(false);
    }
  };
  const composeLabel = picked ? t('compose.cancel') : t('compose.start');

  const header = (
    <View style={{ gap: space.md, paddingBottom: space.xs }}>
      {/* Native header button on iOS/Android; web has no native toolbar, so the toggle sits in the content. */}
      {process.env.EXPO_OS === 'web' ? (
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Button variant="tonal" icon="vote" label={composeLabel} onPress={toggleCompose} />
          <Button variant="plain" icon="account" label={t('account.title')} onPress={() => router.push('/account')} />
        </View>
      ) : null}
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
      {picked ? null : <MapTile pins={pins} />}
    </View>
  );

  return (
    <ThemedView style={{ flex: 1 }}>
      <FlatList
        data={items ?? []}
        keyExtractor={(item) => item._id}
        renderItem={({ item }) => (
          <EventCard item={item} selection={picked ? { selected: picked.includes(item._id), onToggle: () => togglePick(item._id) } : undefined} />
        )}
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
          // Room for the compose bar so the last card can scroll above it.
          paddingBottom: picked ? space.xxxl * 3 : space.lg,
          gap: space.md,
          maxWidth: MaxContentWidth,
          width: '100%',
          alignSelf: 'center',
        }}
      />
      {process.env.EXPO_OS !== 'web' ? (
        <Stack.Toolbar placement="right">
          <Stack.Toolbar.Button onPress={() => router.push('/account')}>
            {/* Android header icons must be images, so Android shows the label; iOS uses it for VoiceOver. */}
            {process.env.EXPO_OS === 'ios' ? <Stack.Toolbar.Icon sf="person.crop.circle" /> : null}
            <Stack.Toolbar.Label>{t('account.title')}</Stack.Toolbar.Label>
          </Stack.Toolbar.Button>
          <Stack.Toolbar.Button onPress={toggleCompose} selected={!!picked}>
            <Stack.Toolbar.Label>{composeLabel}</Stack.Toolbar.Label>
          </Stack.Toolbar.Button>
        </Stack.Toolbar>
      ) : null}
      {picked ? (
        <View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            gap: space.sm,
            padding: space.lg,
            paddingBottom: insets.bottom + space.lg,
            backgroundColor: colors.background,
            borderTopWidth: 1,
            borderTopColor: colors.separator,
          }}>
          <View style={{ gap: space.sm, maxWidth: MaxContentWidth, width: '100%', alignSelf: 'center' }}>
            <ThemedText
              variant="subhead"
              tone={composeError ? 'destructive' : 'secondaryLabel'}
              accessibilityLiveRegion="polite"
              style={{ textAlign: 'center' }}>
              {composeError ?? t('compose.hint')}
            </ThemedText>
            {picked.length >= 2 ? (
              <Button icon="share" label={t('compose.share', { count: picked.length })} onPress={share} />
            ) : null}
          </View>
        </View>
      ) : null}
    </ThemedView>
  );
}
