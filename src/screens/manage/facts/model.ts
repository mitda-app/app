// The pure part of the fact cells (docs/tech/ADMIN.md "The fact contract"): which stored keys a fact is, which facts
// lack, and how a value reads in a cell. No UI and no copy, so it runs under `node --test`.
import type { Href } from 'expo-router';

import type { EventFact, PlaceFact } from '@convex/lib/facts';

/** The editor of one fact, on its own surface (src/app/fact.tsx): what a cell's tap pushes, and a "next step" button. `spot`: a place a source found, by its find (./place.tsx `SpotFactEditor`). `draft`: a Place's drafted page, by the Place (../suggest/draft-fact.tsx). */
export const factHref = (kind: 'place' | 'event' | 'spot' | 'draft', id: string, fact: PlaceFact | EventFact) => `/fact?kind=${kind}&id=${encodeURIComponent(id)}&fact=${fact}` as Href;

const CLIP = 120;
/** A stored value in one line above its editor: a long one (a description) is cut, the field below has it whole. */
export const clip = (value: string) => (value.length > CLIP ? `${value.slice(0, CLIP).trimEnd()} …` : value);

/** The card keys a fact's editor shows and patches: what goes into `expectOf`. A picture is not compared. */
export const PLACE_KEYS: Record<PlaceFact, readonly string[]> = {
  name: ['name'],
  address: ['address'],
  pin: ['lat', 'lng'],
  categories: ['categories'],
  tags: ['tags'],
  hours: ['hours'],
  age: ['ageMin', 'ageMax'],
  picture: [],
  description: ['description'],
  website: ['website'],
  booking: ['bookingUrl'],
  phone: ['phone'],
  awareness: ['awareness'],
  setting: ['setting'],
  priceLevel: ['priceLevel'],
};
export const EVENT_KEYS: Record<EventFact, readonly string[]> = {
  title: ['title', 'subtitle'],
  startsAt: ['startsAt'],
  endsAt: ['endsAt'],
  place: ['placeId'],
  categories: ['categories'],
  price: ['isFree', 'priceMin', 'priceMax'],
  age: ['ageMin', 'ageMax'],
  ticketUrl: ['ticketUrl'],
  picture: [],
  description: ['description'],
  program: [],
  awareness: ['awareness'],
};

/** The facts nobody gave, in the tile's order: what an approve names first. */
export const missingFacts = <F extends string>(order: readonly F[], facts: Partial<Record<F, { state: string }>>) => order.filter((f) => facts[f]?.state === 'missing');

// Half a tile in a 330 px desk pane holds about two lines of eleven letters.
const WIDE_FROM = 22;
/** A value too long for half a row gets a row of its own, instead of being cut into nonsense. */
export const isWide = (value: string) => value.length > WIDE_FROM;

/** Two values are the same thing (drafts and stored values are plain data). */
export const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** "https://www.alte-muehle.de/kontakt" → "alte-muehle.de": a link as a cell shows it. */
export const host = (url: string) => url.replace(/^[a-z]+:\/\//i, '').replace(/^www\./i, '').replace(/[/?#].*$/, '');

/** The acts of a programme in a cell: how many, and the first names. Undefined without any. */
export function programShort(program: readonly { title: string }[]) {
  if (program.length === 0) return undefined;
  const names = program.slice(0, 2).map((p) => p.title).join(', ');
  return `${program.length} · ${names}${program.length > 2 ? ' …' : ''}`;
}
