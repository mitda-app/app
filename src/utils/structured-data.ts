// schema.org data and preview lines for event and place pages (docs/tech/SEO.md). Pure: tested in structured-data.test.ts.
const WEB = process.env.EXPO_PUBLIC_WEB_URL?.replace(/\/$/, '');
const TZ = 'Europe/Berlin';

/** `path` on the public site. Behind the proxy the request's own URL carries the internal host, so the origin comes from the env. */
export const siteUrl = (path: string, request?: { url: string }) => (WEB ? WEB + path : request ? new URL(path, request.url).href : path);

const when = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: TZ });
const euro = (cents: number) => `${(cents / 100).toLocaleString('de-DE', { maximumFractionDigits: 2 })} €`;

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
};
type PlaceLike = { _id: string; name: string; address: string; lat: number; lng: number; image: string | null; priceLevel?: number | null; town?: string | null };

export const priceText = (e: Pick<EventLike, 'isFree' | 'priceMin'>) => (e.isFree ? 'kostenlos' : e.priceMin != null ? `ab ${euro(e.priceMin)}` : null);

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

/** schema.org LocalBusiness for a place (bar, club, café: the category is ours, the type stays generic). */
export function placeLd(p: PlaceLike) {
  return {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: p.name,
    url: siteUrl(`/p/${p._id}`),
    address: address(p),
    geo: geo(p),
    ...(p.image && { image: [p.image] }),
    ...(p.priceLevel && { priceRange: '€'.repeat(p.priceLevel) }),
  };
}
