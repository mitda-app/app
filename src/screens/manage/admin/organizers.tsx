import { useMutation, useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { ListRow, Section } from '@/components/form';
import { Message } from '@/components/screen-state';
import { t } from '@/i18n';

import { Page, PageSkeleton } from '../page';
import { Actions } from './actions';

/** /manage/admin/organizers: every venue; tapping one opens its own dashboard ("act as venue"). */
export function AdminOrganizers() {
  const router = useRouter();
  const organizers = useQuery(api.admin.organizers);
  const setStatus = useMutation(api.admin.setOrganizerStatus);
  const title = t('manage.admin.organizers');
  if (!organizers) {
    return (
      <Page title={title}>
        <PageSkeleton />
      </Page>
    );
  }
  if (organizers.length === 0) {
    return (
      <Page title={title}>
        <Message icon="store" title={t('manage.admin.noOrganizers')} />
      </Page>
    );
  }
  return (
    <Page title={title}>
      <Section>
        {organizers.map((o) => (
          <View key={o._id}>
            <ListRow
              title={o.name}
              subtitle={`${o.contactName} · ${o.contact}\n${t('manage.admin.counts', { places: o.placeCount, members: o.memberCount, approved: o.approvedCount })}`}
              badge={
                o.status === 'suspended'
                  ? { label: t('manage.admin.suspended'), tone: 'muted' }
                  : o.trusted
                    ? { label: t('manage.admin.trusted'), tone: 'default' }
                    : undefined
              }
              onPress={() => router.push(`/manage/${o._id}` as Href)}
            />
            <Actions
              actions={[
                o.status === 'suspended'
                  ? { label: t('manage.admin.reactivate'), run: () => setStatus({ organizerId: o._id, status: 'active' }) }
                  : {
                      label: t('manage.admin.suspend'),
                      confirm: t('manage.admin.suspendConfirm', { name: o.name }),
                      run: () => setStatus({ organizerId: o._id, status: 'suspended' }),
                    },
              ]}
            />
          </View>
        ))}
      </Section>
    </Page>
  );
}
