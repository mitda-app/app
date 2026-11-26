import { useQuery } from 'convex/react';
import { Stack, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, ScrollView, View } from 'react-native';

import { api } from '@convex/_generated/api';
import { fold, MIN_QUERY } from '@convex/lib/search';
import { SectionHeader } from '@/components/card';
import { Chip } from '@/components/chip';
import { Appear } from '@/components/motion';
import { pageContent } from '@/components/page';
import { Message } from '@/components/screen-state';
import { StaggerIn } from '@/components/stagger-in';
import { ThemedView } from '@/components/themed-view';
import { space } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useTabFocused } from '@/hooks/use-tab-focused';
import { t } from '@/i18n';
import { useSignals } from '@/screens/crew';
import { EventCard, EventCardSkeleton, PlaceCard, type FeedItem, type FeedPlace } from '@/screens/feed/event-card';
import { CATEGORIES, useWhen, type Category } from '@/screens/feed/filters';

type Row = { key: string; event: FeedItem } | { key: string; place: FeedPlace } | { key: 'events' | 'places' };

const TYPING_PAUSE = 250; // ms after the last key before the search runs

/**
 * The search tab: a name or a word finds every upcoming event and every place, whatever "Wann" and the
 * filters in Entdecken say. The category chips search on their own or narrow the text.
 */
export function Search() {
  const router = useRouter();
  const { now } = useWhen();
  const { age } = useAge();
  const signals = useSignals();
  const tabFocused = useTabFocused();
  const [typed, setTyped] = useState('');
  const [text, setText] = useState('');
  const [category, setCategory] = useState<Category>();
  useEffect(() => {
    const id = setTimeout(() => setText(typed.trim()), TYPING_PAUSE);
    return () => clearTimeout(id);
  }, [typed]);

  const active = text.length >= MIN_QUERY || category !== undefined;
  // "Musik" finds music events: the labels are translated here, so the server gets the categories they name.
  const labelHits = text.length >= MIN_QUERY ? CATEGORIES.filter((c) => fold(t(`category.${c}`)).includes(fold(text))) : [];
  const found = useQuery(api.search.find, active ? { citySlug: 'chemnitz', now, text, category, labelHits } : 'skip');
  // The last results stay up while the next ones load, so typing doesn't blink.
  const [shown, setShown] = useState(found);
  if (found ? found !== shown : !active && shown) setShown(found);
  const results = active ? (found ?? shown) : undefined;

  // One list like Entdecken: a heading per kind, then its cards. Keys are the ids, so a card that survives the next
  // letter stays where it is and only the new ones arrive.
  const rows: Row[] = results
    ? [
        ...(results.events.length > 0 ? [{ key: 'events' as const }] : []),
        ...results.events.map((event) => ({ key: event._id, event })),
        ...(results.places.length > 0 ? [{ key: 'places' as const }] : []),
        ...results.places.map((place) => ({ key: place._id, place })),
      ]
    : [];
  const state = !active ? 'idle' : results === undefined ? 'loading' : 'empty';

  return (
    <ThemedView style={{ flex: 1 }}>
      <Stack.SearchBar
        placeholder={t('search.placeholder')}
        autoCapitalize="none"
        hideWhenScrolling={false}
        // The bar stays while the field is active, so the content below doesn't jump up.
        hideNavigationBar={false}
        onChangeText={(e) => setTyped(e.nativeEvent.text)}
        onCancelButtonPress={() => setTyped('')}
        onClose={() => setTyped('')}
      />
      <FlatList
        data={rows}
        keyExtractor={(row) => row.key}
        renderItem={({ item, index }) => (
          <StaggerIn index={index + 1} play={tabFocused}>
            {'event' in item ? (
              <EventCard item={item.event} age={age} signal={signals.events[item.event._id]} />
            ) : 'place' in item ? (
              <PlaceCard item={item.place} age={age} signal={signals.places[item.place._id]} />
            ) : (
              <SectionHeader level="editorial" title={t(`filter.${item.key}`)} />
            )}
          </StaggerIn>
        )}
        ListHeaderComponent={
          // Opening the tab: the chips arrive first, then what is below them (same move as the cards).
          <StaggerIn index={0} play={tabFocused}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              accessibilityLabel={t('filter.category')}
              // Bleed to the screen edge so the chips scroll under it, aligned with the content edge at rest.
              style={{ marginHorizontal: -space.lg }}
              contentContainerStyle={{
                gap: space.sm,
                paddingHorizontal: space.lg,
                alignItems: 'center',
              }}>
              {CATEGORIES.map((c) => (
                <Chip key={c} label={t(`category.${c}`)} selected={category === c} onPress={() => setCategory(category === c ? undefined : c)} />
              ))}
            </ScrollView>
          </StaggerIn>
        }
        ListEmptyComponent={
          // Keyed by state, so one fades out as the next fades in.
          <StaggerIn index={1} play={tabFocused}>
            <Appear key={state}>
              {state === 'idle' ? (
                <Message icon="search" title={t('search.idleTitle')} body={t('search.idle')} />
              ) : state === 'loading' ? (
                <View style={{ gap: space.lg }}>
                  <EventCardSkeleton />
                  <EventCardSkeleton />
                </View>
              ) : (
                <Message
                  icon="empty"
                  title={t('search.emptyTitle')}
                  body={t('search.empty')}
                  action={{
                    label: t('plans.toFeed'),
                    onPress: () => router.navigate('/'),
                  }}
                />
              )}
            </Appear>
          </StaggerIn>
        }
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ ...pageContent, gap: space.lg }}
      />
    </ThemedView>
  );
}
