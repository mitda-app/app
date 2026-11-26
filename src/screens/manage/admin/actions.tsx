import { BottomSheet } from '@expo/ui';
import { useRef, useState } from 'react';
import { Alert, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Field } from '@/components/form';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';
import { errorText } from '@/utils/manage-error';

import { useToast } from '../toast';

/** Native alert (web: `confirm`) before something destructive or hard to take back. `body` = the consequence in one line. */
export function confirm(question: string, action: string, onConfirm: () => void, body?: string) {
  if (process.env.EXPO_OS === 'web') {
    if (window.confirm(body ? `${question}\n\n${body}` : question)) onConfirm();
    return;
  }
  Alert.alert(question, body, [
    { text: t('account.cancel'), style: 'cancel' },
    { text: action, style: 'destructive', onPress: onConfirm },
  ]);
}

/**
 * Runs an admin mutation with feedback: success haptic + toast (`done`), or error haptic + the backend's reason as a toast.
 * One call at a time per hook, so a double tap doesn't send twice. Resolves to whether it worked.
 */
export function useRun() {
  const toast = useToast();
  const busy = useRef(false);
  return async <T,>(run: () => Promise<T>, done?: string | ((result: T) => string | undefined)) => {
    if (busy.current) return false;
    busy.current = true;
    try {
      const result = await run();
      haptic.success();
      const text = typeof done === 'function' ? done(result) : done;
      if (text) toast.show(text);
      return true;
    } catch (e) {
      haptic.error();
      toast.show(errorText(e));
      return false;
    } finally {
      busy.current = false;
    }
  };
}

type ReasonProps = {
  title: string;
  presets: readonly string[];
  /** Label of the destructive button. */
  action: string;
  onSubmit: (reason: string | undefined) => void;
  onClose: () => void;
};

/** Asks why (reject, hide): preset reasons as chips, or free text. The reason goes to the venue. Sheet content. */
export function ReasonForm({ title, presets, action, onSubmit, onClose }: ReasonProps) {
  const [reason, setReason] = useState('');
  return (
    <View style={{ gap: space.md, paddingBottom: space.xl }}>
      <ThemedText variant="title" accessibilityRole="header" style={{ paddingHorizontal: space.lg }}>
        {title}
      </ThemedText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, paddingHorizontal: space.lg }}>
        {presets.map((p) => (
          <Chip key={p} label={p} selected={reason === p} onPress={() => setReason(reason === p ? '' : p)} />
        ))}
      </View>
      <Field label={t('manage.admin.reasonLabel')} hint={t('manage.admin.reasonHint')} value={reason} onChangeText={setReason} multiline maxLength={300} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, paddingHorizontal: space.lg }}>
        <Button variant="tonal" label={t('account.cancel')} onPress={onClose} style={{ flexGrow: 1 }} />
        <Button variant="tonal" tone="destructive" label={action} style={{ flexGrow: 1 }} onPress={() => onSubmit(reason.trim() || undefined)} />
      </View>
    </View>
  );
}

/** `ReasonForm` in a native sheet. Mount it while it is open, so every use starts empty. */
export function ReasonSheet({ open, ...form }: ReasonProps & { open: boolean }) {
  return (
    <BottomSheet isPresented={open} onDismiss={form.onClose}>
      <ReasonForm {...form} />
    </BottomSheet>
  );
}
