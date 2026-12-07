// A place as a tile of facts (docs/tech/ADMIN.md "Rework v4: the fact contract"): every fact of `PLACE_FACTS` a cell,
// each edited on its own surface (./editor, the route /fact) and saved on its own. Here is the list.
import { useMutation, useQuery } from 'convex/react';
import type { FunctionArgs } from 'convex/server';
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';

import { api } from '@convex/_generated/api';
import { PLACE_FACTS, type PlaceCard, type PlaceFact } from '@convex/lib/facts';
import type { Hours } from '@convex/lib/hours';
import { Card } from '@/components/card';
import { ChoiceChips, Section } from '@/components/form';
import { hoursShort } from '@/components/hours';
import { t } from '@/i18n';
import { de } from '@/i18n/de';
import { CATEGORIES, categoryWords, VENUE_KINDS } from '@/utils/categories';
import { PLACE_PRESETS } from '@/utils/presets';

import { AddressField } from '../address-field';
import { PinField } from '../admin/pin';
import { useHours } from '../hours';
import { SegmentedRow, Thumb } from '../page';
import { options, SETTINGS } from '../place';
import { Tile } from '../tile';
import { awarenessEdit, categoriesControl, descriptionControl, LINK, pictureEdit, textControl } from './controls';
import { FactEditor } from './editor';
import { fact, FactCells, HeadSkeleton, type ControlProps, type Spec } from './kit';
import { host, PLACE_KEYS } from './model';

/** What a tile's actions get: the live card (undefined while loading, null when gone) and the labels of its missing facts. `dirty` is always false since the editors left the tile (kept so callers read the same). */
export type PlaceTileState = { card: PlaceCard | null | undefined; dirty: boolean; missing: string[] };

type Args = Omit<FunctionArgs<typeof api.facts.patchPlace>, 'placeId'>;
type Props<D> = ControlProps<PlaceCard, D>;
const one = <D,>(spec: Parameters<typeof fact<PlaceCard, Args, D>>[0] & { fact: PlaceFact }) => fact<PlaceCard, Args, D>(spec);

// A place: its kind first, then what goes on there (the place forms' order).
const KINDS = [...VENUE_KINDS, ...CATEGORIES.filter((c) => !VENUE_KINDS.includes(c))];
const PRICE_LEVELS = ['1', '2', '3'].map((value) => ({ value, label: '€'.repeat(Number(value)) }));
const venue = (card: PlaceCard) => card.side === 'venue';

function AddressControl({ draft, set }: Props<string>) {
  return (
    <Section>
      <AddressField label={t('manage.shell.address')} value={draft} onChangeText={set} />
    </Section>
  );
}

function PinControl({ card, draft, set }: Props<{ lat: number; lng: number }>) {
  return (
    <Section>
      <PinField value={draft} onChange={set} address={card.address} />
    </Section>
  );
}

function TagsControl({ card, draft, set }: Props<string[]>) {
  return (
    <Section>
      <ChoiceChips options={options('tag', Object.keys(de.facts.tag), card.tags)} value={draft} onChange={set} />
    </Section>
  );
}

type HoursDraft = { hours: Hours | null; bad: boolean };
/** The place form's hours editor. It holds its own state, so it hands its value up as it changes. */
function HoursControl({ draft, set }: Props<HoursDraft>) {
  const [start] = useState(draft.hours);
  const edit = useHours(start);
  // Untouched, the editor has no value of its own: the stored hours stay as they are, credit and all.
  const hours = edit.value === undefined ? start : edit.value;
  const push = useEffectEvent(() => set({ hours, bad: edit.bad }));
  const key = JSON.stringify([hours, edit.bad]);
  useEffect(() => push(), [key]);
  return edit.section;
}

function SettingControl({ draft, save }: Props<PlaceCard['setting']>) {
  return (
    <Section>
      <SegmentedRow options={SETTINGS} value={draft} onChange={save} />
    </Section>
  );
}

