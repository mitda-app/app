import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { DAY, EVENT_MS, HOUR } from '@convex/lib/time';
import { Button } from '@/components/button';
import { ChoiceChips, DateTimeField, Field, FormScreen, ListRow, Section, SwitchRow, useLeaveGuard } from '@/components/form';
import { Appear } from '@/components/motion';
import { pageContent } from '@/components/page';
import { EventPreview } from '@/components/preview';
import { space } from '@/constants/theme';
import { useKept } from '@/hooks/use-kept';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { formatLong } from '@/utils/format';
import { fromHHMM, fromYmd, nextWeekSameTime, shiftSlots, slotFits } from '@/utils/manage-dates';

import { useRowAction } from '../admin/actions';
import { AwarenessSection } from '../awareness';
import { askBin, useBinned } from '../bin';
import { DescriptionField } from '../description';
import { GiveawayRow } from '../giveaway/row';
import { imageArgs, imageOf, ImageSection, isImageLink, type ImageState } from '../image';
import { LinksSection } from '../links';
import { DangerButton, ExpandRow, ListSkeleton, PageState } from '../page';
import { actsOf, programArgs, ProgramSection } from './lineup';
import { RankSection } from './rank';
import {
  badAges,
  Danger,
  detailArgs,
  detailsOf,
  EventPlace,
  EventPresets,
  MoreDetails,
  outcomeOf,
  PublishLater,
  ReviewNotice,
  savedText,
  useDirty,
  useHostPlaces,
  usePlaces,
  type Details,
  type Places,
} from './shared';

type EventData = NonNullable<FunctionReturnType<typeof api.manage.event>>;

/**
 * Create (`id` unset; `date` = 'YYYY-MM-DD' picked in the week view, `place` = the place it starts at), duplicate (`from` =
 * the event to copy) and edit (`id`) in one form.
 */
export function ManageEvent({ org, id, from, date, place }: { org: string; id?: string; from?: string; date?: string; place?: string }) {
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
  return <EventForm key={sourceId} org={org} places={places} source={source ?? undefined} edit={!!id} date={date} place={place} onDeleting={setDeleting} />;
}

