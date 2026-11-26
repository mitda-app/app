import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Touchable } from '@/components/touchable';
import { colors, MaxContentWidth, radius, space, touchTarget } from '@/constants/theme';
import { t } from '@/i18n';

/** Closes a sheet route. Opened directly on web there is nothing to go back to. */
export function useCloseSheet() {
  const router = useRouter();
  return () => (router.canGoBack() ? router.back() : router.replace('/'));
}

/**
 * Content of a `formSheet` route with `fitToContents` (age, name, interests): display title, optional line, content.
 * No ScrollView: it would collapse the measured height.
 */
export function Sheet({ title, body, children }: { title: string; body?: string; children: ReactNode }) {
  const close = useCloseSheet();
  return (
    <ThemedView style={{ padding: space.xl, paddingTop: space.xxl, gap: space.lg, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' }}>
      <View style={{ gap: space.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.sm }}>
          <ThemedText variant="display" accessibilityRole="header" style={{ flex: 1 }}>
            {title}
          </ThemedText>
          {/* Native sheets close by swipe or back; the web modal has neither. */}
          {process.env.EXPO_OS === 'web' ? (
            <Touchable
              accessibilityRole="button"
              accessibilityLabel={t('sheet.close')}
              onPress={close}
              style={{ width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center', borderRadius: radius.full, backgroundColor: colors.fill }}>
              <Icon name="close" size="inline" color={colors.label} />
            </Touchable>
          ) : null}
        </View>
        {body ? <ThemedText tone="secondaryLabel">{body}</ThemedText> : null}
      </View>
      {children}
    </ThemedView>
  );
}
