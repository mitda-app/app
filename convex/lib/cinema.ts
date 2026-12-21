// The cinema programme (docs/tech/CINEMA.md): CineStar's own JSON feed, read by code. Ordinary films become `films` and
// `showings` (a programme of their own, never feed events); special screenings (opera live, Sneak, Best of Cinema,
// Seniorenkino) become facts for the finder like any event. Pure: the fetching is in convex/cinema.ts.
import { fromWallClock } from './time.ts';

/** A source address that names a CineStar cinema: its feed (`/api/cinema/13/show/`) or one of its pages (`/kino-chemnitz-…`). */
export function cinestarOf(url: string): { id: number } | { slug: string } | undefined {
  const m = /^https?:\/\/(?:www\.)?cinestar\.de\/(.*)$/i.exec(url.trim());
  if (!m) return undefined;
  const api = /^api\/cinema\/(\d+)/.exec(m[1]);
  if (api) return { id: Number(api[1]) };
  const slug = /^([a-z0-9-]+)/.exec(m[1])?.[1];
  return slug ? { slug } : undefined;
}

export const CINESTAR = 'https://www.cinestar.de';

/** What the feed's cinema list says about one cinema. `discountDay`: 1 = Monday … 7 = Sunday (Kinotag). */
export type FeedCinema = { id: number; cinemaNumber: number; slug: string; discountDay?: number };
type FeedShowtime = { id: number; datetime: string; systemId?: string; attributes?: string[]; fsk?: number };
export type FeedFilm = {
  id: number;
  movie: number;
  title: string;
  subtitle?: string;
  genres?: string[];
  poster?: string;
  detailLink?: string;
  screeningWeek?: number | null;
  blockbuster?: boolean;
  showtimes?: FeedShowtime[];
};

export type Mood = 'big' | 'laugh' | 'kids';
export type Film = { key: string; movie: number; title: string; genres: string[]; fsk?: number; week?: number; poster?: string; url?: string; moods: Mood[] };
export type Showing = { key: string; film: string; startsAt: number; ov: boolean; ticketUrl?: string };
export type Special = { key: string; title: string; startsAt: number; url?: string; ticketUrl?: string; ageMin?: number; image?: string };

/** "2026-12-21 15:20 CET" → ms. The feed writes the cinema's wall clock; its zone word is ignored. */
export function feedTime(s: string, tz: string): number | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})/.exec(s);
  return m ? fromWallClock(+m[1], +m[2], +m[3], +m[4], tz, +m[5]) : undefined;
}

/**
 * A special screening, not a film's run: the feed marks it `SoVo` (Sondervorstellung) or with an event type (`ET_…`),
 * and gives it no week in the cinema. Seen 2026-12-20: MET live, Best of Cinema, Seniorenkino, Sneak, previews.
 */
export const isSpecial = (f: FeedFilm) =>
  f.screeningWeek == null || (f.showtimes ?? []).some((s) => (s.attributes ?? []).some((a) => a === 'SoVo' || a.startsWith('ET_')));

const BIG_GENRES = ['Action', 'Science Fiction', 'Fantasy', 'Abenteuer'];
const KID_GENRES = ['Trickfilm', 'Kinderfilm', 'Animation', 'Familie', 'Familienfilm'];

/** What the evening is for, from the feed's genres, age and screen: the Kino page's chips ("Was Großes", "Zum Lachen", "Mit Kindern"). */
export function moodsOf(genres: string[], fsk: number | undefined, attributes: string[], blockbuster = false): Mood[] {
  const out: Mood[] = [];
  if (blockbuster || attributes.some((a) => a === '3D' || a === 'Infinity' || a === 'IMAX') || genres.some((g) => BIG_GENRES.includes(g))) out.push('big');
  if (genres.includes('Komödie')) out.push('laugh');
  if ((fsk ?? 18) <= 6 && (fsk === 0 || genres.some((g) => KID_GENRES.includes(g)))) out.push('kids');
  return out;
}

/** In the original language: the feed's `OV` / `OMU` marks on a showing. */
const isOv = (attributes: string[]) => attributes.some((a) => a === 'OV' || a === 'OMU' || a === 'AUDIO_OV');

/** The booking page of one showing in CineStar's shop; without the shop's session id, the film's page. */
export const ticketOf = (cinema: FeedCinema, s: FeedShowtime, film: FeedFilm) =>
  s.systemId ? `https://webticketing3.cinestar.de/?cinemaId=${cinema.cinemaNumber}&movieSessionId=${encodeURIComponent(s.systemId)}` : film.detailLink ? CINESTAR + film.detailLink : undefined;

/** The feed of one cinema, split: films with their showings, and the special screenings as single facts. */
export function readFeed(feed: FeedFilm[], cinema: FeedCinema, tz: string) {
  const films: Film[] = [];
  const showings: Showing[] = [];
  const specials: Special[] = [];
  for (const f of feed) {
    if (!f?.title || !Number.isFinite(f.movie)) continue;
    const url = f.detailLink ? CINESTAR + f.detailLink : undefined;
    const fsk = f.showtimes?.find((s) => typeof s.fsk === 'number')?.fsk;
    const times = (f.showtimes ?? []).flatMap((s) => {
      const startsAt = feedTime(s.datetime, tz);
      return startsAt === undefined ? [] : [{ s, startsAt, attributes: s.attributes ?? [] }];
    });
    if (isSpecial(f)) {
      for (const { s, startsAt } of times)
        specials.push({ key: `cinestar:${s.id}`, title: f.title.trim(), startsAt, url, ticketUrl: ticketOf(cinema, s, f), ageMin: fsk !== undefined && fsk >= 16 ? fsk : undefined, image: f.poster });
      continue;
    }
    if (times.length === 0) continue;
    const key = `cinestar:${f.movie}`;
    const genres = (f.genres ?? []).filter((g) => typeof g === 'string');
    films.push({
      key,
      movie: f.movie,
      title: f.title.trim(),
      genres,
      fsk,
      week: f.screeningWeek ?? undefined,
      poster: f.poster,
      url,
      moods: moodsOf(genres, fsk, times.flatMap((t) => t.attributes), f.blockbuster),
    });
    for (const { s, startsAt, attributes } of times) showings.push({ key: `cinestar:${s.id}`, film: key, startsAt, ov: isOv(attributes), ticketUrl: ticketOf(cinema, s, f) });
  }
  return { films, showings, specials };
}

/**
 * The film's own text from its page in the feed (`teaser`, the distributor's press text; else the one-line `claim`):
 * plain text with its paragraphs, and the press text's closing "Quelle: …" taken out as its credit.
 */
export function aboutOf(teaser: unknown, claim: unknown): { about: string; aboutBy?: string } {
  const raw = typeof teaser === 'string' && teaser.trim() ? teaser : typeof claim === 'string' ? claim : '';
  let text = raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]*>/g, '')
    .replace(/\r/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  const by = /\n*\s*Quelle:\s*([^\n]+)$/.exec(text);
  if (by) text = text.slice(0, by.index).trim();
  return { about: text.slice(0, 2000), aboutBy: by?.[1].trim().slice(0, 80) || undefined };
}

/** Ads and trailers before the film, for "Ende ca.": the usual block at CineStar. shortcut: one number for every film, until the feed says more. */
export const ADS_MIN = 20;
