import { useQuery } from 'convex/react';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { HOUR } from '@convex/lib/time';
import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { ListRow, Section } from '@/components/form';
import { IconButton } from '@/components/icon-button';
import { Appear } from '@/components/motion';
import { SwipeAction } from '@/components/swipe-action';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { colors, space } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { haptic } from '@/utils/haptics';

import { forgetSearch, setRecentSearches, useRecentSearches } from './recents';

/**
 * "Probier mal": plain words the category chips don't reach. German whatever the app's language, because they are
 * searched in what Places write. `drinks`: never offered to a known under-18 (a Kneipe is a bar).
 */
const IDEAS: { word: string; drinks?: true }[] = [{ word: 'Karaoke' }, { word: 'Flohmarkt' }, { word: 'Open Mic' }, { word: 'Kneipenquiz', drinks: true }, { word: 'Tischkicker' }];
const WORDS = IDEAS.map((x) => x.word);

/** Where the search is narrowed to, as the search itself sends it. */
export type Scope = { citySlug: string; town?: (typeof api.search.find)['_args']['town']; towns?: (typeof api.search.find)['_args']['towns'] };

/**
 * The search tab before anything is typed (mock-up v145-suche-karte, "Suche"): "Zuletzt gesucht" from this device and
 * "Probier mal", each only while it has rows. Without recents the one sentence that says what finds what stays on top.
 * A tap on a row searches for it at once.
 */
export function SearchIdle({ scope, onPick }: { scope: Scope; onPick: (text: string) => void }) {
  const recents = useRecentSearches();
  const toast = useToast();
  const { age } = useAge();
  // By the hour and with the same words for everyone, so a region shares one answer.
  const [now] = useState(() => queryClock(Date.now(), HOUR));
  const found = useQuery(api.search.ideas, { ...scope, now, words: WORDS });
  const ideas = IDEAS.filter((x) => found?.includes(x.word) && !(x.drinks && age !== undefined && age < 18));

  const remove = (text: string) => {
    haptic.select();
    forgetSearch(text);
  };
  const clear = () => {
    haptic.select();
    setRecentSearches([]);
    toast.show(t('search.recentCleared'), { undo: () => setRecentSearches(recents) });
  };

  return (
    <View style={{ gap: space.lg }}>
      {recents.length === 0 ? (
        <Appear>
          <ThemedText tone="secondaryLabel" style={{ textAlign: 'center', paddingHorizontal: space.xl }}>
            {t('search.idle')}
          </ThemedText>
        </Appear>
      ) : (
        <Appear style={{ gap: space.sm }}>
          <SectionHeader title={t('search.recent')} accessory={<Button variant="plain" label={t('search.recentClear')} onPress={clear} />} />
          <Section footer={t(process.env.EXPO_OS === 'web' ? 'search.recentFooterWeb' : 'search.recentFooter')}>
            {recents.map((text) => {
              const label = t('search.recentRemove', { text });
              return (
                <SwipeAction key={text} edge="end" tone="destructive" icon="close" label={label} onAction={() => remove(text)}>
                  <ListRow
                    icon="time"
                    title={text}
                    accessory={null}
                    onPress={() => onPick(text)}
                    trailing={<IconButton icon="close" variant="plain" color={colors.secondaryLabel} label={label} onPress={() => remove(text)} />}
                  />
                </SwipeAction>
              );
            })}
          </Section>
        </Appear>
      )}
      {ideas.length > 0 ? (
        <Appear>
          <Section title={t('search.ideas')}>
            {ideas.map(({ word }) => (
              <ListRow key={word} icon="search" title={word} accessory={null} onPress={() => onPick(word)} />
            ))}
          </Section>
        </Appear>
      ) : null}
    </View>
  );
}