function PriceLevelControl({ draft, save }: Props<number>) {
  return (
    <Section>
      <SegmentedRow options={PRICE_LEVELS} value={String(draft)} onChange={(level) => save(Number(level))} />
    </Section>
  );
}

/** Every fact of a place, in the tile's order. `website` and `pin` are ours to set: read-only for the venue. */
const FACTS: Spec<PlaceCard, Args>[] = [
  one({
    fact: 'name',
    value: (c) => c.name,
    verb: 'fillIn',
    edit: {
      keys: PLACE_KEYS.name,
      initial: (c) => c.name,
      proposed: (c) => c.pendingChange?.name,
      Control: textControl('manage.shell.name', { maxLength: 80 }),
      args: (name) => ({ name }),
      bad: (name) => name.trim().length < 2,
    },
  }),
  one({
    fact: 'address',
    value: (c) => c.address,
    verb: 'fillIn',
    edit: { keys: PLACE_KEYS.address, initial: (c) => c.address, proposed: (c) => c.pendingChange?.address, Control: AddressControl, args: (address) => ({ address }) },
  }),
  one({
    fact: 'pin',
    value: (c) => `${c.lat.toFixed(4)}, ${c.lng.toFixed(4)}`,
    verb: 'fillIn',
    locked: venue,
    edit: { keys: PLACE_KEYS.pin, initial: (c) => ({ lat: c.lat, lng: c.lng }), Control: PinControl, args: (at) => ({ lat: at.lat, lng: at.lng }) },
  }),
  one({
    fact: 'categories',
    value: (c) => categoryWords(c.categories).join(', '),
    verb: 'pick',
    edit: { keys: PLACE_KEYS.categories, initial: (c) => c.categories, Control: categoriesControl(KINDS, PLACE_PRESETS, 'manage.shell.preset'), args: (categories) => ({ categories }) },
  }),
  one({
    fact: 'tags',
    value: (c) => c.tags.map((k) => t(`facts.tag.${k}.label`, { defaultValue: k })).join(', '),
    verb: 'pick',
    wide: true,
    edit: { keys: PLACE_KEYS.tags, initial: (c) => c.tags, Control: TagsControl, args: (tags) => ({ tags }) },
  }),
  one({
    fact: 'hours',
    value: (c) => hoursShort(c.hours),
    verb: 'fillIn',
    edit: {
      keys: PLACE_KEYS.hours,
      initial: (c): HoursDraft => ({ hours: c.hours, bad: false }),
      Control: HoursControl,
      args: (d) => ({ hours: d.hours }),
      bad: (d) => d.bad,
    },
  }),
  one({
    fact: 'picture',
    value: (c) => (c.imageHidden ? t('manage.facts.value.hidden') : c.image ? t('manage.facts.value.picture') : undefined),
    verb: 'add',
    edit: pictureEdit<PlaceCard>(),
  }),
  one({
    fact: 'description',
    value: (c) => c.description ?? undefined,
    verb: 'write',
    wide: true,
    edit: {
      keys: PLACE_KEYS.description,
      initial: (c) => c.description ?? '',
      proposed: (c) => c.pendingChange?.description,
      Control: descriptionControl<PlaceCard>((c) => ({ kind: 'place', title: c.name, categories: c.categories, setting: c.setting })),
      args: (description) => ({ description }),
    },
  }),
  one({
    fact: 'website',
    value: (c) => (c.website ? host(c.website) : undefined),
    verb: 'fillIn',
    locked: venue,
    edit: {
      keys: PLACE_KEYS.website,
      initial: (c) => c.website ?? '',
      Control: textControl('manage.facts.label.website', LINK),
      args: (website) => ({ website: website.trim() || null }),
    },
  }),
  // "Reservieren" on a deal with the rule "Nur mit Reservierung" opens the link, else dials the number. The Place sets both itself.
  one({
    fact: 'booking',
    value: (c) => (c.bookingUrl ? host(c.bookingUrl) : undefined),
    verb: 'fillIn',
    // A venue we still review can't send guests to a link nobody looked at: we set it, like the website. The phone is theirs.
    locked: (c) => !c.canBook,
    edit: {
      keys: PLACE_KEYS.booking,
      initial: (c) => c.bookingUrl ?? '',
      Control: textControl('manage.facts.label.booking', { ...LINK, hint: t('manage.facts.edit.bookingHint') }),
      args: (bookingUrl) => ({ bookingUrl: bookingUrl.trim() || null }),
    },
  }),
  one({
    fact: 'phone',
    value: (c) => c.phone ?? undefined,
    verb: 'fillIn',
    edit: {
      keys: PLACE_KEYS.phone,
      initial: (c) => c.phone ?? '',
      Control: textControl('manage.facts.label.phone', { placeholder: '+49 371 …', keyboardType: 'phone-pad', maxLength: 30, hint: t('manage.facts.edit.phoneHint') }),
      args: (phone) => ({ phone: phone.trim() || null }),
    },
  }),
  one({
    fact: 'awareness',
    value: (c) => c.awareness.map((k) => t(`awareness.signal.${k}.label`, { defaultValue: k })).join(', '),
    verb: 'pick',
    edit: awarenessEdit<PlaceCard>(),
  }),
  one({
    fact: 'setting',
    value: (c) => t(`setting.${c.setting}`),
    verb: 'pick',
    edit: { keys: PLACE_KEYS.setting, initial: (c) => c.setting, Control: SettingControl, args: (setting) => ({ setting }), instant: true },
  }),
  one({
    fact: 'priceLevel',
    value: (c) => '€'.repeat(c.priceLevel),
    verb: 'pick',
    edit: { keys: PLACE_KEYS.priceLevel, initial: (c) => c.priceLevel, Control: PriceLevelControl, args: (priceLevel) => ({ priceLevel }), instant: true },
  }),
];
// The contract's order, whatever the list above is sorted by.
const SPECS = PLACE_FACTS.map((name) => FACTS.find((f) => f.fact === name)).filter((f) => !!f);

