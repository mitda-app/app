// One fact of a Place's drafted page (./draft.tsx), in the place's own editor (../facts/): the draft laid over the live
// card, saved onto the draft. As with a found place (`SpotFactEditor`): nothing is public before "Alles übernehmen".
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';

import { api } from '@convex/_generated/api';
import type { FactInfo, PlaceCard } from '@convex/lib/facts';
import { t } from '@/i18n';

import { FactEditor } from '../facts/editor';
import { SPECS, type Args } from '../facts/place';

export type Page = FunctionReturnType<typeof api.draftPage.get>;
export type Draft = NonNullable<Page['draft']>;
type Fact = 'hours' | 'categories' | 'description';

/** The live card with what was read in its place. */
export function draftCard(card: PlaceCard, d: Draft): PlaceCard {
  const fact = (f: Fact): FactInfo => (d[f] ? (d.opened.includes(f) ? { state: 'ok', origin: 'venue' } : { state: 'guess', origin: 'ai' }) : { state: 'missing' });
  return { ...card, side: 'venue', hoursDraft: null, pendingChange: null, hours: d.hours, categories: d.categories ?? [], description: d.description, facts: { ...card.facts, hours: fact('hours'), categories: fact('categories'), description: fact('description') } };
}

/** The body of /fact for a draft. */
export function DraftFactEditor({ placeId, fact }: { placeId: string; fact: string }) {
  const card = useQuery(api.facts.place, { placeId });
  const page = useQuery(api.draftPage.get, { placeId });
  const fix = useMutation(api.draftPage.fix);
  const from = page?.draft?.from[fact];
  const specs = SPECS.map((s) => (s.fact === fact && from && !page?.draft?.opened.includes(fact) ? { ...s, line: () => t(`manage.suggest.page.${fact === 'hours' ? 'hoursLine' : 'line'}`, { page: from }) } : s));
  return (
    <FactEditor
      card={card && page ? (page.draft ? draftCard(card, page.draft) : null) : card === null ? null : undefined}
      specs={specs}
      name={fact}
      patch={({ hours, categories, description, confirm }: Args) => fix({ placeId, hours, categories, description, confirm })}
    />
  );
}
