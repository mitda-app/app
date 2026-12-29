import { useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';

import { api } from '@convex/_generated/api';
import { roleCovers } from '@convex/lib/roles';
import { Button } from '@/components/button';
import { StaggerIn } from '@/components/stagger-in';
import { StoryCard } from '@/components/story-card';
import { type icons } from '@/constants/theme';
import { t } from '@/i18n';

import { Actions, Block, InfoCard, Page, PageState } from './page';

type Icon = keyof typeof icons;

/** A block's cards, from its copy: `manage.guide.<scope>.<key>.title` / `.body` / `.hint` (optional). */
function Cards({ scope, items }: { scope: string; items: readonly (readonly [key: string, icon: Icon])[] }) {
  return items.map(([key, icon]) => {
    const at = `manage.guide.${scope}.${key}`;
    return <InfoCard key={key} icon={icon} title={t(`${at}.title`)} body={t(`${at}.body`)} hint={t(`${at}.hint`, { defaultValue: '' }) || undefined} />;
  });
}

/**
 * /manage/[org]/guide, "So funktioniert mitda": how guests find the Place, events, deals, redemption, review and the
 * team, each with one quiet way into the right form. Static copy (`i18n/manage/guide.ts`); the one query only says who
 * is reading, so nobody gets a button into a form they may not use. Staff may read it.
 */
export function ManageGuide({ org }: { org: string }) {
  const router = useRouter();
  const mine = useQuery(api.manage.myOrganizers);
  const title = t('manage.guide.title');
  const role = mine?.organizers.find((o) => o._id === org)?.role;
  const edits = role ? roleCovers(role, 'manager') : !!mine?.isAdmin;
  // An organizer without a Place gets no way into a deal's form.
  const placeless = useQuery(api.manage.places, edits ? { organizerId: org } : 'skip')?.length === 0;
  // An admin who is no member acts as the venue (MANAGE.md "Roles").
  if (!mine || (!role && !mine.isAdmin)) {
    return <PageState title={title} loading={!mine} back={t('manage.shell.title')} onBack={() => router.replace('/manage' as Href)} />;
  }
  const go = (path: string, label: string) => <Button variant="tonal" label={label} href={`/manage/${org}/${path}` as Href} />;

  return (
    <Page title={title}>
      <StaggerIn index={0}>
        <StoryCard crew={['books']} align="start" eyebrow={t('manage.guide.intro.eyebrow')} title={t('manage.guide.intro.title')} body={t('manage.guide.intro.body')} />
      </StaggerIn>

      <StaggerIn index={1}>
        <Block title={t('manage.guide.found.title')}>
          <Cards
            scope="found"
            items={[
              ['where', 'explore'],
              ['hours', 'time'],
              ['profile', 'image'],
            ]}
          />
        </Block>
      </StaggerIn>

      <StaggerIn index={2}>
        <Block title={t('manage.guide.events.title')}>
          <Cards
            scope="events"
            items={[
              ['what', 'calendar'],
              ['series', 'repeat'],
              ['copy', 'copy'],
            ]}
          />
          {edits ? <Actions>{go('event/new', t('manage.guide.events.action'))}</Actions> : null}
        </Block>
      </StaggerIn>

      <Block title={t('manage.guide.deals.title')}>
        <Cards
          scope="deals"
          items={[
            ['what', 'group'],
            ['limits', 'filter'],
            ['alcohol', 'idCard'],
            ['examples', 'deal'],
            ['tonight', 'bolt'],
          ]}
        />
        {edits && !placeless ? (
          <Actions>
            {go('deal/new', t('manage.guide.deals.action'))}
            {go('deal/new?preset=tonight', t('manage.guide.deals.actionTonight'))}
          </Actions>
        ) : null}
      </Block>

      <Block title={t('manage.guide.redeem.title')} hint={t('manage.guide.redeem.hint')}>
        <Cards
          scope="redeem"
          items={[
            ['claim', 'deal'],
            ['activate', 'location'],
            ['live', 'time'],
            ['staff', 'shield'],
          ]}
        />
        <Actions>{go('redemptions', t('manage.guide.redeem.action'))}</Actions>
      </Block>

      <Block title={t('manage.guide.review.title')}>
        <Cards
          scope="review"
          items={[
            ['first', 'shield'],
            ['always', 'eye'],
            ['instant', 'bolt'],
            ['where', 'bell'],
          ]}
        />
        {edits ? <Actions>{go('activity', t('manage.guide.review.action'))}</Actions> : null}
      </Block>

      <Block title={t('manage.guide.team.title')}>
        <Cards
          scope="team"
          items={[
            ['roles', 'person'],
            ['invite', 'share'],
          ]}
        />
        {edits ? <Actions>{go('team', t('manage.guide.team.action'))}</Actions> : null}
      </Block>
    </Page>
  );
}
