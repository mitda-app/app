// Shared by the event, deal and series forms.
import { useMutation, useQuery } from 'convex/react';
import type { FunctionArgs } from 'convex/server';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { ChoiceChips, Field, MoneyField, Section, SwitchRow } from '@/components/form';
import { Pop } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { type icons } from '@/constants/theme';
import type { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { formatWeekdays } from '@/utils/format';

import { EVENT_CATEGORIES } from '@/utils/categories';
import { EVENT_PRESETS, presetOf } from '@/utils/presets';
import { DangerButton, InfoCard, Page, SegmentedRow } from '../page';
import { options, SETTINGS } from '../place';

/** The organizer's places for the place chips; undefined while loading. */
export const usePlaces = (org: string) => useQuery(api.manage.places, { organizerId: org });
export type Places = NonNullable<ReturnType<typeof usePlaces>>;

/** Weekday chips, Monday first (ISO 1–7). */
export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7].map((value) => ({ value, label: formatWeekdays([value]) }));

/** Whether the form differs from what it started with; `snapshot` is its state as one string. Feeds `useLeaveGuard`. */
export function useDirty(snapshot: string) {
  const [initial] = useState(snapshot);
  return snapshot !== initial;
}

/**
 * Top of a form whose item is in review or was rejected: the admin's reason and what happens next.
 * Saving a rejected item resubmits it (convex/manage.ts), so the form's submit button is the action.
 */
export function ReviewNotice({ review, note }: { review: 'pending' | 'rejected' | null | undefined; note?: string | null }) {
  if (!review) return null;
  const rejected = review === 'rejected';
  return (
    <InfoCard
      alert={rejected}
      icon={rejected ? 'warning' : 'time'}
      title={t(rejected ? 'manage.content.rejectedTitle' : 'manage.content.pendingTitle')}
      body={rejected ? note : undefined}
      hint={t(rejected ? 'manage.content.rejectedHint' : 'manage.content.pendingHint')}
    />
  );
}

/** The one destructive action of a form: apart from the rest, below everything else, asked about before it runs. */
export function Danger({ icon = 'trash', label, onPress }: { icon?: keyof typeof icons; label: string; onPress: () => void }) {
  return (
    <Section title={t('manage.content.danger')}>
      <DangerButton icon={icon} label={label} onPress={onPress} />
    </Section>
  );
}

/**
 * Leave a series date out (asked first), or bring a skipped one back (convex/series.ts skip / unskip). The list it sits in
 * shows `run`'s error.
 */
export function SkipButton({ date, skipped, run }: { date: FunctionArgs<typeof api.series.skip>; skipped: boolean; run: ReturnType<typeof useRun>['run'] }) {
  const skip = useMutation(api.series.skip);
  const unskip = useMutation(api.series.unskip);
  if (skipped) return <Button variant="tonal" label={t('manage.content.unskip')} onPress={() => run(() => unskip(date), t('manage.content.unskipped'))} />;
  return (
    <Button
      variant="tonal"
      label={t('manage.content.skip')}
      onPress={() => confirm({ title: t('manage.content.skipConfirm'), action: t('manage.content.skip'), onConfirm: () => run(() => skip(date), t('manage.content.skipped')) })}
    />
  );
}

export type Outcome = 'published' | 'pending' | 'draft';
/** What a create / update mutation's return means for the venue. */
export const outcomeOf = (r: { status?: string; review: string | null }): Outcome =>
  r.review === 'pending' ? 'pending' : r.status === 'draft' ? 'draft' : 'published';

/** A save's outcome as a toast, for an edit that goes straight back to the list. */
export const savedText = (outcome: Outcome, wasLive: boolean) => (wasLive && outcome === 'published' ? t('manage.shell.saved') : `${t(`manage.content.done.${outcome}`)}.`);

/**
 * The closing page of the create flow (a new event, deal or series): live, waiting for review, or saved as draft.
 * An edit never lands here: it shows `savedText` as a toast and goes back.
 */
export function Done({ title, outcome }: { title: string; outcome: Outcome }) {
  const router = useRouter();
  return (
    <Page title={title}>
      {/* Going live is the moment the flow was for. The submit already fired the haptic. */}
      <Pop play={outcome === 'published'}>
        <Message
          icon={outcome === 'pending' ? 'time' : 'checked'}
          title={t(`manage.content.done.${outcome}`)}
          body={t(`manage.content.doneBody.${outcome}`)}
          action={{ label: t('manage.content.ok'), onPress: () => router.back() }}
        />
      </Pop>
    </Page>
  );
}

/** Optional single choice: tapping the selected chip clears it. */
export function PickOne<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: readonly { value: T; label: string }[];
  value: T | undefined;
  onChange: (value: T | undefined) => void;
}) {
  return <ChoiceChips options={options} value={value === undefined ? [] : [value]} onChange={(v) => onChange(v.at(-1))} />;
}

/** Single choice among the organizer's places. */
export function PlaceChips({ places, value, onChange }: { places: Places; value: string | undefined; onChange: (placeId: string) => void }) {
  return (
    <Section title={t('manage.content.place')}>
      <ChoiceChips
        single
        options={places.map((p) => ({ value: p._id as string, label: p.name }))}
        value={value === undefined ? [] : [value]}
        onChange={([placeId]) => onChange(placeId)}
      />
    </Section>
  );
}

// --- The fields an event and a series share ---

