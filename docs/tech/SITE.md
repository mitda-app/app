# The public site: start page, about, venues

> Decided with the owner on 2026-11-27. Product intent: [../PRODUCT.md](../PRODUCT.md). Voice and customer language: [../../.agents/product-marketing.md](../../.agents/product-marketing.md). Look: [../design/BRAND.md](../design/BRAND.md) rule 5 (brand surfaces outside the app go big).

## Who it is for

Most visitors never see the start page: vote links, share cards and event pages drop them straight into the product. The start page is for three people:

1. **Someone who saw the name** (sticker, share card, Instagram) and typed it in. Needs "what is this?" in five seconds, then the feed.
2. **A venue owner** after a visit. Needs a URL to read and one form to fill in.
3. **Partners, press, store reviewers.** Need who, why and how the money works.

## Pages

| Path | Screen | Job | The one action |
|---|---|---|---|
| `/hallo` | `Start` (`src/screens/site/index.tsx`) | What mitda is, proven by tonight's real events | "Was geht heute?" → the feed (`/`) |
| `/ueber` | `About` (`about.tsx`) | Why, mission, who (Felix and Leon), how we earn money, what we never do | "Was geht heute?" → the feed |
| `/fuer-laeden` | `Venues` (`venues.tsx`) | The pitch to venues, in "Sie", facts only | "Laden eintragen" → `/manage/join` |
| `/get`, `/legal/*` | existing | Linked from every footer | |

Shared blocks: `src/screens/site/shell.tsx` (`SitePage`, `Band`, `SiteNav`, `SiteLink`, `Pitch`, `P`, `Steps`, `Answers`, `Cta`, `Closing`). Copy: `src/i18n/site.ts` (DE and EN). The pages are ordinary routes of the one Expo app, so they also open in the native apps as pushed pages.

## What `mitda.de/` shows

**The start page to a browser that has never been in the feed, the feed to everyone else** (owner, 2026-11-27).

- `src/app/+middleware.ts` runs on the server for `GET /`. Without the cookie `mitda_seen=1` it answers `302 → /hallo` (never cached, `Vary: Cookie`). Rule and cookie name: `src/utils/start.ts` (tested in `start.test.ts`).
- Only the bare `/` is redirected. `/?…`, `/e/…`, `/v/…` and every other path go where they point: a link into the product is never interrupted.
- The cookie is set when the feed is on screen (`src/app/(tabs)/(feed)/index.tsx`, by pathname, because the tabs also mount underneath a deep link). It holds no identifier and lives for a year. So one tap on "Was geht heute?" makes `/` the feed from then on.
- Crawlers carry no cookie: they are sent to `/hallo`, which is the page search engines should index. `/hallo` itself never redirects, so a returning visitor can still open it (footer links, the wordmark on the site pages).
- Moving inside the web app (`router.push('/')`) never hits the server, so nobody is thrown back to the start page mid-session.

## The start page, top to bottom

Rebuilt 2026-11-28 (owner: "as premium, branded and alive as possible"; mobile first, desktop polished too). Every piece that shows content shows **real events** from the one query; nothing is invented.

1. **Hero** (poster by the clock, see below): an objection carousel. Each objection ("Hier ist nix los?", "Ohne Geld geht nix?", …) is answered by "Doch." and proven by a real event card: something tonight, something free, something you can go to alone, something late (`hero-proofs.ts`, tested). It advances every 4.5 s through a filling selector and pauses on focus, press, off screen and a hidden tab. One paragraph, the blue button, "App holen", the fine print. Two columns from 720 px.
2. **Board** (ink): tonight as a split-flap departures board (`board.tsx`, rows in `board-rows.ts`, tested). It shows tonight when there is something, otherwise "Diese Woche." with the day in each row. Five rows a page, paging every 6 s, a live Chemnitz clock (mounted only, never in the server's HTML). Rows link to `/e/[id]`. Below it: "Kein Beispiel. Das läuft wirklich." It also carries the count line.
3. **Picks** ("Worauf hast du Lust?"): category stickers you can tap or throw (Gesture Handler, `spring.expressive`) to filter a `Rail` of `PickCard`s (`picks.tsx`, `picks-filter.ts`, tested). It has the page's "Alles ansehen" link.
4. **So geht's**: one phone stays pinned while the three steps scroll by, and its screen changes with the step in front (`phone.tsx`; screens in `screens.tsx`, which are drawings with `aria-hidden` and are built from tonight's events). On a phone the steps stack under it like cards; from 900 px they stand on the left. On native the plain step tiles are shown.
5. **Ja, aber …**: four objections, with the answers dropping in as display type. This is the FAQ.
6. **Venue band** (ink): "Ihr Dienstag ist leer." beside the empty-Tuesday chart (`week.tsx`), with a link to `/fuer-laeden`.
7. **Chemnitz ist nicht tot.** (soft): two sentences of why, and a link to `/ueber`. It sits between the two dark bands so the ink band never runs into the closing poster at night.
8. **Closing poster**: the hand leans toward the pointer and waves back, "Bist du mitda?", the same button.

