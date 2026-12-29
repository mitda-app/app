// The one card on top of "Heute" when nothing is wrong: an evening to fill again with one tap, or that all is done.
import { useConvex, useMutation } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { BlobPicture, StoryCard } from '@/components/story-card';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { iconSize, manageLayout, space, usePoster } from '@/constants/theme';
import { useRowAction } from '@/hooks/use-row-action';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { formatDay, formatTime } from '@/utils/format';
import { errorText } from '@/utils/manage-error';

import { actsOf, programArgs } from '../content/lineup';
import { detailArgs, detailsOf } from '../content/shared';
import { imageArgs, imageOf } from '../image';
import { Actions } from '../page';

type Event = FunctionReturnType<typeof api.manage.events>[number];

/** "Nicht jetzt" for a tip: a week of rest, the second time for good. The toast says which. */
export function useLater(org: string, tip: 'repeat' | 'gap') {
  const act = useRowAction();
  const later = useMutation(api.nudges.later);
  return () => void act(() => later({ organizerId: org, tip }), (over) => t(over ? 'manage.guided.never' : 'manage.guided.laterDone'));
}

/** "Freitag ist noch frei. Wieder Kneipenquiz?" One tap makes a copy of it on that evening; the toast takes it back. */
export function RepeatCard({ org, event, startsAt, onOther }: { org: string; event: Event; startsAt: number; onOther: () => void }) {
  const poster = usePoster();
  const toast = useToast();
  const convex = useConvex();
  const createEvent = useMutation(api.manage.createEvent);
  const deleteEvent = useMutation(api.manage.deleteEvent);
  const { busy, error, run } = useRun();
  const later = useLater(org, 'repeat');
  const add = () =>
    run(async () => {
      // The list has no picture link: the event itself does. The same copy the form's "Duplizieren" makes.
      const source = await convex.query(api.manage.event, { organizerId: org, eventId: event._id });
      const e = source ?? event;
      const shift = startsAt - e.startsAt;
      const made = await createEvent({
        organizerId: org,
        ...detailArgs(detailsOf(e, [])),
        subtitle: e.subtitle ?? '',
        ...(source ? { ...imageArgs(imageOf(source, true)), awareness: source.awareness } : {}),
        startsAt,
        endsAt: e.endsAt == null ? undefined : e.endsAt + shift,
        program: programArgs(actsOf(e.program, shift)),
      });
      const undo = () => void deleteEvent({ organizerId: org, eventId: made.eventId }).catch((x) => toast.show(errorText(x)));
      toast.show(t(`manage.guided.repeat.done.${made.review === 'pending' ? 'pending' : 'live'}`, { title: e.title }), { undo });
    });
  return (
    <StoryCard
      crew={['cheeky']}
      align="start"
      title={t('manage.guided.repeat.title', { day: formatDay(startsAt, 'long') })}
      body={t('manage.guided.repeat.body', { title: event.title, time: formatTime(startsAt) })}>
      <View style={{ gap: space.sm, maxWidth: manageLayout.list }}>
        {error ? (
          <ThemedText accessibilityLiveRegion="polite" style={{ color: poster.fg }}>
            {error}
          </ThemedText>
        ) : null}
        <Button label={t('manage.guided.repeat.yes')} busy={busy} onPress={() => void add()} />
        <Actions>
          <Button variant="plain" color={poster.fg} label={t('manage.guided.repeat.other')} disabled={busy} onPress={onOther} />
          <Button variant="plain" color={poster.fg} label={t('manage.guided.later')} disabled={busy} onPress={later} />
        </Actions>
      </View>
    </StoryCard>
  );
}

/** Nothing to do: said out loud, so nobody goes looking for what they might have missed. */
export function AllDone() {
  return (
    <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
      <BlobPicture name="calm" size={iconSize.illustration / 2} />
      <View style={{ flex: 1, gap: space.xxs }}>
        <ThemedText variant="displayStub" accessibilityRole="header" aria-level={2}>
          {t('manage.guided.calm.title')}
        </ThemedText>
        <ThemedText tone="secondaryLabel">{t('manage.guided.calm.body')}</ThemedText>
      </View>
    </Card>
  );
}
