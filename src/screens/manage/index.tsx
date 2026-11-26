import { useQuery } from 'convex/react';
import { Redirect, useRouter, type Href } from 'expo-router';

import { api } from '@convex/_generated/api';
import { ListRow, Section } from '@/components/form';
import { Message } from '@/components/screen-state';
import { StaggerIn } from '@/components/stagger-in';
import { t } from '@/i18n';

import { Block, Hero, Page, PageSkeleton } from './page';

/** /manage: pick a venue (or go straight to the only one), start a join request, enter the admin area. */
export function ManageIndex() {
  const router = useRouter();
  const mine = useQuery(api.manage.myOrganizers);
  const unread = useQuery(api.notify.unreadCount) ?? 0;
  const title = t('manage.shell.title');
  if (!mine) {
    return (
      <Page title="">
        <Hero title={title} />
        <PageSkeleton />
      </Page>
    );
  }
  const { organizers, isAdmin } = mine;
  // Admins keep the list: it holds their way into the admin area.
  if (organizers.length === 1 && !isAdmin) return <Redirect href={`/manage/${organizers[0]._id}` as Href} />;
  const join = () => router.push('/manage/join' as Href);

  return (
    <Page title="">
      <Hero title={title} line={organizers.length > 0 ? t('manage.shell.pickVenue') : undefined} />
      {organizers.length === 0 ? (
        <Message icon="store" title={t('manage.shell.emptyTitle')} body={t('manage.shell.empty')} action={{ label: t('manage.shell.join'), onPress: join }} />
      ) : (
        <Block title={t('manage.shell.organizers')}>
          <Section>
            {organizers.map((o, i) => (
              <StaggerIn key={o._id} index={i}>
                <ListRow
                  icon="store"
                  title={o.name}
                  subtitle={t(`manage.team.role.${o.role}`)}
                  badge={o.trusted ? undefined : { label: t('manage.shell.inSetup'), tone: 'muted' }}
                  onPress={() => router.push(`/manage/${o._id}` as Href)}
                />
              </StaggerIn>
            ))}
          </Section>
        </Block>
      )}
      <Section>
        {/* "all": every venue's notices in one list (see activity.tsx). */}
        <ListRow
          icon="bell"
          title={t('manage.shell.activity')}
          badge={unread > 0 ? { label: t('manage.shell.unreadCount', { n: unread > 99 ? '99+' : unread }), tone: 'default' } : undefined}
          onPress={() => router.push('/manage/all/activity' as Href)}
        />
        {isAdmin ? <ListRow icon="admin" title={t('manage.shell.admin')} onPress={() => router.push('/manage/admin' as Href)} /> : null}
        <ListRow icon="inbox" title={t('manage.shell.myRequests')} onPress={join} />
      </Section>
    </Page>
  );
}
