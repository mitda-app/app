import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { ChoiceChips, DateTimeField, Field, FormScreen, ListRow, MoneyField, Section, SwitchRow } from '@/components/form';
import { DetailState } from '@/components/screen-state';
import { t } from '@/i18n';
import { formatWeekdays } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { endOfDay, fromHHMM, isoWeekday, startOfDay, toHHMM } from '@/utils/manage-dates';
import { errorText } from '@/utils/manage-error';

import { confirm, Done, outcomeOf, PlaceChips, usePlaces, useRun, type Outcome, type Places } from './shared';

type DealData = NonNullable<FunctionReturnType<typeof api.manage.deal>>;
type Tier = { key: number; size: string; perk: string; price: number | undefined; regularPrice: number | undefined };

const MAX_TIERS = 6; // convex/lib/manage.ts checkDeal
const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7].map((value) => ({ value, label: formatWeekdays([value]) }));

/** Create (`id` unset; `from` = the deal to copy, `tonight` = the "Dienstags-Retter" preset) and edit (`id`) in one form. */
export function ManageDeal({ org, id, from, tonight }: { org: string; id?: string; from?: string; tonight?: boolean }) {
  const router = useRouter();
  const places = usePlaces(org);
  const sourceId = id ?? from;
  const source = useQuery(api.manage.deal, sourceId ? { organizerId: org, dealId: sourceId } : 'skip');
  // While a delete runs the deal turns null: keep the skeleton instead of flashing "not found" during the pop.
  const [deleting, setDeleting] = useState(false);
  if (!places || (sourceId && !source)) {
    return (
      <DetailState
        loading={!places || source === undefined || deleting}
        notFound={{ title: t('common.notFound'), back: t('manage.shell.title'), onBack: () => router.replace(`/manage/${org}` as Href) }}
      />
    );
  }
  // Mounted once the data has loaded, so the fields (MoneyField above all) can start from its values.
  return <DealForm key={sourceId} org={org} places={places} source={source ?? undefined} edit={!!id} tonight={!!tonight} onDeleting={setDeleting} />;
}

