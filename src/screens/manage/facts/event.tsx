// An event as a tile of facts (docs/tech/ADMIN.md "Rework v4: the fact contract"): every fact of `EVENT_FACTS` a cell,
// each edited on its own surface (./editor, the route /fact) and saved on its own. Here is the list.
import { useMutation, useQuery } from 'convex/react';
import type { FunctionArgs } from 'convex/server';
import type { Href } from 'expo-router';
import { useState, type ReactNode } from 'react';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { EVENT_FACTS, type EventCard, type EventFact } from '@convex/lib/facts';
import { HOUR } from '@convex/lib/time';
import { Card } from '@/components/card';
import { ChoiceChips, DateTimeField, Field, MoneyField, Section, SwitchRow } from '@/components/form';
import { t } from '@/i18n';
import { EVENT_CATEGORIES, categoryWords } from '@/utils/categories';
import { formatDate, formatDateTime, formatPrice, formatTime, nightKey } from '@/utils/format';
import { EVENT_PRESETS } from '@/utils/presets';

import { PlacePicker } from '../admin/quick-event';
import { PickOne, usePlaces } from '../content/shared';
import { Stub } from '../page';
import { Tile } from '../tile';
import { awarenessEdit, categoriesControl, descriptionControl, LINK, pictureEdit, textControl } from './controls';
import { FactEditor } from './editor';
import { fact, FactCells, HeadSkeleton, type ControlProps, type Spec } from './kit';
import { EVENT_KEYS, host, programShort } from './model';

/** What a tile's actions get: the live card (undefined while loading, null when gone) and the labels of its missing facts. `dirty` is always false since the editors left the tile (kept so callers read the same). */
export type EventTileState = { card: EventCard | null | undefined; dirty: boolean; missing: string[] };

type Args = Omit<FunctionArgs<typeof api.facts.patchEvent>, 'eventId'>;
type Props<D> = ControlProps<EventCard, D>;
const one = <D,>(spec: Parameters<typeof fact<EventCard, Args, D>>[0] & { fact: EventFact }) => fact<EventCard, Args, D>(spec);

type Title = { title: string; subtitle: string };
/** The title and the line under it are one fact: who names the event words both. */
function TitleControl({ draft, set }: Props<Title>) {
  return (
    <Section>
      <Field label={t('manage.content.title')} value={draft.title} onChangeText={(title) => set((d) => ({ ...d, title }))} maxLength={120} />
      <Field
        label={t('manage.content.subtitle')}
        value={draft.subtitle}
        onChangeText={(subtitle) => set((d) => ({ ...d, subtitle }))}
        placeholder={t('manage.content.subtitlePlaceholder')}
        hint={t('manage.content.subtitleHint')}
        maxLength={120}
      />
    </Section>
  );
}

function StartControl({ draft, set }: Props<number>) {
  return (
    <Section>
      <DateTimeField label={t('manage.content.start')} mode="datetime" value={draft} onChange={set} />
    </Section>
  );
}

/** The end is optional: behind a switch, as the date field has no "none". */
function EndControl({ card, draft, set }: Props<number | null>) {
  return (
    <Section>
      <SwitchRow label={t('manage.facts.edit.hasEnd')} value={draft !== null} onValueChange={(on) => set(on ? card.startsAt + 3 * HOUR : null)} />
      {draft === null ? null : <DateTimeField label={t('manage.content.end')} mode="datetime" value={draft} onChange={set} />}
    </Section>
  );
}

type Picked = { _id: Id<'places'>; name: string } | null;

/** The venue's own places as chips; a tap on the picked one clears it. */
function OwnPlaces({ org, draft, set }: { org: string; draft: Picked; set: (place: Picked) => void }) {
  const places = usePlaces(org) ?? [];
  return (
    <Section>
      <ChoiceChips
        options={places.map((p) => ({ value: p._id as string, label: p.name }))}
        value={draft ? [draft._id as string] : []}
        onChange={(ids) => {
          const p = places.find((x) => x._id === ids.at(-1));
          set(p ? { _id: p._id, name: p.name } : null);
        }}
      />
    </Section>
  );
}

/** We pick among every place of the city; a venue among its own. */
function PlaceControl({ card, draft, set }: Props<Picked>) {
  if (card.side === 'venue' && card.organizerId) return <OwnPlaces org={card.organizerId} draft={draft} set={set} />;
  return (
    <Section>
      <PlacePicker cityId={card.cityId} value={draft} onChange={set} />
    </Section>
  );
}

