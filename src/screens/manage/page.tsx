import { Stack } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import { Skeleton } from '@/components/skeleton';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, space, touchTarget } from '@/constants/theme';

/** Non-form dashboard page: Stack title + scrolling column at the content width. Forms use `FormScreen`. */
export function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <ThemedView style={{ flex: 1 }}>
      <Stack.Screen options={{ title }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ padding: space.lg, gap: space.xl, maxWidth: MaxContentWidth, width: '100%', alignSelf: 'center' }}>
        {children}
      </ScrollView>
    </ThemedView>
  );
}

/** Loading state shaped like a titled section of rows. */
export function PageSkeleton() {
  return (
    <View style={{ gap: space.md }}>
      <Skeleton width="40%" height={20} />
      <Skeleton height={touchTarget * 3} />
      <Skeleton height={touchTarget * 2} />
    </View>
  );
}
