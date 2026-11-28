import { useMutation, useQuery } from 'convex/react';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { Field, ListRow, Section } from '@/components/form';
import { LegalNote } from '@/components/legal';
import { slide, Swap } from '@/components/motion';
import { pageContent } from '@/components/page';
import { Message } from '@/components/screen-state';
import { StatusLine } from '@/components/status-line';
import { space } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';

import { ListSkeleton, Page } from './page';

/** What happens next, shown after a join or claim request went out. */
export function Sent() {
  const router = useRouter();
  return (
    <Message
      icon="checked"
      title={t('manage.requests.sentTitle')}
      body={t('manage.requests.sentBody')}
      action={{ label: t('manage.requests.done'), onPress: () => router.back() }}
    />
  );
}

/** "How do we reach you?": the group the join and the claim form share. `values` are the mutation args. */
export function useContact() {
  const [contactName, setContactName] = useState('');
  const [contact, setContact] = useState('');
  const [message, setMessage] = useState('');
  return {
    values: { contactName, contact, message },
    section: (
      <Section title={t('manage.requests.contactTitle')}>
        <Field label={t('manage.requests.contactName')} value={contactName} onChangeText={setContactName} maxLength={80} />
        <Field label={t('manage.requests.contact')} value={contact} onChangeText={setContact} autoCapitalize="none" maxLength={120} />
        <Field label={t('manage.requests.message')} value={message} onChangeText={setMessage} multiline maxLength={500} />
      </Section>
    ),
  };
}

/** /manage/join: one short form, then the caller's own requests with their state. */
export function ManageJoin() {
  const submitJoin = useMutation(api.requests.submitJoin);
  const mine = useQuery(api.requests.mine);
  const { slug } = useCity();
  const [venueName, setVenueName] = useState('');
  const [address, setAddress] = useState('');
  const contact = useContact();
  const [sent, setSent] = useState(false);
  const { busy, error, run } = useRun();

  const submit = async () => {
    if (await run(() => submitJoin({ citySlug: slug, venueName, address, ...contact.values }))) setSent(true);
  };

  return (
    <Page title={t('manage.requests.joinTitle')}>
      {/* Sent: the form fades where it is, the answer rises into its place, the requests below glide up. */}
      <Swap id={sent ? 'sent' : 'form'} style={{ gap: pageContent.gap }}>
        {sent ? (
          <Sent />
        ) : (
          <>
            <Section footer={t('manage.requests.claimHint')}>
              <Field label={t('manage.requests.venueName')} value={venueName} onChangeText={setVenueName} maxLength={80} />
              <Field label={t('manage.requests.address')} value={address} onChangeText={setAddress} maxLength={200} />
            </Section>
            {contact.section}
            <View style={{ gap: space.sm }}>
              <StatusLine text={error} error />
              {/* An error line makes room above: the button and the note glide down instead of jumping. */}
              <Animated.View layout={slide} style={{ gap: space.sm }}>
                <Button label={busy ? t('manage.requests.sending') : t('manage.requests.submit')} onPress={submit} busy={busy} />
                <LegalNote note="partnerRequest" />
              </Animated.View>
            </View>
          </>
        )}
      </Swap>

      <Animated.View layout={slide}>
        <Section title={t('manage.requests.mine')}>
          {!mine ? (
            <View style={{ padding: space.lg }}>
              <ListSkeleton rows={2} thumb={false} />
            </View>
          ) : mine.length === 0 ? (
            <Message icon="inbox" title={t('manage.requests.none')} />
          ) : (
            mine.map((r) => (
              <ListRow
                key={r._id}
                title={r.venueName}
                subtitle={[
                  `${t(`manage.requests.kind.${r.kind}`)} · ${r.address}`,
                  r.rejectReason ? t('manage.requests.reason', { reason: r.rejectReason }) : null,
                ]
                  .filter(Boolean)
                  .join('\n')}
                badge={{ label: t(`manage.requests.status.${r.status}`), tone: r.status === 'pending' ? 'default' : 'muted' }}
              />
            ))
          )}
        </Section>
      </Animated.View>
    </Page>
  );
}
