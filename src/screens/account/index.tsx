import { useAuthActions } from '@convex-dev/auth/react';
import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { SignIn } from '@/components/sign-in';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, space } from '@/constants/theme';
import { t } from '@/i18n';

function confirmDelete(onConfirm: () => void) {
  if (process.env.EXPO_OS === 'web') {
    if (window.confirm(t('account.deleteConfirm'))) onConfirm();
    return;
  }
  Alert.alert(t('account.delete'), t('account.deleteConfirm'), [
    { text: t('account.cancel'), style: 'cancel' },
    { text: t('account.delete'), style: 'destructive', onPress: onConfirm },
  ]);
}

/** Account sheet: sign-in when signed out; sign-out and deletion (App Store / GDPR) when signed in. */
export function Account() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const me = useQuery(api.users.me, isAuthenticated ? {} : 'skip');
  const mine = useQuery(api.manage.myOrganizers, isAuthenticated ? {} : 'skip');
  const router = useRouter();
  const { signOut } = useAuthActions();
  const deleteAccount = useMutation(api.users.deleteAccount);
  const [busy, setBusy] = useState(false);

  return (
    <ThemedView style={{ flex: 1 }}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: space.lg, gap: space.lg, maxWidth: MaxContentWidth, width: '100%', alignSelf: 'center' }}>
        {isLoading ? (
          <View style={{ gap: space.md }}>
            <Skeleton width="60%" height={20} />
            <Skeleton height={44} />
          </View>
        ) : isAuthenticated ? (
          <View style={{ gap: space.md }}>
            <ThemedText variant="headline">{me?.name ? t('account.signedInAs', { name: me.name }) : t('account.signedIn')}</ThemedText>
            {/* replace, not push: the dashboard takes the sheet's place instead of opening inside it (same as the share sheet). */}
            {mine && (mine.isAdmin || mine.organizers.length > 0) ? (
              <Button variant="tonal" icon="store" label={t('manage.shell.title')} onPress={() => router.replace('/manage' as Href)} />
            ) : null}
            <Button variant="tonal" icon="signOut" label={t('account.signOut')} onPress={() => signOut()} />
            <Button
              variant="plain"
              icon="trash"
              label={busy ? t('account.deleting') : t('account.delete')}
              onPress={() =>
                confirmDelete(async () => {
                  setBusy(true);
                  await deleteAccount().catch(() => {});
                  await signOut();
                  setBusy(false);
                })
              }
            />
            <ThemedText variant="caption" tone="secondaryLabel">
              {t('account.deleteHint')}
            </ThemedText>
            {mine && !mine.isAdmin && mine.organizers.length === 0 ? (
              <Button variant="plain" accessibilityRole="link" label={t('manage.shell.accountJoin')} onPress={() => router.replace('/manage/join' as Href)} />
            ) : null}
          </View>
        ) : (
          <SignIn intro={t('account.intro')} />
        )}
      </ScrollView>
    </ThemedView>
  );
}
