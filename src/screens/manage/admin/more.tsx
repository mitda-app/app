import { useMutation, useQuery } from 'convex/react';
import type { Href } from 'expo-router';

import { api } from '@convex/_generated/api';
import { HOUR } from '@convex/lib/time';
import { Button } from '@/components/button';
import { ListRow, Section } from '@/components/form';
import { space } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { formatDate } from '@/utils/format';

import { Actions, Block, Columns } from '../page';
import { useRowAction } from './actions';
import { a, dollars } from './ai/kit';
import { OsmHours } from './osm-hours';
import { useOutreach } from './outreach';
import { AdminScreen, dots, ThumbIcon } from './panes';

const to = (page: string) => `/manage/admin/${page}` as Href;

/**
 * /manage/admin/more: what an admin needs now and then, grouped by what it is for. Each row says what waits or what it
 * holds once its list has loaded (until then, and when there is nothing to say, what the page is). Last: the setup
 * tools, which used to sit on the daily screens.
 */
export function AdminMore() {
  const { slug } = useCity();
  const now = useNow();
  const drops = useQuery(api.drop.adminList, { citySlug: slug });
  const links = useQuery(api.links.adminList, { citySlug: slug });
  const sources = useQuery(api.finds.sources, {});
  const replies = useQuery(api.replies.list, {});
  const house = useQuery(api.adminContent.houseOrganizer, { citySlug: slug });
  const { data: outreach } = useOutreach();
  const ai = useKept(useQuery(api.ai.overview, { now: queryClock(now, HOUR) }));

  const audience = useQuery(api.audience.latest, { citySlug: slug });
  const seen = audience?.lines.filter((l) => !l.after);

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
  const broken = reading.filter((s) => s.fails > 0).length; // the daily cap leaves a code too, but nothing is broken
  const sourceLine = !sources
    ? t('manage.frame.more.sourcesHint')
    : reading.length === 0
      ? t('manage.frame.more.sourcesNone')
      : broken > 0
        ? t('manage.frame.more.sourcesBroken', { count: broken, total: reading.length })
        : t('manage.frame.more.sourcesOk', { count: reading.length });

  // Akquise: who waits for an answer, else how far we are.
  const outreachLine = !outreach
    ? t('manage.outreach.hint')
    : outreach.counts.asked > 0
      ? t('manage.outreach.moreWaiting', { count: outreach.counts.asked })
      : t('manage.outreach.line', { yes: outreach.counts.yes + outreach.counts.account, all: outreach.places.length, account: outreach.counts.account });

  return (
    // What needs a look, before any tap: a drop that waits, a source that fails.
    <AdminScreen title={t('manage.frame.nav.more')} section="more" broad line={dots((next || draft) && dropLine, broken > 0 && sourceLine) || undefined}>
      {/* The desk has the room: the setup tools sit beside the pages instead of a screen further down. */}
      <Columns
        left={
          <>
            <Block title={t('manage.frame.more.out')}>
<Section>
              <ListRow leading={<ThumbIcon icon="drop" />} title={t('manage.frame.more.drop')} subtitle={dropLine} href={to('drop')} />
              <ListRow leading={<ThumbIcon icon="bell" />} title={t('manage.announce.title')} subtitle={t('manage.announce.hint')} href={to('announcements')} />
              <ListRow leading={<ThumbIcon icon="terms" />} title={t('manage.legal.title')} subtitle={t('manage.legal.hint')} href={to('legal')} />
              <ListRow leading={<ThumbIcon icon="list" />} title={t('manage.frame.more.guides')} subtitle={t('manage.frame.more.guidesHint')} href={to('guides')} />
              <ListRow leading={<ThumbIcon icon="link" />} title={t('manage.frame.more.links')} subtitle={links?.length ? t('manage.frame.more.linksCount', { count: links.length }) : t('manage.frame.more.linksHint')} href={to('links')} />
            </Section>
</Block>
            <Block title={t('manage.frame.more.in')}>
<Section>
              <ListRow
                leading={<ThumbIcon icon="search" />}
                title={t('manage.frame.more.sources')}
                subtitle={sourceLine}
                badge={broken > 0 ? { label: t('manage.frame.more.problem'), tone: 'default' } : undefined}
                href={to('sources')}
              />
              <ListRow leading={<ThumbIcon icon="store" />} title={t('manage.outreach.title')} subtitle={outreachLine} href={to('outreach')} />
              {/* No count here: the row must not ask a backend that is older than this build. */}
              <ListRow leading={<ThumbIcon icon="deal" />} title={t('campaign.admin.title')} subtitle={t('campaign.admin.hubHint')} href={to('campaigns')} />
            </Section>
</Block>
            <Block title={t('manage.frame.more.people')}>
<Section>
              <ListRow leading={<ThumbIcon icon="person" />} title={t('manage.frame.more.users')} subtitle={t('manage.frame.more.usersHint')} href={to('users')} />
              <ListRow leading={<ThumbIcon icon="replies" />} title={t('manage.frame.more.replies')} subtitle={replies?.length ? t('manage.frame.more.repliesCount', { count: replies.length }) : t('manage.frame.more.repliesHint')} href={to('replies')} />
              <ListRow leading={<ThumbIcon icon="history" />} title={t('manage.frame.more.log')} subtitle={t('manage.frame.more.logHint')} href={to('log')} />
            </Section>
</Block>
            <Block title={t('manage.frame.more.system')}>
<Section>
              <ListRow leading={<ThumbIcon icon="ai" />} title={a('title')} subtitle={!ai ? a('rowHint') : ai.on ? a('todayCost', { cost: dollars(ai.today) }) : a('switchedOff')} href={to('ai')} />
              <ListRow
                leading={<ThumbIcon icon="group" family="violet" />}
                title={t('manage.audience.title')}
                subtitle={seen ? t('manage.audience.rowFits', { count: seen.filter((l) => l.fits).length, all: seen.length }) : t('manage.audience.rowHint')}
                href={to('audience')}
              />
              <ListRow leading={<ThumbIcon icon="power" />} title={t('manage.flags.title')} subtitle={t('manage.flags.hubHint')} href={to('flags')} />
            </Section>
</Block>
          </>
        }
        right={
          <Block title={t('manage.frame.more.setup')} hint={t('manage.frame.more.setupHint')}>
            <House missing={house === null} />
            <OsmHours />
          </Block>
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
