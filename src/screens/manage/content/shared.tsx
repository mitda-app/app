// Shared by the event, deal and series forms.
import { useMutation, useQuery } from 'convex/react';
import type { FunctionArgs } from 'convex/server';
import { useState, type ReactNode } from 'react';

import { api } from '@convex/_generated/api';
import { MIN_QUERY } from '@convex/lib/search';
import { Button } from '@/components/button';
import { ChoiceChips, DateTimeField, Field, ListRow, MoneyField, Section, SwitchRow } from '@/components/form';
import { Appear } from '@/components/motion';
import { RouteSheet } from '@/components/route-sheet';
import { Sheet } from '@/components/sheet';
import { SkeletonRow } from '@/components/skeleton';
import { type icons } from '@/constants/theme';
import { useKept } from '@/hooks/use-kept';
import { useRested } from '@/hooks/use-rested';
import type { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { formatDateTime, formatWeekdays } from '@/utils/format';
import { DAY, HOUR } from '@/utils/manage-dates';

import { EVENT_CATEGORIES } from '@/utils/categories';
import { EVENT_PRESETS, presetOf } from '@/utils/presets';
import { options, SETTINGS } from '../choices';
import { DangerButton, InfoCard, SegmentedRow } from '../page';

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

/**
 * The destructive action of a form: apart from the rest, below everything else, asked about before it runs. `children`:
 * a second one in the same place (a published event's "Löschen" under "Absagen").
 */
export function Danger({ icon = 'trash', label, onPress, children }: { icon?: keyof typeof icons; label: string; onPress: () => void; children?: ReactNode }) {
  return (
    <Section title={t('manage.content.danger')}>
      <DangerButton icon={icon} label={label} onPress={onPress} />
      {children}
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

type Outcome = 'published' | 'pending' | 'draft';
/** What a create / update mutation's return means for the venue. */
export const outcomeOf = (r: { status?: string; review: string | null }): Outcome =>
  r.review === 'pending' ? 'pending' : r.status === 'draft' ? 'draft' : 'published';

/** A save's outcome as a toast: a new or changed event, deal or series says what became of it and goes back. No closing page. */
export const savedText = (outcome: Outcome, wasLive: boolean, publishAt?: number | null) =>
  outcome === 'draft' && publishAt ? t('manage.content.done.scheduled', { date: formatDateTime(publishAt) }) : wasLive && outcome === 'published' ? t('manage.shell.saved') : t(`manage.content.done.${outcome}`);

/**
 * What an event's or a deal's form offers for the item as it stands. `waiting`: not out yet, it can still wait for its
 * moment. `canDraft`: a private draft stays private with "Als Entwurf speichern"; everything else is saved as what it is.
 */
export function publishState(existing: { status: string; review: string | null } | undefined, publishAt: number | undefined) {
  const waiting = !existing || existing.status === 'draft';
  const canDraft = waiting && !existing?.review;
  const rejected = existing?.review === 'rejected';
  return { waiting, canDraft, rejected, submitLabel: t(rejected ? 'manage.content.resubmit' : canDraft && publishAt !== undefined ? 'manage.content.later.submit' : canDraft ? 'manage.content.publish' : 'common.save') };
}

/** The moment `PublishLater` starts from: tomorrow at ten, or in an hour when the event begins before that. */
function firstPublishAt(now: number, before: number | undefined) {
  const morning = new Date(now + DAY).setHours(10, 0, 0, 0);
  return before === undefined || morning < before ? morning : Math.ceil((now + HOUR) / HOUR) * HOUR;
}

/**
 * "Später veröffentlichen": the switch and its moment, for what is not out yet. Saved with the form. `before`: the
 * event's start or the deal's last day, after which there is nothing to publish.
 */
export function PublishLater({ value, onChange, now, before }: { value: number | undefined; onChange: (at: number | undefined) => void; now: number; before: number | undefined }) {
  return (
    <Section>
      <SwitchRow label={t('manage.content.later.label')} hint={t('manage.content.later.hint')} value={value !== undefined} onValueChange={(on) => onChange(on ? firstPublishAt(now, before) : undefined)} />
      {value === undefined ? null : (
        <DateTimeField label={t('manage.content.later.at')} mode="datetime" value={value} min={now} onChange={onChange} error={before !== undefined && value >= before ? t('manage.error.badPublishTime') : undefined} />
      )}
    </Section>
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

/** A place an event can be at: one of the organizer's own, or somebody else's found by name. */
type HostPlace = { _id: string; name: string };

/** The places an event's or series' form offers: the own ones, and the one of somebody else that is picked (`at`: it is there already). */
export function useHostPlaces(own: Places, at: { id?: string | null; name?: string | null }) {
  const [other, setOther] = useState<HostPlace | undefined>(at.id && at.name && !own.some((p) => p._id === at.id) ? { _id: at.id, name: at.name } : undefined);
  const places: HostPlace[] = other ? [...own, other] : own;
  return [places, setOther] as const;
}

/** Where an event or a series takes place: the places as chips, and "Anderer Place" for any other one of the city, searched in a sheet. */
export function EventPlace({ org, places, value, onChange, onOther }: { org: string; places: HostPlace[]; value: string | undefined; onChange: (placeId: string) => void; onOther: (place: HostPlace) => void }) {
  const [searching, setSearching] = useState(false);
  return (
    <>
      <Section title={t('manage.content.place')}>
        {places.length > 0 ? (
          <ChoiceChips single options={places.map((p) => ({ value: p._id, label: p.name }))} value={value === undefined ? [] : [value]} onChange={([placeId]) => onChange(placeId)} />
        ) : null}
        <ListRow icon="search" title={t('manage.content.otherPlace')} subtitle={t('manage.content.otherPlaceHint')} onPress={() => setSearching(true)} />
      </Section>
      {searching ? (
        <PlaceSearchSheet
          org={org}
          onClose={() => setSearching(false)}
          onPick={(place) => {
            setSearching(false);
            onOther(place);
            onChange(place._id);
          }}
        />
      ) : null}
    </>
  );
}

function PlaceSearchSheet({ org, onClose, onPick }: { org: string; onClose: () => void; onPick: (place: HostPlace) => void }) {
  const [search, setSearch] = useState('');
  const text = useRested(search);
  const asked = text.length >= MIN_QUERY;
  const hits = useKept(useQuery(api.manage.searchPlaces, asked ? { organizerId: org, text } : 'skip'), asked);
  const shown = asked && search.trim().length >= MIN_QUERY ? hits : undefined;
  return (
    <RouteSheet onClose={onClose}>
      <Sheet title={t('manage.content.otherPlace')} body={t('manage.content.otherPlaceBody')}>
        <Section footer={shown?.length === 0 ? t('manage.content.otherPlaceNone') : undefined}>
          <Field label={t('manage.content.otherPlaceSearch')} value={search} onChangeText={setSearch} autoCapitalize="none" maxLength={80} />
          {asked && !hits ? [0, 1].map((i) => <SkeletonRow key={`wait${i}`} row={i} />) : null}
          {shown?.map((p) => (
            <Appear key={p._id}>
              <ListRow icon="place" title={p.name} subtitle={p.address} onPress={() => onPick({ _id: p._id, name: p.name })} />
            </Appear>
          ))}
        </Section>
      </Sheet>
    </RouteSheet>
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

/** The age range is upside down: the forms fail with 'manage.error.badAge' before calling the server. */
export const badAges = (d: Details) => d.ageMin !== undefined && d.ageMax !== undefined && d.ageMax < d.ageMin;

/** Mutation args: unset optionals are undefined, which Convex leaves out. `had`: the item had a description, so an emptied field is sent as '' (clears it); otherwise an empty one is left out. */
export const detailArgs = (d: Details, had?: string | null) => ({ ...d, ticketUrl: d.ticketUrl.trim() || undefined, description: d.description.trim() ? d.description : had ? '' : undefined });

const CATEGORIES = [...EVENT_CATEGORIES];
// The usual limits: youth protection (14, 16, 18), a club's 21, the Ü30 and Ü40 party. A limit set otherwise stays a chip.
const AGES = [14, 16, 18, 21, 30, 40];
const MAX_AGES = [15, 17, 20];
/** The chips of one end of an age lock. `has`: the value it has now. */
export const ageOptions = (end: 'min' | 'max', has?: number | null) =>
  [...new Set([...(end === 'min' ? AGES : MAX_AGES), ...(has == null ? [] : [has])])].sort((a, b) => a - b).map((age) => ({ value: age, label: t(end === 'min' ? 'feed.age' : 'manage.content.ageTo', { age }) }));

/** A typed age: whole years, 0 to 99 (as the server's `checkAges`). */
const typedAge = (text: string) => (/^\d{1,2}$/.test(text.trim()) ? Number(text.trim()) : undefined);

/** One end of an age lock: the usual limits as chips, any other age typed. The chips and the field set the same value. */
function AgeEnd({ end, value, onChange, footer }: { end: 'min' | 'max'; value?: number | null; onChange: (age: number | undefined) => void; footer?: string }) {
  const options = ageOptions(end);
  const usual = value != null && options.some((o) => o.value === value);
  // shortcut: the text is seeded once (as `MoneyField`); mount the form after its data has loaded.
  const [text, setText] = useState(value == null || usual ? '' : String(value));
  return (
    <Section title={t(end === 'min' ? 'manage.content.ageMin' : 'manage.content.ageMax')} footer={footer}>
      <PickOne
        options={options}
        value={usual ? value : undefined}
        onChange={(age) => {
          setText('');
          onChange(age);
        }}
      />
      <Field
        label={t('manage.content.ageOther')}
        value={text}
        onChangeText={(next) => {
          setText(next);
          onChange(typedAge(next));
        }}
        keyboardType="number-pad"
        maxLength={2}
        error={text.trim() && typedAge(text) === undefined ? t('manage.content.ageOtherBad') : undefined}
      />
    </Section>
  );
}

/** The age lock of an event, a series or a place: "from" and "to", both optional. `footer`: a line under them. */
export function AgeSections({ ageMin, ageMax, onMin, onMax, footer }: { ageMin?: number | null; ageMax?: number | null; onMin: (age: number | undefined) => void; onMax: (age: number | undefined) => void; footer?: string }) {
  return (
    <>
      <AgeEnd end="min" value={ageMin} onChange={onMin} />
      <AgeEnd end="max" value={ageMax} onChange={onMax} footer={footer} />
    </>
  );
}

const presets = () => Object.keys(EVENT_PRESETS).map((value) => ({ value, label: t(`manage.content.eventPreset.${value}`) }));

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
        options={presets()}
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
      <AgeSections ageMin={d.ageMin} ageMax={d.ageMax} onMin={(ageMin) => set({ ageMin })} onMax={(ageMax) => set({ ageMax })} />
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
