import { useMutation, useQuery } from 'convex/react';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { Field, ListRow, Section } from '@/components/form';
import { Message } from '@/components/screen-state';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { space, touchTarget } from '@/constants/theme';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';
import { errorText } from '@/utils/manage-error';

import { Page } from './page';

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

/** /manage/join: one short form, then the caller's own requests with their state. */
export function ManageJoin() {
  const submitJoin = useMutation(api.requests.submitJoin);
  const mine = useQuery(api.requests.mine);
  const [venueName, setVenueName] = useState('');
  const [address, setAddress] = useState('');
  const [contactName, setContactName] = useState('');
  const [contact, setContact] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string>();

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError(undefined);
    try {
      await submitJoin({ venueName, address, contactName, contact, message });
      haptic.success();
      setSent(true);
    } catch (e) {
      haptic.error();
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <Page title={t('manage.requests.joinTitle')}>
      {sent ? (
        <Sent />
      ) : (
        <>
          <Section footer={t('manage.requests.claimHint')}>
            <Field label={t('manage.requests.venueName')} value={venueName} onChangeText={setVenueName} maxLength={80} />
            <Field label={t('manage.requests.address')} value={address} onChangeText={setAddress} maxLength={200} />
          </Section>
          <Section title={t('manage.requests.contactTitle')}>
            <Field label={t('manage.requests.contactName')} value={contactName} onChangeText={setContactName} maxLength={80} />
            <Field label={t('manage.requests.contact')} value={contact} onChangeText={setContact} autoCapitalize="none" maxLength={120} />
            <Field label={t('manage.requests.message')} value={message} onChangeText={setMessage} multiline maxLength={500} />
          </Section>
          <View style={{ gap: space.sm }}>
            {error ? (
              <ThemedText variant="subhead" tone="destructive" accessibilityLiveRegion="polite">
                {error}
              </ThemedText>
            ) : null}
            <View aria-busy={busy}>
              <Button label={busy ? t('manage.requests.sending') : t('manage.requests.submit')} onPress={submit} />
            </View>
          </View>
        </>
      )}

      <Section title={t('manage.requests.mine')} footer={mine?.length === 0 ? t('manage.requests.none') : undefined}>
        {mine ? (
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
        ) : (
          <Skeleton height={touchTarget * 2} />
        )}
      </Section>
    </Page>
  );
}
