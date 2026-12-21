// Free photos for entries without a picture (docs/tech/DATA_MODEL.md#images). Pure helpers; the job is convex/stock.ts.
// Source: Wikimedia Commons, no key. Only CC0, public domain and CC BY: those allow cropping and commercial use;
// CC BY requires the credit (title, author, licence, links), which the app shows wherever the photo is.

/** What we keep of a photo: its link (a 1024 px copy on Wikimedia's CDN) and everything the credit line needs. */
export type Stock = { url: string; title: string; creator: string; license: string; licenseUrl: string; pageUrl: string };

// English search terms per category key (src/i18n/de.ts → category). First known category wins.
const TERMS: Record<string, string> = {
  quiz: 'pub quiz',
  music: 'live music concert',
  party: 'party crowd',
  theater: 'theater stage',
  show: 'stage show lights',
  talk: 'book reading audience',
  museum: 'art gallery',
  culture: 'arts centre',
  festival: 'street festival',
  venue: 'concert hall',
  comedy: 'stand-up comedy',
  film: 'cinema hall',
  sport: 'sports bar',
  games: 'board games',
  play: 'bowling',
  park: 'city park',
  workshop: 'workshop hands',
  market: 'flea market',
  restaurant: 'restaurant table',
  snack: 'street food',
  food: 'brunch table',
  pub: 'pub interior',
  shisha: 'shisha lounge',
  bar: 'cocktail bar',
  club: 'nightclub',
  beergarden: 'beer garden',
  cafe: 'cafe interior',
};

export function termFor(categories: readonly string[], kind: 'event' | 'place') {
  const known = categories.find((c) => c in TERMS);
  return known ? TERMS[known] : kind === 'event' ? 'friends night out' : 'bar interior';
}

// Licence filter in the search itself (Commons structured data, P275 = licence, P6216 = copyright status):
// CC BY 4.0, 3.0, 2.0, 1.0, CC0, public domain. Without it, nearly every hit is CC BY-SA.
const LICENSES = 'haswbstatement:P275=Q20007257|P275=Q14947546|P275=Q19125117|P275=Q30942811|P275=Q6938433|P6216=Q19652';

/** Commons search URL: photos only (no SVG/PDF), with a 1024 px thumbnail and licence metadata. */
export function searchUrl(term: string) {
  const q = new URLSearchParams({
    action: 'query',
    format: 'json',
    formatversion: '2',
    generator: 'search',
    gsrnamespace: '6',
    gsrsearch: `${term} filetype:bitmap ${LICENSES}`,
    gsrlimit: '20',
    prop: 'imageinfo',
    iiprop: 'url|size|extmetadata',
    iiurlwidth: '1024',
    iiextmetadatafilter: 'License|LicenseShortName|LicenseUrl|Artist|ObjectName',
  });
  return `https://commons.wikimedia.org/w/api.php?${q}`;
}

type Meta = Record<string, { value?: string } | undefined>;
type Page = {
  title?: string;
  index?: number;
  imageinfo?: { thumburl?: string; width?: number; height?: number; descriptionurl?: string; extmetadata?: Meta }[];
};

/** Commons metadata is HTML (Artist is usually a link). Plain text, entities decoded. */
const plain = (html = '') =>
  html
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();

/** The usable photos of a search response, in search order: landscape, allowed licence, complete https links. */
export function fromCommons(json: { query?: { pages?: Page[] } }): Stock[] {
  const pages = [...(json.query?.pages ?? [])].sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  const out: Stock[] = [];
  for (const p of pages) {
    const i = p.imageinfo?.[0];
    const m = i?.extmetadata ?? {};
    const license = m.License?.value ?? '';
    // Re-checked here: the search filter goes by structured data, the file page can say otherwise.
    const allowed = /^cc-by-\d/.test(license) || license === 'cc0' || license.startsWith('pd');
    if (!i?.thumburl?.startsWith('https://') || !i.descriptionurl?.startsWith('https://') || !allowed) continue;
    if (!i.width || !i.height || i.width < i.height * 1.2) continue; // cards are wide
    const creator = plain(m.Artist?.value);
    if (license.startsWith('cc-by') && !creator) continue; // CC BY needs a named author
    out.push({
      url: i.thumburl,
      title: plain(m.ObjectName?.value) || (p.title ?? '').replace(/^File:/, '').replace(/\.\w+$/, ''),
      creator,
      license: plain(m.LicenseShortName?.value) || license,
      licenseUrl: m.LicenseUrl?.value?.startsWith('https://') ? m.LicenseUrl.value : i.descriptionurl, // PD has none
      pageUrl: i.descriptionurl,
    });
  }
  return out;
}

/** Picks one photo per entry, stable by seed, so cards with the same category differ. */
export function pickStock(photos: readonly Stock[], seed: string): Stock | null {
  if (!photos.length) return null;
  const n = [...seed].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
  return photos[n % photos.length];
}