type Price = Pick<EventCard, 'isFree' | 'priceMin' | 'priceMax'>;
/** "Eintritt frei" is a single choice and saves on the tap; amounts have "Speichern". */
function PriceControl({ draft, set, save }: Props<Price>) {
  return (
    <Section>
      <SwitchRow label={t('manage.content.free')} value={draft.isFree} onValueChange={(isFree) => (isFree ? save({ isFree, priceMin: null, priceMax: null }) : set({ ...draft, isFree }))} />
      {draft.isFree ? null : <MoneyField label={t('manage.content.priceMin')} cents={draft.priceMin ?? undefined} onChange={(cents) => set((d) => ({ ...d, priceMin: cents ?? null }))} />}
      {draft.isFree ? null : <MoneyField label={t('manage.content.priceMax')} cents={draft.priceMax ?? undefined} onChange={(cents) => set((d) => ({ ...d, priceMax: cents ?? null }))} />}
    </Section>
  );
}

type Age = Pick<EventCard, 'ageMin' | 'ageMax'>;
// The usual limits, plus whatever the event already has (the event form's lists).
const ages = (usual: number[], has: number | null, key: string) => [...new Set([...usual, ...(has === null ? [] : [has])])].map((age) => ({ value: age, label: t(key, { age }) }));

function AgeControl({ draft, set }: Props<Age>) {
  return (
    <>
      <Section title={t('manage.content.ageMin')}>
        <PickOne options={ages([16, 18, 21], draft.ageMin, 'feed.age')} value={draft.ageMin ?? undefined} onChange={(age) => set((d) => ({ ...d, ageMin: age ?? null }))} />
      </Section>
      <Section title={t('manage.content.ageMax')}>
        <PickOne options={ages([15, 17, 20], draft.ageMax, 'manage.content.ageTo')} value={draft.ageMax ?? undefined} onChange={(age) => set((d) => ({ ...d, ageMax: age ?? null }))} />
      </Section>
    </>
  );
}

const ageText = ({ ageMin, ageMax }: Age) =>
  ageMin !== null && ageMax !== null
    ? t('manage.facts.value.ageRange', { min: ageMin, max: ageMax })
    : ageMin !== null
      ? t('feed.age', { age: ageMin })
      : ageMax !== null
        ? t('manage.content.ageTo', { age: ageMax })
        : undefined;

/** Every fact of an event, in the tile's order. The programme has no editor here: its cell opens the event form. */
const FACTS: Spec<EventCard, Args>[] = [
  one({
    fact: 'title',
    value: (c) => [c.title, c.subtitle].filter(Boolean).join(' · '),
    verb: 'fillIn',
    edit: {
      keys: EVENT_KEYS.title,
      initial: (c): Title => ({ title: c.title, subtitle: c.subtitle ?? '' }),
      Control: TitleControl,
      args: ({ title, subtitle }) => ({ title, subtitle: subtitle.trim() || null }),
      bad: ({ title }) => title.trim().length < 2,
    },
  }),
  one({
    fact: 'startsAt',
    value: (c) => formatDateTime(c.startsAt),
    verb: 'fillIn',
    edit: { keys: EVENT_KEYS.startsAt, initial: (c) => c.startsAt, Control: StartControl, args: (startsAt) => ({ startsAt }) },
  }),
  one({
    fact: 'endsAt',
    // The same night: the time says it all.
    value: (c) => (c.endsAt === null ? undefined : nightKey(c.endsAt) === nightKey(c.startsAt) ? formatTime(c.endsAt) : formatDateTime(c.endsAt)),
    verb: 'add',
    edit: { keys: EVENT_KEYS.endsAt, initial: (c) => c.endsAt, Control: EndControl, args: (endsAt) => ({ endsAt }) },
  }),
  one({
    fact: 'place',
    value: (c) => c.placeName ?? undefined,
    verb: 'pick',
    edit: {
      keys: EVENT_KEYS.place,
      initial: (c): Picked => (c.placeId && c.placeName ? { _id: c.placeId, name: c.placeName } : null),
      Control: PlaceControl,
      args: (place) => ({ placeId: place?._id ?? null }),
    },
  }),
  one({
    fact: 'categories',
    value: (c) => categoryWords(c.categories).join(', '),
    verb: 'pick',
    edit: { keys: EVENT_KEYS.categories, initial: (c) => c.categories, Control: categoriesControl(EVENT_CATEGORIES, EVENT_PRESETS, 'manage.content.eventPreset'), args: (categories) => ({ categories }) },
  }),
  one({
    fact: 'price',
    value: (c) => formatPrice(c) ?? undefined,
    verb: 'fillIn',
    edit: {
      keys: EVENT_KEYS.price,
      initial: (c): Price => ({ isFree: c.isFree, priceMin: c.priceMin, priceMax: c.priceMax }),
      Control: PriceControl,
      // A free event has no amounts.
      args: (p) => ({ isFree: p.isFree, priceMin: p.isFree ? null : p.priceMin, priceMax: p.isFree ? null : p.priceMax }),
    },
  }),
  one({
    fact: 'age',
    value: ageText,
    verb: 'fillIn',
    edit: {
      keys: EVENT_KEYS.age,
      initial: (c): Age => ({ ageMin: c.ageMin, ageMax: c.ageMax }),
      Control: AgeControl,
      args: (age) => age,
      bad: (age) => age.ageMin !== null && age.ageMax !== null && age.ageMax < age.ageMin,
    },
  }),
  one({
    fact: 'ticketUrl',
    value: (c) => (c.ticketUrl ? host(c.ticketUrl) : undefined),
    verb: 'add',
    edit: {
      keys: EVENT_KEYS.ticketUrl,
      initial: (c) => c.ticketUrl ?? '',
      Control: textControl('manage.content.ticketUrl', LINK),
      args: (ticketUrl) => ({ ticketUrl: ticketUrl.trim() || null }),
    },
  }),
  one({
    fact: 'picture',
    value: (c) => (c.imageHidden ? t('manage.facts.value.hidden') : c.image ? t('manage.facts.value.picture') : undefined),
    verb: 'add',
    edit: pictureEdit<EventCard>(),
  }),
  one({
    fact: 'description',
    value: (c) => c.description ?? undefined,
    verb: 'write',
    wide: true,
    edit: {
      keys: EVENT_KEYS.description,
      initial: (c) => c.description ?? '',
      Control: descriptionControl<EventCard>((c) => ({
        kind: 'event',
        title: c.title,
        categories: c.categories,
        placeName: c.placeName ?? undefined,
        startsAt: c.startsAt,
        program: c.program.map((p) => p.title),
        isFree: c.isFree,
        priceMin: c.priceMin ?? undefined,
        priceMax: c.priceMax ?? undefined,
        ageMin: c.ageMin ?? undefined,
        setting: c.setting,
      })),
      args: (description) => ({ description }),
    },
  }),
  one({ fact: 'program', value: (c) => programShort(c.program), verb: 'add' }),
  one({
    fact: 'awareness',
    value: (c) => c.awareness.map((k) => t(`awareness.signal.${k}.label`, { defaultValue: k })).join(', '),
    verb: 'pick',
    edit: awarenessEdit<EventCard>(true),
  }),
];
// The contract's order, whatever the list above is sorted by.
const SPECS = EVENT_FACTS.map((name) => FACTS.find((f) => f.fact === name)).filter((f) => !!f);

