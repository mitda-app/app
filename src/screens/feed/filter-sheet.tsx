import { Stack } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { useLargeText } from '@/components/card-frame';
import { Chip } from '@/components/chip';
import { BarLeading } from '@/components/bar-leading';
import { Appear, slide } from '@/components/motion';
import { pageContent, PageTitle } from '@/components/page';
import { Segmented } from '@/components/segmented';
import { Sheet, useGoBack } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { colors, MaxContentWidth, noBarTitle, radius, space } from '@/constants/theme';
import { useKept } from '@/hooks/use-kept';
import { useGate } from '@/hooks/use-nudge';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';

import { GROUPS } from '@/utils/categories';

import { FACT_FLAGS, KINDS, SOCIAL_FLAGS, groupCategories, groupsOf, filterLabels, priceLabel, pricesOf, resetFilters, setKind, toggleCategory, toggleFlag, toggleGroup, togglePrice, type Flag } from './filters';
import { useFeed } from './use-feed';

const os = process.env.EXPO_OS;

/**
 * A titled group of chips. `aside`: a quiet line beside the title that comes and goes (pass null while it is away): it
 * lies over the header's free end, so the group never changes height; at large text it is a line of its own.
 * A group whose chips change glides to its new place.
 */
export function Group({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  const large = useLargeText();
  return (
    <Animated.View layout={slide} style={{ gap: space.md }}>
      <View>
        <SectionHeader title={title} />
        {aside !== undefined && !large ? (
          <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, right: 0, maxWidth: '75%', justifyContent: 'center' }}>
            {aside}
          </View>
        ) : null}
      </View>
      {large ? aside : null}
      {children}
    </Animated.View>
  );
}
export const chips = { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm } as const;

/**
 * Entdecken's filters (/filter), opened by the button next to the day strip: the kind, then "Kategorie" (several),
 * "Preis" (one), "Extras" and "Für dich". Where has its own button and sheet (`PlaceSheet`), and Zurücksetzen leaves
 * it. Every change applies at once to the feed underneath; the pinned button says how much is left and closes.
 * A modal page (owner, 1.45): five groups do not fit the iOS sheet, which cannot scroll. The bar is solid and holds
 * only the close button and Zurücksetzen, the title is in the content. Web: the house dialog, which scrolls its body
 * and pins its buttons (as `/fact` does).
 */
export function FilterSheet() {
  const { filters, count } = useFeed();
  const { kind } = filters;
  const gate = useGate();
  const close = useGoBack();
  // The last known count stays while the next one loads, so the button doesn't blink.
  const shown = useKept(count);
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

  // Groups sit further apart than a label from its chips. The title asks "what", so the kind switch needs no label.
  const groups = (
    // The chips are simply there when the page opens; the ones another kind brings or takes fade.
    <LayoutAnimationConfig skipEntering>
      <View style={{ gap: space.xl }}>
        {/* Web: in dark mode the dialog's lifted card has the colour of the switch's track (global.css), so the track
            gets the chips' hairline around it; the control itself stays as it is everywhere. */}
        <View style={os === 'web' ? { borderRadius: radius.full, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.separator } : undefined}>
          <Segmented options={KINDS.map((k) => ({ value: k, label: t(`filter.${k}`) }))} value={kind} onChange={setKind} />
        </View>
        {/* No "Alles" chip: nothing picked is everything. */}
        <Group title={t('filter.category')}>
          <View style={chips}>
            {groupsOf(kind).map((g) => (
              <Appear key={g}>
                <Chip category={GROUPS[g][0]} label={t(`group.${g}`)} selected={filters.groups.includes(g)} onPress={() => toggleGroup(g)} />
              </Appear>
            ))}
          </View>
        </Group>
        {/* A picked group opens its own row to narrow it; none picked in it is the whole group. A group of one has none. */}
        {filters.groups
          .filter((g) => groupCategories(g, kind).length > 1)
          .map((g) => (
            <Appear key={g}>
              <Group title={t(`group.${g}`)}>
                <View style={chips}>
                  {groupCategories(g, kind).map((c) => (
                    <Chip key={c} category={c} label={t(`category.${c}`)} selected={filters.categories.includes(c)} onPress={() => toggleCategory(c)} />
                  ))}
                </View>
              </Group>
            </Appear>
          ))}
        <Group
          title={t('filter.price')}
          aside={
            filters.price ? (
              <Appear>
                <ThemedText variant="caption" tone="secondaryLabel" accessibilityLiveRegion="polite" style={{ textAlign: 'right' }}>
                  {t('filter.priceNote')}
                </ThemedText>
              </Appear>
            ) : null
          }>
          <View style={chips}>
            {pricesOf(kind).map((p) => (
              <Appear key={p}>
                <Chip label={priceLabel(p)} selected={filters.price === p} onPress={() => togglePrice(p)} />
              </Appear>
            ))}
          </View>
        </Group>
        <Group title={t('filter.extras')}>{flagChips(FACT_FLAGS)}</Group>
        <Group title={t('filter.forYou')}>{flagChips(SOCIAL_FLAGS)}</Group>
      </View>
    </LayoutAnimationConfig>
  );
  const show = <Button label={shown === undefined ? t('filter.showAll') : t('filter.show', { count: shown })} onPress={close} />;
  // Always there, so nothing moves: just not pressable while nothing is filtered.
  const reset = (
    <Button
      variant="plain"
      label={t('filter.reset')}
      disabled={!filtered}
      onPress={() => {
        haptic.select();
        resetFilters();
      }}
    />
  );

  return (
    <FilterFrame title={t('filter.title')} show={show} reset={reset}>
      {groups}
    </FilterFrame>
  );
}


/**
 * The frame of a filter page (Entdecken's /filter, the Kino page's /kino-filter): a modal page with the close button
 * and `reset` in a solid bar, the title in the content, the groups, and `show` pinned under them. Web: the house
 * dialog, which scrolls its body and pins its buttons.
 */
export function FilterFrame({ title, show, reset, children }: { title: string; /** The pinned button: how many are left; it closes. */ show: ReactNode; /** Zurücksetzen. */ reset: ReactNode; children: ReactNode }) {
  const close = useGoBack();
  const insets = useSafeAreaInsets();
  if (os === 'web') {
    return (
      <Sheet
        title={title}
        actions={
          <>
            {show}
            {reset}
          </>
        }>
        <View style={{ paddingVertical: space.sm }}>{children}</View>
      </Sheet>
    );
  }
  return (
    <ThemedView style={{ flex: 1 }}>
      <Stack.Screen
        options={{
          headerTitle: noBarTitle,
          // Solid, so the chips never pass under the close button.
          headerTransparent: false,
          headerRight: () => reset,
        }}
      />
      {/* iOS: a modal has no back button of its own (Android's bar has the arrow); swiping down closes too. */}
      <BarLeading icon="close" label={t('common.close')} onPress={close} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={[pageContent, { paddingBottom: space.xl }]}>
        <PageTitle title={title} />
        {children}
      </ScrollView>
      {/* Pinned under the scroller: the group that is cut off above it says there is more. */}
      <View style={{ width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: Math.max(insets.bottom, space.lg) }}>
        {show}
      </View>
    </ThemedView>
  );
}
