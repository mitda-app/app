// "Stimmt was nicht?": the report form of an event or place page (docs/tech/LEGAL.md#reports).
import { useAuthToken } from '@convex-dev/auth/react';
import { useState } from 'react';
import Animated from 'react-native-reanimated';

import { EMAIL_MAX, isEmail, NOTE_MAX, reasonsFor, type Reason, type ReportKind } from '@convex/lib/report';
import { Button } from '@/components/button';
import { ChoiceChips, Field, Section } from '@/components/form';
import { Appear, slide } from '@/components/motion';
import { Page } from '@/components/page';
import { ScreenMessage } from '@/components/screen-state';
import { useCloseSheet } from '@/components/sheet';
import { StatusLine } from '@/components/status-line';
import { space } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { postReport } from '@/utils/site';

/** The /report page. Sent: the form gives way to a thank-you line. */
export function ReportSheet({ kind, id }: { kind: ReportKind; id: string }) {
  const back = useCloseSheet();
  const accessToken = useAuthToken();
  const { busy, error, run, fail } = useRun();
  const [reason, setReason] = useState<Reason>();
  const [note, setNote] = useState('');
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  // The DSA notice (Art. 16): a written reason is required, an email is welcome.
  const dsa = reason === 'illegal';
  const mail = dsa ? email.trim() : '';

  const submit = async () => {
    if (!reason) return fail(t('report.needReason'));
    if (dsa && !note.trim()) return fail(t('report.needNote'));
    if (mail && !isEmail(mail)) return fail(t('report.badEmail'));
    if (await run(() => postReport({ kind, id, reason, note: note.trim() || undefined, email: mail || undefined }, accessToken))) setSent(true);
  };

  if (sent) return <ScreenMessage icon="message-bottle" title={t('report.thanks')} body={mail ? t('report.thanksMail') : undefined} action={{ label: t('common.back'), onPress: back }} />;
  return (
    // A page, not a sheet: a sheet can't scroll, so the keyboard covered the send button. Dragging down puts the keyboard away.
    <Page title={t('report.title')} subtitle={t('report.body')} automaticallyAdjustKeyboardInsets keyboardDismissMode="interactive">
      <Section>
        <ChoiceChips single options={reasonsFor(kind).map((r) => ({ value: r, label: t(`report.reason.${r}`) }))} value={reason ? [reason] : []} onChange={([r]) => setReason(r)} />
        <Field label={t(dsa ? 'report.noteIllegal' : 'report.note')} value={note} onChangeText={setNote} multiline maxLength={NOTE_MAX} />
        {dsa ? (
          <Appear>
            <Field label={t('report.email')} hint={t('report.emailHint')} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" maxLength={EMAIL_MAX} />
          </Appear>
        ) : null}
      </Section>
      {/* The email field comes and goes above: the button glides with the section's edge. */}
      <Animated.View layout={slide} style={{ gap: space.sm }}>
        <StatusLine text={error} error reserve />
        <Button label={t('report.send')} busy={busy} onPress={submit} />
      </Animated.View>
    </Page>
  );
}
