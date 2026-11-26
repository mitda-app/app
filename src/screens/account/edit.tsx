import { useMutation } from 'convex/react';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { ChoiceChips, Field, Section, SwitchRow } from '@/components/form';
import { Sheet, useCloseSheet } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { interestsOf, useMe } from '@/hooks/use-me';
import { t } from '@/i18n';
import { CATEGORIES, type Category } from '@/screens/feed/filters';
import { haptic } from '@/utils/haptics';

/** Saves a profile change and closes the sheet. */
function useSave() {
  const close = useCloseSheet();
  const update = useMutation(api.users.updateProfile);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const save = async (args: Parameters<typeof update>[0]) => {
    setBusy(true);
    setError(undefined);
    try {
      await update(args);
      haptic.success();
      close();
    } catch {
      haptic.error();
      setError(t('setup.error'));
    } finally {
      setBusy(false);
    }
  };
  return { save, busy, error, setError };
}

/** The profile sheets' frame: the same sheet as the age question, with the error and one save button. */
function EditSheet({ title, busy, error, onSubmit, children }: { title: string; busy: boolean; error?: string; onSubmit: () => void; children: ReactNode }) {
  return (
    <Sheet title={title}>
      {children}
      <View style={{ gap: space.sm }}>
        {error ? (
          <ThemedText variant="subhead" tone="destructive" accessibilityLiveRegion="polite">
            {error}
          </ThemedText>
        ) : null}
        <View aria-busy={busy}>
          <Button label={busy ? t('manage.shell.saving') : t('manage.shell.save')} onPress={() => (busy ? undefined : onSubmit())} />
        </View>
      </View>
    </Sheet>
  );
}

/** Change your name (account tab → Name): a sheet like the age question, not the setup poster. */
export function EditName() {
  const me = useMe();
  const { save, busy, error, setError } = useSave();
  const [typed, setTyped] = useState<string>();
  const name = typed ?? me?.name ?? '';
  return (
    <EditSheet
      title={t('account.name')}
      busy={busy}
      error={error}
      onSubmit={() => (name.trim() ? save({ name }) : setError(t('account.nameMissing')))}>
      <Section>
        <Field
          label={t('setup.nameAsk')}
          value={name}
          onChangeText={setTyped}
          placeholder={t('setup.namePlaceholder')}
          autoCapitalize="words"
          maxLength={30}
          hint={t('setup.nameHint')}
        />
      </Section>
    </EditSheet>
  );
}

/** Change your interests (account tab → Interessen): "everything" as a switch, otherwise the categories as chips. */
export function EditInterests() {
  const me = useMe();
  const { save, busy, error } = useSave();
  const [switched, setSwitched] = useState<boolean>();
  const [picked, setPicked] = useState<Category[]>();
  const all = switched ?? me?.allInterests ?? false;
  const interests = picked ?? (me ? interestsOf(me) : []);
  return (
    <EditSheet
      title={t('account.interests')}
      busy={busy}
      error={error}
      // Every chip picked means "everything" too, like in setup.
      onSubmit={() => save({ interests: all ? [] : interests, allInterests: all || interests.length === CATEGORIES.length })}>
      <Section footer={t('account.allHint')}>
        <SwitchRow label={t('setup.everything')} value={all} onValueChange={setSwitched} />
      </Section>
      {all ? null : (
        <Section>
          <ChoiceChips options={CATEGORIES.map((c) => ({ value: c, label: t(`category.${c}`) }))} value={interests} onChange={setPicked} />
        </Section>
      )}
    </EditSheet>
  );
}
