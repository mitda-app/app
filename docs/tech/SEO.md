# Search and link previews

> Decided with the owner on 2026-11-28: private links never reach a search index; event and place pages get branded previews and structured data; a sitemap and robots.txt; every page in German. Site pages: [SITE.md](SITE.md). Vote card: [SHARING.md](SHARING.md).

## What is indexed

| Paths | Index | Why |
|---|---|---|
| `/hello`, `/about`, `/partners`, `/for-places`, `/for-organizers`, `/for-brands`, `/help` and its topics and articles, `/press`, `/changelog`, `/get`, `/legal/*` | yes | The public site |
| `/lists`, `/lists/<slug>`, `/by/<slug>` | **only once `launched`**, and only with something to show | Curated lists and their authors ([GUIDES.md](GUIDES.md)). A missing list or author is `noindex` and the 404 |
| `/in/<where>`, `/in/<where>/<topic>` | yes, also before launch (owner, 2026-12-27), each only while it has something of its own | The hub pages, below |
| `/e/<id>`, `/p/<id>`, `/f/<id>` | yes, also before launch (owner, 2026-12-27: the hub pages link to them) | A cancelled event and a film that has ended are not. |
| `/v`, `/l`, `/invite`, `/share`, `/redeem`, `/round`, `/confirm`, `/auth`, `/waitlist`, 404 | **never** (`noindex`) | Secret links and personal pages. A vote page names friends. |
| `/manage/*`, `/auth/*` | not crawled (`robots.txt`) | Dashboard and sign-in |

`robots.txt` keeps `/v/`, `/e/` and `/p/` crawlable on purpose: link-preview bots (WhatsApp, Telegram, iMessage) must read the tags, and a page has to be crawled for its `noindex` to be seen. New route with a secret in its URL: add `export { noindex as generateMetadata } from '@/utils/seo';` (or spread `noindex()` into its metadata).

## Metadata

`appMeta(title)` (`src/utils/seo.ts`) titles an app page and marks it `noindex`; `tabTitle` appends ` · mitda`. The browser tab's title follows the front screen through `src/components/document-title.tsx`. `pageMeta` gives each public page its title, description, canonical URL, Open Graph (`de_DE`), Twitter card and, once the App Store link is set, the Safari app banner. Titles end in ` · mitda`. Descriptions stay at 140 characters or fewer, so a phone shows them whole: `clip` (`src/utils/structured-data.ts`) cuts a longer one, such as an event with a long place name, at a word. URLs come from `EXPO_PUBLIC_WEB_URL`, never from the request: behind the proxy the request carries the internal host. Event and place pages read their data on the server with `quick()` (one Convex query, at most 1.5 s, else a generic page).

