import { useQuery } from 'convex/react';
import { Redirect, useRouter, type Href } from 'expo-router';

import { api } from '@convex/_generated/api';
import { ListRow, Section } from '@/components/form';
import { Message } from '@/components/screen-state';
import { StaggerIn } from '@/components/stagger-in';
import { Touchable } from '@/components/touchable';
import { radius } from '@/constants/theme';
import { t } from '@/i18n';
import { countText } from '@/utils/format';

import { Block, Hero, Page, PageSkeleton, ThumbIcon } from './page';
import { Tile } from './tile';
import { BarLeading } from '@/components/bar-leading';

/** /manage: pick a venue (or go straight to the only one), start a join request, enter the admin area. */
export function ManageIndex() {
  const router = useRouter();
  const mine = useQuery(api.manage.myOrganizers);
  const unread = useQuery(api.notify.unreadCount) ?? 0;
  const title = t('manage.shell.title');
  // To where the dashboard was opened from, or to Konto when a link opened it. Other platforms: `headerLeft` (layout.tsx).
  const back = <BarLeading icon="back" label={t('common.goBack')} onPress={() => router.dismissTo('/account' as Href)} />;
  if (!mine) {
    return (
      <Page title="">
        {back}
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
      {back}
      <Hero title={title} line={organizers.length > 0 ? t('manage.shell.pickVenue') : undefined} />
      {organizers.length === 0 ? (
        <Message icon="store" title={t('manage.shell.emptyTitle')} body={t('manage.shell.empty')} action={{ label: t('manage.shell.join'), onPress: join }} />
      ) : (
        <Block title={t('manage.shell.organizers')}>
          {organizers.map((o, i) => (
            <StaggerIn key={o._id} index={i}>
              {/* A venue as a tile: its name, your role and where it stands, in the language of the pages behind it. */}
              <Touchable accessibilityRole="link" href={`/manage/${o._id}` as Href} style={{ borderRadius: radius.xl, borderCurve: 'continuous' }}>
                <Tile
                  leading={<ThumbIcon icon="store" />}
                  title={o.name}
                  subtitle={`${t(`manage.team.role.${o.role}`)} · ${t(`manage.shell.standing.${o.status === 'suspended' ? 'suspended' : o.trusted ? 'live' : 'setup'}`)}`}
                />
              </Touchable>
            </StaggerIn>
          ))}
        </Block>
      )}
      <Section>
        {/* "all": every venue's notices in one list (see activity.tsx). */}
        <ListRow
          icon="bell"
          title={t('manage.shell.activity')}
          badge={unread > 0 ? { label: t('manage.shell.unreadCount', { n: countText(unread) }), tone: 'default' } : undefined}
          onPress={() => router.push('/manage/all/activity' as Href)}
        />
        {isAdmin ? <ListRow icon="admin" title={t('manage.shell.admin')} href={'/manage/admin' as Href} /> : null}
        <ListRow icon="inbox" title={t('manage.shell.myRequests')} onPress={join} />
      </Section>
    </Page>
  );
}
