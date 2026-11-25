import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { DateTimeField, Field, FormScreen, ListRow, Section, SwitchRow } from '@/components/form';
import { DetailState } from '@/components/screen-state';
import { Skeleton } from '@/components/skeleton';
import { space, touchTarget } from '@/constants/theme';
import { t } from '@/i18n';
import { formatLong } from '@/utils/format';
import { nextWeekSameTime } from '@/utils/manage-dates';

import { confirm, detailArgs, detailsOf, Done, MoreDetails, outcomeOf, PlaceChips, usePlaces, useRun, type Details, type Outcome, type Places } from './shared';

type EventData = NonNullable<FunctionReturnType<typeof api.manage.event>>;
const HOUR = 3_600_000;

/** Create (`id` unset), duplicate (`from` = the event to copy) and edit (`id`) in one form. */
export function ManageEvent({ org, id, from }: { org: string; id?: string; from?: string }) {
  const router = useRouter();
  const places = usePlaces(org);
  const sourceId = id ?? from;
  const source = useQuery(api.manage.event, sourceId ? { organizerId: org, eventId: sourceId } : 'skip');
  // While a delete runs the event turns null: keep the skeleton instead of flashing "not found" during the pop.
  const [deleting, setDeleting] = useState(false);
  if (!places || (sourceId && !source)) {
    return (
      <DetailState
        loading={!places || source === undefined || deleting}
        notFound={{ title: t('common.notFound'), back: t('manage.content.events'), onBack: () => router.replace(`/manage/${org}/events` as Href) }}
      />
    );
  }
  // Mounted once the data has loaded (and again per template), so the fields can start from its values.
  return <EventForm key={sourceId} org={org} places={places} source={source ?? undefined} edit={!!id} onDeleting={setDeleting} />;
}

