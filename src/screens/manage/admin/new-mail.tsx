import { useMutation } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { Field, Section, useLeaveGuard } from '@/components/form';
import { Swap } from '@/components/motion';
import { Segmented } from '@/components/segmented';
import { space } from '@/constants/theme';
import { firstName, useMe } from '@/hooks/use-me';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';

import { LookSwitch, MailBody, MailPreview } from './mail-editor';
import { AdminScreen, Submit, useWide } from './panes';
import { threadHref } from './thread';

const m = (key: string) => t(`manage.talk.mail.${key}`);

/**
 * "Neue Mail" (/manage/admin/mail): we write first, to any address, such as a business that is not on mitda yet
 * (convex/threads.ts `adminStart`). One letter (An, Betreff, the text with its marks) and the mail as it arrives:
 * beside it at the desk, behind "Vorschau" on a phone (mock-up mail-composer.html). Sent, the page gives way to the
 * conversation, where the replies come in.
 */
export function AdminNewMail() {
  const start = useMutation(api.threads.adminStart);
  const router = useRouter();
  const wide = useWide();
  const me = firstName(useMe()?.name ?? undefined);
  const { busy, error, run } = useRun();
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [plain, setPlain] = useState(true);
  const [tab, setTab] = useState<'write' | 'see'>('write');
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

  const letter = (
    <MailBody
      value={body}
      onChange={setBody}
      label={t('manage.talk.newMail.body')}
      placeholder={t('manage.talk.newMail.bodyPlaceholder')}
      footer={t('manage.talk.newMail.footer')}
      head={[
        <Field key="to" bare label={t('manage.talk.newMail.to')} value={email} onChangeText={setEmail} placeholder={t('manage.talk.newMail.toPlaceholder')} keyboardType="email-address" autoCapitalize="none" autoComplete="email" maxLength={254} />,
        <Field key="subject" bare label={t('manage.talk.newMail.subject')} value={subject} onChangeText={setSubject} placeholder={t('manage.talk.newMail.subjectPlaceholder')} autoCapitalize="sentences" maxLength={200} />,
      ]}
    />
  );
  const preview = (
    <View style={{ gap: space.md }}>
      <LookSwitch plain={plain} onChange={setPlain} />
      <MailPreview subject={subject} body={body} plain={plain} me={me} />
    </View>
  );

  return (
    <AdminScreen title={t('manage.talk.newMail.title')} broad>
      {wide ? (
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.xl }}>
          <View style={{ flex: 3 }}>{letter}</View>
          <View style={{ flex: 2, gap: space.sm }}>
            <SectionHeader title={m('arrives')} />
            {preview}
          </View>
        </View>
      ) : (
        <>
          <Segmented
            options={[
              { value: 'write', label: m('write') },
              { value: 'see', label: m('see') },
            ]}
            value={tab}
            onChange={setTab}
          />
          <Swap id={tab}>{tab === 'write' ? letter : preview}</Swap>
        </>
      )}
      <Submit label={t('manage.talk.newMail.send')} busyLabel={t('manage.talk.newMail.sending')} busy={busy} disabled={!email.trim() || !subject.trim() || !body.trim()} error={error} onPress={send}>
        <Button
          variant="plain"
          label={t('common.discard')}
          onPress={() => {
            allow();
            router.back();
          }}
        />
      </Submit>
    </AdminScreen>
  );
}
