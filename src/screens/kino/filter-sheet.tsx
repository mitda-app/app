// The Kino page's filters (/kino-filter, mock-up kino-3.html, screen 3): Entdecken's filter page, with the groups a
// cinema evening is decided by.
import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import type { Id } from '@convex/_generated/dataModel';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { useGoBack } from '@/components/sheet';
import { space } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { useKept } from '@/hooks/use-kept';
import { t } from '@/i18n';
import { chips, FilterFrame, Group } from '@/screens/feed/filter-sheet';
import { haptic } from '@/utils/haptics';

import { applyKinoFilters, kinoFilterLabels, MOODS, resetKinoFilters, SLOTS, toggleMood, toggleOv, toggleShort, toggleSlot, useKinoFilters } from './filters';
import { DAYS, useProgramme } from './parts';

/**
 * `/kino-filter?day=&place=`, opened by the Kino page's filter button: "Stimmung" (several), "Uhrzeit" (one), "Länge",
 * "Fassung". Every change applies at once to the page underneath (one store); the pinned button says how many films of
 * the page's day are left, and closes. No "Alle" chip: nothing picked is everything, as on Entdecken.
 */
export function KinoFilterSheet() {
  const params = useLocalSearchParams<{ day?: string; place?: string }>();
  const day = Number(params.day);
  const offset = Number.isInteger(day) && day >= 0 && day < DAYS ? day : 0;
  const close = useGoBack();
  const filters = useKinoFilters();
  const tz = useCity().city?.timezone;
  // The page's own query (same day, same clock): it comes from the cache.
  const { data } = useProgramme(offset, (params.place || undefined) as Id<'places'> | undefined);
  // The last known count stays while the next one loads, so the button doesn't blink.
  const count = useKept(data === undefined ? undefined : applyKinoFilters(data?.films ?? [], filters, tz).length);
  const filtered = kinoFilterLabels(filters).length > 0;

  const show = <Button label={count === undefined ? t('kino.showAll') : t('kino.show', { count })} onPress={close} />;
  // Always there, so nothing moves: just not pressable while nothing is filtered.
  const reset = (
    <Button
      variant="plain"
      label={t('filter.reset')}
      disabled={!filtered}
      onPress={() => {
        haptic.select();
        resetKinoFilters();
      }}
    />
  );

  return (
    <FilterFrame title={t('kino.filterTitle')} show={show} reset={reset}>
      <View style={{ gap: space.xl }}>
        <Group title={t('kino.mood')}>
          <View style={chips}>
            {MOODS.map((m) => (
              <Chip key={m} label={t(`kino.moods.${m}`)} selected={filters.moods.includes(m)} onPress={() => toggleMood(m)} />
            ))}
          </View>
        </Group>
        <Group title={t('kino.slot')}>
          <View style={chips}>
            {SLOTS.map((s) => (
              <Chip key={s} label={t(`kino.slots.${s}`)} selected={filters.slot === s} onPress={() => toggleSlot(s)} />
            ))}
          </View>
        </Group>
        <Group title={t('kino.length')}>
          <View style={chips}>
            <Chip label={t('kino.short')} selected={!!filters.short} onPress={toggleShort} />
          </View>
        </Group>
        <Group title={t('kino.version')}>
          <View style={chips}>
            <Chip label={t('kino.ovFilter')} selected={!!filters.ov} onPress={toggleOv} />
          </View>
        </Group>
      </View>
    </FilterFrame>
  );
}