function DealForm({
  org,
  places,
  source,
  edit,
  tonight,
  onDeleting,
}: {
  org: string;
  places: Places;
  source: DealData | undefined;
  edit: boolean;
  tonight: boolean;
  onDeleting: (deleting: boolean) => void;
}) {
  const router = useRouter();
  const createDeal = useMutation(api.manage.createDeal);
  const updateDeal = useMutation(api.manage.updateDeal);
  const setDealStatus = useMutation(api.manage.setDealStatus);
  const deleteDeal = useMutation(api.manage.deleteDeal);
  const { busy, error, setError, run, fail } = useRun();
  const [now] = useState(() => Date.now());
  const existing = edit ? source : undefined;

  const [placeId, setPlaceId] = useState<string | undefined>(source?.placeId ?? (places.length === 1 ? places[0]._id : undefined));
  const [title, setTitle] = useState(source?.title ?? (tonight ? t('manage.content.tonightTitle') : ''));
  const [description, setDescription] = useState(source?.description ?? '');
  const [weekdays, setWeekdays] = useState(source?.validWeekdays ?? (tonight ? [isoWeekday(now)] : []));
  // Times of day travel through DateTimeField as ms on today's date.
  const [fromTime, setFromTime] = useState(source?.validFromTime ? fromHHMM(source.validFromTime, now) : undefined);
  const [toTime, setToTime] = useState(source?.validToTime ? fromHHMM(source.validToTime, now) : undefined);
  const [fromDate, setFromDate] = useState(source?.validFromDate ?? (tonight ? startOfDay(now) : undefined));
  const [toDate, setToDate] = useState(source?.validToDate ?? (tonight ? endOfDay(now) : undefined));
  const [tiers, setTiers] = useState<Tier[]>(() =>
    source
      ? source.tiers.map((x, key) => ({ key, size: String(x.minGroupSize), perk: x.perk, price: x.price ?? undefined, regularPrice: x.regularPrice ?? undefined }))
      : [{ key: 0, size: '4', perk: '', price: undefined, regularPrice: undefined }],
  );
  const [age18, setAge18] = useState(source?.requiresAge18 ?? false);
  const [maxPerDay, setMaxPerDay] = useState(source?.maxRedemptionsPerDay == null ? '' : String(source.maxRedemptionsPerDay));
  const [active, setActive] = useState(existing?.status === 'active');
  const [more, setMore] = useState(!!source);
  const [done, setDone] = useState<Outcome>();

  if (done) return <Done outcome={done} />;

  const setTier = (key: number, patch: Partial<Tier>) => setTiers((list) => list.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  // A private draft stays private with "Als Entwurf speichern"; everything else is saved as what it is.
  const canDraft = !existing || (existing.status === 'draft' && !existing.review);
  const submit = (draft: boolean) => {
    if (busy) return;
    if (!placeId) return fail(t('manage.error.noPlace'));
    const args = {
      organizerId: org,
      placeId,
      title,
      description: description.trim() || undefined,
      validWeekdays: weekdays,
      validFromTime: fromTime === undefined ? undefined : toHHMM(fromTime),
      validToTime: toTime === undefined ? undefined : toHHMM(toTime),
      validFromDate: fromDate,
      // The last day counts in full.
      validToDate: toDate === undefined ? undefined : endOfDay(toDate),
      // Not a number → NaN → the server answers "bad limit" / "bad tiers", so the limits live in one place.
      maxRedemptionsPerDay: maxPerDay.trim() ? Number(maxPerDay) : undefined,
      requiresAge18: age18,
      tiers: tiers.map((x) => ({
        minGroupSize: Number(x.size.trim() || NaN),
        perk: x.perk,
        ...(x.price !== undefined && { price: x.price }),
        ...(x.regularPrice !== undefined && { regularPrice: x.regularPrice }),
      })),
      draft: draft || undefined,
    };
    run(
      () => (existing ? updateDeal({ ...args, dealId: existing._id }) : createDeal(args)),
      // Saving a live deal changes nothing about its state: no message needed.
      (r) => (existing && existing.status !== 'draft' ? router.back() : setDone(outcomeOf(r))),
    );
  };
  const toggle = (on: boolean) => {
    if (!existing) return;
    // The iOS switch brings its own haptic.
    if (process.env.EXPO_OS !== 'ios') haptic.toggle(on);
    setActive(on);
    setError(undefined);
    setDealStatus({ organizerId: org, dealId: existing._id, status: on ? 'active' : 'paused' }).catch((e) => {
      haptic.error();
      setActive(!on);
      setError(errorText(e));
    });
  };
  const remove = async () => {
    if (!existing) return;
    onDeleting(true);
    if (!(await run(() => deleteDeal({ organizerId: org, dealId: existing._id }), () => router.back()))) onDeleting(false);
  };

  return (
    <FormScreen
      title={t(existing ? 'manage.content.editDeal' : tonight ? 'manage.content.tonight' : 'manage.content.newDeal')}
      submitLabel={t(canDraft ? 'manage.content.publish' : 'manage.shell.save')}
      onSubmit={() => submit(false)}
      busy={busy}
      error={error}>
      {existing && existing.status !== 'draft' ? (
        <Section>
          <SwitchRow label={t('manage.content.active')} hint={t('manage.content.activeHint')} value={active} onValueChange={toggle} />
        </Section>
      ) : null}

      <Section>
        <Field label={t('manage.content.title')} value={title} onChangeText={setTitle} placeholder={t('manage.content.dealPlaceholder')} maxLength={80} />
        <Field label={t('manage.content.description')} value={description} onChangeText={setDescription} multiline maxLength={500} />
      </Section>
      {places.length > 0 ? <PlaceChips places={places} value={placeId} onChange={setPlaceId} /> : null}

      {tiers.map((x, i) => (
        <Section key={x.key} title={i === 0 ? t('manage.content.tiers') : undefined}>
          <Field
            label={t('manage.content.groupSize')}
            value={x.size}
            onChangeText={(size) => setTier(x.key, { size })}
            keyboardType="number-pad"
            maxLength={2}
          />
          <Field
            label={t('manage.content.perk')}
            value={x.perk}
            onChangeText={(perk) => setTier(x.key, { perk })}
            placeholder={t('manage.content.perkPlaceholder')}
            maxLength={120}
          />
          {more ? <MoneyField label={t('manage.content.tierPrice')} cents={x.price} onChange={(price) => setTier(x.key, { price })} /> : null}
          {more ? <MoneyField label={t('manage.content.tierRegular')} cents={x.regularPrice} onChange={(regularPrice) => setTier(x.key, { regularPrice })} /> : null}
          {tiers.length > 1 ? (
            <ListRow icon="trash" title={t('manage.content.removeTier')} onPress={() => setTiers((list) => list.filter((y) => y.key !== x.key))} />
          ) : null}
        </Section>
      ))}
      {tiers.length < MAX_TIERS ? (
        <Button
          variant="tonal"
          icon="add"
          label={t('manage.content.addTier')}
          onPress={() => setTiers((list) => [...list, { key: Math.max(...list.map((y) => y.key)) + 1, size: '', perk: '', price: undefined, regularPrice: undefined }])}
        />
      ) : null}

      <Section title={t('manage.content.weekdays')} footer={t('manage.content.weekdaysHint')}>
        <ChoiceChips options={WEEKDAYS} value={weekdays} onChange={setWeekdays} />
      </Section>
      <Section>
        <SwitchRow
          label={t('manage.content.timed')}
          value={fromTime !== undefined || toTime !== undefined}
          onValueChange={(on) => {
            setFromTime(on ? fromHHMM('18:00', now) : undefined);
            setToTime(on ? fromHHMM('22:00', now) : undefined);
          }}
        />
        {fromTime !== undefined || toTime !== undefined ? <DateTimeField label={t('manage.content.fromTime')} mode="time" value={fromTime} onChange={setFromTime} /> : null}
        {fromTime !== undefined || toTime !== undefined ? <DateTimeField label={t('manage.content.toTime')} mode="time" value={toTime} onChange={setToTime} /> : null}
      </Section>
      <Section>
        <SwitchRow
          label={t('manage.content.dated')}
          value={fromDate !== undefined || toDate !== undefined}
          onValueChange={(on) => {
            setFromDate(on ? startOfDay(now) : undefined);
            setToDate(on ? startOfDay(now) : undefined);
          }}
        />
        {fromDate !== undefined || toDate !== undefined ? <DateTimeField label={t('manage.content.fromDate')} mode="date" value={fromDate} onChange={setFromDate} /> : null}
        {fromDate !== undefined || toDate !== undefined ? <DateTimeField label={t('manage.content.toDate')} mode="date" value={toDate} onChange={setToDate} /> : null}
      </Section>
      <Section>
        <SwitchRow label={t('manage.content.age18')} value={age18} onValueChange={setAge18} />
      </Section>

      {more ? (
        <Section>
          <Field label={t('manage.content.maxPerDay')} value={maxPerDay} onChangeText={setMaxPerDay} keyboardType="number-pad" maxLength={4} />
        </Section>
      ) : (
        <Button variant="tonal" label={t('manage.content.more')} onPress={() => setMore(true)} />
      )}

      {existing ? (
        <Section>
          <ListRow title={t('manage.content.duplicate')} onPress={() => router.push(`/manage/${org}/deal/new?from=${existing._id}` as Href)} />
          {existing.status !== 'active' ? (
            <ListRow icon="trash" title={t('manage.content.delete')} onPress={() => confirm(t('manage.content.deleteConfirm'), t('manage.content.delete'), remove)} />
          ) : null}
        </Section>
      ) : null}
      {canDraft ? <Button variant="tonal" label={t('manage.content.saveDraft')} onPress={() => submit(true)} /> : null}
    </FormScreen>
  );
}
