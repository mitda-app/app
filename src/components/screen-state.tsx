import { Stack } from 'expo-router';
import { View } from 'react-native';

import { BrandMark } from '@/components/brand-mark';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, space, type icons } from '@/constants/theme';

/** Empty / error / not-found message with one next step. Witty copy lives in i18n. `hand` = the brand symbol (friendly empty states only, never errors). */
export function Message({
  icon,
  title,
  body,
  action,
}: {
  icon: keyof typeof icons | 'hand';
  title: string;
  body?: string;
  action?: { label: string; onPress: () => void };
}) {
  return (
    <View style={{ alignItems: 'center', gap: space.sm, paddingVertical: space.xxxl, paddingHorizontal: space.xl }}>
      {icon === 'hand' ? <BrandMark kind="symbol" size={72} /> : <Icon name={icon} size="hero" />}
      <ThemedText variant="headline" style={{ textAlign: 'center' }}>
        {title}
      </ThemedText>
      {body ? (
        <ThemedText variant="subhead" tone="secondaryLabel" style={{ textAlign: 'center' }}>
          {body}
        </ThemedText>
      ) : null}
      {action ? <Button label={action.label} onPress={action.onPress} variant="tonal" style={{ marginTop: space.sm }} /> : null}
    </View>
  );
}

/** Detail-screen skeleton while loading (undefined), or a not-found message (null). */
export function DetailState({ loading, notFound }: { loading: boolean; notFound: { title: string; back: string; onBack: () => void } }) {
  return (
    <ThemedView style={{ flex: 1 }}>
      <Stack.Screen options={{ title: '' }} />
      {loading ? (
        <View style={{ padding: space.lg, gap: space.md, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' }}>
          <Skeleton width="40%" height={16} />
          <Skeleton width="80%" height={36} />
          <Skeleton height={96} />
        </View>
      ) : (
        <Message icon="empty" title={notFound.title} action={{ label: notFound.back, onPress: notFound.onBack }} />
      )}
    </ThemedView>
  );
}
