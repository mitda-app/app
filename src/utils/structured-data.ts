// schema.org data and preview lines for event and place pages (docs/tech/SEO.md). Pure: tested in structured-data.test.ts.
import { dealFits } from '../../convex/lib/age.ts';
import { priceText } from '../../convex/lib/euro.ts';
import { CITY_TZ, deDateTime } from '../../convex/lib/time.ts';
import { SOCIALS } from '../../convex/lib/profiles.ts';
import { WEB_ORIGIN as WEB } from './origins.ts';

/** `path` on the public site. Behind the proxy the request's own URL carries the internal host, so the origin comes from the env. */
export const siteUrl = (path: string, request?: { url: string }) => (WEB ? WEB + path : request ? new URL(path, request.url).href : path);

/** Search snippets stay whole on a phone at 140 characters: longer is cut at a word, with an ellipsis. */
export const clip = (s: string, max = 140) => (s.length <= max ? s : `${s.slice(0, max - 1).replace(/\s+\S*$/, '').replace(/[\s,.;:·]+$/, '')}…`);

/** A venue's description as one line for search: paragraphs run together, then `clip`. */
export const snippet = (s: string, max?: number) => clip(s.replace(/\s+/g, ' ').trim(), max);

type EventLike = {
  _id: string;
  title: string;
  startsAt: number;
  endsAt: number | null;
  isFree: boolean;
  priceMin: number | null;
  priceMax: number | null;
  ticketUrl: string | null;
  tickets?: 'soldOut' | 'door' | null;
  cancelled: boolean;
  image: string | null;
  place: { name: string; address: string; lat: number; lng: number; town?: string | null } | null;
  organizer?: { name: string } | null;
  /** The venue's own words, as written (never the translation, never deal or age info). */
  description?: string;
};
type PlaceLike = { _id: string; name: string; address: string; lat: number; lng: number; image: string | null; priceLevel?: number | null; town?: string | null; description?: string };

/**
 * An event or a Place as the server's HTML may carry it. The HTML goes to crawlers and to every age, so a brand's round
 * with alcohol, which only people known to be 18 may see (docs/tech/AGE.md rule 13), stays out; the live query brings it.
 */
export const forHtml = <T extends { deal: { ageMin: number | null; brand?: object | null } | null }>(item: T | null): T | null =>
  item?.deal && !dealFits(item.deal, undefined) ? { ...item, deal: null } : item;

/** "Fr., 29.11., 20:00 · Atomino · kostenlos", the line under an event's title in a preview. */
export const eventLine = (e: EventLike) => [deDateTime(e.startsAt, CITY_TZ), e.place?.name, priceText(e)].filter(Boolean).join(' · ');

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
        availability: `https://schema.org/${e.tickets === 'soldOut' ? 'SoldOut' : e.tickets === 'door' ? 'InStoreOnly' : 'InStock'}`,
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
      { '@type': 'Organization', '@id': `${url}#org`, name: 'mitda', url, logo: siteUrl('/apple-touch-icon.png'), sameAs: SOCIALS.map((s) => s.url) },
      { '@type': 'WebSite', name: 'mitda', alternateName: ['mit da', 'mitda.de'], url, inLanguage: 'de-DE', publisher: { '@id': `${url}#org` } },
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

type AuthorLike = { slug: string; name: string; house: boolean; role?: string; bio?: string | null; image?: string | null; link?: string | null };
type GuideLike = {
  slug: string;
  title: string;
  intro?: string | null;
  checkedAt: number;
  author: AuthorLike;
  rows: ({ kind: 'place'; place: { _id: string; name: string } } | { kind: 'event'; event: { _id: string; title: string } })[];
};

/** Who writes a list: a `Person` with their profile page (/by/<slug>); the house is an `Organization`. */
const writer = (a: AuthorLike) => ({
  '@type': a.house ? 'Organization' : 'Person',
  name: a.name,
  url: siteUrl(`/by/${a.slug}`),
  ...(!a.house && a.role && { jobTitle: a.role }),
  ...(a.bio && { description: snippet(a.bio, 300) }),
  ...(a.image && { image: a.image }),
  ...(a.link && { sameAs: [a.link] }),
});

/**
 * schema.org ItemList for a curated list (/lists/<slug>): its entries in the author's order, each pointing at the
 * place's or event's own page, with who wrote it and when it was last checked. Also typed `CreativeWork`, which is
 * where `author` and `dateModified` belong.
 */
export function guideLd(g: GuideLike) {
  return {
    '@context': 'https://schema.org',
    '@type': ['ItemList', 'CreativeWork'],
    name: g.title,
    ...(g.intro && { description: snippet(g.intro, 300) }),
    url: siteUrl(`/lists/${g.slug}`),
    inLanguage: 'de-DE',
    dateModified: new Date(g.checkedAt).toISOString(),
    author: writer(g.author),
    numberOfItems: g.rows.length,
    itemListOrder: 'https://schema.org/ItemListOrderAscending',
    itemListElement: g.rows.map((r, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: r.kind === 'place' ? r.place.name : r.event.title,
      url: siteUrl(r.kind === 'place' ? `/p/${r.place._id}` : `/e/${r.event._id}`),
    })),
  };
}

/** schema.org for a hub page (/in/<where>): where it stands, and its events in order, each at its own page. */
export function hubLd(h: { path: string; title: string; crumbs: { name: string; path: string }[]; events: { _id: string; title: string }[] }) {
  const items = (list: { name: string; path: string }[], key: 'url' | 'item') => list.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.name, [key]: siteUrl(x.path) }));
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'BreadcrumbList', itemListElement: items(h.crumbs, 'item') },
      ...(h.events.length ? [{ '@type': 'ItemList', name: h.title, url: siteUrl(h.path), numberOfItems: h.events.length, itemListElement: items(h.events.map((e) => ({ name: e.title, path: `/e/${e._id}` })), 'url') }] : []),
    ],
  };
}

/** schema.org ProfilePage for an author (/by/<slug>): the person (or the house) and when one of their lists was last checked. */
export function authorLd(a: AuthorLike & { guides: { checkedAt: number }[] }) {
  const checked = Math.max(0, ...a.guides.map((g) => g.checkedAt));
  return {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    url: siteUrl(`/by/${a.slug}`),
    ...(checked && { dateModified: new Date(checked).toISOString() }),
    mainEntity: writer(a),
  };
}
