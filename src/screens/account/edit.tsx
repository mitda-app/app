import { useAuthActions } from '@convex-dev/auth/react';
import { useMutation, useQuery } from 'convex/react';
import { reloadAppAsync } from 'expo';
import Constants from 'expo-constants';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { FEEDBACK_KINDS, FEEDBACK_MAX, type FeedbackKind } from '@convex/lib/feedback';
import { Button } from '@/components/button';
import { ChoiceChips, Field, ListRow, Section } from '@/components/form';
import { HoldToConfirm } from '@/components/hold-to-confirm';
import { Sheet, useGoBack } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { space } from '@/constants/theme';
import { firstName, interestsOf, useMe } from '@/hooks/use-me';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { revierSummary, useRevier } from '@/screens/account/revier';
import { signInSummary } from '@/screens/account/sign-ins';
import { Sticker } from '@/screens/setup';
import { CONTACT } from '@/screens/site/shell';
import { CATEGORIES, GROUP_KEYS, categoriesOfGroups, groupsOf, type Group } from '@/utils/categories';
import { guestToken } from '@/utils/guest';
import { errorCode } from '@/utils/manage-error';
import { nameRefused } from '@/utils/names';
import { people } from '@/utils/people';
import { savedLanguage, saveLanguage, type Language } from '@/utils/prefs';
import { forgetPushToken } from '@/utils/push';

/** Saves a profile change and closes the sheet: a toast says what it changes, with the way back to `before`. */
function useSave() {
  const close = useGoBack();
  const toast = useToast();
  const update = useMutation(api.users.updateProfile);
  const { run, busy, error, setError, fail } = useRun();
  const save = async (args: Parameters<typeof update>[0], done: string, before?: Parameters<typeof update>[0]) => {
    if (await run(() => update(args))) {
      close();
      toast.show(done, before ? { undo: () => void update(before).catch(() => toast.show(t('common.error'))) } : undefined);
    }
    // `useRun` speaks the dashboard's error codes; these sheets have one line of their own.
    else setError(t('setup.error'));
  };
  return { save, busy, error, fail };
}

/** The profile sheets' frame: the error line and one save button, with a quiet second action under it when there is one. */
function EditSheet({ title, busy, error, onSubmit, more, children }: { title: string; busy: boolean; error?: string; onSubmit: () => void; more?: ReactNode; children: ReactNode }) {
  return (
    <Sheet
      title={title}
      status={{ text: error, error: true }}
      actions={
        <>
          <Button label={t('common.save')} busy={busy} onPress={onSubmit} />
          {more}
        </>
      }>
      {children}
    </Sheet>
  );
}

/**
 * Change your name (/profile-name). The line from Konto ("Lena ist mitda.") stands over the field and follows the
 * typing: one line that shrinks to fit, so the sheet never changes height while someone types.
 */
export function EditName() {
  const me = useMe();
  const { save, busy, error, fail } = useSave();
  const [typed, setTyped] = useState<string>();
  const name = typed ?? me?.name ?? '';
  const first = firstName(name);
  const submit = () => (name.trim() ? (nameRefused(name, true) ? fail(nameRefused(name, true)!) : save({ name }, t('konto.saved.name'), me?.name ? { name: me.name } : undefined)) : fail(t('account.nameMissing')));
  return (
    <EditSheet title={t('setup.nameAsk')} busy={busy} error={error} onSubmit={submit}>
      <View style={{ gap: space.md }}>
        <ThemedText variant="displaySmall" tone="secondaryLabel" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} accessibilityLiveRegion="polite">
          {first ? t('setup.isIn', { name: first }) : t('setup.youAreIn')}
        </ThemedText>
        {/* The title names the field (Android keeps its outlined label). */}
        <Field
          label={t('account.name')}
          hideLabel
          flush
          value={name}
          onChangeText={setTyped}
          placeholder={t('setup.namePlaceholder')}
          autoCapitalize="words"
          maxLength={30}
          hint={t('konto.nameBody')}
          onSubmit={submit}
        />
      </View>
    </EditSheet>
  );
}

/**
 * Change your interests (/profile-interests): the stickers of the setup and of Konto's own line, picked by tapping.
 * "Einfach alles zeigen" saves "everything", which also covers categories that come later; so does picking every one.
 */
export function EditInterests() {
  const me = useMe();
  const { save, busy, error } = useSave();
  // Asked in groups, like setup; saved as every category of the picked ones.
  const [picked, setPicked] = useState<Group[]>();
  const groups = picked ?? groupsOf(me ? interestsOf(me) : []);
  const toggle = (g: Group) => setPicked(groups.includes(g) ? groups.filter((x) => x !== g) : [...groups, g]);
  const all = groups.length === GROUP_KEYS.length;
  const interests = categoriesOfGroups(groups);
  // What was picked before, as the toast's way back.
  const was = me ? interestsOf(me) : undefined;
  const before = was ? (was.length === CATEGORIES.length ? { interests: [], allInterests: true } : { interests: was, allInterests: false }) : undefined;
  return (
    <EditSheet
      title={t('konto.interestsTitle')}
      busy={busy}
      error={error}
      onSubmit={() => save({ interests: all ? [] : interests, allInterests: all }, t('konto.saved.interests'), before)}
      // Gone once everything is picked: there is nothing left for it to do.
      more={all ? null : <Button variant="plain" label={t('konto.interestsAll')} disabled={busy} onPress={() => save({ interests: [], allInterests: true }, t('konto.saved.interests'), before)} />}>
      <View accessibilityRole="list" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {GROUP_KEYS.map((g, i) => (
          <Sticker key={g} canvas group={g} index={i} on={groups.includes(g)} onPress={() => toggle(g)} />
        ))}
      </View>
    </EditSheet>
  );
}

