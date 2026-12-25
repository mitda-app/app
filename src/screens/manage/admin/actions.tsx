import { useMutation } from 'convex/react';
import { useRef, useState, type ComponentProps } from 'react';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';

import { Button } from '@/components/button';
import { ChoiceChips, Field, Section } from '@/components/form';
import { RouteSheet } from '@/components/route-sheet';
import { Sheet, SheetHost } from '@/components/sheet';
import { useToast } from '@/components/toast';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';
import { errorText } from '@/utils/manage-error';

import { useDecisions } from './inbox/decide';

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

export { SheetHost };

/**
 * One stored text in its sheet: the field, and a save that sends only this one and closes. `field`: the `Field`'s label
 * and limits. A venue's note and contact (venues/intern.tsx), the tip line of a place or event (tip.tsx).
 */
export function TextSheet({ field, stored, save, onClose }: { field: Omit<ComponentProps<typeof Field>, 'value' | 'onChangeText'>; stored: string; save: (text: string) => Promise<unknown>; onClose: () => void }) {
  const [text, setText] = useState(stored);
  const { busy, error, run } = useRun();
  const submit = async () => {
    if (await run(() => save(text), t('manage.admin.saved'))) onClose();
  };
  return (
    <RouteSheet onClose={onClose}>
      <Sheet
        title={field.label}
        status={{ text: error, error: true }}
        actions={<Button label={busy ? t('manage.shell.saving') : t('common.save')} busy={busy} disabled={text.trim() === stored.trim()} onPress={submit} />}>
        <Section>
          <Field {...field} value={text} onChangeText={setText} />
        </Section>
      </Sheet>
    </RouteSheet>
  );
}

type ReasonProps = {
  title: string;
  presets: readonly string[];
  /** Label of the sheet's one button: what happens. */
  action: string;
  /** Under the field; default: the reason goes to the venue. */
  hint?: string;
  /** Words to begin with. */
  start?: string;
  onSubmit: (reason: string | undefined) => void;
};

/** Asks why (reject, hide): preset reasons as chips, or free text. The reason goes to the venue. Sheet content. */
export function ReasonForm({ title, presets, action, hint = t('manage.admin.reasonHint'), start = '', onSubmit, onClose }: ReasonProps & { onClose?: () => void }) {
  const [reason, setReason] = useState(start);
  return (
    <Sheet title={title} onClose={onClose} actions={<Button label={action} onPress={() => onSubmit(reason.trim() || undefined)} />}>
      <Section>
        {presets.length > 0 ? <ChoiceChips options={presets.map((p) => ({ value: p, label: p }))} value={presets.includes(reason) ? [reason] : []} onChange={(picked) => setReason(picked.at(-1) ?? '')} /> : null}
        <Field label={t('manage.admin.reasonLabel')} hint={hint} value={reason} onChangeText={setReason} multiline maxLength={300} />
      </Section>
    </Sheet>
  );
}

/** `ReasonForm` in its own sheet. Mount it while it is open, so every use starts empty. */
export function ReasonSheet({ onClose, ...form }: ReasonProps & { onClose: () => void }) {
  return (
    <RouteSheet onClose={onClose}>
      <ReasonForm {...form} />
    </RouteSheet>
  );
}

/**
 * "Verwerfen": an admin's no to an event a source found (docs/tech/FINDS.md "Discarding a find"). Not a rejection:
 * nobody is told. The two chips are "only this one" and "read wrongly"; anything typed is a word to the model about
 * what to leave out at this source from now on.
 */
export function DiscardSheet({
  eventId,
  dates,
  onClose,
  onDone,
  commit,
}: {
  eventId: string;
  /** Several dates of one found event (inbox card): the others that go with it, and the ones taken out. */
  dates?: { keep: Id<'events'>[]; drop: Id<'events'>[] };
  onClose: () => void;
  onDone?: () => void;
  /** The inbox sends it itself, a moment later, so it can be taken back (./inbox/decide.ts `useDecide`). */
  commit?: (send: () => Promise<unknown>) => void;
}) {
  const run = useRowAction();
  const discardOne = useMutation(api.finds.discard);
  const { decideDates } = useDecisions();
  const discard = (a: { eventId: Id<'events'>; mode: 'once' | 'kind' | 'reread'; note?: string }) => (dates ? decideDates({ ...a, ...dates, approve: false }) : discardOne(a));
  const f = (key: string) => t(`manage.admin.finds.discard.${key}`);
  const [once, reread] = [f('once'), f('reread')];
  return (
    <ReasonSheet
      title={f('title')}
      presets={[once, reread]}
      action={f('action')}
      hint={f('hint')}
      onClose={onClose}
      onSubmit={(reason) => {
        onClose();
        onDone?.();
        const mode = reason === reread ? 'reread' : !reason || reason === once ? 'once' : 'kind';
        const send = () => discard({ eventId: eventId as Id<'events'>, mode, note: mode === 'kind' ? reason : undefined });
        if (commit) commit(send);
        else run(send, f(mode === 'reread' ? 'rereading' : 'done'));
      }}
    />
  );
}
