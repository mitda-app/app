import { useMutation, useQuery } from 'convex/react';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { ListRow, Section } from '@/components/form';
import { Message } from '@/components/screen-state';
import { t } from '@/i18n';
import { formatDate } from '@/utils/format';

import { Page, PageSkeleton } from '../page';
import { Actions } from './actions';

/** /manage/admin/stale: published places nobody checked for 30 days, oldest first. */
export function AdminStale() {
  const router = useRouter();
  // Fixed per mount so the subscription isn't recreated every render.
  const [now] = useState(() => Date.now());
  const places = useQuery(api.admin.stale, { now });
  const updatePlace = useMutation(api.admin.updatePlace);
  const hide = useMutation(api.admin.hide);
  const title = t('manage.admin.stale');
  if (!places) {
    return (
      <Page title={title}>
        <PageSkeleton />
      </Page>
    );
  }
  if (places.length === 0) {
    return (
      <Page title={title}>
        <Message icon="checked" title={t('manage.admin.staleEmptyTitle')} body={t('manage.admin.staleEmpty')} />
      </Page>
    );
  }
  return (
    <Page title={title}>
      <Section>
        {places.map((p) => (
          <View key={p._id}>
            <ListRow
              title={p.name}
              subtitle={[p.address, p.organizerName, t('manage.admin.verifiedAt', { date: formatDate(p.verifiedAt) })].filter(Boolean).join('\n')}
              onPress={() => router.push({ pathname: '/p/[id]', params: { id: p._id } })}
            />
            <Actions
              actions={[
                { label: t('manage.admin.verified'), run: () => updatePlace({ placeId: p._id, verified: true }) },
                { label: t('manage.admin.hide'), confirm: t('manage.admin.hideConfirm', { name: p.name }), run: () => hide({ kind: 'place', id: p._id }) },
              ]}
            />
          </View>
        ))}
      </Section>
    </Page>
  );
}
