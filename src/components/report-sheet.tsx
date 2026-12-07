// "Stimmt was nicht?": the report form of an event or place page (docs/tech/LEGAL.md#reports), and "Melden" about one
// person in a round (docs/tech/SOCIAL.md), which goes to rounds.report instead of the HTTP endpoint.
import { useAuthToken } from '@convex-dev/auth/react';
import { useMutation } from 'convex/react';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useState } from 'react';
import { KeyboardAvoidingView } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { EMAIL_MAX, isEmail, NAME_MAX, NOTE_MAX, reasonsFor, ROUND_REASONS, type Reason, type ReportKind } from '@convex/lib/report';
import { Button } from '@/components/button';
import { ChoiceChips, Field, Section } from '@/components/form';
import { Appear, slide } from '@/components/motion';
import { Page } from '@/components/page';
import { ScreenMessage } from '@/components/screen-state';
import { useGoBack } from '@/components/sheet';
import { StatusLine } from '@/components/status-line';
import { space } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { postReport } from '@/utils/site';
import { noteReview } from '@/utils/store-review';

/**
 * The /report page. Sent: the form gives way to a thank-you line. `kind: 'round'`: about one person in the round
 * (`about`, the host when unset; `name` for the title), with the round's reasons and no DSA notice. An event or place's
 * `name`, when given, opens the subtitle so the form says what it is about.
 * @use The body of the pushed page `/report` (`src/app/report.tsx`). Screens open that route: `reportItem` in a page's ··· menu, "Melden" on a round page.
 * @not Rendered inside another screen or in a sheet: a sheet can't scroll, so the keyboard covers the send button. A second report form: add the kind here.
 * @limit A pushed page despite its name: it brings its own `Page`.
 */
export function ReportSheet(props: { kind: ReportKind; id: string; name?: string } | { kind: 'round'; id: string; about?: string; name: string }) {
  const { id } = props;
  const back = useGoBack();
  // Android: the view measures from below the header, so the keyboard's overlap is short by the header's height.
  const headerHeight = useHeaderHeight();
  const accessToken = useAuthToken();
  const reportRound = useMutation(api.rounds.report);
  const { busy, error, run, fail } = useRun();
  const [reason, setReason] = useState<string>();
  const [note, setNote] = useState('');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [sent, setSent] = useState(false);
  // The DSA notice (Art. 16): a written reason is required; name and email are welcome (Art. 16(2)(c)), and sending
  // carries the good-faith statement shown above the button (Art. 16(2)(d)). The everyday reasons get none of it.
  const dsa = reason === 'illegal';
  const mail = dsa ? email.trim() : '';

  const submit = async () => {
    if (!reason) return;
    if (mail && !isEmail(mail)) return fail(t('report.badEmail'));
    const text = note.trim() || undefined;
    const send =
      props.kind === 'round'
        ? () => reportRound({ roundId: id as Id<'rounds'>, userId: props.about as Id<'users'> | undefined, reason, note: text })
        : () => postReport({ kind: props.kind, id, reason: reason as Reason, note: text, email: mail || undefined, ...(dsa && { name: name.trim() || undefined, goodFaith: true }) }, accessToken);
    if (await run(send)) {
      setSent(true);
      noteReview('report');
    }
  };
  const reasons =
    props.kind === 'round'
      ? ROUND_REASONS.map((r) => ({ value: r as string, label: t(`report.round.${r}`) }))
      : reasonsFor(props.kind).map((r) => ({ value: r as string, label: t(`report.reason.${r}`) }));

  if (sent) return <ScreenMessage icon="message-bottle" title={t('report.thanks')} body={mail ? t('report.thanksMail') : undefined} action={{ label: t('common.goBack'), onPress: back }} />;
  const form = (
    // A page, not a sheet: a sheet can't scroll, so the keyboard covered the send button. Dragging down puts the keyboard away.
    <Page
      title={props.kind === 'round' ? t('social.rounds.reportTitle', { name: props.name }) : t('report.link')}
      subtitle={props.kind === 'round' ? t('social.rounds.reportBody') : props.name ? t('report.bodyNamed', { name: props.name }) : t('report.body')}
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode={process.env.EXPO_OS === 'ios' ? 'interactive' : 'on-drag'}>
      <Section footer={dsa ? t('report.goodFaith') : undefined}>
        <ChoiceChips single options={reasons} value={reason ? [reason] : []} onChange={([r]) => setReason(r)} />
        <Field label={t(dsa ? 'report.noteIllegal' : 'report.note')} value={note} onChangeText={setNote} placeholder={props.kind === 'round' || dsa ? undefined : t('report.notePlaceholder')} multiline maxLength={NOTE_MAX} />
        {dsa ? (
          <Appear key="name">
            <Field label={t('report.name')} hint={t('report.nameHint')} value={name} onChangeText={setName} autoComplete="name" maxLength={NAME_MAX} />
          </Appear>
        ) : null}
        {dsa ? (
          <Appear key="email">
            <Field label={t('report.email')} hint={t('report.emailHint')} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" maxLength={EMAIL_MAX} />
          </Appear>
        ) : null}
      </Section>
      {/* The name and email fields and the good-faith line come and go above: the button glides with the section's edge.
          The error line takes room only while it shows, and the button glides down for it. Not ready (no reason, or the DSA notice without its
          reason in words): the button is off, so there is nothing to explain. */}
      <Animated.View layout={slide} style={{ gap: space.sm }}>
        <StatusLine text={error} error />
        <Animated.View layout={slide}>
          <Button label={t('report.send')} busy={busy} disabled={!reason || (dsa && !note.trim())} onPress={submit} />
        </Animated.View>
      </Animated.View>
    </Page>
  );
  // Android draws edge to edge, so the window no longer shrinks for the keyboard (iOS insets the scroll view itself).
  return process.env.EXPO_OS === 'android' ? (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={headerHeight} style={{ flex: 1 }}>
      {form}
    </KeyboardAvoidingView>
  ) : (
    form
  );
}