`src/app/+html.tsx` is Expo's default document with `lang="de"`, plus what every page shares: `theme-color` for light and dark (no web manifest: the site is not installable as a web app, people should get the real app), `@font-face` rules with the display font and the icon font preloaded, an inline script that sets `<html lang>` from the visitor's language choice before first paint (a crawler always stays German: Googlebot's browser says en-US, and search showed English titles), a default `robots: noindex` for every page whose route sets no metadata of its own (an app page), an SVG favicon, a 32 px PNG one, the `apple-touch-icon` (all in `public/`, rendered from the logo by `scripts/brand-assets.mjs`) and the site's `WebSite` and `Organization` JSON-LD (`siteLd`).

One `h1` per page, from the page's own content (`noBarTitle` keeps the stack's bar title out): the tabs stay mounted under every other page (the stack's `anchor`), so `ScreenTitle` is level 1 only while its screen is in front. The legal pages set their own metadata.

## Content in the server's HTML

`/e/<id>`, `/p/<id>` and `/f/<id>` have a route `loader` (like `/lists`, `/by` and `/v`): one `quick()` query, handed to the screen as `initial` until the live query answers. So the title, times, address, description and JSON-LD stand in the HTML for crawlers that run no script (Bing's, ChatGPT's, Claude's), and a person sees the page before the script has loaded. A slow backend (over 1.5 s) or an unknown id: the skeleton, as before. Opened inside the running app, web or native, the loader is not asked.

- The HTML goes to every age: `forHtml` (`src/utils/structured-data.ts`) leaves out a brand's round with alcohol ([AGE.md](AGE.md) rule 13).
- The server knows no window. What depends on its size waits for `useHydrated()` or is CSS (`vh`): a different first render makes React throw the server's HTML away, and a different style is never corrected.
- `curl -s https://mitda.de/p/<id>` shows what a crawler reads.

## Hub pages

`/in/chemnitz`, its topics (`today`, `weekend`, `free`, `concerts`, `parties`, `markets`, `cinema`, `open-late`) and one page per town (`/in/mittweida`): the questions people type into a search ("Was ist los in …", "Was geht am Wochenende in …", "Veranstaltungen in …"). Mock-up: [hub-pages-2.html](../design/mockups/hub-pages-2.html). Code: `src/screens/site/hub/`.

- **One page per question, never one per phrase.** Several pages with the same list are doorway pages to Google. The other phrases stand in the page's title and description (`hub.meta`).
- **`core.ts` decides everything** (pure, tested): what is on, what stands in, which picture, whether the page is indexed. `load.ts` asks the feed's public queries once per region and 2 minutes; `index.web.tsx` draws it. No query of its own, so it needs no backend deploy. The loader's answer is the page, there is no live query; only the clock runs on in the browser.
- **The hero's picture is the data**: a poster per evening, film posters, a lit window per open Place, a quiet town's line to the next evening.
- **Never empty.** Below `FEW` events a page adds, in this order: what comes next (six weeks), what is on around a town (or of other kinds, on a page about one kind), the cinema, runs of weeks, open Places, and "Fehlt hier was?" with the way to list an event or a Place. The sentence under the headline says honestly that it is quiet and names the best way on; when we know of nothing at all it says so of us ("Bei uns steht gerade nichts."), never of the city. Without events the picture falls back from film posters to lit windows.
- **In and out of the index by itself** (`worth`): a topic needs an event of its own (today, weekend, cinema: or a film), `open-late` and a region or town three Places. Else the page works, is `noindex`, and neither the links nor the sitemap name it.
- **The backend is silent**: status 500, never "nothing is on". A search engine comes back after an error and forgets an empty page.
- **Kino**: a shelf of six films on the region's, today's and the weekend's page; `/in/<region>/cinema` has the day's programme with every time. After the last showing it is tomorrow's.
- **Parties, bars and alcohol deals are on it** with their age (owner, 2026-12-27); a brand's round with alcohol is not (`dealFits`, [AGE.md](AGE.md) rule 13).
- **What it says about mitda**: a vote made of three things from the page, what you get, and the app at the end. Once `launched` they start a real vote and lead to `/get`; before, to the waitlist.
- **Not on it yet**: the last ride home per event (it is asked per person), pages for yearly occasions, English addresses.
- **In the app** the addresses open Entdecken.

## Preview pictures

`GET <convex-site>/og?k=e|p|s&id=…` (`convex/http.ts` → `card.og` in `convex/card.tsx`, satori + resvg like the vote card): 1200×630, the brand gradient, a kicker pill (date, "Abgesagt", or town and price level), the title in Unbounded, one line (place and price, or the next event, or the address), and the logo's wordmark as an image (`convex/lib/wordmark.generated.ts`, written by `scripts/brand-assets.mjs`; never set in the font). With a picture (our storage copy, JPEG or PNG only) it sits tilted on the right; without, the card is type on the gradient. Site pages (`k=s`) take fixed copy by path, so no request can put its own words on our card. No deal on the card: it is public to every age ([AGE.md](AGE.md)). Cached an hour.

## Structured data

`src/utils/structured-data.ts` (tested): schema.org `Event` (dates, status, place with address and coordinates, organizer, price as an `Offer`) and `LocalBusiness` for places; `guideLd` (`ItemList` + `CreativeWork`: the entries in order, the author, `dateModified` = last checked) and `authorLd` (`ProfilePage` with a `Person`, the house an `Organization`) for lists and authors. `JsonLd` (`src/components/json-ld.tsx`) renders it on the web page of the event or place, in the server's HTML.

## Sitemap and robots

`src/app/+middleware.ts` answers `/robots.txt` and `/sitemap.xml` (`src/utils/sitemap.ts`, tested). The sitemap lists the site pages, the hub pages that are in the index right now (`hubPaths`), every published place and every published event from yesterday on (`seo.sitemap`), `lastmod` = last verified; and, once launched, `/lists`, every published list and every author who has one, `lastmod` = last checked.

## Shortcuts and open points

- **WebP pictures get no photo on the card** (satori draws JPEG and PNG). Convert on copy in `convex/mirror.ts` if many are WebP.
- **The backend silent or slow (4 s):** `/sitemap.xml` answers 503, never a sitemap without the events and places.
- **One sitemap file, at most 5000 events and 5000 places.** Split into a sitemap index when that gets close.
- **At launch**: register `mitda.de` in Google Search Console and Bing Webmaster Tools (DNS verification) and submit `/sitemap.xml`. Check one event in Google's Rich Results Test.
- Off-site: store listings (keywords, screenshots), local directories and backlinks from Chemnitz culture sites and partner venues. Not built here.
