// A place as a tile of facts (docs/tech/ADMIN.md "Rework v4: the fact contract"): every fact of `PLACE_FACTS` a cell,
// each edited on its own surface (./editor, the route /fact) and saved on its own. Here is the list.
import { useMutation, useQuery } from 'convex/react';
import type { FunctionArgs, FunctionReturnType } from 'convex/server';
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { PLACE_FACTS, ruleFor, type FactInfo, type PlaceCard, type PlaceFact } from '@convex/lib/facts';
import type { Hours } from '@convex/lib/hours';
import { Card } from '@/components/card';
import { ChoiceChips, Section } from '@/components/form';
import { hoursLines, hoursShort } from '@/components/hours';
import { t } from '@/i18n';
import { de } from '@/i18n/de';
import { CATEGORIES, categoryWords, VENUE_KINDS } from '@/utils/categories';
import { PLACE_PRESETS } from '@/utils/presets';

import { AddressField } from '../address-field';
import { PinField } from '../admin/pin';
import { options, SETTINGS } from '../choices';
import { useHours } from '../hours';
import { SegmentedRow, Thumb } from '../page';
import { Tile, type Note } from '../tile';
import { ageEdit, ageText, awarenessEdit, categoriesControl, descriptionControl, LINK, pictureEdit, textControl } from './controls';
import { FactEditor } from './editor';
import { fact, FactCells, HeadSkeleton, missingOf, type Calm, type ControlProps, type Spec } from './kit';
import { host, PLACE_KEYS } from './model';

/** What a tile's actions get: the live card (undefined while loading, null when gone) and the labels of its missing facts. */
type PlaceTileState = { card: PlaceCard | null | undefined; missing: string[] };

export type Args = Omit<FunctionArgs<typeof api.facts.patchPlace>, 'placeId'>;
type Props<D> = ControlProps<PlaceCard, D>;
const one = <D,>(spec: Parameters<typeof fact<PlaceCard, Args, D>>[0] & { fact: PlaceFact }) => fact<PlaceCard, Args, D>(spec);

// A place: its kind first, then what goes on there.
const KINDS = [...VENUE_KINDS, ...CATEGORIES.filter((c) => !VENUE_KINDS.includes(c))];
const priceLevel = (level: number) => '€'.repeat(level) || t('manage.facts.value.noPrice');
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
/** The hours editor (../hours). It holds its own state, so it hands its value up as it changes. */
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
    <Section footer={t('manage.facts.edit.priceLevelHint')}>
      <ChoiceChips single options={[1, 2, 3, 0].map((value) => ({ value, label: priceLevel(value) }))} value={[draft]} onChange={([level]) => save(level)} />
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
    value: (c) => hoursLines(c.hoursDraft)?.join('\n') ?? hoursShort(c.hours),
    // Read off their website and not live: the cell and the editor say so, and "Stimmt so" there puts them live.
    foot: (c) => (c.hoursDraft ? t('manage.suggest.page.hoursWait') : undefined),
    line: (c) => (c.hoursDraft ? t('manage.suggest.page.hoursLine', { page: c.website ? host(c.website) : t('manage.suggest.page.yourSite') }) : undefined),
    verb: 'fillIn',
    edit: {
      keys: PLACE_KEYS.hours,
      initial: (c): HoursDraft => ({ hours: c.hours, bad: false }),
      proposed: (c): HoursDraft | undefined => (c.hoursDraft ? { hours: c.hoursDraft, bad: false } : undefined),
      Control: HoursControl,
      args: (d) => ({ hours: d.hours }),
      bad: (d) => d.bad,
    },
  }),
  // The house's own age lock, like an event's: unset = for everyone.
  one({ fact: 'age', value: ageText, verb: 'pick', edit: ageEdit<PlaceCard>(t('manage.facts.edit.placeAgeHint')) }),
  one({
    fact: 'picture',
    value: (c) => (c.imageHidden ? t('manage.facts.value.hidden') : c.image ? t('manage.facts.value.picture') : undefined),
    verb: 'add',
    edit: pictureEdit<PlaceCard>(),
  }),
  one({
    fact: 'description',
    // Theirs waits and nothing is live yet: they see what they sent in, not an empty cell.
    value: (c) => c.description ?? (venue(c) ? c.pendingChange?.description : undefined) ?? undefined,
    verb: 'write',
    wide: true,
    edit: {
      keys: PLACE_KEYS.description,
      initial: (c) => c.description ?? '',
      proposed: (c) => c.pendingChange?.description,
      Control: descriptionControl<PlaceCard>((c) => ({ kind: 'place', placeId: c._id, title: c.name, categories: c.categories, setting: c.setting })),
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
    value: (c) => priceLevel(c.priceLevel),
    verb: 'pick',
    edit: { keys: PLACE_KEYS.priceLevel, initial: (c) => c.priceLevel, Control: PriceLevelControl, args: (priceLevel) => ({ priceLevel }), instant: true },
  }),
];
// The contract's order, whatever the list above is sorted by.
export const SPECS = PLACE_FACTS.map((name) => FACTS.find((f) => f.fact === name)).filter((f) => !!f);

