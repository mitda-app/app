import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { Chip } from '@/components/chip';
import { Segmented } from '@/components/segmented';
import { Sheet, useCloseSheet } from '@/components/sheet';
import { space } from '@/constants/theme';
import { useGate } from '@/hooks/use-nudge';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';

import { CATEGORIES, FACT_FLAGS, KINDS, SOCIAL_FLAGS, filterLabels, resetFilters, setKind, toggleCategory, toggleFlag, type Flag } from './filters';
import { useFeed } from './use-feed';

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: space.md }}>
      <SectionHeader title={title} />
      {children}
    </View>
  );
}
const chips = { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm } as const;

/**
 * Entdecken's filters (/filter), opened by the button next to the title: what (kind, category), extras (facts) and
 * "Für dich". Every change applies at once to the feed underneath; the button says how much is left and closes.
 * Swiping down closes too: there is nothing to cancel.
 */
export function FilterSheet() {
  const { filters, count } = useFeed();
  const gate = useGate();
  const close = useCloseSheet();
  // The last known count stays while the next one loads, so the button doesn't blink.
  const [shown, setShown] = useState(count);
  if (count !== undefined && count !== shown) setShown(count);
  const filtered = filterLabels(filters).length > 0;

  const flagChips = (flags: Flag[]) => (
    <View style={chips}>
      {flags.map((f) => (
        <Chip
          key={f}
          label={t(`filter.${f}`)}
          selected={!!filters.flags[f]}
          // "Folge ich" needs an account: a guest gets the sign-in sheet instead of an empty feed.
          onPress={() => (f === 'following' && !filters.flags.following && !gate('follow') ? undefined : toggleFlag(f))}
        />
      ))}
    </View>
  );

  return (
    <Sheet
      title={t('filter.title')}
      actions={
        <>
          <Button label={shown === undefined ? t('filter.showAll') : t('filter.show', { count: shown })} onPress={close} />
          {/* Always there, so the sheet keeps its height: just not pressable while nothing is filtered. */}
          <Button
            variant="plain"
            label={t('filter.reset')}
            disabled={!filtered}
            onPress={() => {
              haptic.select();
              resetFilters();
            }}
          />
        </>
      }>
      <Group title={t('filter.what')}>
        <Segmented options={KINDS.map((k) => ({ value: k, label: t(`filter.${k}`) }))} value={filters.kind} onChange={setKind} />
        <View style={chips} accessibilityLabel={t('filter.category')}>
          {CATEGORIES.map((c) => (
            <Chip key={c} label={t(`category.${c}`)} selected={filters.category === c} onPress={() => toggleCategory(c)} />
          ))}
        </View>
      </Group>
      <Group title={t('filter.extras')}>{flagChips(FACT_FLAGS)}</Group>
      <Group title={t('filter.forYou')}>{flagChips(SOCIAL_FLAGS)}</Group>
    </Sheet>
  );
}