/** "Abmelden?" (/sign-out): says which account, then a plain button, not a hold: signing out loses nothing. */
export function SignOut() {
  const close = useGoBack();
  const toast = useToast();
  const { signOut } = useAuthActions();
  const ways = useQuery(api.users.signIns, {});
  const { run, busy, error, setError } = useRun();
  const confirm = async () => {
    const done = await run(async () => {
      // The token goes first: once signed out, the server can't tell whose it was.
      await forgetPushToken();
      await signOut();
    });
    if (done) {
      close();
      toast.show(t('konto.saved.signedOut'));
    } else setError(t('setup.error'));
  };
  const account = signInSummary(ways);
  return (
    <Sheet
      title={t('account.signOutTitle')}
      // Fast data, and the line is two lines long either way: the sheet keeps its height when the account's name arrives.
      body={account ? t('konto.signOutAs', { email: account }) : t('account.signOutConfirm')}
      status={{ text: error, error: true }}
      actions={<Button variant="tonal" label={t('account.signOut')} busy={busy} onPress={confirm} />}
    />
  );
}

/**
 * Delete the account (/delete-account; App Store, GDPR): what is gone as a list in the person's own terms (their crew
 * by name, their plans, what they saved, their Revier), then the hold. A Place's last owner can't go before someone
 * else owns it: that reason is said, not the general line.
 */
export function DeleteAccount() {
  const close = useGoBack();
  const toast = useToast();
  const deleteAccount = useMutation(api.users.deleteAccount);
  const { signOut } = useAuthActions();
  const crew = useQuery(api.crew.list, {});
  const revier = useRevier();
  const { run, busy, error } = useRun((e) => (errorCode(e) === 'last owner' ? t('manage.error.lastOwner') : t('setup.error')));
  const confirm = async () => {
    const done = await run(async () => {
      // The token goes first: once deleted, the server can't tell whose it was.
      await forgetPushToken();
      await deleteAccount();
      await signOut();
    });
    if (!done) return;
    close();
    toast.show(t('konto.saved.deleted'));
  };
  const names = crew?.members.map((m) => m.name) ?? [];
  return (
    <Sheet
      title={t('account.deleteTitle')}
      body={t('konto.gone.body')}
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
      }>
      <Section tiles>
        <ListRow icon="vote" title={t('konto.gone.plans')} />
        <ListRow icon="saved" title={t('konto.gone.saved')} />
        {/* The person's own rows arrive a moment later and slide in above the button. */}
        {names.length ? <ListRow key="crew" icon="crew" title={t('konto.gone.crew', { names: people(names) })} /> : null}
        {revier?.places.length ? <ListRow key="revier" icon="where" title={t('konto.gone.revier', { summary: revierSummary(revier) })} /> : null}
      </Section>
    </Sheet>
  );
}

/**
 * "Feedback an uns" (/feedback): what kind, a few lines, send. In the app, because a mail link is a dead end for
 * everyone without a mail app set up. It reaches our inbox (convex/feedback.ts); past the day's limit the line names
 * the address instead.
 */
export function FeedbackSheet() {
  const close = useGoBack();
  const toast = useToast();
  const me = useMe();
  const send = useMutation(api.feedback.send);
  const [kind, setKind] = useState<FeedbackKind>('missing');
  const [text, setText] = useState('');
  const { run, busy, error, fail } = useRun((e) => (errorCode(e) === 'rate limited' ? t('konto.feedback.limit', { mail: CONTACT }) : t('common.error')));
  const submit = async () => {
    if (!text.trim()) return fail(t('konto.feedback.missing'));
    const done = await run(() => send({ kind, text, version: Constants.expoConfig?.version ?? '', platform: process.env.EXPO_OS ?? '', guestToken: guestToken() }));
    if (!done) return;
    close();
    toast.show(t('konto.feedback.done'));
  };
  return (
    <Sheet
      title={t('konto.feedback.title')}
      status={{ text: error, error: true }}
      actions={<Button icon="send" label={t('konto.feedback.send')} busy={busy} onPress={submit} />}
      footnote={t(me ? 'konto.feedback.noteAccount' : 'konto.feedback.note')}>
      <Section>
        <ChoiceChips single options={FEEDBACK_KINDS.map((k) => ({ value: k, label: t(`konto.feedback.kind.${k}`) }))} value={[kind]} onChange={([next]) => next && setKind(next)} />
        <Field label={t('konto.feedback.label')} value={text} onChangeText={setText} multiline maxLength={FEEDBACK_MAX} />
      </Section>
    </Sheet>
  );
}

const LANGUAGES: readonly Language[] = ['system', 'de', 'en'];
/** Each language in its own name, so it can be found from the other one. */
export const languageName = (language: Language) => (language === 'de' ? 'Deutsch' : language === 'en' ? 'English' : t('settings.system'));

/**
 * "Welche Sprache?" (/language): pick, then confirm with the button, because the app restarts for it (texts and date
 * formats are read once at startup). Before 1.47 a tap on the control restarted at once.
 */
export function LanguageSheet() {
  const saved = savedLanguage();
  const [picked, setPicked] = useState(saved);
  const apply = () => {
    saveLanguage(picked);
    if (process.env.EXPO_OS === 'web') window.location.reload();
    else reloadAppAsync().catch(() => {});
  };
  return (
    <Sheet title={t('konto.language.title')} body={t('konto.language.body')} actions={<Button label={t('konto.language.apply')} disabled={picked === saved} onPress={apply} />}>
      <Section>
        <ChoiceChips single options={LANGUAGES.map((l) => ({ value: l, label: languageName(l) }))} value={[picked]} onChange={([next]) => next && setPicked(next)} />
      </Section>
    </Sheet>
  );
}
