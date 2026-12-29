// The forms at the end of /for-brands and /for-organizers (docs/tech/SITE.md "The lead flow"): their questions and where
// the answers go. A brand's enquiry waits in the inbox as a mail we answer (convex/enquiries.ts), an organizer's is a
// request for access (`requests.organizer`).
import { useMutation } from 'convex/react';

import { api } from '@convex/_generated/api';
import { DEFAULT_CITY } from '@/hooks/use-city';
import { track } from '@/utils/funnel';

import { Ask } from '../ask';
import { CONTACT, type AskStep } from '../ask-note';

/** What a brand can give away, in the order of the theme's `siteStory.kinds`. */
export const KINDS = ['drink', 'food', 'goodie'] as const;
export type Kind = (typeof KINDS)[number];

const BRAND: AskStep[] = [
  { id: 'give', options: KINDS },
  { id: 'goal', options: ['known', 'taste', 'young', 'places'], multi: true },
  { id: 'size', options: ['test', 'some', 'many', 'open'] },
  { id: 'when', options: ['now', 'soon', 'later', 'occasion'] },
  { id: 'who', fields: [{ id: 'brand' }, { id: 'product', optional: true }, { id: 'link', optional: true }] },
  CONTACT,
];

/** `kind` and `brand` are the page's: it follows the answers as they are given. */
export function BrandAsk({ kind, onKind, brand, onBrand }: { kind: Kind; onKind: (kind: Kind) => void; brand: string; onBrand: (name: string) => void }) {
  const enquire = useMutation(api.enquiries.brand);
  return (
    <Ask
      flow="brand"
      steps={BRAND}
      start={{ give: [kind] }}
      fields={{ brand }}
      onPick={(step, option) => (step === 'give' ? onKind(option as Kind) : undefined)}
      onField={(id, value) => (id === 'brand' ? onBrand(value) : undefined)}
      send={async ({ form, picked, note, website }) => {
        await enquire({ email: form.email, brand: form.brand, give: (picked.give?.[0] as Kind) ?? kind, contactName: form.name, phone: form.phone, note, website });
        track('brandJoin');
      }}
    />
  );
}

const ORGANIZER: AskStep[] = [
  { id: 'kind', options: ['music', 'culture', 'games', 'sport', 'market', 'other'], multi: true },
  { id: 'often', options: ['once', 'sometimes', 'monthly', 'weekly'] },
  { id: 'spot', options: ['own', 'changing', 'outside', 'open'] },
  { id: 'who', fields: [{ id: 'organizer' }, { id: 'event', optional: true }, { id: 'link', optional: true }] },
  CONTACT,
];

export function OrganizerAsk({ organizer = '', event, onEvent }: { /** From a link we sent. */ organizer?: string; event: string; onEvent: (name: string) => void }) {
  const request = useMutation(api.requests.organizer);
  return (
    <Ask
      flow="org"
      steps={ORGANIZER}
      fields={{ organizer, event }}
      onField={(id, value) => (id === 'event' ? onEvent(value) : undefined)}
      send={async ({ form, note, website }) => {
        await request({ citySlug: DEFAULT_CITY, email: form.email, organizer: form.organizer, event: form.event, contactName: form.name, phone: form.phone, note, website });
        track('organizerJoin');
      }}
    />
  );
}
