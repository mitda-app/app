import { useState } from 'react';
import { Alert, View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';
import { errorText } from '@/utils/manage-error';

function confirm(question: string, action: string, onConfirm: () => void) {
  if (process.env.EXPO_OS === 'web') {
    if (window.confirm(question)) onConfirm();
    return;
  }
  Alert.alert(question, undefined, [
    { text: t('account.cancel'), style: 'cancel' },
    { text: action, style: 'destructive', onPress: onConfirm },
  ]);
}

/** Button row under an admin list item. Owns busy and error, so a failure shows next to the item it belongs to. `confirm` = question asked first. */
export function Actions({ actions }: { actions: { label: string; run: () => Promise<unknown>; confirm?: string }[] }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const start = async (run: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    setError(undefined);
    try {
      await run();
      haptic.success();
    } catch (e) {
      haptic.error();
      setError(errorText(e));
    }
    setBusy(false);
  };
  return (
    <View style={{ paddingHorizontal: space.lg, paddingBottom: space.md, gap: space.sm }}>
      {error ? (
        <ThemedText variant="subhead" tone="destructive" accessibilityLiveRegion="polite">
          {error}
        </ThemedText>
      ) : null}
      <View aria-busy={busy} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {actions.map((a) => (
          <Button
            key={a.label}
            variant="tonal"
            label={a.label}
            style={{ flexGrow: 1 }}
            onPress={() => (a.confirm ? confirm(a.confirm, a.label, () => start(a.run)) : start(a.run))}
          />
        ))}
      </View>
    </View>
  );
}
