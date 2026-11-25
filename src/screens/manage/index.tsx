import { useQuery } from 'convex/react';
import { Redirect, useRouter, type Href } from 'expo-router';

import { api } from '@convex/_generated/api';
import { ListRow, Section } from '@/components/form';
import { Message } from '@/components/screen-state';
import { t } from '@/i18n';

import { Page, PageSkeleton } from './page';

/** /manage: pick a venue (or go straight to the only one), start a join request, enter the admin area. */
export function ManageIndex() {
  const router = useRouter();
  const mine = useQuery(api.manage.myOrganizers);
  const title = t('manage.shell.title');
  if (!mine) {
    return (
      <Page title={title}>
        <PageSkeleton />
      </Page>
    );
  }
  const { organizers, isAdmin } = mine;
  // Admins keep the list: it holds their way into the admin area.
  if (organizers.length === 1 && !isAdmin) return <Redirect href={`/manage/${organizers[0]._id}` as Href} />;
  const join = () => router.push('/manage/join' as Href);

  return (
    <Page title={title}>
      {organizers.length === 0 ? (
        <Message icon="store" title={t('manage.shell.emptyTitle')} body={t('manage.shell.empty')} action={{ label: t('manage.shell.join'), onPress: join }} />
      ) : (
        <Section title={t('manage.shell.organizers')}>
          {organizers.map((o) => (
            <ListRow key={o._id} icon="store" title={o.name} onPress={() => router.push(`/manage/${o._id}` as Href)} />
          ))}
        </Section>
      )}
      <Section>
        {isAdmin ? <ListRow icon="admin" title={t('manage.shell.admin')} onPress={() => router.push('/manage/admin' as Href)} /> : null}
        <ListRow icon="inbox" title={t('manage.shell.myRequests')} onPress={join} />
      </Section>
    </Page>
  );
}
