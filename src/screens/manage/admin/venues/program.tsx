// "Programm" on a venue's page: its upcoming events and its deals as summary rows. What waits is approved in the row,
// a deal is switched in the row; a row opens the event's page or the deal's form.
import { useMutation } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { ListRow, reviewBadge, Section, SwitchRow } from '@/components/form';
import { Message } from '@/components/screen-state';
import { useRowAction } from '@/hooks/use-row-action';
import { t } from '@/i18n';

import { Actions, StubRow } from '../../page';
import { MoreRow, useShown } from '../../rows';
import { dots } from '../panes';

type Venue = NonNullable<FunctionReturnType<typeof api.adminContent.venue>>;
type Deal = Venue['program']['deals'][number];

/** `placeId`: the place the page shows, so a new event or deal starts there. */
export function Program({ v, placeId }: { v: Venue; placeId?: string }) {
  const router = useRouter();
  const act = useRowAction();
  const reviewItem = useMutation(api.admin.reviewItem);
  const setDealStatus = useMutation(api.manage.setDealStatus);
  // The switch shows the tap at once; the stored value takes over when the call is through.
  const [switching, setSwitching] = useState<Record<string, boolean>>({});
  const go = (path: string) => () => router.push(path as Href);
  const at = placeId ? `?place=${placeId}` : '';
  const approve = (kind: 'event' | 'deal', id: string) => (
    <Button variant="tonal" label={t('manage.admin.approve')} onPress={() => void act(() => reviewItem({ kind, id, approve: true }), t('manage.admin.approved'))} />
  );
  const toggle = async (d: Deal, on: boolean) => {
    setSwitching((s) => ({ ...s, [d._id]: on }));
    await act(
      () => setDealStatus({ organizerId: v._id, dealId: d._id, status: on ? 'active' : 'paused' }),
      (r) => t(`manage.shell.${r.review === 'pending' ? 'dealSubmitted' : r.status === 'active' ? 'dealOn' : 'dealOff'}`, { title: d.title }),
    );
    setSwitching(({ [d._id]: _, ...rest }) => rest);
  };
  // The first rows of each list: a venue with a full calendar or many deals mounts the rest on demand.
  const events = useShown(v.program.events);
  const deals = useShown(v.program.deals);

  return (
    <>
      <Section title={t('manage.venues.program.events')}>
        {events.shown.map((e) => (
          <StubRow
            key={e._id}
            time={e.startsAt}
            day
            title={e.title}
            subtitle={e.review === 'pending' ? t('manage.venues.program.waiting') : e.unseen ? t('manage.venues.program.unseen') : t(`manage.admin.status.${e.status}`)}
            badge={reviewBadge(e.review, e.status, false, e.publishAt)}
            onPress={go(`/manage/admin/event/${e._id}`)}
            trailing={e.review === 'pending' ? approve('event', e._id) : undefined}
          />
        ))}
        {events.rest > 0 ? <MoreRow key="more" rest={events.rest} onPress={events.more} /> : null}
        {v.program.events.length === 0 ? <Message icon="calendar" title={t('manage.venues.program.noEvents')} /> : null}
      </Section>
      <Section title={t('manage.venues.program.deals')}>
        {deals.shown.map((d) => (
          <View key={d._id}>
            <ListRow
              title={d.title}
              subtitle={dots(d.placeName, d.review === 'pending' ? t('manage.venues.program.waiting') : t(`manage.admin.status.${d.status}`))}
              badge={reviewBadge(d.review, d.status, false, d.publishAt)}
              onPress={go(`/manage/${v._id}/deal/${d._id}`)}
              trailing={d.review === 'pending' ? approve('deal', d._id) : undefined}
            />
            {/* Waiting for review: nothing to switch until it is decided. */}
            {d.review === 'pending' ? null : (
              <SwitchRow label={t('manage.content.active')} accessibilityLabel={d.title} value={switching[d._id] ?? d.status === 'active'} onValueChange={(on) => void toggle(d, on)} />
            )}
          </View>
        ))}
        {deals.rest > 0 ? <MoreRow key="more" rest={deals.rest} onPress={deals.more} /> : null}
        {v.program.deals.length === 0 ? <Message icon="deal" title={t('manage.venues.program.noDeals')} /> : null}
      </Section>
      <Actions>
        <Button variant="tonal" icon="add" label={t('manage.venues.program.addEvent')} onPress={go(`/manage/${v._id}/event/new${at}`)} />
        <Button variant="tonal" icon="add" label={t('manage.venues.program.addDeal')} onPress={go(`/manage/${v._id}/deal/new`)} />
      </Actions>
    </>
  );
}