// shortcut: the programme has no editor of its own (acts, times, stages), so its cell opens the venue's event form; an event without a venue has none and the cell is read-only. Build one for /fact when acts are edited often.
const programLink = (name: string, c: EventCard) => (name === 'program' && c.organizerId ? (`/manage/${c.organizerId}/event/${c._id}` as Href) : undefined);

/**
 * Every fact of an event as cells; a tap opens that fact's editor (`factHref('event', eventId, fact)`). Self-loading
 * (`facts.event`). `onState`: the card and its missing facts, for the caller's actions.
 */
export function EventFacts({ eventId, onState }: { eventId: string; onState?: (state: EventTileState) => void }): ReactNode {
  const card = useQuery(api.facts.event, { eventId });
  return <FactCells kind="event" id={eventId} card={card} specs={SPECS} link={programLink} onState={onState} />;
}

/** The body of /fact for an event: one fact's editor over the live card, saved on its own (`facts.patchEvent`). */
export function EventFactEditor({ eventId, fact: name }: { eventId: string; fact: string }): ReactNode {
  const card = useQuery(api.facts.event, { eventId });
  const patch = useMutation(api.facts.patchEvent);
  return <FactEditor card={card} specs={SPECS} name={name} patch={(args: Args) => patch({ eventId, ...args })} />;
}

/**
 * The whole tile: head (picture or time stub, title, one line, `kind` = "Neuer Ort"), `EventFacts`, then the
 * caller's actions. `children` as a function gets the state: list `missing` (the labels of missing facts) before
 * approving.
 */
export function EventTile({
  eventId,
  kind,
  subtitle,
  top,
  children,
}: {
  eventId: string;
  kind?: string;
  /** In place of "place · date" (the inbox's card of several dates says their span). */
  subtitle?: string;
  /** A cell of the caller's before the facts (the inbox's dates). */
  top?: ReactNode;
  children?: ReactNode | ((state: EventTileState) => ReactNode);
}): ReactNode {
  // The same subscription as the cells': the head and the actions are never a frame behind them.
  const card = useQuery(api.facts.event, { eventId });
  const [state, setState] = useState<EventTileState>({ card: undefined, dirty: false, missing: [] });
  const facts = <EventFacts eventId={eventId} onState={setState} />;
  // Plain actions wait for the card; a function is told there is none.
  const actions = typeof children === 'function' ? children({ ...state, card }) : card ? children : null;
  if (!card) {
    return (
      <Card>
        {card === undefined ? <HeadSkeleton /> : null}
        {facts}
        {actions}
      </Card>
    );
  }
  return (
    <Tile leading={<Stub time={card.startsAt} day />} title={card.title} subtitle={subtitle ?? [card.placeName, formatDate(card.startsAt)].filter(Boolean).join(' · ')} kind={kind}>
      {top}
      {facts}
      {actions}
    </Tile>
  );
}