/**
 * Every fact of a place as cells; a tap opens that fact's editor (`factHref('place', placeId, fact)`). Self-loading
 * (`facts.place`). `onState`: the card and its missing facts, for the caller's actions.
 */
export function PlaceFacts({ placeId, onState }: { placeId: string; onState?: (state: PlaceTileState) => void }): ReactNode {
  const card = useQuery(api.facts.place, { placeId });
  return <FactCells kind="place" id={placeId} card={card} specs={SPECS} onState={onState} />;
}

/** The body of /fact for a place: one fact's editor over the live card, saved on its own (`facts.patchPlace`). */
export function PlaceFactEditor({ placeId, fact: name }: { placeId: string; fact: string }): ReactNode {
  const card = useQuery(api.facts.place, { placeId });
  const patch = useMutation(api.facts.patchPlace);
  return <FactEditor card={card} specs={SPECS} name={name} patch={(args: Args) => patch({ placeId, ...args })} />;
}

/**
 * The whole tile: head (picture or time stub, title, one line, `kind` = "Neuer Ort"), `PlaceFacts`, then the
 * caller's actions. `children` as a function gets the state: list `missing` (the labels of missing facts) before
 * approving.
 */
export function PlaceTile({ placeId, kind, children }: { placeId: string; kind?: string; children?: ReactNode | ((state: PlaceTileState) => ReactNode) }): ReactNode {
  // The same subscription as the cells': the head and the actions are never a frame behind them.
  const card = useQuery(api.facts.place, { placeId });
  const [state, setState] = useState<PlaceTileState>({ card: undefined, dirty: false, missing: [] });
  const facts = <PlaceFacts placeId={placeId} onState={setState} />;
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
    <Tile leading={<Thumb image={card.image} kind="place" seed={card._id} categories={card.categories} />} title={card.name} subtitle={card.address || undefined} kind={kind}>
      {facts}
      {actions}
    </Tile>
  );
}
