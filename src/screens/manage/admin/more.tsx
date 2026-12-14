import { useMutation, useQuery } from 'convex/react';
import type { Href } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { ListRow, Section } from '@/components/form';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { t } from '@/i18n';
import { formatDate } from '@/utils/format';

import { Actions, Columns } from '../page';
import { useRowAction } from './actions';
import { OsmHours } from './osm-hours';
import { AdminScreen } from './panes';

const to = (page: string) => `/manage/admin/${page}` as Href;

/**
 * /manage/admin/more: what an admin needs now and then, grouped by what it is for. Each row says what waits or what it
 * holds once its list has loaded (until then, and when there is nothing to say, what the page is). Last: the setup
 * tools, which used to sit on the daily screens.
 */
export function AdminMore() {
  const { slug } = useCity();
  const [now] = useState(() => Date.now());
  const drops = useQuery(api.drop.adminList, { citySlug: slug });
  const links = useQuery(api.links.adminList, { citySlug: slug });
  const sources = useQuery(api.finds.sources, {});
  const replies = useQuery(api.replies.list, {});
  const house = useQuery(api.adminContent.houseOrganizer, { citySlug: slug });

  const next = drops?.filter((d) => d.status === 'scheduled' && d.publishAt > now).sort((a, b) => a.publishAt - b.publishAt)[0];
  const draft = drops?.find((d) => d.status === 'draft');
  const dropLine = !drops
    ? t('manage.frame.more.dropHint')
    : next
      ? t('manage.frame.more.dropScheduled', { date: formatDate(next.publishAt) })
      : draft
        ? t('manage.frame.more.dropDraft', { title: draft.title })
        : t('manage.frame.more.dropNone');

  const reading = sources?.filter((s) => s.active) ?? [];
  const broken = reading.filter((s) => s.error).length;
  const sourceLine = !sources
    ? t('manage.frame.more.sourcesHint')
    : reading.length === 0
      ? t('manage.frame.more.sourcesNone')
      : broken > 0
        ? t('manage.frame.more.sourcesBroken', { count: broken, total: reading.length })
        : t('manage.frame.more.sourcesOk', { count: reading.length });

  return (
    <AdminScreen title={t('manage.frame.nav.more')} section="more">
      {/* The desk has the room: the setup tools sit beside the pages instead of a screen further down. */}
      <Columns
        left={
          <>
            <Section title={t('manage.frame.more.out')}>
              <ListRow icon="drop" title={t('manage.frame.more.drop')} subtitle={dropLine} href={to('drop')} />
              <ListRow icon="bell" title={t('manage.announce.title')} subtitle={t('manage.announce.hint')} href={to('announcements')} />
              <ListRow icon="list" title={t('manage.frame.more.guides')} subtitle={t('manage.frame.more.guidesHint')} href={to('guides')} />
              <ListRow icon="link" title={t('manage.frame.more.links')} subtitle={links?.length ? t('manage.frame.more.linksCount', { count: links.length }) : t('manage.frame.more.linksHint')} href={to('links')} />
            </Section>
            <Section title={t('manage.frame.more.in')}>
              <ListRow
                icon="search"
                title={t('manage.frame.more.sources')}
                subtitle={sourceLine}
                badge={broken > 0 ? { label: t('manage.frame.more.problem'), tone: 'default' } : undefined}
                href={to('sources')}
              />
            </Section>
            <Section title={t('manage.frame.more.people')}>
              <ListRow icon="person" title={t('manage.frame.more.users')} subtitle={t('manage.frame.more.usersHint')} href={to('users')} />
              <ListRow icon="list" title={t('manage.frame.more.replies')} subtitle={replies?.length ? t('manage.frame.more.repliesCount', { count: replies.length }) : t('manage.frame.more.repliesHint')} href={to('replies')} />
              <ListRow icon="history" title={t('manage.frame.more.log')} subtitle={t('manage.frame.more.logHint')} href={to('log')} />
            </Section>
            <Section title={t('manage.frame.more.system')}>
              <ListRow icon="power" title={t('manage.flags.title')} subtitle={t('manage.flags.hubHint')} href={to('flags')} />
            </Section>
          </>
        }
        right={
          <>
            <SectionHeader title={t('manage.frame.more.setup')} level="editorial" />
            <ThemedText variant="subhead" tone="secondaryLabel">
              {t('manage.frame.more.setupHint')}
            </ThemedText>
            <House missing={house === null} />
            <OsmHours />
          </>
        }
      />
    </AdminScreen>
  );
}

/** Curated content needs an owner: without the house organizer admins can't open it in the venue forms. */
function House({ missing }: { missing: boolean }) {
  const run = useRowAction();
  const ensureHouse = useMutation(api.adminContent.ensureHouse);
  const adoptCurated = useMutation(api.adminContent.adoptCurated);
  const { slug } = useCity();
  const adoptAll = async () => {
    const sum = { places: 0, events: 0 };
    // Each call moves up to 200 places and 200 events; the cap only guards against a server that never finishes.
    for (let i = 0; i < 50; i++) {
      const batch = await adoptCurated({ citySlug: slug });
      sum.places += batch.places;
      sum.events += batch.events;
      if (!batch.more) break;
    }
    return sum;
  };
  return (
    <Section title={t('manage.admin.houseTitle')} footer={t('manage.admin.houseHint')}>
      <Actions style={{ padding: space.lg }}>
        {missing ? <Button variant="tonal" icon="add" label={t('manage.admin.houseCreate')} onPress={() => run(() => ensureHouse({ citySlug: slug }), t('manage.admin.houseCreated'))} /> : null}
        <Button variant="tonal" label={t('manage.admin.adopt')} onPress={() => run(adoptAll, (sum) => t('manage.admin.adopted', sum))} />
      </Actions>
    </Section>
  );
}
