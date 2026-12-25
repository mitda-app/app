# Search and link previews

> Decided with the owner on 2026-11-28: private links never reach a search index; event and place pages get branded previews and structured data; a sitemap and robots.txt; every page in German. Site pages: [SITE.md](SITE.md). Vote card: [SHARING.md](SHARING.md).

## What is indexed

| Paths | Index | Why |
|---|---|---|
| `/hello`, `/about`, `/partners`, `/for-places`, `/for-organizers`, `/for-brands`, `/help` and its topics and articles, `/press`, `/changelog`, `/get`, `/legal/*` | yes | The public site |
| `/lists`, `/lists/<slug>`, `/by/<slug>` | **only once `launched`**, and only with something to show | Curated lists and their authors ([GUIDES.md](GUIDES.md)). A missing list or author is `noindex` and the 404 |
| `/e/<id>`, `/p/<id>` | **only once `launched`** (`indexLive` in `src/utils/seo.ts`) | Before launch the site shows no live data (SITE.md "Before launch"). Their previews work before. A cancelled event is never indexed. |
| `/v`, `/l`, `/invite`, `/share`, `/redeem`, `/round`, `/confirm`, `/auth`, `/waitlist`, 404 | **never** (`noindex`) | Secret links and personal pages. A vote page names friends. |
| `/manage/*`, `/auth/*` | not crawled (`robots.txt`) | Dashboard and sign-in |

`robots.txt` keeps `/v/`, `/e/` and `/p/` crawlable on purpose: link-preview bots (WhatsApp, Telegram, iMessage) must read the tags, and a page has to be crawled for its `noindex` to be seen. New route with a secret in its URL: add `export { noindex as generateMetadata } from '@/utils/seo';` (or spread `noindex()` into its metadata).

## Metadata

`appMeta(title)` (`src/utils/seo.ts`) titles an app page and marks it `noindex`; `tabTitle` appends ` · mitda`. The browser tab's title follows the front screen through `src/components/document-title.tsx`. `pageMeta` gives each public page its title, description, canonical URL, Open Graph (`de_DE`), Twitter card and, once the App Store link is set, the Safari app banner. Titles end in ` · mitda`. Descriptions stay at 140 characters or fewer, so a phone shows them whole: `clip` (`src/utils/structured-data.ts`) cuts a longer one, such as an event with a long place name, at a word. URLs come from `EXPO_PUBLIC_WEB_URL`, never from the request: behind the proxy the request carries the internal host. Event and place pages read their data on the server with `quick()` (one Convex query, at most 1.5 s, else a generic page).

`src/app/+html.tsx` is Expo's default document with `lang="de"`, plus what every page shares: `theme-color` for light and dark (no web manifest: the site is not installable as a web app, people should get the real app), `@font-face` rules with the display font and the icon font preloaded, an inline script that sets `<html lang>` from the visitor's language choice before first paint (a crawler always stays German: Googlebot's browser says en-US, and search showed English titles), a default `robots: noindex` for every page whose route sets no metadata of its own (an app page), an SVG favicon, a 32 px PNG one, the `apple-touch-icon` (all in `public/`, rendered from the logo by `scripts/brand-assets.mjs`) and the site's `WebSite` and `Organization` JSON-LD (`siteLd`).

One `h1` per page, from the page's own content (`noBarTitle` keeps the stack's bar title out): the tabs stay mounted under every other page (the stack's `anchor`), so `ScreenTitle` is level 1 only while its screen is in front. The legal pages set their own metadata.

## Preview pictures

`GET <convex-site>/og?k=e|p|s&id=…` (`convex/http.ts` → `card.og` in `convex/card.tsx`, satori + resvg like the vote card): 1200×630, the brand gradient, a kicker pill (date, "Abgesagt", or town and price level), the title in Unbounded, one line (place and price, or the next event, or the address), and the logo's wordmark as an image (`convex/lib/wordmark.generated.ts`, written by `scripts/brand-assets.mjs`; never set in the font). With a picture (our storage copy, JPEG or PNG only) it sits tilted on the right; without, the card is type on the gradient. Site pages (`k=s`) take fixed copy by path, so no request can put its own words on our card. No deal on the card: it is public to every age ([AGE.md](AGE.md)). Cached an hour.

## Structured data

`src/utils/structured-data.ts` (tested): schema.org `Event` (dates, status, place with address and coordinates, organizer, price as an `Offer`) and `LocalBusiness` for places; `guideLd` (`ItemList` + `CreativeWork`: the entries in order, the author, `dateModified` = last checked) and `authorLd` (`ProfilePage` with a `Person`, the house an `Organization`) for lists and authors. `JsonLd` (`src/components/json-ld.tsx`) renders it on the web page of the event or place.

## Sitemap and robots

`src/app/+middleware.ts` answers `/robots.txt` and `/sitemap.xml` (`src/utils/sitemap.ts`, tested). The sitemap lists the site pages and, once launched, every published place and every published event from yesterday on (`seo.sitemap`), `lastmod` = last verified; and `/lists`, every published list and every author who has one, `lastmod` = last checked.

## Shortcuts and open points

- **JSON-LD is rendered in the browser**, after the data loads, not in the server's HTML. Google runs the JS and reads it; Bing and others may not. A route `loader` would move it into the server's HTML (check how loaders behave on native first).
- **WebP pictures get no photo on the card** (satori draws JPEG and PNG). Convert on copy in `convex/mirror.ts` if many are WebP.
- **One sitemap file, at most 5000 events and 5000 places.** Split into a sitemap index when that gets close.
- **At launch**: register `mitda.de` in Google Search Console and Bing Webmaster Tools (DNS verification) and submit `/sitemap.xml`. Check one event in Google's Rich Results Test.
- Off-site: store listings (keywords, screenshots), local directories and backlinks from Chemnitz culture sites and partner venues. Not built here.
