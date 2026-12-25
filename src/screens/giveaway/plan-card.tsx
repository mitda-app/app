import type { Href } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { isOverEvent } from '@convex/lib/plan';
import { Button } from '@/components/button';
import { Appear } from '@/components/motion';
import { useToast } from '@/components/toast';
import { space } from '@/constants/theme';
import type { MyGiveaway } from '@/hooks/use-giveaway';
import { useShareLink } from '@/hooks/use-share-link';
import { t } from '@/i18n';
import { EventCard } from '@/screens/feed/event-card';
import { useFlag } from '@/utils/flags';
import { openGiveaway, standing } from '@/utils/giveaway';

import { entryPath, PeopleRows, stateWords, useGiveawayActions } from './parts';

/** Does an entry still belong on Pläne? A lost one only while the organizer's extra can be used. */
export function onPlans(x: MyGiveaway, now: number) {
  const state = standing(x.entry.outcome, x, now);
  return !isOverEvent(x.event, now) && state !== 'gone' && state !== 'off' && (state !== 'lost' || !!x.extra);
}
/** A win the viewer has not answered yet. */
export const asksMe = (x: MyGiveaway, now: number) => standing(x.entry.outcome, x, now) === 'won';

/**
 * A Verlosung on Pläne (mock-up giveaways.html, "In Pläne until the draw"): the event's card with how the entry stands
 * in its hem, leading to the entry's page; until the draw also who is in, the link and the way out.
 */
export function GiveawayPlanCard({ item, now }: { item: MyGiveaway; now: number }) {
  const { entry } = item;
  const state = standing(entry.outcome, item, now);
  const toast = useToast();
  const shareLink = useShareLink();
  const on = useFlag('giveaways');
  const { leave, busy, error } = useGiveawayActions();
  useEffect(() => {
    if (error) toast.show(error);
  }, [error, toast]);
  const open = state === 'in' && !!openGiveaway(item, now);
  const share = () => void shareLink(entryPath(entry.token), t('giveaway.shareTitle', { title: item.event.title }));
  return (
    <View style={{ gap: space.sm }}>
      <EventCard item={item.event} age={undefined} giveaway={stateWords(state, item, entry.people, now)} href={entryPath(entry.token) as Href} />
      {open ? (
        <Appear style={{ gap: space.sm }}>
          {entry.people.length > 1 ? <PeopleRows people={entry.people} /> : null}
          {on && entry.people.length < item.maxGroup ? <Button variant="tonal" icon="share" label={t('giveaway.share')} onPress={share} /> : null}
          <Button variant="plain" tone="secondaryLabel" label={t('giveaway.leave.action')} disabled={busy} onPress={() => leave(item._id, entry.people)} />
        </Appear>
      ) : null}
    </View>
  );
}
