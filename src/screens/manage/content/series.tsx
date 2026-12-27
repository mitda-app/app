import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { ChoiceChips, DateTimeField, Field, FormScreen, ListRow, reviewBadge, Section, SwitchRow, useLeaveGuard } from '@/components/form';
import { Appear } from '@/components/motion';
import { pageContent } from '@/components/page';
import { EventPreview } from '@/components/preview';
import { Message } from '@/components/screen-state';
import { StaggerIn } from '@/components/stagger-in';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { i18n, t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { confirm } from '@/utils/confirm';
import { formatLong, weekdayName } from '@/utils/format';
import { fromHHMM, fromYmd, isoWeekday, startOfDay, toHHMM, toYmd } from '@/utils/manage-dates';

import { BinButton } from '../bin';
import { DescriptionField } from '../description';
import { AddRow, ListSkeleton, Page, PageState, SegmentedRow } from '../page';
import {
  badAges,
  Danger,
  detailArgs,
  detailsOf,
  EventPlace,
  EventPresets,
  MoreDetails,
  outcomeOf,
  PickOne,
  ReviewNotice,
  savedText,
  SkipButton,
  useDirty,
  useHostPlaces,
  usePlaces,
  WEEKDAYS,
  type Details,
  type Places,
} from './shared';

type SeriesData = NonNullable<FunctionReturnType<typeof api.series.get>>;
type Rule = Pick<SeriesData['series'], 'freq' | 'weekday' | 'nth' | 'startTime'>;

const FREQS = (['weekly', 'biweekly', 'monthly'] as const).map((value) => ({ value, label: t(`manage.content.freq.${value}`) }));
const nthKey = (nth: number) => (nth === -1 ? 'last' : nth);
const NTHS = [1, 2, 3, 4, -1].map((value) => ({ value, label: t(`manage.content.nth.${nthKey(value)}`) }));
const hours = new Intl.NumberFormat(i18n.locale);
const HOURS = [1, 2, 3, 4, 5, 6];

/** "Jeden Dienstag, 19:30". */
const ruleText = (s: Rule) =>
  `${t(`manage.content.rule.${s.freq}`, { day: weekdayName(s.weekday, 'long'), nth: t(`manage.content.nthIn.${nthKey(s.nth ?? 1)}`) })}, ${s.startTime}`;

export function ManageSeriesList({ org }: { org: string }) {
  const router = useRouter();
  const list = useQuery(api.series.list, { organizerId: org });
  const go = (path: string) => () => router.push(`/manage/${org}/series/${path}` as Href);
  return (
    <Page title={t('manage.content.series')}>
      {!list ? (
        <ListSkeleton rows={3} thumb={false} />
      ) : (
        <Section footer={list.length === 0 ? t('manage.content.noSeries') : undefined}>
          {list.map((s, i) => (
            <StaggerIn key={s._id} index={i}>
              <ListRow
                icon="repeat"
                title={s.title}
                subtitle={ruleText(s)}
                badge={s.status === 'ended' ? { label: t('manage.content.ended'), tone: 'muted' } : reviewBadge(s.review, s.status)}
                onPress={go(s._id)}
              />
            </StaggerIn>
          ))}
          <AddRow label={t('manage.content.newSeries')} onPress={go('new')} />
        </Section>
      )}
    </Page>
  );
}

/** Create (`id` unset; `title` / `placeId` / `placeName` carried over from the event form) and edit with the upcoming dates (`id`). */
export function ManageSeries({ org, id, title, placeId, placeName }: { org: string; id?: string; title?: string; placeId?: string; placeName?: string }) {
  const router = useRouter();
  const places = usePlaces(org);
  // The device's day decides which date can still be skipped; bucketed so the query stays cached.
  const [now] = useState(() => queryClock());
  const data = useQuery(api.series.get, id ? { organizerId: org, seriesId: id, now } : 'skip');
  if (!places || (id && !data)) {
    return (
      <PageState
        title={t(id ? 'manage.content.editSeries' : 'manage.content.newSeries')}
        loading={!places || data === undefined}
        back={t('manage.content.series')}
        onBack={() => router.replace(`/manage/${org}/series` as Href)}
      />
    );
  }
  // An ended series can't be edited (the server refuses); its remaining dates are ordinary events.
  if (data?.series.status === 'ended') {
    return (
      <Page title={data.series.title}>
        <Message
          icon="repeat"
          title={t('manage.content.endedTitle')}
          body={ruleText(data.series)}
          action={{ label: t('manage.content.series'), onPress: () => router.replace(`/manage/${org}/series` as Href) }}
        />
      </Page>
    );
  }
  // Mounted once the data has loaded, so the fields can start from its values.
  return <SeriesForm org={org} places={places} data={data ?? undefined} title={title} placeId={placeId} placeName={placeName} />;
}

function SeriesForm({ org, places: own, data, title, placeId, placeName }: { org: string; places: Places; data: SeriesData | undefined; title?: string; placeId?: string; placeName?: string }) {
  const router = useRouter();
  const create = useMutation(api.series.create);
  const update = useMutation(api.series.update);
  const end = useMutation(api.series.end);
  const { busy, error, run, fail } = useRun();
  const [now] = useState(() => Date.now());
  const series = data?.series;

  const [places, setOther] = useHostPlaces(own, data ? { id: data.series.placeId, name: data.placeName } : { id: placeId, name: placeName });
  const [d, setD] = useState<Details>(() => {
    const base = detailsOf(series, own);
    return series ? base : { ...base, title: title ?? '', placeId: places.some((p) => p._id === placeId) ? placeId : base.placeId };
  });
  const set = (patch: Partial<Details>) => setD((prev) => ({ ...prev, ...patch }));
  const [freq, setFreq] = useState(series?.freq ?? 'weekly');
  const [weekday, setWeekday] = useState(series?.weekday ?? isoWeekday(now));
  const [nth, setNth] = useState(series?.nth ?? 1);
  // The time of day travels through DateTimeField as ms on today's date.
  const [startTime, setStartTime] = useState(series ? fromHHMM(series.startTime, now) : undefined);
  const [durationMin, setDurationMin] = useState(series?.durationMin);
  const [startsOn, setStartsOn] = useState(series ? fromYmd(series.startsOn) : startOfDay(now));
  const [endsOn, setEndsOn] = useState(series?.endsOn ? fromYmd(series.endsOn) : undefined);
  const [more, setMore] = useState(!!series);
  const dirty = useDirty(JSON.stringify([d, freq, weekday, nth, startTime, durationMin, startsOn, endsOn]));
  const allowLeave = useLeaveGuard(dirty);
  const back = () => {
    allowLeave();
    router.back();
  };

  const formTitle = t(series ? 'manage.content.editSeries' : 'manage.content.newSeries');

  // The card shows only weekday and time: the first date of the rule's weekday from the start date (or today) on.
  const first = new Date(Math.max(startsOn, startOfDay(now)));
  first.setDate(first.getDate() + ((weekday - isoWeekday(first.getTime()) + 7) % 7));
  const previewStart = fromHHMM(startTime === undefined ? '20:00' : toHHMM(startTime), first.getTime());
  const rejected = series?.review === 'rejected';

  const submit = () => {
    if (startTime === undefined) return fail(t('manage.error.badTime'));
    if (badAges(d)) return fail(t('manage.error.badAge'));
    const args = {
      organizerId: org,
      ...detailArgs(d, series?.description),
      startTime: toHHMM(startTime),
      durationMin,
      freq,
      weekday,
      nth: freq === 'monthly' ? nth : undefined,
      startsOn: toYmd(startsOn),
      endsOn: endsOn === undefined ? undefined : toYmd(endsOn),
    };
    run(
      () => (series ? update({ ...args, seriesId: series._id }) : create(args)),
      // New or changed: the toast says what became of it, and back.
      (r) => {
        back();
        return savedText(outcomeOf(r), !!series && r.review !== 'pending');
      },
      // Something of the venue's went out: the hand waves in the toast.
      { hand: true },
    );
  };
  const durations = [...new Set([...HOURS.map((h) => h * 60), ...(durationMin === undefined ? [] : [durationMin])])].map((value) => ({
    value,
    label: t('manage.content.hours', { n: hours.format(value / 60) }),
  }));

  return (
    <FormScreen
      title={formTitle}
      submitLabel={t(rejected ? 'manage.content.resubmit' : series ? 'common.save' : 'manage.content.createSeries')}
      onSubmit={submit}
      busy={busy}
      error={error}
      asideTitle={t('manage.content.previewFeed')}
      aside={
        <EventPreview
          title={d.title.trim() || t('manage.content.previewTitle')}
          startsAt={previewStart}
          placeName={places.find((p) => p._id === d.placeId)?.name}
          image={null}
          noImage={false}
          categories={d.categories}
          isFree={d.isFree}
          priceMin={d.priceMin}
          priceMax={d.priceMax}
          ageMin={d.ageMin}
          ageMax={d.ageMax}
          description={d.description}
        />
      }>
      <ReviewNotice review={series?.review} note={series?.reviewNote} />
      {series && data ? (
        <Section
          title={t('manage.content.dates')}
          footer={t(data.events.length > 0 ? 'manage.content.datesHint' : series.review ? 'manage.content.datesAfterReview' : 'manage.content.noDates')}>
          {/* shortcut: a date skipped before its event existed (beyond 8 weeks) isn't listed, add the rule's dates here when someone needs to undo that */}
          {data.events.map((e) => {
            const date = { organizerId: org, seriesId: series._id, date: e.occurrence };
            return (
              <ListRow
                key={e._id}
                title={formatLong(e.startsAt)}
                badge={reviewBadge(undefined, e.status) ?? (e.detached ? { label: t('manage.content.detached'), tone: 'muted' } : undefined)}
                onPress={() => router.push(`/manage/${org}/event/${e._id}` as Href)}
                trailing={
                  series.skipDates.includes(e.occurrence) || e.status === 'published' ? (
                    <SkipButton date={date} skipped={series.skipDates.includes(e.occurrence)} run={run} />
                  ) : undefined
                }
              />
            );
          })}
        </Section>
      ) : null}

      <Section>
        <Field label={t('manage.content.title')} value={d.title} onChangeText={(next) => set({ title: next })} placeholder={t('manage.content.eventPlaceholder')} maxLength={120} />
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
          // No date: it repeats, and a draft naming one would be wrong for every other.
          isFree: d.isFree,
          priceMin: d.priceMin,
          priceMax: d.priceMax,
          ageMin: d.ageMin,
          setting: d.setting,
        }}
      />
      <EventPlace org={org} places={places} value={d.placeId} onChange={(next) => set({ placeId: next })} onOther={setOther} />
      <EventPresets d={d} set={set} />

      <Section title={t('manage.content.repeat')} footer={ruleText({ freq, weekday, nth, startTime: startTime === undefined ? '' : toHHMM(startTime) }).replace(/, $/, '')}>
        <SegmentedRow options={FREQS} value={freq} onChange={setFreq} />
        {freq === 'monthly' ? <ChoiceChips single options={NTHS} value={[nth]} onChange={([next]) => setNth(next)} /> : null}
        <ChoiceChips single options={WEEKDAYS} value={[weekday]} onChange={([next]) => setWeekday(next)} />
        <DateTimeField label={t('manage.content.start')} mode="time" value={startTime} onChange={setStartTime} />
        <DateTimeField label={t('manage.content.firstDate')} mode="date" value={startsOn} onChange={setStartsOn} />
        <SwitchRow label={t('manage.content.hasEndDate')} value={endsOn !== undefined} onValueChange={(on) => setEndsOn(on ? startsOn : undefined)} />
        {endsOn === undefined ? null : <DateTimeField label={t('manage.content.endDate')} mode="date" value={endsOn} onChange={setEndsOn} />}
      </Section>

      {more ? (
        <Appear style={{ gap: pageContent.gap }}>
          <Section title={t('manage.content.duration')}>
            <PickOne options={durations} value={durationMin} onChange={setDurationMin} />
          </Section>
          <MoreDetails d={d} set={set} />
        </Appear>
      ) : (
        <Button variant="tonal" label={t('manage.content.more')} onPress={() => setMore(true)} />
      )}

      {series ? (
        <ThemedText variant="caption" tone="secondaryLabel" style={{ paddingHorizontal: space.xs }}>
          {t('manage.content.allFollowing')}
        </ThemedText>
      ) : null}
      {series ? (
        <Danger
          label={t('manage.content.endSeries')}
          onPress={() =>
            confirm({
              title: t('manage.content.endConfirm'),
              action: t('manage.content.endSeries'),
              onConfirm: async () => {
                if (await run(() => end({ organizerId: org, seriesId: series._id }), t('manage.content.seriesEnded'))) back();
              },
            })
          }>
          {/* Ending keeps its past dates; deleting takes the series and its dates still to come into the bin for 30 days. */}
          <BinButton kind="series" id={series._id} title={series.title} onDone={back} />
        </Danger>
      ) : null}
    </FormScreen>
  );
}
