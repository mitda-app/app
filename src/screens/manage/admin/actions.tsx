import { BottomSheet } from '@expo/ui';
import { useRef, useState, type ReactNode } from 'react';

import { Button } from '@/components/button';
import { ChoiceChips, Field, Section } from '@/components/form';
import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';
import { errorText } from '@/utils/manage-error';

/**
 * Runs the action of a row in a list that has no form (COMPONENTS.md "Feedback"): success haptic + toast (`done`), or
 * error haptic + the backend's reason as a toast. A form uses `useRun` (src/hooks/use-run.ts) and shows its error inline.
 * One call at a time per hook, so a double tap doesn't send twice. Resolves to whether it worked.
 */
export function useRowAction() {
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

/**
 * A sheet inside a screen (a row's actions, a reason): the native `BottomSheet` around the app's `Sheet` body.
 * No Cancel button: swiping down (web: the backdrop) closes it.
 */
export function SheetHost({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  return (
    <BottomSheet isPresented onDismiss={onClose} contentPadding={0}>
      {children}
    </BottomSheet>
  );
}

type ReasonProps = {
  title: string;
  presets: readonly string[];
  /** Label of the destructive button. */
  action: string;
  onSubmit: (reason: string | undefined) => void;
};

/** Asks why (reject, hide): preset reasons as chips, or free text. The reason goes to the venue. Sheet content. */
export function ReasonForm({ title, presets, action, onSubmit, onClose }: ReasonProps & { onClose?: () => void }) {
  const [reason, setReason] = useState('');
  return (
    <Sheet title={title} onClose={onClose} actions={<Button variant="plain" tone="destructive" label={action} onPress={() => onSubmit(reason.trim() || undefined)} />}>
      <Section>
        <ChoiceChips options={presets.map((p) => ({ value: p, label: p }))} value={presets.includes(reason) ? [reason] : []} onChange={(picked) => setReason(picked.at(-1) ?? '')} />
        <Field label={t('manage.admin.reasonLabel')} hint={t('manage.admin.reasonHint')} value={reason} onChangeText={setReason} multiline maxLength={300} />
      </Section>
    </Sheet>
  );
}

/** `ReasonForm` in its own sheet. Mount it while it is open, so every use starts empty. */
export function ReasonSheet({ onClose, ...form }: ReasonProps & { onClose: () => void }) {
  return (
    <SheetHost onClose={onClose}>
      <ReasonForm {...form} onClose={onClose} />
    </SheetHost>
  );
}
