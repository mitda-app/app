import { useAuthActions } from '@convex-dev/auth/react';
import { useMutation } from 'convex/react';
import { useState, type ReactNode } from 'react';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { ChoiceChips, Field, Section, SwitchRow } from '@/components/form';
import { HoldToConfirm } from '@/components/hold-to-confirm';
import { Appear } from '@/components/motion';
import { Sheet, useGoBack } from '@/components/sheet';
import { interestsOf, useMe } from '@/hooks/use-me';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { CATEGORIES, type Category } from '@/utils/categories';
import { LessList } from '@/screens/feed/why-sheet';
import { nameRefused } from '@/utils/names';
import { errorCode } from '@/utils/manage-error';
import { forgetPushToken } from '@/utils/push';

/** Saves a profile change and closes the sheet. */
function useSave() {
  const close = useGoBack();
  const update = useMutation(api.users.updateProfile);
  const { run, busy, error, setError, fail } = useRun();
  const save = async (args: Parameters<typeof update>[0]) => {
    if (await run(() => update(args))) close();
    // `useRun` speaks the dashboard's error codes; these sheets have one line of their own.
    else setError(t('setup.error'));
  };
  return { save, busy, error, fail };
}

/** The profile sheets' frame: the same sheet as the age question, with the error and one save button. */
function EditSheet({ title, busy, error, onSubmit, children }: { title: string; busy: boolean; error?: string; onSubmit: () => void; children: ReactNode }) {
  return (
    <Sheet title={title} status={{ text: error, error: true }} actions={<Button label={t('common.save')} busy={busy} onPress={onSubmit} />}>
      {children}
    </Sheet>
  );
}

/** Change your name (account tab → Name): a sheet like the age question, not the setup poster. */
export function EditName() {
  const me = useMe();
  const { save, busy, error, fail } = useSave();
  const [typed, setTyped] = useState<string>();
  const name = typed ?? me?.name ?? '';
  return (
    <EditSheet title={t('account.name')} busy={busy} error={error} onSubmit={() => (name.trim() ? (nameRefused(name, true) ? fail(nameRefused(name, true)!) : save({ name })) : fail(t('account.nameMissing')))}>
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
        <Appear>
          <Section>
            <ChoiceChips options={CATEGORIES.map((c) => ({ value: c, label: t(`category.${c}`) }))} value={interests} onChange={setPicked} />
          </Section>
        </Appear>
      )}
      {/* "Weniger davon": what they turned down on a pick, each to take back. */}
      <LessList />
    </EditSheet>
  );
}

/** Delete the account (App Store / GDPR): the same sheet as name and interests, the notice, then a hold like redeeming a deal. */
/** "Abmelden?": a plain button, not a hold, because signing out loses nothing and you can sign in again. */
export function SignOut() {
  const close = useGoBack();
  const { signOut } = useAuthActions();
  const { run, busy, error, setError } = useRun();
  const confirm = async () => {
    const done = await run(async () => {
      // The token goes first: once signed out, the server can't tell whose it was.
      await forgetPushToken();
      await signOut();
    });
    if (done) close();
    else setError(t('setup.error'));
  };
  return (
    <Sheet
      title={t('account.signOutTitle')}
      body={t('account.signOutConfirm')}
      status={{ text: error, error: true }}
      actions={<Button label={t('account.signOut')} busy={busy} onPress={confirm} />}
    />
  );
}

export function DeleteAccount() {
  const close = useGoBack();
  const deleteAccount = useMutation(api.users.deleteAccount);
  const { signOut } = useAuthActions();
  // A Place's last owner can't go before someone else owns it: that reason is said, not the general line.
  const { run, busy, error } = useRun((e) => (errorCode(e) === 'last owner' ? t('manage.error.lastOwner') : t('setup.error')));
  const confirm = async () => {
    const done = await run(async () => {
      // The token goes first: once deleted, the server can't tell whose it was.
      await forgetPushToken();
      await deleteAccount();
      await signOut();
    });
    if (done) close();
  };
  return (
    <Sheet
      title={t('account.deleteTitle')}
      body={t('account.deleteConfirm')}
      status={{ text: error, error: true }}
      actions={
        <HoldToConfirm
          destructive
          holdLabel={t('account.deleteHold')}
          label={t('account.deleteConfirmAction')}
          ask={{ title: t('account.deleteTitle'), body: t('account.deleteConfirm'), yes: t('account.deleteConfirmAction'), cancel: t('common.cancel') }}
          busy={busy}
          onConfirm={confirm}
        />
      }
    />
  );
}