/** "Aus früherem Event": past events are the templates. */
function Templates({ org, now }: { org: string; now: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  // Kept while the row is folded, so opening it again doesn't blink back to the skeleton.
  const past = useKept(useQuery(api.manage.events, open ? { organizerId: org, scope: 'past', now } : 'skip'));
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

/**
 * "Ausverkauft" / "Nur Abendkasse", above the form and saved with the tap (docs/design/README.md, 2026-12-07 decision 6):
 * on the night there is no time for a form. A free event is only full or not.
 */
function Tickets({ org, event }: { org: string; event: EventData }) {
  const act = useRowAction();
  const setTickets = useMutation(api.manage.setTickets).withOptimisticUpdate((store, { organizerId, eventId, tickets }) => {
    const cur = store.getQuery(api.manage.event, { organizerId, eventId });
    if (cur) store.setQuery(api.manage.event, { organizerId, eventId }, { ...cur, tickets });
  });
  const says = (key: string) => t(`manage.content.tickets.${key}`);
  const options = event.isFree
    ? [{ value: 'open', label: says('freeOpen') }, { value: 'soldOut', label: says('full') }]
    : [{ value: 'open', label: says('open') }, { value: 'door', label: says('door') }, { value: 'soldOut', label: says('soldOut') }];
  return (
    <Section title={says(event.isFree ? 'freeTitle' : 'title')} footer={says('hint')}>
      <ChoiceChips
        single
        options={options}
        value={[event.tickets ?? 'open']}
        onChange={([next]) =>
          void act(() => setTickets({ organizerId: org, eventId: event._id, tickets: next === 'soldOut' || next === 'door' ? next : null }), says(`done.${next === 'soldOut' && event.isFree ? 'full' : next}`))
        }
      />
    </Section>
  );
}

function EventForm({
  org,
  places: own,
  source,
  edit,
  date,
  place,
  onDeleting,
}: {
  org: string;
  places: Places;
  source: EventData | undefined;
  edit: boolean;
  date?: string;
  place?: string;
  onDeleting: (deleting: boolean) => void;
}) {
  const router = useRouter();
  const createEvent = useMutation(api.manage.createEvent);
  const updateEvent = useMutation(api.manage.updateEvent);
  const setEventStatus = useMutation(api.manage.setEventStatus);
  const deleteEvent = useMutation(api.manage.deleteEvent);
  const binned = useBinned();
  const { busy, error, run, fail } = useRun();
  const [now] = useState(() => Date.now());
  const existing = edit ? source : undefined;

  const [places, setOther] = useHostPlaces(own, { id: source?.placeId, name: source?.placeName });
  const [d, setD] = useState(() => ({ ...detailsOf(source, own), ...(!source && own.some((p) => p._id === place) && { placeId: place }) }));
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
  // Until a start is picked, the end and the acts count from the next full hour.
  const base = startsAt ?? Math.ceil(now / HOUR) * HOUR;
  const [acts, setActs] = useState(() => actsOf(source?.program, shift));
  const [openAct, setOpenAct] = useState<number>();
  const [more, setMore] = useState(!!source);
  const [reason, setReason] = useState('');
  const [publishAt, setPublishAt] = useState(existing?.publishAt ?? undefined);
  const [awareness, setAwareness] = useState(source?.awareness ?? []);
  const [subtitle, setSubtitle] = useState(source?.subtitle ?? '');
  const dirty = useDirty(JSON.stringify([d, subtitle, startsAt, endsAt, image.imageUrl, image.imageId, image.imageHidden, image.crop, awareness, acts, publishAt]));
  const allowLeave = useLeaveGuard(dirty);
  // What "Wiederholt sich" cannot take along (the series form gets the title and the place): typed, the leave guard asks first.
  const losing = useDirty(JSON.stringify([{ ...d, title: '', placeId: undefined }, subtitle, startsAt, endsAt, image.imageUrl, image.imageId, image.imageHidden, image.crop, awareness, acts]));
  const back = () => {
    allowLeave();
    router.back();
  };

  const title = t(existing ? 'manage.content.editEvent' : 'manage.content.newEvent');

  // A private draft stays private with "Als Entwurf speichern"; everything else is saved as what it is.
  const canDraft = !existing || (existing.status === 'draft' && !existing.review);
  const waiting = !existing || existing.status === 'draft'; // not out yet: it can still wait for its moment
  const submit = (draft: boolean) => {
    if (startsAt === undefined) return fail(t('manage.error.badStart'));
    if (!draft && publishAt !== undefined && publishAt >= startsAt) return fail(t('manage.error.badPublishTime'));
    if (badAges(d)) return fail(t('manage.error.badAge'));
    if (image.uploading) return fail(t('manage.shell.image.wait'));
    // An end before the start would put every act outside the event: say that instead.
    if (endsAt !== undefined && endsAt <= startsAt) return fail(t('manage.error.badEnd'));
    // What the server checks (checkProgram), so the act that is wrong can be opened.
    const badAct = acts.find((a) => !a.title.trim() || !slotFits(a, { startsAt, endsAt }));
    if (badAct) {
      setOpenAct(badAct.key);
      return fail(t('manage.error.badProgram'));
    }
    const args = { organizerId: org, ...detailArgs(d, existing?.description), subtitle: subtitle.trim(), ...imageArgs(image), awareness, startsAt, endsAt, program: programArgs(acts), draft: draft || undefined, publishAt: waiting && !draft ? publishAt : undefined };
    run(
      () => (existing ? updateEvent({ ...args, eventId: existing._id }) : createEvent(args)),
      // New or changed: the toast says what became of it, and back (docs/design/README.md, 2026-12-07 decision 3).
      (r) => {
        back();
        return savedText(outcomeOf(r), !!existing && existing.status !== 'draft', r.publishAt);
      },
      // Something of the venue's went out: the hand waves in the toast.
      { hand: true },
    );
  };
  const setStatus = (status: 'cancelled' | 'published') => {
    if (existing) run(() => setEventStatus({ organizerId: org, eventId: existing._id, status, reason: status === 'cancelled' ? reason : undefined }), t(status === 'cancelled' ? 'manage.content.cancelledDone' : 'manage.content.uncancelled'));
  };
  const remove = async () => {
    if (!existing) return;
    onDeleting(true);
    if (await run(() => deleteEvent({ organizerId: org, eventId: existing._id }), (r) => void binned(r))) back();
    else onDeleting(false);
  };

  const link = image.imageUrl.trim();
  const rejected = existing?.review === 'rejected';

  return (
    <FormScreen
      title={title}
      submitLabel={t(rejected ? 'manage.content.resubmit' : canDraft && publishAt !== undefined ? 'manage.content.later.submit' : canDraft ? 'manage.content.publish' : 'common.save')}
      onSubmit={() => submit(false)}
      secondary={canDraft ? { label: t('manage.content.saveDraft'), onPress: () => submit(true) } : undefined}
      busy={busy}
      disabled={image.uploading}
      error={error}
      asideTitle={t('manage.content.previewFeed')}
      aside={
        <EventPreview
          title={d.title.trim() || t('manage.content.previewTitle')}
          startsAt={base}
          placeName={places.find((p) => p._id === d.placeId)?.name}
          // Same rule as ImageSection: the upload (also the local file right after picking) wins over the link.
          image={image.preview ?? (isImageLink(link) ? link : null)}
          crop={image.crop}
          noImage={image.imageHidden}
          categories={d.categories}
          isFree={d.isFree}
          priceMin={d.priceMin}
          priceMax={d.priceMax}
          tickets={existing?.tickets}
          ageMin={d.ageMin}
          ageMax={d.ageMax}
          description={d.description}
        />
      }>
      <ReviewNotice review={existing?.review} note={existing?.reviewNote} />
      {existing?.status === 'published' && !existing.review ? <Tickets org={org} event={existing} /> : null}
      {existing?.status === 'published' ? <GiveawayRow org={org} event={existing} /> : null}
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

      <Section title={t('manage.content.basics')} footer={endsAt !== undefined && endsAt - base > DAY ? t('manage.content.multiDay') : undefined}>
        <Field label={t('manage.content.title')} value={d.title} onChangeText={(title) => set({ title })} placeholder={t('manage.content.eventPlaceholder')} maxLength={120} />
        <Field label={t('manage.content.subtitle')} value={subtitle} onChangeText={setSubtitle} placeholder={t('manage.content.subtitlePlaceholder')} hint={t('manage.content.subtitleHint')} maxLength={120} />
        <DateTimeField
          label={t('manage.content.start')}
          mode="datetime"
          value={startsAt}
          onChange={(next) => {
            // The end and the acts keep their distance to the start.
            if (endsAt !== undefined) setEndsAt(endsAt + next - base);
            setActs(shiftSlots(acts, next - base));
            setStartsAt(next);
          }}
        />
        <SwitchRow
          label={t('manage.content.hasEnd')}
          value={endsAt !== undefined}
          onValueChange={(on) => setEndsAt(on ? base + EVENT_MS : undefined)}
        />
        {endsAt === undefined ? null : <DateTimeField label={t('manage.content.end')} mode="datetime" value={endsAt} onChange={setEndsAt} />}
      </Section>
      <DescriptionField
        value={d.description}
        onChange={(description) => set({ description })}
        facts={{
          kind: 'event',
          placeId: d.placeId,
          title: d.title,
          categories: d.categories,
          placeName: places.find((p) => p._id === d.placeId)?.name,
          startsAt,
          program: acts.map((a) => a.title.trim()).filter(Boolean),
          isFree: d.isFree,
          priceMin: d.priceMin,
          priceMax: d.priceMax,
          ageMin: d.ageMin,
          setting: d.setting,
        }}
      />
      <EventPlace org={org} places={places} value={d.placeId} onChange={(placeId) => set({ placeId })} onOther={setOther} />
      <EventPresets d={d} set={set} />
      <ImageSection org={org} image={image} set={patchImage} />
      {existing ? null : (
        <Section>
          <ListRow
            icon="repeat"
            title={t('manage.content.repeats')}
            subtitle={t('manage.content.repeatsHint')}
            // Replace: the series form takes over the title and the place; anything more typed here, the leave guard asks first.
            onPress={() => {
              if (!losing) allowLeave();
              const placeName = places.find((p) => p._id === d.placeId)?.name ?? '';
              router.replace(`/manage/${org}/series/new?title=${encodeURIComponent(d.title)}&placeId=${d.placeId ?? ''}&placeName=${encodeURIComponent(placeName)}` as Href);
            }}
          />
        </Section>
      )}
      <ProgramSection acts={acts} onChange={setActs} open={openAct} onOpen={setOpenAct} start={base} />

      {more ? (
        <Appear style={{ gap: pageContent.gap }}>
          <MoreDetails d={d} set={set} />
          <AwarenessSection event value={awareness} onChange={setAwareness} pending={existing?.awarenessPending} note={existing?.awarenessNote} />
        </Appear>
      ) : (
        <Button variant="tonal" label={t('manage.content.more')} onPress={() => setMore(true)} />
      )}

      {waiting ? <PublishLater value={publishAt} onChange={setPublishAt} now={now} before={startsAt} /> : null}
      {existing ? <RankSection event={existing} /> : null}
      {existing ? <LinksSection eventId={existing._id} /> : null}
      {existing ? (
        <Section>
          <ListRow icon="copy" title={t('manage.content.duplicate')} href={`/manage/${org}/event/new?from=${existing._id}` as Href} />
          {existing.status === 'cancelled' ? (
            <ListRow
              title={t('manage.content.uncancel')}
              onPress={() => confirm({ title: t('manage.content.uncancelConfirm'), action: t('manage.content.uncancel'), destructive: false, onConfirm: () => setStatus('published') })}
            />
          ) : null}
        </Section>
      ) : null}
      {/* Destructive actions sit apart, below everything else: cancelling a published event (guests are told), deleting
          (into the bin for 30 days). Series dates can't be deleted (the daily job would recreate them): skip the date in the series instead. */}
      {existing?.status === 'published' ? (
        <Section footer={t('changes.reasonHint')}>
          <Field label={t('changes.reasonLabel')} value={reason} onChangeText={setReason} placeholder={t('changes.reasonPlaceholder')} maxLength={140} />
        </Section>
      ) : null}
      {existing && (existing.status === 'published' || !existing.seriesId) ? (
        existing.status === 'published' ? (
          <Danger icon="cancelled" label={t('manage.content.cancelEvent')} onPress={() => confirm({ title: t('manage.content.cancelConfirm'), action: t('manage.content.cancelEvent'), onConfirm: () => setStatus('cancelled') })}>
            {existing.seriesId ? null : <DangerButton label={t('bin.delete')} onPress={() => askBin({ title: existing.title, onConfirm: remove })} />}
          </Danger>
        ) : (
          <Danger label={t('bin.delete')} onPress={() => askBin({ title: existing.title, onConfirm: remove })} />
        )
      ) : null}
    </FormScreen>
  );
}
