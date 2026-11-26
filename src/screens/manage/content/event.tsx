import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { DateTimeField, Field, FormScreen, ListRow, Section, SwitchRow, useLeaveGuard } from '@/components/form';
import { Appear } from '@/components/motion';
import { pageContent } from '@/components/page';
import { EventPreview } from '@/components/preview';
import { space } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { formatLong } from '@/utils/format';
import { fromHHMM, fromYmd, nextWeekSameTime } from '@/utils/manage-dates';

import { imageArgs, imageOf, ImageSection, isImageLink, type ImageState } from '../image';
import { ExpandRow, ListSkeleton, PageState } from '../page';
import { RankSection } from './rank';
import {
  badAges,
  Danger,
  detailArgs,
  detailsOf,
  Done,
  MoreDetails,
  outcomeOf,
  PlaceChips,
  ReviewNotice,
  savedText,
  useDirty,
  usePlaces,
  type Details,
  type Outcome,
  type Places,
} from './shared';

type EventData = NonNullable<FunctionReturnType<typeof api.manage.event>>;
const HOUR = 3_600_000;

/** Create (`id` unset; `date` = 'YYYY-MM-DD' picked in the week view), duplicate (`from` = the event to copy) and edit (`id`) in one form. */
export function ManageEvent({ org, id, from, date }: { org: string; id?: string; from?: string; date?: string }) {
  const router = useRouter();
  const places = usePlaces(org);
  const sourceId = id ?? from;
  const source = useQuery(api.manage.event, sourceId ? { organizerId: org, eventId: sourceId } : 'skip');
  // While a delete runs the event turns null: keep the skeleton instead of flashing "not found" during the pop.
  const [deleting, setDeleting] = useState(false);
  if (!places || (sourceId && !source)) {
    return (
      <PageState
        title={t(id ? 'manage.content.editEvent' : 'manage.content.newEvent')}
        loading={!places || source === undefined || deleting}
        back={t('manage.content.events')}
        onBack={() => router.replace(`/manage/${org}/events` as Href)}
      />
    );
  }
  // Mounted once the data has loaded (and again per template), so the fields can start from its values.
  return <EventForm key={sourceId} org={org} places={places} source={source ?? undefined} edit={!!id} date={date} onDeleting={setDeleting} />;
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
      <ExpandRow icon="calendar" title={t('manage.content.fromPast')} subtitle={t('manage.content.fromPastHint')} open={open} onToggle={() => setOpen(!open)} />
      {open && !templates ? (
        <View style={{ padding: space.lg }}>
          <ListSkeleton rows={2} thumb={false} />
        </View>
      ) : null}
      {open
        ? templates?.map((e) => (
            <Appear key={e._id}>
              <ListRow title={e.title} subtitle={[formatLong(e.startsAt), e.placeName].filter(Boolean).join(' · ')} onPress={() => router.setParams({ from: e._id })} />
            </Appear>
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
  date,
  onDeleting,
}: {
  org: string;
  places: Places;
  source: EventData | undefined;
  edit: boolean;
  date?: string;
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
  const [image, setImage] = useState(() => imageOf(source, !edit));
  const patchImage = (patch: Partial<ImageState>) => setImage((prev) => ({ ...prev, ...patch }));
  // A duplicate moves to the same weekday and time next week; an edit keeps its date.
  const [shift] = useState(() => (source && !edit ? nextWeekSameTime(source.startsAt, now) - source.startsAt : 0));
  // A day tapped in the week view starts at 20:00: the usual evening, one tap to change.
  const [startsAt, setStartsAt] = useState(
    source ? source.startsAt + shift : date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? fromHHMM('20:00', fromYmd(date)) : undefined,
  );
  const [endsAt, setEndsAt] = useState(source?.endsAt == null ? undefined : source.endsAt + shift);
  const [more, setMore] = useState(!!source);
  const [done, setDone] = useState<Outcome>();
  const dirty = useDirty(JSON.stringify([d, startsAt, endsAt, image.imageUrl, image.imageId, image.imageHidden]));
  const allowLeave = useLeaveGuard(dirty && !done);
  const back = () => {
    allowLeave();
    router.back();
  };

  const title = t(existing ? 'manage.content.editEvent' : 'manage.content.newEvent');
  if (done) return <Done title={title} outcome={done} />;

  // A private draft stays private with "Als Entwurf speichern"; everything else is saved as what it is.
  const canDraft = !existing || (existing.status === 'draft' && !existing.review);
  const submit = (draft: boolean) => {
    if (startsAt === undefined) return fail(t('manage.error.badStart'));
    if (badAges(d)) return fail(t('manage.error.badAge'));
    if (image.uploading) return fail(t('manage.shell.image.wait'));
    const args = { organizerId: org, ...detailArgs(d), ...imageArgs(image), startsAt, endsAt, draft: draft || undefined };
    run(
      () => (existing ? updateEvent({ ...args, eventId: existing._id }) : createEvent(args)),
      // A new event ends on its closing page; an edit says what became of it and goes back.
      (r) => {
        if (!existing) return setDone(outcomeOf(r));
        back();
        return savedText(outcomeOf(r), existing.status !== 'draft');
      },
    );
  };
  const setStatus = (status: 'cancelled' | 'published') => {
    if (existing) run(() => setEventStatus({ organizerId: org, eventId: existing._id, status }), t(status === 'cancelled' ? 'manage.content.cancelledDone' : 'manage.content.uncancelled'));
  };
  const remove = async () => {
    if (!existing) return;
    onDeleting(true);
    if (await run(() => deleteEvent({ organizerId: org, eventId: existing._id }), t('manage.content.deleted'))) back();
    else onDeleting(false);
  };

  const link = image.imageUrl.trim();
  const rejected = existing?.review === 'rejected';

  return (
    <FormScreen
      title={title}
      submitLabel={t(rejected ? 'manage.content.resubmit' : canDraft ? 'manage.content.publish' : 'manage.shell.save')}
      onSubmit={() => submit(false)}
      secondary={canDraft ? { label: t('manage.content.saveDraft'), onPress: () => submit(true) } : undefined}
      busy={busy}
      disabled={image.uploading}
      error={error}
      asideTitle={t('manage.content.previewFeed')}
      aside={
        <EventPreview
          title={d.title.trim() || t('manage.content.previewTitle')}
          startsAt={startsAt ?? Math.ceil(now / HOUR) * HOUR}
          placeName={places.find((p) => p._id === d.placeId)?.name}
          // Same rule as ImageSection: the upload (also the local file right after picking) wins over the link.
          image={image.preview ?? (isImageLink(link) ? link : null)}
          noImage={image.imageHidden}
          categories={d.categories}
          isFree={d.isFree}
          priceMin={d.priceMin}
          priceMax={d.priceMax}
          ageMin={d.ageMin}
          ageMax={d.ageMax}
        />
      }>
      <ReviewNotice review={existing?.review} note={existing?.reviewNote} />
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

      <Section title={t('manage.content.basics')}>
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
        <SwitchRow
          label={t('manage.content.hasEnd')}
          value={endsAt !== undefined}
          onValueChange={(on) => setEndsAt(on ? (startsAt ?? Math.ceil(now / HOUR) * HOUR) + 3 * HOUR : undefined)}
        />
        {endsAt === undefined ? null : <DateTimeField label={t('manage.content.end')} mode="datetime" value={endsAt} onChange={setEndsAt} />}
      </Section>
      {places.length > 0 ? <PlaceChips places={places} value={d.placeId} onChange={(placeId) => set({ placeId })} /> : null}
      <ImageSection org={org} image={image} set={patchImage} />
      {existing ? null : (
        <Section>
          <ListRow
            icon="repeat"
            title={t('manage.content.repeats')}
            subtitle={t('manage.content.repeatsHint')}
            // Replace: the series form takes over what was typed here.
            onPress={() => {
              allowLeave();
              router.replace(`/manage/${org}/series/new?title=${encodeURIComponent(d.title)}&placeId=${d.placeId ?? ''}` as Href);
            }}
          />
        </Section>
      )}

      {more ? (
        <Appear style={{ gap: pageContent.gap }}>
          <MoreDetails d={d} set={set} />
        </Appear>
      ) : (
        <Button variant="tonal" label={t('manage.content.more')} onPress={() => setMore(true)} />
      )}

      {existing ? <RankSection event={existing} /> : null}
      {existing ? (
        <Section>
          <ListRow icon="copy" title={t('manage.content.duplicate')} onPress={() => router.push(`/manage/${org}/event/new?from=${existing._id}` as Href)} />
          {existing.status === 'cancelled' ? (
            <ListRow
              title={t('manage.content.uncancel')}
              onPress={() => confirm({ title: t('manage.content.uncancelConfirm'), action: t('manage.content.uncancel'), destructive: false, onConfirm: () => setStatus('published') })}
            />
          ) : null}
        </Section>
      ) : null}
      {/* Destructive actions sit apart, below everything else. Series dates can't be deleted (the daily job would recreate them): skip the date in the series instead. */}
      {existing?.status === 'published' || (existing?.status === 'draft' && !existing.seriesId) ? (
        existing.status === 'published' ? (
          <Danger
            icon="cancelled"
            label={t('manage.content.cancelEvent')}
            onPress={() => confirm({ title: t('manage.content.cancelConfirm'), action: t('manage.content.cancelEvent'), onConfirm: () => setStatus('cancelled') })}
          />
        ) : (
          <Danger label={t('manage.content.delete')} onPress={() => confirm({ title: t('manage.content.deleteConfirm'), action: t('manage.content.delete'), onConfirm: remove })} />
        )
      ) : null}
    </FormScreen>
  );
}