/** "Aus früherem Event": past events are the templates. */
function Templates({ org, now }: { org: string; now: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const past = useQuery(api.manage.events, open ? { organizerId: org, scope: 'past', now } : 'skip');
  // A weekly quiz is one template, not fifty: the latest event per title.
  const templates = past?.filter((e, i) => past.findIndex((x) => x.title === e.title) === i);
  return (
    <Section footer={open && templates?.length === 0 ? t('manage.content.noPast') : undefined}>
      <ListRow icon="calendar" title={t('manage.content.fromPast')} subtitle={t('manage.content.fromPastHint')} onPress={() => setOpen(!open)} />
      {open && !templates ? (
        <View style={{ padding: space.lg }}>
          <Skeleton height={touchTarget} />
        </View>
      ) : null}
      {open
        ? templates?.map((e) => (
            <ListRow
              key={e._id}
              title={e.title}
              subtitle={[formatLong(e.startsAt), e.placeName].filter(Boolean).join(' · ')}
              onPress={() => router.setParams({ from: e._id })}
            />
          ))
        : null}
    </Section>
  );
}

function EventForm({
  org,
  places,
  source,
  edit,
  onDeleting,
}: {
  org: string;
  places: Places;
  source: EventData | undefined;
  edit: boolean;
  onDeleting: (deleting: boolean) => void;
}) {
  const router = useRouter();
  const createEvent = useMutation(api.manage.createEvent);
  const updateEvent = useMutation(api.manage.updateEvent);
  const setEventStatus = useMutation(api.manage.setEventStatus);
  const deleteEvent = useMutation(api.manage.deleteEvent);
  const { busy, error, run, fail } = useRun();
  const [now] = useState(() => Date.now());
  const existing = edit ? source : undefined;

  const [d, setD] = useState(() => detailsOf(source, places));
  const set = (patch: Partial<Details>) => setD((prev) => ({ ...prev, ...patch }));
  // A duplicate moves to the same weekday and time next week; an edit keeps its date.
  const [shift] = useState(() => (source && !edit ? nextWeekSameTime(source.startsAt, now) - source.startsAt : 0));
  const [startsAt, setStartsAt] = useState(source ? source.startsAt + shift : undefined);
  const [endsAt, setEndsAt] = useState(source?.endsAt == null ? undefined : source.endsAt + shift);
  const [more, setMore] = useState(!!source);
  const [done, setDone] = useState<Outcome>();

  if (done) return <Done outcome={done} />;

  // A private draft stays private with "Als Entwurf speichern"; everything else is saved as what it is.
  const canDraft = !existing || (existing.status === 'draft' && !existing.review);
  const submit = (draft: boolean) => {
    if (busy) return;
    if (startsAt === undefined) return fail(t('manage.error.badStart'));
    const args = { organizerId: org, ...detailArgs(d), startsAt, endsAt, draft: draft || undefined };
    run(
      () => (existing ? updateEvent({ ...args, eventId: existing._id }) : createEvent(args)),
      // Saving a live event changes nothing about its state: no message needed.
      (r) => (existing && existing.status !== 'draft' ? router.back() : setDone(outcomeOf(r))),
    );
  };
  const setStatus = (status: 'cancelled' | 'published') => {
    if (existing) run(() => setEventStatus({ organizerId: org, eventId: existing._id, status }));
  };
  const remove = async () => {
    if (!existing) return;
    onDeleting(true);
    if (!(await run(() => deleteEvent({ organizerId: org, eventId: existing._id }), () => router.back()))) onDeleting(false);
  };

  return (
    <FormScreen
      title={t(existing ? 'manage.content.editEvent' : 'manage.content.newEvent')}
      submitLabel={t(canDraft ? 'manage.content.publish' : 'manage.shell.save')}
      onSubmit={() => submit(false)}
      busy={busy}
      error={error}>
      {!source ? <Templates org={org} now={now} /> : null}
      {existing?.seriesId ? (
        <Section>
          <ListRow
            icon="repeat"
            title={t('manage.content.onlyThisDate')}
            subtitle={t('manage.content.toSeries')}
            onPress={() => router.push(`/manage/${org}/series/${existing.seriesId}` as Href)}
          />
        </Section>
      ) : null}

      <Section>
        <Field label={t('manage.content.title')} value={d.title} onChangeText={(title) => set({ title })} placeholder={t('manage.content.eventPlaceholder')} maxLength={120} />
        <DateTimeField
          label={t('manage.content.start')}
          mode="datetime"
          value={startsAt}
          onChange={(next) => {
            // The end keeps its distance to the start.
            if (startsAt !== undefined && endsAt !== undefined) setEndsAt(endsAt + next - startsAt);
            setStartsAt(next);
          }}
        />
      </Section>
      {places.length > 0 ? <PlaceChips places={places} value={d.placeId} onChange={(placeId) => set({ placeId })} /> : null}
      {existing ? null : (
        <Section>
          <ListRow
            icon="repeat"
            title={t('manage.content.repeats')}
            subtitle={t('manage.content.repeatsHint')}
            // Replace: the series form takes over what was typed here.
            onPress={() => router.replace(`/manage/${org}/series/new?title=${encodeURIComponent(d.title)}&placeId=${d.placeId ?? ''}` as Href)}
          />
        </Section>
      )}

      {more ? (
        <>
          <Section>
            <SwitchRow
              label={t('manage.content.hasEnd')}
              value={endsAt !== undefined}
              onValueChange={(on) => setEndsAt(on ? (startsAt ?? Math.ceil(now / HOUR) * HOUR) + 3 * HOUR : undefined)}
            />
            {endsAt === undefined ? null : <DateTimeField label={t('manage.content.end')} mode="datetime" value={endsAt} onChange={setEndsAt} />}
          </Section>
          <MoreDetails d={d} set={set} />
        </>
      ) : (
        <Button variant="tonal" label={t('manage.content.more')} onPress={() => setMore(true)} />
      )}

      {existing ? (
        <Section>
          <ListRow title={t('manage.content.duplicate')} onPress={() => router.push(`/manage/${org}/event/new?from=${existing._id}` as Href)} />
          {existing.status === 'published' ? (
            <ListRow
              icon="cancelled"
              title={t('manage.content.cancelEvent')}
              onPress={() => confirm(t('manage.content.cancelConfirm'), t('manage.content.cancelEvent'), () => setStatus('cancelled'))}
            />
          ) : null}
          {existing.status === 'cancelled' ? (
            <ListRow
              title={t('manage.content.uncancel')}
              onPress={() => confirm(t('manage.content.uncancelConfirm'), t('manage.content.uncancel'), () => setStatus('published'))}
            />
          ) : null}
          {/* Series dates can't be deleted (the daily job would recreate them): skip the date in the series instead. */}
          {existing.status === 'draft' && !existing.seriesId ? (
            <ListRow icon="trash" title={t('manage.content.delete')} onPress={() => confirm(t('manage.content.deleteConfirm'), t('manage.content.delete'), remove)} />
          ) : null}
        </Section>
      ) : null}
      {canDraft ? <Button variant="tonal" label={t('manage.content.saveDraft')} onPress={() => submit(true)} /> : null}
    </FormScreen>
  );
}
