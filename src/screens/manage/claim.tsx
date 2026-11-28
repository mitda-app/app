import { useMutation, useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { FormScreen, ListRow, Section } from '@/components/form';
import { LegalNote } from '@/components/legal';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';

import { Sent, useContact } from './join';
import { Page, PageState } from './page';
import { queryClock } from '@/utils/clock';

/** /manage/claim/[place]: "Das ist mein Place" for a place that has no organizer yet. */
export function ManageClaim({ placeId }: { placeId: string }) {
  const router = useRouter();
  // Fixed per mount so the subscription isn't recreated every render.
  const [now] = useState(() => queryClock());
  const place = useQuery(api.places.get, { id: placeId, now });
  const state = useQuery(api.requests.claimState, { placeId });
  const submitClaim = useMutation(api.requests.submitClaim);
  const contact = useContact();
  const [sent, setSent] = useState(false);
  const { busy, error, run } = useRun();
  const title = t('manage.requests.claimTitle');

  if (!place) return <PageState title={title} loading={place === undefined} back={t('manage.shell.title')} onBack={() => router.replace('/manage' as Href)} />;
  // 'pending' also covers coming back to a request that is already in.
  if (sent || state === 'pending') {
    return (
      <Page title={title}>
        <Sent />
      </Page>
    );
  }

  const submit = async () => {
    if (await run(() => submitClaim({ placeId, ...contact.values }))) setSent(true);
  };

  return (
    <FormScreen title={title} submitLabel={t('manage.requests.submit')} onSubmit={submit} busy={busy} error={error}>
      <Section footer={t('manage.requests.claimIntro')}>
        <ListRow icon="store" title={place.name} subtitle={place.address} />
      </Section>
      {contact.section}
      <LegalNote note="partnerRequest" />
    </FormScreen>
  );
}
