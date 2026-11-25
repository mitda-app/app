import { useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { ListRow, reviewBadge, Section } from '@/components/form';
import { Message } from '@/components/screen-state';
import { Segmented } from '@/components/segmented';
import { t } from '@/i18n';
import { formatLong } from '@/utils/format';

import { Page, PageSkeleton } from '../page';

const SCOPES = (['upcoming', 'past'] as const).map((value) => ({ value, label: t(`manage.content.${value}`) }));

/** All events of the venue: upcoming to edit, past to duplicate. */
export function ManageEvents({ org }: { org: string }) {
  const router = useRouter();
  // Fixed per mount so the subscription isn't recreated every render.
  const [now] = useState(() => Date.now());
  const [scope, setScope] = useState<'upcoming' | 'past'>('upcoming');
  const events = useQuery(api.manage.events, { organizerId: org, scope, now });
  const go = (path: string) => () => router.push(`/manage/${org}/${path}` as Href);

  return (
    <Page title={t('manage.content.events')}>
      <Segmented options={SCOPES} value={scope} onChange={setScope} />
      {!events ? (
        <PageSkeleton />
      ) : events.length === 0 ? (
        <Message
          icon="calendar"
          title={t(scope === 'upcoming' ? 'manage.content.noUpcoming' : 'manage.content.noPast')}
          action={{ label: t('manage.content.newEvent'), onPress: go('event/new') }}
        />
      ) : (
        <Section>
          {scope === 'upcoming' ? <ListRow icon="add" title={t('manage.content.newEvent')} onPress={go('event/new')} /> : null}
          {events.map((e) => (
            <ListRow
              key={e._id}
              icon={e.seriesId ? 'repeat' : undefined}
              title={e.title}
              subtitle={[formatLong(e.startsAt), e.placeName].filter(Boolean).join(' · ')}
              badge={reviewBadge(e.review, e.status)}
              onPress={go(`event/${e._id}`)}
              trailing={scope === 'past' ? <Button variant="tonal" label={t('manage.content.duplicate')} onPress={go(`event/new?from=${e._id}`)} /> : undefined}
            />
          ))}
        </Section>
      )}
    </Page>
  );
}