`/ueber` and `/fuer-laeden` use the same blocks. `/ueber` has a poster hero and the "nevers" on ink. `/fuer-laeden` has an ink hero with the empty Tuesday, and a `PhoneStory` of venue screens (`venue-screens.tsx`), each tagged "Beispiel".

**Photos**: a card shows the event's real photo, or its category art when the owner turned photos off (`noImage`). The site never brings photos of its own.

### Poster by the clock

The poster bands follow the time in Chemnitz:

- `day` from 06:00, `dusk` from 17:00, `night` from 21:00 (`sitePhase`, `sitePoster` in the theme).
- An inline script in the server's HTML sets `<html data-phase>` before the first paint, so nothing flashes. The colours are CSS variables (`onPoster` for text, via `OnSoft = 'poster'`).
- `?phase=day|dusk|night` pins a phase, for screenshots: `node scripts/site-shot.mjs "hallo?phase=night" out.png [--w 1440] [--y 1200]`.

Two brand-filled controls on the page (the hero button and the closing button), as FOUNDATIONS allows.

### Proof without numbers we don't have

There are no testimonials and no user counts before launch, and PRODUCT §4 forbids dead-room numbers. The proof is the feed: one query (`feed.list`, range `week`) feeds the hero, board, picks, phone screens and the count line. The line counts **events listed**, not people, and only shows when it is worth showing: the week from 10 events ("Diese Woche: 19 Sachen."), today as well from 5 ("Heute: 23 Sachen. Diese Woche: 143."). Below that it stays away; its line is kept so nothing jumps when it arrives.

## Rules for the copy

- Guests are "du", venues are "Sie". Words to use and to avoid: product-marketing.md.
- **Every claim is something the app does today, the partner terms say (`/legal/partners`), or PRODUCT has decided.** The venue page's answers on cost, pausing and ending come from the partner terms; the staff and numbers answers from [MANAGE.md](MANAGE.md#redemption-claim-then-activate-in-front-of-staff). Change the product or the terms, change the line.
- No alcohol in the start page's copy: it is public to every age ([AGE.md](AGE.md), product-marketing "Age & alcohol in marketing"). The venue page may name a round as an example of a deal.
- "Doch." is the motif for now (owner, 2026-11-27). An objection is phrased so that "Doch." or a plain "Nein." answers it.

## Layout and tokens

- Bands are full width with one centred column (`WideBreakpoint` wide). Rows wrap by `flex-basis` (`site.column`, `site.wide`), never by window width, so the server renders the same layout as the browser and nothing reflows on hydration.
- Type grows with the window through CSS `clamp()` (`siteType.shout`, `pitch`, `lead` in the theme); native gets fixed sizes.
- Flamingo and ink bands are posters with fixed colours; the other bands use the semantic colours and follow light and dark through CSS.
- Nav and footer links are real anchors (`SiteLink`), so crawlers reach `/ueber`, `/fuer-laeden`, `/get` and the legal pages.
- Each route exports `generateMetadata` (title, description, Open Graph).

## Motion

CSS in `src/screens/site/motion.tsx` plus one `<Css>` stylesheet per block, server-rendered, web only. Moves: the hero carousel, the board flipping in as it scrolls into view, throwable stickers, the pinned phone, answers dropping in, the waving hand, scroll-linked reveals. Rules and reduce motion: [MOTION.md "The public site"](../design/MOTION.md#the-public-site).

## Counting

Three anonymous funnel steps ([CONVERSION.md](CONVERSION.md#funnel)): `start` (the start page shown), `startGo` (its button, hero or closing), `venueJoin` ("Laden eintragen" on the venue page). `start → startGo` is the page doing its job.

## Shortcuts and open points

- **No photo of the founders yet**: two blobs stand in on `/ueber`. Swap in a photo when there is one. The "Wer wir sind" text is a draft from PRODUCT and the imprint; the owners should read it once.
- **No link-preview image** for the three pages (`twitter: summary`). Add a 1200×630 brand card when one exists.
- **No sitemap or robots.txt.** Add both when the domain is live (they need the public origin).
- **The rail and the count load in the browser**, after the page is shown. A route `loader` could put them into the server's HTML if search engines should see tonight's events.
- **The venue page says "Sie", the join form behind it says "du".** Decide on one before the first venues read both.
- **The cookie is a preference, not a login.** The privacy text lists it; have the lawyer confirm it counts as necessary ([LEGAL.md](LEGAL.md)).
- **The board's "läuft" state never shows**: `feed.list` does not return events that have already started, nor their `endsAt`. That needs a backend decision.
- **Two alcohol rules**: the hero drops an event with any alcohol category, while picks drops only events whose categories are all alcohol. Align them.
- **The picks band lifts itself over the band above** with a `:has()` selector (so a thrown sticker stays on top). A `zIndex` on `Band` would be cleaner.
- **The board, picks and phone screens load in the browser.** The hero and board keep their room meanwhile.
- City and time zone are hardcoded (`chemnitz`, `Europe/Berlin`), like the feed's.
- Later: an Erstiwoche campaign page before the semester starts; a public archive of the Wochenend-Drop.
