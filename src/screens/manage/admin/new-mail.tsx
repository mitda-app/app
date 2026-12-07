import { useMutation } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { BODY_MAX } from '@convex/lib/reply';
import { Button } from '@/components/button';
import { Field, Section, SwitchRow, useLeaveGuard } from '@/components/form';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';

import { Actions } from '../page';
import { AdminScreen, Submit, useWide } from './panes';
import { threadHref } from './thread';

/**
 * "Neue Mail" (/manage/admin/mail): we write first, to any address, such as a business that is not on mitda yet
 * (convex/threads.ts `adminStart`). Sent, the page gives way to the conversation, where the replies come in.
 */
export function AdminNewMail() {
  const start = useMutation(api.threads.adminStart);
  const router = useRouter();
  const wide = useWide();
  const { busy, error, run } = useRun();
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [plain, setPlain] = useState(true);
  const allow = useLeaveGuard(!!(email || subject || body));

  const send = async () => {
    let id = '';
    const ok = await run(async () => {
      id = await start({ email, subject, body, plain });
    }, t('manage.talk.newMail.sent'));
    if (!ok) return;
    allow();
    router.replace(wide ? (`/manage/admin/talk?c=${id}` as Href) : threadHref({ threadId: id }));
  };

  return (
    <AdminScreen title={t('manage.talk.newMail.title')}>
      <Section footer={t('manage.talk.newMail.footer')}>
        <Field label={t('manage.talk.newMail.to')} value={email} onChangeText={setEmail} placeholder={t('manage.talk.newMail.toPlaceholder')} keyboardType="email-address" autoCapitalize="none" autoComplete="email" maxLength={254} />
        <Field label={t('manage.talk.newMail.subject')} value={subject} onChangeText={setSubject} placeholder={t('manage.talk.newMail.subjectPlaceholder')} autoCapitalize="sentences" maxLength={200} />
        <Field multiline label={t('manage.talk.newMail.body')} value={body} onChangeText={setBody} placeholder={t('manage.talk.newMail.bodyPlaceholder')} maxLength={BODY_MAX} />
      </Section>
      <Section>
        <SwitchRow icon="mail" label={t('manage.talk.newMail.plain')} hint={t('manage.talk.newMail.plainHint')} value={plain} onValueChange={setPlain} />
      </Section>
      <Submit label={t('manage.talk.newMail.send')} busyLabel={t('manage.talk.newMail.sending')} busy={busy} disabled={!email.trim() || !subject.trim() || !body.trim()} error={error} onPress={send} />
      <Actions>
        <Button
          variant="plain"
          label={t('account.cancel')}
          onPress={() => {
            allow();
            router.back();
          }}
        />
      </Actions>
    </AdminScreen>
  );
}
