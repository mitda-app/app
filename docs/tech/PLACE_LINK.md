# The Place's link page

Product context: [../PRODUCT.md §13](../PRODUCT.md#13-growth) ("Venues promote their own deals"). A Place puts one link in its Instagram bio, on a flyer or a beer mat: `mitda.de/@weltecho`. Behind it is a page with the Place's brand in front, what is on, its deal, its own links and the way there. Mock-ups: [../design/mockups/place-link.html](../design/mockups/place-link.html), direction A "Linkliste" (owner, 2026-12-14). Since 1.50.

## Owner decisions (2026-12-14)

- **The address is `mitda.de/@name`.** The @ keeps a Place's name apart from every page of ours.
- **Only this Place.** No other Place, no ad and no "Was geht sonst?" on the page.
- **The Place's own colour.** The form offers our six as swatches, with the Place's category's picked (stored as no colour, so it follows the category). "Eigene Farbe wählen" opens the browser's picker (web) and a hex field (owner, 2026-12-15). Any hex value is taken. The page's ground is that colour let down with white (`softTone`, 78 %), so ink text reads on it whatever was picked; no colour is refused. Without one: the category's soft colour, as on the Place's page in the app.
- **The Linkliste**: the familiar link page, not the programme-first or question-first directions.

## Owner decisions (2026-12-15, round 2)

Mock-ups: [../design/mockups/place-link-2.html](../design/mockups/place-link-2.html).

- **A real foot.** The one-line signature did not convert. The foot says why this is a mitda page, what mitda is, what the visitor gets and why to follow, on ink, with the same Folgen as on top.
- **Every Place sets links, from its first day.** They are live at once. We look afterwards: each new link, sentence or logo puts the page into the inbox's `look` lane, where one tap takes a single thing off. Taking something off does not lower the Place's level.
- **More to make it theirs:** a logo, a sentence under the name, as many links as it needs with its own words and order, and the choice of what stands on top.
- **The editor shows the page while they type**, says in one line per block why it is worth doing, and puts the numbers first.

## The page

`src/app/[handle].tsx` → `PlaceLink` (`src/screens/place-link/index.tsx`). Web only: in the app the address redirects to the Place's own page (`/p/<id>`). `PlaceLinkBody` is the page's content; the editor's preview renders the same component. Top to bottom:

1. The block in the Place's colour: its logo in a circle (without one: its picture, else brand art), the name, its sentence, **its profiles as their platforms' logos** (owner, 2026-12-15: every `social` link, in the block's ink, as our own profiles are shown; `SocialLogo`), "Heute was los" and whether it is open, **Folgen** (the sign-in ask is the app's own, `FollowButton`).
2. **The top slot**, as an ink card: what the Place chose (`lead`): the next event (default), its deal, or its first link. If there is none of that right now, the next event stands there. A link page's top slot takes the most taps.
3. The rest of the programme (`PlaceEvents`, shared with the place page). Nothing on: a card "Gerade steht nichts an." that holds Folgen.
4. The deal (`DealBox`, with its claim), unless it is on top.
5. The links: the Place's own in its order (without its profiles, which stand under the name), then what its profile already holds (booking link unless a link of that kind is there, website, phone).
6. Address and hours (`WhereSection`), the way home.
7. **The foot** (`Foot`): the wordmark, "%{name} ist mitda. Du auch?", one line on what mitda is, three gains (the vote, group deals with this Place's own first tier when it has a deal, the last ride home), Folgen, the trust line, "Was ist mitda?" → `/hello`. Ink in light and dark. Nothing about another Place.

The app banner is off here (`QUIET` in `app-banner.tsx`) and there is no bar: it is the Place's page.

`[handle].tsx` is the one dynamic route at the root, so any unknown one-segment address lands in it; without an @ it renders the 404 as before.

## Data

On `places`: `handle` (lower case, 3–30 of `a-z 0-9 . _ -`, unique, index `by_handle`; a few names of ours are reserved), `pageColor` (`#RRGGBB`), `pageLinks` (a list of `{ id, kind, label?, url }`, at most 12; kinds: menu, booking, tickets, shop, social, custom; only `custom` carries the Place's own words, 2–40 characters; a `social` link is a profile on any platform), `pageLine` (one sentence, 80 at most), `pageLead` (`deal` or `link`; unset = event), `pageLogoId` (an upload), `pageUnseen` and `pageNew` (what waits for our look; index `by_page_unseen`). Rules and the colour maths: `convex/lib/placePage.ts` (tested).

`convex/placePage.ts`:

| Function | Who | What |
|---|---|---|
| `get` | public | the Place as `places.get` gives it (`placeView`), plus handle, colour, sentence, logo, lead and links; null for an unknown handle. A Place that is not live: null too, except for its team and admins, who get it with `preview: true` |
| `forPlace` | managers | the settings, a free handle suggested from the name, the Place as the page shows it (for the preview), the hits of 30 days |
| `handleState` | managers | while typing: `free`, `taken` or `bad` |
| `save` | managers | everything; what is not sent stays. `bad handle`, `handle taken`, `bad color`, `bad line`, `bad links`, `bad url`, `bad label`, `bad lead` |
| `seen`, `take` | admins | our look: clear the card; take one link, the sentence or the logo off with a reason |
| `count` | internal | one hit, via `POST /hit` |

## Our look at a page

A venue's save with a new or changed link, a new sentence or a new logo sets `pageUnseen` and names what is new in `pageNew` (`pageChanges`: moving or removing is nothing to look at; an admin's own save neither). `inbox.list` lists these pages as kind `page` in the `look` lane, only for a client that asks with `pages: true` (older admin builds have no card for the kind). The card (`PageLook` in `admin/inbox/cards.tsx`) shows logo, sentence and links with "neu" on what is new; a row's bin asks for our words and calls `take`, which removes that one thing and posts the words into the venue's conversation. "Gesehen" clears the card. A page shows up here before its Place is live, too. Nothing in this lane demotes the venue.

## Platform logos

`convex/lib/socials.ts` (tested) tells the platform from a link's address: Instagram, TikTok, Facebook, YouTube, WhatsApp, Spotify, SoundCloud, X, Threads, Telegram, LinkedIn, Twitch, Bandcamp, Mixcloud, Apple Music, Pinterest, Snapchat, Bluesky, Discord. An address on none of them shows the plain link icon. The outlines are from Simple Icons (CC0), `scripts/<slug>.svg`, rendered by the loop in `scripts/brand-assets.mjs`; one colour only, the surface's own. `SocialMark` is the logo alone and also marks a post's card (`LinkCard`). A new platform: a row in `PLATFORMS`, the outline, the slug in that loop and in `LOGOS`.

## Counting

`pageHits`: per Place, day (UTC) and kind: `view`, `event`, `deal`, `follow` (a tap on the button), `followed` (a follow that really landed while the page was open), `route`, `website`, `booking`, `phone`, `about`, and `l:<id>` for each of the Place's links, so a link keeps its taps when it moves or is renamed. No user, no device, no IP. The page posts to `/hit` (`convex/http.ts`), which drops bots and limits per IP; one visitor counts once per Place, kind and day. Only with counting on (`countingOn`); a preview counts nothing.

## Mein Place

"Dein Link" on the Place tab → `/manage/<org>/link/<id>` (`src/screens/manage/link-page.tsx`), a `FormScreen` whose `aside` is the page itself, built from what the form holds, so it changes while they type (beside the form from `WideBreakpoint`, a foldable block on a phone). Top to bottom: what it brought in 30 days (opened, tapped, new followers); the name in the link with "Frei" or why not as they type, view and copy; logo, sentence and colour; what stands on top; the links, each with its taps, opened in a sheet (`LinkSheet`: kind, words for a `custom` one, address, up, down, remove) ; the next steps (link in the bio, the printed sign, the first event); the QR code. Every block has one line on why. One Save for the whole form.

It is also the last step of "Dein Start" on Heute (`Journey` in `home.tsx`), ticked once a Place has its name in the link.

**Before the Place is live** (owner, 2026-12-15): the page is made the same way and goes public with the Place, with nothing more to do. Until then only the signed-in team (any role) and admins can open it, under a card "Vorschau"; everyone else gets the 404. A preview counts no hits. In the app a preview shows the link page itself, since the Place has no public page to redirect to yet.

## Opening in the app

`/@*` is in the universal-link paths (`scripts/well-known.mjs`) and Android's intent filter (`app.json`, so from the next native build). Instagram's own browser hands neither to the system; there the web page is what people see.

## Shortcuts and open points

- A link's kind is picked from chips with words, not the mock-up's picture tiles; its place in the order is changed with "Weiter nach oben / unten" in its sheet, not by dragging.
- "Ein Link" on top is always the first link of the list.
- The logo is shown as uploaded, cut to a circle; there is no framing as for the Place's picture.
- The numbers do not say where a visit came from (the mock-up's "214 kamen von dort"), and there is no story picture for the link.
- A handle is first come, first served, also for a Place that is not live. An admin has no screen to change or take one back yet; it can be done in the database.
- Renaming the handle breaks the old link at once (no redirect from old handles).
- The page follows the browser's light or dark scheme; it does not turn dark by the clock as the mock-up's night variant does.
- A wide screen gets the same column, not round 1's two columns with a QR code.
- An unknown address without @ now answers 200 with the 404 page (it matches this route) instead of the server's own not-found.
- A phone in the app picks its own colour by hex value only; the browser has a picker.
