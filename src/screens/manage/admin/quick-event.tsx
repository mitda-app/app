// The quick form (`finds.saveEvent`): add an event at any place of the city ("Event hinzufügen" in the Eingang and the
// Programm, on its own page /manage/admin/event/new), or fill in what a found one lacks. The venue form stays one tap
// away for everything else (programme, picture, awareness).
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { HOUR } from '@convex/lib/time';
import { Button } from '@/components/button';
import { ChoiceChips, DateTimeField, Field, ListRow, MoneyField, Section, SwitchRow, useLeaveGuard } from '@/components/form';
import { Appear, Swap } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { useKept } from '@/hooks/use-kept';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { EVENT_CATEGORIES } from '@/utils/categories';

import { ageOptions, EventPresets, PickOne } from '../content/shared';
import { DescriptionField } from '../description';
import { AdminScreen, ListSkeleton, Submit } from './panes';

type Found = FunctionReturnType<typeof api.finds.newEvents>[number];
type Picked = { _id: Id<'places'>; name: string };

const f = (key: string, options?: Record<string, unknown>) => t(`manage.admin.finds.${key}`, options);
const CATEGORIES = EVENT_CATEGORIES.map((value) => ({ value: value as string, label: t(`category.${value}`) }));

/** Search the city's places by name; the pick is one row, tapped to clear. Also the source form's place. */
export function PlacePicker({ cityId, value, onChange }: { cityId: Id<'cities'>; value: Picked | null; onChange: (place: Picked | null) => void }) {
  const [search, setSearch] = useState('');
  // Asked once the typing pauses (as `SearchField`), not per keystroke; the last hits stay while the next ones come.
  const [q, setQ] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setQ(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);
  const hits = useKept(useQuery(api.adminContent.places, q.length >= 2 ? { search: q } : 'skip'), q.length >= 2);
  if (value) return <ListRow icon="place" title={value.name} subtitle={f('placeClear')} onPress={() => onChange(null)} />;
  return (
    <>
      <Field label={f('placeSearch')} value={search} onChangeText={setSearch} autoCapitalize="none" maxLength={60} />
      {(q.length >= 2 && search.trim().length >= 2 ? (hits ?? []) : [])
        .filter((p) => p.cityId === cityId)
        .slice(0, 5)
        .map((p) => (
          <Appear key={p._id}>
            <ListRow
              icon="place"
              title={p.name}
              subtitle={p.address}
              onPress={() => {
                onChange({ _id: p._id, name: p.name });
                setSearch('');
              }}
            />
          </Appear>
        ))}
    </>
  );
}

/**
 * The quick form. `event`: a found event (its gaps are named on top and go as they are filled; "Speichern & freigeben"
 * publishes it); none: a new event, live on save. `onDone` closes the form; after a save it gets the event's id.
 */