/**
 * Every fact of a place as cells; a tap opens that fact's editor (`factHref('place', placeId, fact)`). Self-loading
 * (`facts.place`).
 */
export function PlaceFacts({ placeId, calm }: { placeId: string; calm?: Calm }): ReactNode {
  const card = useQuery(api.facts.place, { placeId });
  return <FactCells kind="place" id={placeId} card={card} specs={SPECS} calm={calm} />;
}

/** The body of /fact for a place: one fact's editor over the live card, saved on its own (`facts.patchPlace`). */
export function PlaceFactEditor({ placeId, fact: name }: { placeId: string; fact: string }): ReactNode {
  const card = useQuery(api.facts.place, { placeId });
  const patch = useMutation(api.facts.patchPlace);
  return <FactEditor card={card} specs={SPECS} name={name} patch={(args: Args) => patch({ placeId, ...args })} />;
}

// --- A place a source found and nobody took in yet ("Neuer Place" in the Eingang, docs/tech/FINDS.md) ---

type Found = FunctionReturnType<typeof api.finds.queue>[number];
// What a source and the place's website can say of it: the facts its card shows and an admin may correct before taking it in.
const SPOT_FACTS = ['name', 'address', 'pin', 'categories', 'tags', 'hours', 'age', 'description', 'website', 'booking', 'phone', 'awareness', 'setting', 'priceLevel'] as const;
const SPOT_SPECS = SPECS.filter((s) => (SPOT_FACTS as readonly string[]).includes(s.fact));

/**
 * The found place as a place's card, so its cells and editors are the place's own: the source's values with the
 * admin's corrections over them (`finds.fixSpot`), and what its website adds (`site`, read before anyone decides). All
 * but the corrections are guesses until someone looked.
 */
function spotCard(r: Found): PlaceCard | null {
  const s = r.spot;
  if (!s) return null;
  const x = r.fix ?? {};
  const w: NonNullable<Found['site']> = r.site ?? {};
  const rule = ruleFor(s.category);
  const card: Omit<PlaceCard, 'facts'> = {
    _id: r._id as string as Id<'places'>, // the find stands in for the place it may become
    side: 'admin',
    organizerId: null,
    organizerName: null,
    status: 'hidden',
    name: x.name ?? s.name,
    address: x.address ?? s.address ?? w.address ?? '',
    lat: x.lat ?? s.lat,
    lng: x.lng ?? s.lng,
    categories: x.categories ?? w.categories ?? (s.category ? [s.category] : []),
    hours: x.hours !== undefined ? x.hours : s.week ? { week: s.week } : (w.hours ?? null),
    website: x.website !== undefined ? x.website : (s.website ?? null),
    phone: x.phone !== undefined ? x.phone : (s.phone ?? w.phone ?? null),
    tags: x.tags ?? w.tags ?? [],
    setting: x.setting ?? w.setting ?? rule.setting,
    priceLevel: x.priceLevel ?? w.priceLevel ?? s.priceLevel ?? rule.priceLevel,
    ageMin: x.ageMin !== undefined ? x.ageMin : (w.ageMin ?? null),
    ageMax: x.ageMax !== undefined ? x.ageMax : (w.ageMax ?? null),
    description: (x.description ?? w.description) || null,
    bookingUrl: x.bookingUrl !== undefined ? x.bookingUrl : (w.bookingUrl ?? null),
    awareness: x.awareness ?? w.awareness ?? [],
    canBook: true,
    awarenessPending: [],
    awarenessNote: null,
    image: r.picture,
    imageUrl: null,
    imageId: null,
    imageHidden: false,
    imageCrop: null,
    imagePreview: null,
    pendingChange: null,
    reviewNote: null,
    gaps: [],
    verifiedAt: 0,
  };
  const has: Record<(typeof SPOT_FACTS)[number], boolean> = { name: true, address: !!card.address, pin: true, categories: card.categories.length > 0, hours: !!card.hours, website: !!card.website, phone: !!card.phone, tags: card.tags.length > 0, age: card.ageMin !== null || card.ageMax !== null, description: !!card.description, booking: !!card.bookingUrl, awareness: card.awareness.length > 0, setting: true, priceLevel: true };
  const KEY: Partial<Record<(typeof SPOT_FACTS)[number], string>> = { pin: 'lat', age: 'ageMin', booking: 'bookingUrl' };
  const NEEDED: readonly string[] = ['address', 'categories', 'hours']; // as `foundComplete`; the rest may be empty
  const fact = (f: (typeof SPOT_FACTS)[number]): FactInfo => {
    const key = KEY[f] ?? f;
    if (key in x || (f === 'age' && 'ageMax' in x)) return { state: 'ok', origin: 'admin' };
    if (!has[f]) return { state: NEEDED.includes(f) ? 'missing' : 'ok' };
    if (key in w || (f === 'age' && 'ageMax' in w)) return { state: 'guess', origin: 'ai' };
    return { state: 'guess', origin: f === 'setting' || (f === 'priceLevel' && !s.priceLevel) ? 'default' : 'source' };
  };
  // What a source cannot say is no gap of the find.
  return { ...card, facts: { ...(Object.fromEntries(PLACE_FACTS.map((f) => [f, { state: 'ok' }])) as PlaceCard['facts']), ...Object.fromEntries(SPOT_FACTS.map((f) => [f, fact(f)])) } };
}

