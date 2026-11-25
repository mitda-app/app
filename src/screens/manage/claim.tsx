import { useMutation, useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { Field, FormScreen, ListRow, Section } from '@/components/form';
import { DetailState } from '@/components/screen-state';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';
import { errorText } from '@/utils/manage-error';

import { Sent } from './join';
import { Page } from './page';

/** /manage/claim/[place]: "Das ist mein Laden" for a place that has no organizer yet. */
export function ManageClaim({ placeId }: { placeId: string }) {
  const router = useRouter();
  // Fixed per mount so the subscription isn't recreated every render.
  const [now] = useState(() => Date.now());
  const place = useQuery(api.places.get, { id: placeId, now });
  const state = useQuery(api.requests.claimState, { placeId });
  const submitClaim = useMutation(api.requests.submitClaim);
  const [contactName, setContactName] = useState('');
  const [contact, setContact] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string>();

  if (!place) {
    return (
      <DetailState
        loading={place === undefined}
        notFound={{ title: t('common.notFound'), back: t('manage.shell.title'), onBack: () => router.replace('/manage' as Href) }}
      />
    );
  }
  // 'pending' also covers coming back to a request that is already in.
  if (sent || state === 'pending') {
    return (
      <Page title={t('manage.requests.claimTitle')}>
        <Sent />
      </Page>
    );
  }

  const submit = async () => {
    setBusy(true);
    setError(undefined);
    try {
      await submitClaim({ placeId, contactName, contact, message });
      haptic.success();
      setSent(true);
    } catch (e) {
      haptic.error();
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <FormScreen title={t('manage.requests.claimTitle')} submitLabel={t('manage.requests.submit')} onSubmit={submit} busy={busy} error={error}>
      <Section footer={t('manage.requests.claimIntro')}>
        <ListRow icon="store" title={place.name} subtitle={place.address} />
      </Section>
      <Section title={t('manage.requests.contactTitle')}>
        <Field label={t('manage.requests.contactName')} value={contactName} onChangeText={setContactName} maxLength={80} />
        <Field label={t('manage.requests.contact')} value={contact} onChangeText={setContact} autoCapitalize="none" maxLength={120} />
        <Field label={t('manage.requests.message')} value={message} onChangeText={setMessage} multiline maxLength={500} />
      </Section>
    </FormScreen>
  );
}