export function QuickEvent({ event, cityId, startsAt: start, onDone }: { event?: Found; cityId: Id<'cities'>; /** A new event's start (Programm: the day it was added on). */ startsAt?: number; onDone: (savedId?: string) => void }) {
  const router = useRouter();
  const save = useMutation(api.finds.saveEvent);
  const { busy, error, run } = useRun();
  const [title, setTitle] = useState(event?.title ?? '');
  // A new one starts at the next full evening hour: the usual case, one tap to change.
  const [startsAt, setStartsAt] = useState(() => event?.startsAt ?? start ?? Math.max(Math.ceil(Date.now() / HOUR) * HOUR, new Date().setHours(20, 0, 0, 0)));
  const [timeSet, setTimeSet] = useState(!event?.missing.includes('time'));
  const [place, setPlace] = useState<Picked | null>(event?.placeId && event.placeName ? { _id: event.placeId, name: event.placeName } : null);
  const [categories, setCategories] = useState<string[]>(event?.categories ?? []);
  const [isFree, setIsFree] = useState(event?.isFree ?? false);
  const [priceMin, setPriceMin] = useState(event?.priceMin ?? undefined);
  const [priceMax, setPriceMax] = useState(event?.priceMax ?? undefined);
  const [ageMin, setAgeMin] = useState(event?.ageMin ?? undefined);
  const [ticketUrl, setTicketUrl] = useState(event?.ticketUrl ?? '');
  const [description, setDescription] = useState(event?.description ?? '');
  // Changed since it opened: leaving asks first; a save or "Verwerfen" leaves on purpose.
  const values = JSON.stringify([title, startsAt, timeSet, place?._id, categories, isFree, priceMin, priceMax, ageMin, ticketUrl, description]);
  const [clean] = useState(values);
  const allow = useLeaveGuard(values !== clean);
  const leave = (savedId?: string) => {
    allow();
    onDone(savedId);
  };

  // What still lacks, live: the line shrinks as the form fills.
  const missing = [!place && 'place', !timeSet && 'time', categories.length === 0 && 'categories', !isFree && priceMin === undefined && 'price'].filter((m): m is string => !!m);
  const submit = async (publish: boolean) => {
    const args = {
      eventId: event?._id,
      cityId,
      title,
      startsAt,
      // The end keeps its distance to the start, as in the event form.
      endsAt: event?.endsAt != null ? event.endsAt + startsAt - event.startsAt : undefined,
      placeId: place?._id,
      categories,
      isFree,
      priceMin: isFree ? undefined : priceMin,
      priceMax: isFree ? undefined : priceMax,
      ageMin,
      ticketUrl: ticketUrl.trim() || undefined,
      // '' clears one it had; an empty field on a new one is left out.
      description: description.trim() ? description : event?.description ? '' : undefined,
      publish,
    };
    let savedId: string | undefined;
    const call = async () => {
      savedId = await save(args);
    };
    if (await run(call, event ? f(publish ? 'filledLive' : 'filled') : f('added'))) leave(savedId);
  };

  return (
    <>
      <Swap id={missing.join()}>
        <ThemedText variant="subhead" tone={missing.length ? 'label' : 'secondaryLabel'} style={{ paddingHorizontal: space.xs }}>
          {missing.length ? f('missing', { fields: missing.map((m) => f(`missingField.${m}`)).join(', ') }) : f('complete')}
        </ThemedText>
      </Swap>
      <Section>
        <Field label={t('manage.content.title')} value={title} onChangeText={setTitle} maxLength={120} />
        <DateTimeField
          label={t('manage.content.start')}
          mode="datetime"
          value={startsAt}
          error={timeSet ? undefined : f('checkTime')}
          onChange={(next) => {
            setStartsAt(next);
            setTimeSet(true);
          }}
        />
      </Section>
      <DescriptionField
        value={description}
        onChange={setDescription}
        facts={{ kind: 'event', title, categories, placeName: place?.name, startsAt: timeSet ? startsAt : undefined, isFree, priceMin, priceMax, ageMin }}
      />
      <Section title={t('manage.content.place')}>
        <PlacePicker cityId={cityId} value={place} onChange={setPlace} />
      </Section>
      <EventPresets
        d={{ categories }}
        set={(p) => {
          if (p.categories) setCategories(p.categories);
          if (p.ageMin !== undefined) setAgeMin(p.ageMin);
          if (p.isFree) setIsFree(true);
        }}
      />
      <Section title={t('manage.content.categories')}>
        <ChoiceChips options={CATEGORIES} value={categories} onChange={setCategories} />
      </Section>
      <Section title={t('manage.content.entry')}>
        <SwitchRow label={t('manage.content.free')} value={isFree} onValueChange={setIsFree} />
        {isFree ? null : <MoneyField label={t('manage.content.priceMin')} cents={priceMin} onChange={setPriceMin} />}
        {isFree ? null : <MoneyField label={t('manage.content.priceMax')} cents={priceMax} onChange={setPriceMax} />}
      </Section>
      <Section title={t('manage.content.ageMin')}>
        <PickOne options={ageOptions('min', ageMin)} value={ageMin} onChange={setAgeMin} />
      </Section>
      <Section>
        <Field label={t('manage.content.ticketUrl')} value={ticketUrl} onChangeText={setTicketUrl} placeholder="https://" keyboardType="url" autoCapitalize="none" maxLength={500} />
      </Section>
      <Submit icon="check" label={event ? f('saveLive') : f('addLive')} busy={busy} error={error} disabled={title.trim().length < 2} onPress={() => submit(true)}>
        {event ? <Button variant="tonal" label={f('saveOnly')} onPress={() => submit(false)} /> : null}
        {event?.organizerId ? (
          <Button variant="plain" icon="edit" label={f('fullForm')} onPress={() => router.push(`/manage/${event.organizerId}/event/${event._id}` as Href)} />
        ) : null}
        <Button variant="plain" label={t('common.discard')} onPress={() => leave()} />
      </Submit>
    </>
  );
}

/**
 * /manage/admin/event/new(?start=<ms>): the quick form on its own page, in the admin's current region. Saved, the new
 * event's page takes this one's place (back is where the form was opened from).
 */
export function AdminNewEvent({ start }: { start?: number }) {
  const router = useRouter();
  const { city } = useCity();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/manage/admin/program' as Href));
  return (
    <AdminScreen title={f('addEvent')} section="program">
      {city ? <QuickEvent cityId={city._id} startsAt={start} onDone={(id) => (id ? router.replace(`/manage/admin/event/${id}` as Href) : back())} /> : <ListSkeleton rows={4} thumb={false} />}
    </AdminScreen>
  );
}
