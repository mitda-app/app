// schema.org data and preview lines for event and place pages (docs/tech/SEO.md). Pure: tested in structured-data.test.ts.
import { euroText } from '../../convex/lib/euro.ts';
import { CITY_TZ } from '../../convex/lib/time.ts';
import { WEB_ORIGIN as WEB } from './origins.ts';

/** `path` on the public site. Behind the proxy the request's own URL carries the internal host, so the origin comes from the env. */
export const siteUrl = (path: string, request?: { url: string }) => (WEB ? WEB + path : request ? new URL(path, request.url).href : path);

/** Search snippets stay whole on a phone at 140 characters: longer is cut at a word, with an ellipsis. */
export const clip = (s: string, max = 140) => (s.length <= max ? s : `${s.slice(0, max - 1).replace(/\s+\S*$/, '').replace(/[\s,.;:·]+$/, '')}…`);

/** A venue's description as one line for search: paragraphs run together, then `clip`. */
export const snippet = (s: string, max?: number) => clip(s.replace(/\s+/g, ' ').trim(), max);

const when = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: CITY_TZ });

type EventLike = {
  _id: string;
  title: string;
  startsAt: number;
  endsAt: number | null;
  isFree: boolean;
  priceMin: number | null;
  priceMax: number | null;
  ticketUrl: string | null;
  cancelled: boolean;
  image: string | null;
  place: { name: string; address: string; lat: number; lng: number; town?: string | null } | null;
  organizer?: { name: string } | null;
  /** The venue's own words, as written (never the translation, never deal or age info). */
  description?: string;
};
type PlaceLike = { _id: string; name: string; address: string; lat: number; lng: number; image: string | null; priceLevel?: number | null; town?: string | null; description?: string };

const priceText = (e: Pick<EventLike, 'isFree' | 'priceMin'>) => (e.isFree ? 'kostenlos' : e.priceMin != null ? `ab ${euroText(e.priceMin)}` : null);

/** "Fr., 29. Nov., 20:00 · Atomino · kostenlos", the line under an event's title in a preview. */
export const eventLine = (e: EventLike) => [when.format(e.startsAt), e.place?.name, priceText(e)].filter(Boolean).join(' · ');

const geo = (p: { lat: number; lng: number }) => ({ '@type': 'GeoCoordinates', latitude: p.lat, longitude: p.lng });
const address = (p: { address: string; town?: string | null }) => ({ '@type': 'PostalAddress', streetAddress: p.address, addressLocality: p.town || 'Chemnitz', addressCountry: 'DE' });

/** schema.org Event, for Google's event listings. */
export function eventLd(e: EventLike) {
  const url = siteUrl(`/e/${e._id}`);
  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: e.title,
    ...(e.description && { description: snippet(e.description, 300) }),
    url,
    startDate: new Date(e.startsAt).toISOString(),
    ...(e.endsAt && { endDate: new Date(e.endsAt).toISOString() }),
    eventStatus: `https://schema.org/${e.cancelled ? 'EventCancelled' : 'EventScheduled'}`,
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    ...(e.image && { image: [e.image] }),
    ...(e.place && { location: { '@type': 'Place', name: e.place.name, address: address(e.place), geo: geo(e.place) } }),
    ...(e.organizer && { organizer: { '@type': 'Organization', name: e.organizer.name } }),
    ...((e.isFree || e.priceMin != null) && {
      offers: {
        '@type': 'Offer',
        price: e.isFree ? 0 : e.priceMin! / 100,
        priceCurrency: 'EUR',
        url: e.ticketUrl ?? url,
        availability: 'https://schema.org/InStock',
      },
    }),
  };
}

/** schema.org WebSite and Organization, in every page's server HTML (src/app/+html.tsx): the site's name and logo for search. */
export function siteLd() {
  const url = siteUrl('/');
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': `${url}#org`, name: 'mitda', url, logo: siteUrl('/apple-touch-icon.png') },
      { '@type': 'WebSite', name: 'mitda', url, inLanguage: 'de-DE', publisher: { '@id': `${url}#org` } },
    ],
  };
}

/** schema.org LocalBusiness for a place (bar, club, café: the category is ours, the type stays generic). */
export function placeLd(p: PlaceLike) {
  return {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: p.name,
    ...(p.description && { description: snippet(p.description, 300) }),
    url: siteUrl(`/p/${p._id}`),
    address: address(p),
    geo: geo(p),
    ...(p.image && { image: [p.image] }),
    ...(p.priceLevel && { priceRange: '€'.repeat(p.priceLevel) }),
  };
}