/** The found place's facts as cells; a tap opens that fact's editor (`factHref('spot', findId, fact)`). */
export function SpotFacts({ row }: { row: Found }): ReactNode {
  return <FactCells kind="spot" id={row._id} card={spotCard(row)} specs={SPOT_SPECS} />;
}

/** The body of /fact for a found place: a place's editor, saved onto the find. "Stimmt so" makes the source's value the admin's. */
export function SpotFactEditor({ findId, fact: name }: { findId: string; fact: string }): ReactNode {
  const queue = useQuery(api.finds.queue, {});
  const fix = useMutation(api.finds.fixSpot);
  const row = queue?.find((r) => r._id === findId);
  const card = queue === undefined ? undefined : row ? spotCard(row) : null;
  // The shown value as the editor would save it.
  const agreed = (c: PlaceCard, f: string | undefined): Args => {
    const edit = SPOT_SPECS.find((s) => s.fact === f)?.edit;
    return edit ? edit.args(edit.initial(c), c) : {};
  };
  const patch = async (sent: Args) => {
    const { expect: _, confirm, image: __, ...facts } = sent;
    await fix({ findId: findId as Id<'finds'>, ...facts, ...(card && (agreed(card, confirm?.[0]) as typeof facts)) });
    return {};
  };
  return <FactEditor card={card} specs={SPOT_SPECS} name={name} patch={patch} />;
}

/**
 * The whole tile: head (picture or time stub, title, one line, `kind` = "Neuer Ort"), `PlaceFacts`, then the
 * caller's actions. `children` as a function gets the state: list `missing` (the labels of missing facts) before
 * approving.
 */
export function PlaceTile({ placeId, kind, note, top, calm, children }: { placeId: string; kind?: string; note?: Note | null; /** Before its facts: what a yes would change. */ top?: ReactNode; /** Something else is wrong with it: no "Alles da." over its facts. */ calm?: Calm; children?: ReactNode | ((state: PlaceTileState) => ReactNode) }): ReactNode {
  // The same subscription as the cells': the head and the actions are never a frame behind them.
  const card = useQuery(api.facts.place, { placeId });
  const facts = <PlaceFacts placeId={placeId} calm={calm ?? !!note} />;
  // Plain actions wait for the card; a function is told there is none.
  const actions = typeof children === 'function' ? children({ card, missing: missingOf(card, SPECS) }) : card ? children : null;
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
    <Tile leading={<Thumb image={card.image} kind="place" seed={card._id} categories={card.categories} />} title={card.name} subtitle={card.address || undefined} kind={kind} note={note}>
      {top}
      {facts}
      {actions}
    </Tile>
  );
}
