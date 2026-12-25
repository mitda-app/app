// What a decision answers with (docs/design/mockups/admin-panels.html): for a moment its word covers the panel while the
// next entry is already underneath, and a line on top fills up with every one that is done.
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Icon } from '@/components/icon';
import { fadeIn, fadeOut, Pop } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { categoryColors, colors, lightColors, onSoft, space } from '@/constants/theme';
import { t } from '@/i18n';

import { Meter } from '../outreach-kit';
import { useHeld } from './decide';

/** Silent: the toast says the same to a screen reader, with "Zurück". */
export function Stamp() {
  const { stamp } = useHeld();
  if (!stamp) return null;
  const color = stamp.yes ? onSoft.label : colors.label;
  return (
    <Animated.View
      entering={fadeIn}
      exiting={fadeOut}
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', gap: space.md, padding: space.xl, backgroundColor: stamp.yes ? lightColors.ok : colors.fill }]}>
      <Pop play art>
        <Icon name={stamp.yes ? 'checked' : 'undo'} size="art" color={color} />
      </Pop>
      <ThemedText variant="displaySmall" style={{ color, textAlign: 'center' }}>
        {stamp.text}
      </ThemedText>
    </Animated.View>
  );
}

/** "3 von 11 erledigt": since the app was opened, and what is still there (`open`). Nothing before the first one. */
export function Progress({ open }: { open: number | undefined }) {
  const { done } = useHeld();
  if (!done || open === undefined) return null;
  return (
    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <ThemedText variant="caption" tone="secondaryLabel" style={{ fontVariant: ['tabular-nums'] }}>
        {t('manage.inbox.progress', { done, all: done + open })}
      </ThemedText>
      <View style={{ flex: 1 }}>
        <Meter value={done / (done + open)} color={categoryColors.green.strong} />
      </View>
    </View>
  );
}