type Setting = 'indoor' | 'outdoor' | 'mixed';
export type Details = {
  title: string;
  placeId: string | undefined;
  categories: string[];
  setting: Setting;
  isFree: boolean;
  priceMin: number | undefined;
  priceMax: number | undefined;
  ageMin: number | undefined;
  ageMax: number | undefined;
  ticketUrl: string;
  solo: boolean;
  description: string;
};
type Source = {
  title: string;
  placeId?: string | null;
  categories: string[];
  setting: Setting;
  isFree: boolean;
  priceMin?: number | null;
  priceMax?: number | null;
  ageMin?: number | null;
  ageMax?: number | null;
  ticketUrl?: string | null;
  solo?: boolean | null;
  description?: string | null;
};

/** Form state from an existing event / series (queries carry null for unset fields), or the empty form. */
export const detailsOf = (s: Source | undefined, places: Places): Details => ({
  title: s?.title ?? '',
  // Only a new item gets the single place preselected; an existing one without a place keeps none.
  placeId: s ? (s.placeId ?? undefined) : places.length === 1 ? places[0]._id : undefined,
  categories: s?.categories ?? [],
  setting: s?.setting ?? 'indoor',
  isFree: s?.isFree ?? false,
  priceMin: s?.priceMin ?? undefined,
  priceMax: s?.priceMax ?? undefined,
  ageMin: s?.ageMin ?? undefined,
  ageMax: s?.ageMax ?? undefined,
  ticketUrl: s?.ticketUrl ?? '',
  solo: s?.solo ?? false,
  description: s?.description ?? '',
});

/** Mutation args: unset optionals are undefined, which Convex leaves out. */
/** The age range is upside down: the forms fail with 'manage.error.badAge' before calling the server. */
export const badAges = (d: Details) => d.ageMin !== undefined && d.ageMax !== undefined && d.ageMax < d.ageMin;

/** `had`: the item had a description, so an emptied field is sent as '' (clears it); otherwise an empty one is left out. */
export const detailArgs = (d: Details, had?: string | null) => ({ ...d, ticketUrl: d.ticketUrl.trim() || undefined, description: d.description.trim() ? d.description : had ? '' : undefined });

const CATEGORIES = EVENT_CATEGORIES;
const AGES = [16, 18, 21];
const MAX_AGES = [15, 17, 20];

const PRESETS = Object.keys(EVENT_PRESETS).map((value) => ({ value, label: t(`manage.content.eventPreset.${value}`) }));

/**
 * "Was für ein Event?": templates that set the categories (and the age, setting and entry that usually go with them) in
 * one tap. Always in sight, above "Mehr Angaben"; the chip of the template the categories match shows as picked.
 */
export function EventPresets({ d, set }: { d: Pick<Details, 'categories'>; set: (patch: Partial<Details>) => void }) {
  const picked = presetOf(EVENT_PRESETS, d.categories);
  return (
    <Section title={t('manage.content.presetTitle')} footer={t('manage.content.presetHint')}>
      <ChoiceChips
        single
        options={PRESETS}
        value={picked ? [picked] : []}
        onChange={([key]) => {
          const p = key && EVENT_PRESETS[key];
          if (p) set({ categories: [...p.categories], ...(p.ageMin !== undefined && { ageMin: p.ageMin }), ...(p.setting && { setting: p.setting }), ...(p.isFree && { isFree: true }) });
        }}
      />
    </Section>
  );
}

/** The optional event fields behind "Mehr Angaben". */
export function MoreDetails({ d, set }: { d: Details; set: (patch: Partial<Details>) => void }) {
  const categories = options('category', CATEGORIES, d.categories);
  const ages = [...new Set([...AGES, ...(d.ageMin === undefined ? [] : [d.ageMin])])].map((age) => ({ value: age, label: t('feed.age', { age }) }));
  const maxAges = [...new Set([...MAX_AGES, ...(d.ageMax === undefined ? [] : [d.ageMax])])].map((age) => ({ value: age, label: t('manage.content.ageTo', { age }) }));
  return (
    <>
      <Section title={t('manage.content.categories')}>
        <ChoiceChips options={categories} value={d.categories} onChange={(next) => set({ categories: next })} />
      </Section>
      <Section title={t('manage.content.setting')}>
        <SegmentedRow options={SETTINGS} value={d.setting} onChange={(setting) => set({ setting })} />
      </Section>
      <Section title={t('manage.content.entry')}>
        <SwitchRow label={t('manage.content.free')} value={d.isFree} onValueChange={(isFree) => set({ isFree })} />
        {d.isFree ? null : <MoneyField label={t('manage.content.priceMin')} cents={d.priceMin} onChange={(priceMin) => set({ priceMin })} />}
        {d.isFree ? null : <MoneyField label={t('manage.content.priceMax')} cents={d.priceMax} onChange={(priceMax) => set({ priceMax })} />}
      </Section>
      <Section>
        <SwitchRow label={t('manage.content.solo')} hint={t('manage.content.soloHint')} value={d.solo} onValueChange={(solo) => set({ solo })} />
      </Section>
      <Section title={t('manage.content.ageMin')}>
        <PickOne options={ages} value={d.ageMin} onChange={(ageMin) => set({ ageMin })} />
      </Section>
      <Section title={t('manage.content.ageMax')}>
        <PickOne options={maxAges} value={d.ageMax} onChange={(ageMax) => set({ ageMax })} />
      </Section>
      <Section>
        <Field
          label={t('manage.content.ticketUrl')}
          value={d.ticketUrl}
          onChangeText={(ticketUrl) => set({ ticketUrl })}
          placeholder="https://"
          keyboardType="url"
          autoCapitalize="none"
          maxLength={500}
        />
      </Section>
    </>
  );
}
