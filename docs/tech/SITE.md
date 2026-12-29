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
| `/hello` | `Start` (`src/screens/site/index.tsx`) | What mitda is, proven by tonight's real events | "Was geht heute?" → the feed (`/`); before launch the waitlist |
| `/about` | `About` (`about.tsx`) | Why, mission, who (Felix and Leon), how we earn money, what we never do | "Was geht heute?" → the feed; before launch the waitlist |
| `/for-places` | `Places` (`story/places.web.tsx`) | The pitch to venues, in "Sie", facts only | "Wie heißt Ihr Place?" → `/for-places/start` (`venue-search.tsx`, `venue-start.tsx`, no account; see "The lead flow" below) |
| `/partners` | `Partners` (`story/partners.web.tsx`) | The door for everyone who is not a guest: Place, event or brand, and who pays what | One of the three pages |
| `/for-organizers` | `Organizers` (`story/organizers.web.tsx`) | People who run events, with or without a Place of their own | Five questions → `requests.organizer` |
| `/for-brands` | `Brands` (`story/brands.web.tsx`) | What a brand gains by buying groups a round ([CAMPAIGNS.md](CAMPAIGNS.md)) | Six questions → `enquiries.brand` |
| `/help`, `/help/<slug>` | `HelpHome`, `HelpPage` (`help/index.tsx`) | The help centre for guests and Places ("Help" below) | Search, or a topic; at the end one mail address |
| `/press` | `Press` (`press.web.tsx`, app: `press.tsx`) | What an editor needs ("Press" below) | Copy a text, download a logo |
| `/changelog` | `Changelog` (`changelog/index.tsx`) | What changed, version by version ("Changelog" below) | Narrow it to guests or Places |
| `/get` | `Get` (`get.tsx`) | The one link to hand out for the app: a phone goes on to its store | After launch QR code (desktop) and the stores, plus "Im Browser weiter" (to `/`, only after launch); before launch the app in a phone and the waitlist |
| `/lists`, `/lists/<slug>`, `/by/<slug>` | `guides.tsx` | Curated lists and their authors ([GUIDES.md](GUIDES.md#web-sitemd-seomd)) | "Abstimmung starten" with the list's entries; before launch the waitlist |
| `/in/<where>`, `/in/<where>/<topic>` | `hub/index.web.tsx` | What is on in a region or town, for whoever searches ([SEO.md](SEO.md#hub-pages)) | "Abstimmung starten" with three entries, "App holen"; before launch the waitlist |
| `/legal/*` | `src/screens/legal` | Linked from every footer. On the web they render inside `SitePage` | |
| any unknown path | `Lost` (`lost.tsx`, `src/app/+not-found.tsx`) | **Error pages**: the 404 (one-way sign, "Hier geht's nicht weiter.") and, from the root `ErrorBoundary` in `_layout.tsx`, the crash page (traffic cone, retry). Need no backend; native gets a plain `ScreenMessage` | "Zur Startseite" / "Noch mal versuchen" |
| `/hello/creator` | `Creator` (`creator.tsx`) | The video guide for creators and local pages we pay to post about mitda: process, ideas, rules (ad label, music, consent, alcohol). Linked from nowhere, not in the sitemap, `noindex`, like `/hello/testflight` | "Noch Fragen?" → mail |
| `/waitlist` | `src/app/waitlist.tsx` | The waitlist mail's confirm and leave link | |

### In the app

The same routes open in the native apps as pushed pages (`process.env.EXPO_OS !== 'web'`). There the visitor is already in the app, so the pages drop what only a browser needs; the web is unchanged:

- **The app's bar is the navigation**: no `SiteNav`, and the footer keeps only the fine print and the legal links. The first band's colour (`SitePage` `top`, poster unless said otherwise; ink on `/for-places`, which also turns the status bar light) runs up under the transparent bar and into the pull-down. The content fills at least the screen, so the short `/waitlist` page's poster (`Band` `grow`) reaches the footer.
- **Posters follow light and dark**: the day poster in light, the night poster in dark (`onPoster`), with the wordmark and the hand to match.
- **The app counts as launched**: the start page and `/about` offer "Was geht heute?" (to the feed) instead of the waitlist, without the "Bald als App" pill, the phone picture, the sticky pill and "Wann kommt die App?". `/get` sends the app straight to the feed.
- The TestFlight intro hides the bar while it is up and keeps clear of the status bar and the home indicator. Display type tracks less tightly (native letter spacing narrows the word space too), the main button takes the whole column, cards use the app's `radius.xxl`.

Shared blocks: `src/screens/site/shell.tsx` (`SitePage`, `Band`, `SiteNav`, `SiteHero`, `SiteLink`, `Pitch`, `P`, `Steps`, `Faq`, `Cta`, `Closing`). `SiteImg` (`src/screens/site/img.tsx`) draws a site picture as a plain `<img>` with size and alt on the web (via `expo-asset`, so it is in the server's HTML) and `expo-image` on native. Copy: `src/i18n/site.ts` (DE and EN). "Place eintragen" is the one term for joining as a venue, everywhere. The pages are ordinary routes of the one Expo app, so they also open in the native apps as pushed pages.

## Before launch

Decided with the owner on 2026-11-28: **until the app is in a store, the site never links into the app (not even the web app) and never shows live data.** One switch, `launched` in `src/utils/app-links.ts`: true as soon as `EXPO_PUBLIC_IOS_STORE_URL` or `EXPO_PUBLIC_ANDROID_STORE_URL` is set. The site then becomes the version described below by itself; nothing else to change. (`EXPO_PUBLIC_*` is inlined at build time, so set the variable and rebuild.)

**Exception** (owner, 2026-12-27): the hub pages (`/in/…`) show live data and link to `/e`, `/p` and `/f` from day one, so search engines know them by the launch.

Before launch:

- **Start page** (reworked 2026-11-28, owner: "premium and converting"; goal: waitlist sign-ups and venue sign-ups): no `feed.list` query. The hero (below, "The hero") holds the **waitlist** under its one sentence, with one line under the field; no eyebrow pill, no ticks. The app's screenshot in a phone (`Shot`, `assets/images/site-hero-feed.jpg`, 1179 × 2556, a real iOS screenshot) is on `/get` only. Under the hero, **"Alles für euren Abend."** (`features.tsx`; it had the hero's line until the hero took it, 2026-12-15): the app's welcome card as a poster card, the floating blob crew (`BlobCrew`: the welcome card's three, `smiling`, `cheering`, `calm`) and six feature tiles. The card is `TileCard`, shared with `/about` and `/for-places`. Then "So geht's" (in the app only, as step tiles; the web tells the story below), **"Ja, aber …" as an accordion** (`Faq` in `shell.tsx`, with "Wann kommt die App?" and a venue question that links to `/for-places`), the venue band with a **"Laden eintragen"** button, and the closing poster with the waitlist. A **sticky pill** (`join-bar.tsx`) shows once the hero's form is scrolled away and hides again when the closing form is in view; it jumps to the closing form and focuses it. The waitlist is one pill (field + button), with three ticks under it instead of fine print.
- **`/about`**: the closing poster carries the waitlist instead of "Ja, zeig mal." → `/`.
- **Footer**: no `/get` link. (`SiteFooter`, reworked 2026-12-22, owner: professional, no illustration, "maybe a little secret and our wordmark": the wordmark, two short columns, the legal line with our profiles; a hairline across the page marks where it starts. The secret: pressing the wordmark waves back and the line under it answers.) Under "Gemacht in Chemnitz." a pill (owner, 2026-12-26) names the other language: one press brings the same page back in it (`FooterLanguage`).
- **Language** (`src/screens/account/language.tsx`): a new browser or phone set to English, which would get mitda in English, is asked once, "English or Deutsch?" (`FirstLanguage` in the root layout opens `/language?first=1`; `mitda.languageAsked` remembers it). It waits for the splash. Not asked: any other device language (it gets German; owner, 2026-12-26), somebody signed in, somebody who has picked a language, crawlers and automated browsers (`navigator.webdriver`, so our screenshot scripts too; open `/language?first=1` to see it). The same sheet is Konto's language setting. Over a page from a link it does not count as going anywhere (`coldAt`).
- **`/for-places` keeps its action before launch**, now the search for the own Place (owner: getting venues on board before launch is how the feed fills up).
- `mitda.de/` keeps its cookie rule (owner): only a browser that reached the feed some other way gets the feed there.

### Waitlist

`src/screens/site/waitlist.tsx` → `convex/waitlist.ts` (table `waitlist`). Double opt-in:

1. `waitlist.join` checks the address (`isEmail`, not disposable). It rate-limits 5 an hour per caller and 2 confirmation mails a day per address. It mails a link to `/waitlist?t=<token>` through Resend, or sends nothing without `RESEND_API_KEY`. The answer is always `sent`, so nobody can test whether an address is already on the list.
2. `/waitlist` (`src/app/waitlist.tsx`, noindex) calls `waitlist.confirm`, which sets `confirmedAt`. `&stop=1`, or "Adresse löschen" on that page, deletes the row.
3. A row without `confirmedAt` is deleted 48 hours after it was created (`waitlist.expire`).

**The launch mail** (1.126.0): Mehr → Mails shows how many confirmed addresses wait. Once the build knows **both** store links (the mail promises both stores, and its button leads to `/get`), an admin releases it there, once (`waitlist.launch`, a row in `waitlistLaunch`). From then on the hourly job `waitlist.launchDue` sends it, who confirmed first comes first, a second apart, until 40 mails of any kind went out that day (the share for mails nobody waits for, less `LAUNCH_SPARED`; [MAIL.md](MAIL.md#the-daily-limit)). A list of 400 takes ten days or more on the free plan: with a bigger one raise `MAIL_DAY`. The address leaves the list in the same step as its mail enters the outbox, so nobody gets it twice, and there is no leave link in it. One that fails is sent again from Mails. Like every mail its log row, with the address, stays up to 30 days. Who confirms after the release still gets it. It goes in the language of the page they signed up on (`waitlist.lang`; rows from before 1.126.0 have none: German).

The privacy text (§11 E-Mails) says that consent is the legal basis: one mail at launch, then the address is deleted. Have the lawyer check the waitlist paragraph and the missing age check (DSGVO Art. 8: consent only from 16).

## What `mitda.de/` shows

**The start page to a browser that has never been in the feed, the feed to everyone else** (owner, 2026-11-27).

- `src/app/+middleware.ts` runs on the server for `GET /`. Without the cookie `mitda_seen=1` it answers `302 → /hello` (never cached, `Vary: Cookie`). Rule and cookie name: `src/utils/start.ts` (tested in `start.test.ts`).
- Only the bare `/` is redirected. `/?…`, `/e/…`, `/v/…` and every other path go where they point: a link into the product is never interrupted.
- The cookie is set when the feed is on screen (`src/app/(tabs)/(feed)/index.tsx`, by pathname, because the tabs also mount underneath a deep link). It holds no identifier and lives for a year. So one tap on "Was geht heute?" makes `/` the feed from then on.
- Crawlers carry no cookie: they are sent to `/hello`, which is the page search engines should index. `/hello` itself never redirects, so a returning visitor can still open it (footer links, the wordmark on the site pages).
- Moving inside the web app (`router.push('/')`) never hits the server, so nobody is thrown back to the start page mid-session.

## The start page, top to bottom

Rebuilt 2026-11-28 (owner: "as premium, branded and alive as possible"; mobile first, desktop polished too). Every piece that shows content shows **real events** from the one query; nothing is invented.

1. **Hero** (canvas): the headline with its faces, one sentence, the blue button with "App holen" and the fine print, and the app in three phones on the fold ("The hero").
2. **Board** (ink): tonight as a split-flap departures board (`board.tsx`, rows in `board-rows.ts`, tested). It shows tonight when there is something, otherwise "Diese Woche." with the day in each row. Five rows a page, paging every 6 s, a live Chemnitz clock (mounted only, never in the server's HTML). Rows link to `/e/[id]`. Below it: "Kein Beispiel. Das läuft wirklich." It also carries the count line.
   Under it, once launched and when there are lists: **"Frag die, die jeden Abend da sind."** (`ListsBand` in `guides.tsx`), up to three list cards with the author's face, and "Alle Listen".
3. **Picks** ("Worauf hast du Lust?"): category stickers you can tap or throw (Gesture Handler, `spring.expressive`) to filter a `Rail` of `PickCard`s (`picks.tsx`, `picks-filter.ts`, tested). It has the page's "Alles ansehen" link.
4. **The story** (web, `HelloStory` in `story/hello.web.tsx`; owner, 2026-12-22: no drawings, nothing to tap). **The board game** (`six.web.tsx`; owner, 2026-12-29: "it should rather start with one blob ... with the story, it should get more full"; mock-ups `docs/design/mockups/hello-six/`, story 3 of four). It has five chapters, a line each: you set off alone; Lena joins at a fork with three ways (music, a market, a drink, with the app's icons; question marks looked "cursed/cheap"); "Dann halt zu Max aufs Sofa.", the light goes down and all three are bored; the die shows the six, "mitda weiß, wohin.", a way lights up out of the dark and Jule comes along it to fetch them; all four at the place mitda found, on a small night map of the city: "Raus geht’s. Mit" and the wordmark, which plays once and stays (`Mark` without `onGone`). The last line is true for one person too (owner: "even people alone can use it"). Question and answer use the same word ("wohin?", "wohin."), and only mitda lights the way. The die shows what is then hopped (4, 3, 6) and stays behind at the sofa. The known game's name is never used. The friends are the four who vote below, in the outline, colours and face of the app's own bush pictures (measured, `bush` and `skin` in the shader): matte, leaning back so they are seen from the front. A glossy round version was rejected ("do not look like the real 2d bushes"). **How it is drawn:** live, one WebGL picture, no library, no picture files. `six-story.ts` is the story as a function of the scroll (places, hops, looks, light; `wide` and `phone` are two boards, `phone` below an aspect of 1), `six-shader.ts` the look, `six-scene.ts` hands both to the graphics card and says where things are in the window. **The last picture** (owner, 2026-12-30: a round table with lamps "says nothing"; he picked the place on the map): the streets are the table itself, the blocks between them stand up from it, one of them is a park. All of it is data in `six-story.ts` (`streets`, `square`, `park`, `trees`, `others`, a plan per board), and only the light of the place is bright: it sits in the big pin and fills the square the four stand on. The order (`town`): the blocks rise along the way as the friends come by, the four reach the dark square, the pin drops, gives and springs back, a wave runs out from its foot, the light comes on with it, the friends jump, the other pins pop up as it reaches them, and the line appears. The city sinks into the night towards the top of the window (`haze`), so nothing stands behind the line. **Scrolling asks, the story plays** (owner, 2026-12-30: shorter, decoupled, motion blur): `aim` turns the scroll into the chapter it asks for (0.45 of a window each), and the story goes there in its own time, softly, faster only when it is chapters behind. Every pixel is drawn out along its own way through the frame (`MOTION`), the friends half as much. The lines are a real heading of the page: never tilted, two rows, always centred at the same place above the picture (owner, 2026-12-30). The wordmark in the last one is part of the line: its letters are the font's own at 1000 units to the em, in the text's colour; only the hand is blue. The icons are the page's own too and lie on their fields. `spread` in `six-story.ts` sets how small everything looks. **At rest** one of those in sight does something small every few seconds (`fidget`: a blink, a glance, a hop, a sway, a sigh for the bored); in the last picture every other time it is the pin (`CALL`): it hops on the spot, and where the faint wave passes, the other places light up for a moment. Nothing is painted in between, and nothing at all with reduced motion. It is built after the page has settled, paints only while something moves, draws at most `PIXELS` and lowers its own resolution on a slow device. Reduced motion: five stills. No WebGL: the lines as plain text (`.six.flat`). **The vote** (`Vote`): beside its words, one card three ideas share; every vote pushes its own taller, the winner grows over the other two, round after round while in sight. The voters are the bush friends with their names. Only the cards change size, on one curve; what stands in them fades and never moves to a new place (his "looks a bit buggy"). Not a full screen, not on white. Then the film of four and **four cards** (`Reasons`), one per reason: icon, title, sentence. He asked for conventional there. No real event and no number of ours, so it is the same before and after launch. The app keeps the card of six tiles and the pinned phone (`story/hello.tsx`).
5. **Ja, aber …**: the objections left over, with the answers dropping in as display type. Money and data moved into the reasons on the web.
6. **Venue band** (ink, a sheet over the questions): "Ihr Dienstag ist leer." beside the empty-Tuesday chart (`week.tsx`), with a link to `/for-places`.
7. **The end** (`HelloEnd`): the wordmark ("The ending" below), then "Bist du mitda?" and the waitlist or the same button.

**Routes are English** (owner, 2026-12-14). Renamed that day: `/hallo` → `/hello` (with `/creator`, `/testflight`), `/listen` → `/lists`, `/von/<slug>` → `/by/<slug>`, `/warteliste` → `/waitlist`, `/revier` → `/turf`. The old paths are `redirects` of the router plugin in `app.json`: `301` with the query kept on the web, the new page in the apps. `/listen` and `/von/` stay in the app-link lists (`app.json`, `scripts/well-known.mjs`), so a link already out there still opens the app. A new route gets an English name.

**`/about` on the web** (`about.web.tsx`; owner, 2026-12-22: "focused on both, users and partners … make us stand in good light"): the Markt on top, running out into the ink the text stands on (no blur, no veil), then a city whose windows light up line by line, what each side gets, **the small print in large** (the joke is the headline: "Das Kleingedruckte." small, "Extra groß." huge, with a magnifying glass that reads along it once, comes to rest beside it and shrinks to the height of the text, `Loupe`; under it four numbered notes), how we earn money (one sentence, then who pays what in four columns, brands first), **the company** (facts, imprint; not "the two of us": he wants it professional, "founded by" stays), where the name comes from, and a door for each side. Parts for both name nobody "du" or "Sie". The app keeps the page described next (`about.tsx`).

**One idea, one place** (owner, 2026-12-22): a device used on one section is not used again on another page. The pile of reasons belongs to the three partner pages.

`/about` and `/for-places` use the same blocks (renamed from `/ueber` and `/fuer-laeden` on 2026-11-28; the old paths answer `301` in `src/app/+middleware.ts`, so printed and mailed links keep working). `/about` has the Chemnitz photo card as its hero, the why as two numbered chapters (one big statement; then three goals with an icon each and the name's meaning as a poster card), and the "nevers" as a `TileCard` ("Versprochen"). The blob crew belongs to the start page's card only (owner, 2026-11-28): the other `TileCard`s pass `art`, Kitbitz objects of their own (a stop sign on `/about`), and "Wer wir sind" shows a sofa for two until there is a photo of the founders. `/for-places` is one of the partner pages below.

**Photos**: a card shows the event's real photo, or its category art when the owner turned photos off (`noImage`). The site never brings photos of its own.

### "Was kostet das?" on /for-places

Reworked 2026-12-09 (the question is the headline, its answer the lead) and 2026-12-22 (owner: "make the table prettier & more converting": the table is gone). `venue-cost.tsx`; product: PRODUCT §12.1. **No price, discount or date anywhere** (§12.1 point 7): "0 €" is the only amount, the rest holds at any price.

- **One table** (`Table` in `plans.tsx`; the owner tried offer cards the same day and wants it conventional): Heute "0 €", Gründungspartner "Weniger" (lit, in the middle, with the one button and the tag "Nur bis zur Preisankündigung"), Wer später kommt "Mehr"; under them one row per question. It stands still and fits a window. On a phone each label stands over its row. Being a founding partner is the only column better than coming later (the decoy), and its scarcity is true and has no date.
- **Proof**: `api.recap.partners({ citySlug: DEFAULT_CITY })` returns `null` below 5 founding partners (`PROOF_MIN_PARTNERS`), else `{ count, faces }`: then the partners' pictures and "<count> Places in Chemnitz sind schon Gründungspartner." stand under the offers.
- `/partners` answers "Und wer zahlt das?" with the same table (`PayTable`): Places, Veranstalter, Marken, each with its button; under it "Gäste zahlen nie.".

### The hero

Reworked 2026-12-15 with the owner (mock-ups `docs/design/mockups/hallo-hero-6.html`, of whose four directions he took "Bühne", and `hallo-hero-7.html`, which is what is built). Before it: the dialogue of two bubbles with "Doch." on an ink base (2026-12-10, `hallo-hero-chat-4.html`; in git history up to 1.52), which he then found "just colourful". The same hero before and after launch; only the action differs (waitlist or "Was geht heute?").

- **One centred column on the canvas**, not on a poster: the nav, the headline "Rausgehen. Mit deinen Leuten." (`site.hero.title`, the line he "really" loves), one sentence of what mitda does (`site.hero.lead`), the action, and the app in three phones that stand on the fold. The hero's column is wider than a band's (`siteHero.column`), because the headline's second line needs the room. It follows light and dark like every canvas band, not the clock.
- **The faces beside "Leuten."** (`Faces`, web only): three profile pictures as overlapping circles, sized in the headline's em. Every 2.4 s the first circle leaves and comes back as the last, and the other two move up. Always the same three (green, orange, yellow), so no colour is ever there twice (owner: "never show the 2 same colors"). The row has a fixed width, so nothing the faces do inside it can move the headline or the sentence under it (the first build balanced two changing widths against each other, and the sentence jumped a pixel at every turn). The motion is a spring (`siteMotion.spring`, a CSS `linear()` curve with `pop` as the fallback): the one that leaves winds up and shrinks where it stands, the other two spring past their place and back, and the one that arrives rides in with them and pops. They wait while the hero is off screen or the tab is hidden. He rejected, on the way: motion inside the phones, stickers and speech bubbles floating around them with a drifting glow and a lean to the pointer ("way too much"), and swapping the picture inside a circle instead of the circle.
- **It arrives once, in reading order**: the headline word by word, the faces, the sentence, the action, the phones. Then only the faces move. A phone lifts under the pointer. The phones and the light under them run out into the canvas over the lower half of their room (a CSS mask, `siteHero.phones.fade`, since 1.81.1), so the fold is no hard edge above the next band; web only, native still cuts them straight.
- **The phones hold real iOS screenshots** (1179 × 2556, since 1.69.1; owner, 2026-12-18): `assets/images/site-hero-map.jpg` (the map), `site-hero-feed.jpg` (Entdecken, also the phone on `/get`) and `site-hero-event.jpg` (an event with its group deal). They are the simulator captures of the store run of 2026-12-17 (the 1.53 app), scaled from 1320 × 2868 and saved as JPEG to stay under 400 kB each; replace them with captures of the current app when a new run exists. There is no capture of the vote or the way home yet: the drawn stand-ins `site-hero-vote.png`, `site-hero-home.png` and the old web shot `site-hero-shot.png` are no longer on the page, only in mock-ups. Below `siteHero.phones.side` px of window only the middle one shows; native has the middle one too. They are decoration for a screen reader.
- **The action** stands on the canvas: the waitlist reads the poster's CSS variables, so the hero sets them to the canvas's for its action (`hero-act`). Once the mail is sent the field gives way to "Du bist mitda." (`site.wait.sentTitle`, everywhere the waitlist stands) and one line about the link to confirm.
- **For a screen reader** the headline is one heading ("Rausgehen. Mit deinen Leuten."); the faces and the phones are hidden.
- **Not built yet**: the mock-up's closing poster (the question "Bist du mitda?" with "Bin mitda" as the answer before the field). It changes what the sticky "Sag mir Bescheid" pill jumps to, so it waits for the owner's yes.
### Poster by the clock

The poster bands follow the time in Chemnitz:

- `day` from 06:00, `dusk` from 17:00, `night` from 21:00 (`sitePhase`, `sitePoster` in the theme).
- An inline script in the server's HTML sets `<html data-phase>` before the first paint, so nothing flashes. The colours are CSS variables (`onPoster` for text, via `OnSoft = 'poster'`).
- `?phase=day|dusk|night` pins a phase, for screenshots: `node scripts/site-shot.mjs "hello?phase=night" out.png [--w 1440] [--y 1200]`.

Two brand-filled controls on the page (the hero button and the closing button), as FOUNDATIONS allows.

### Proof without numbers we don't have

There are no testimonials and no user counts before launch, and PRODUCT §4 forbids dead-room numbers. The proof is the feed: one query (`feed.list`, range `week`) feeds the board, picks and the count line. The line counts **events listed**, not people, and only shows when it is worth showing: the week from 10 events ("Diese Woche: 19 Sachen."), today as well from 5 ("Heute: 23 Sachen. Diese Woche: 143."). Below that it stays away; its line is kept so nothing jumps when it arrives.

## Rules for the copy

- Guests are "du", venues are "Sie". Words to use and to avoid: product-marketing.md.
- **Every claim is something the app does today, the partner terms say (`/legal/partners`), or PRODUCT has decided.** The venue page's answers on cost, pausing and ending come from the partner terms; the staff and numbers answers from [MANAGE.md](MANAGE.md#redemption-claim-then-activate-in-front-of-staff). Change the product or the terms, change the line.
- No alcohol in the start page's copy: it is public to every age ([AGE.md](AGE.md), product-marketing "Age & alcohol in marketing"). The venue page may name a round as an example of a deal.
- "Doch." is the motif for now (owner, 2026-11-27). An objection is phrased so that "Doch." or a plain "Nein." answers it.

## Layout and tokens

- Bands are full width with one centred column (`WideBreakpoint` wide). Rows wrap by `flex-basis` (`site.column`, `site.wide`), never by window width, so the server renders the same layout as the browser and nothing reflows on hydration.
- Type grows with the window through CSS `clamp()` (`siteType.shout`, `pitch`, `lead` in the theme); native gets fixed sizes.
- Flamingo and ink bands are posters with fixed colours; the other bands use the semantic colours and follow light and dark through CSS.
- The web footer also links our Instagram and TikTok as their logos, in the footer's own colour (`SocialLinks`; `SOCIALS` in `convex/lib/profiles.ts` is the one place the addresses are typed; the foot of Konto, the mails' footer and the Organization's `sameAs` read the same list). The logo pictures come from `scripts/instagram.svg` and `scripts/tiktok.svg` through `scripts/brand-assets.mjs`.
- Nav and footer links are real anchors (`SiteLink`), so crawlers reach `/about`, `/for-places`, `/get` and the legal pages.
- Each route exports `generateMetadata` through `pageMeta` (title, description, canonical, Open Graph with a branded picture; [SEO.md](SEO.md)).

## Motion

CSS in `src/screens/site/motion.tsx` plus one `<Css>` stylesheet per block, server-rendered, web only. Moves: the hero's words and its three faces, the board flipping in as it scrolls into view, throwable stickers, the story that follows the scroll, answers dropping in, the waving hand, scroll-linked reveals, the curtain (splash and page swap) on the brand's pages (`SitePage curtain`). Rules and reduce motion: [MOTION.md "The public site"](../design/MOTION.md#the-public-site).

## Counting

Anonymous funnel steps ([CONVERSION.md](CONVERSION.md#funnel)): `start` (the start page shown), `startGo` (its button, hero or closing), and one for what each partner page brought in: `venueJoin` (a Place's request, from `/for-places/start` or `/claim/<code>`), `organizerJoin` (`/for-organizers`), `brandJoin` (`/for-brands`). Read them per day with `npx convex run funnel:report`. `start → startGo` is the page doing its job.

## Shortcuts and open points

- **No photo of the founders yet**: two blobs stand in on `/about`. Swap in a photo when there is one. The "Wer wir sind" text is a draft from PRODUCT and the imprint; the owners should read it once.
- Link previews, preview pictures, sitemap and robots.txt: [SEO.md](SEO.md).
- **The rail and the count load in the browser**, after the page is shown. A route `loader` could put them into the server's HTML if search engines should see tonight's events.
- **The venue page says "Sie", the join form behind it says "du".** Decided 2026-12-07: Sie until the account exists ([BRAND.md](../design/BRAND.md#address)). The lead flow behind `/for-places` says Sie; the join form in the app is behind a sign-in and says du.
- **The cookie is a preference, not a login.** The privacy text lists it; have the lawyer confirm it counts as necessary ([LEGAL.md](LEGAL.md)).
- **The picks band lifts itself over the band above** with a `:has()` selector (so a thrown sticker stays on top). A `zIndex` on `Band` would be cleaner.
- **The board and the picks load in the browser.** The board keeps its room meanwhile.
- **"Was es kostet" needs `recap.partners` on the backend**: a deployment that lacks it makes the query throw, and the page shows the crash page. The backend goes out first (docs/tech/RELEASE.md), so this only bites a dev server against an older backend.
- **The partner count arrives after the page**: it rises in, but the strip grows by its line and pictures when it does.
- City and time zone are hardcoded (`chemnitz`, `Europe/Berlin`), like the feed's.
- Later: an Erstiwoche campaign page before the semester starts; a public archive of the Wochenend-Drop.

## The partner pages

`/partners`, `/for-places`, `/for-organizers` and `/for-brands` (owner, 2026-12-21 and 22; four rounds of mock-ups, the last is `docs/design/mockups/partner-pages-4.html`; `/for-places` followed in the same language without one). Code: `src/screens/site/story/`. The nav's "Für Partner" replaces "Für Places" and is marked on all four pages; the foot links each of them. `/about` names both who pay (brands now, Places later).

- **One thought per screen**, in one order: line, sentence, picture. What the visitor says runs through the page: what a brand gives away, an organizer's event on the stage and in every slide, a Place's empty evening and its name.
- **`/for-brands` asks what is given away** (drink, food, goodie), never for a colour. The choice changes the noun, the verb, the objects and the page's colour (theme `siteStory.kinds`). Until someone picks it is food (owner, 2026-12-22): the hero shows all three by itself, starting there, and the page below it goes back to food; switching fades one out as the next grows in (`Turn`, `Goods` in `kit.web.tsx`), nothing is swapped hard. The brand's name is not asked in the hero (owner, 2026-12-22), only in the form at the end; until then a star stands for its logo. A goodie is kept, not tasted: step 2 has its own words.
- **`/for-places` asks which evening is empty.** The week in the hero is the control: a tapped evening empties and fills with a group, and headline, scene, deal and report are about that day and the typed name. The hero's button goes straight to `/for-places/start`. Its scene is seen from above: free tables, a group that does not know where to go, the gap, the group at the table. Then "Was kostet das?" (above), the round a brand pays for, the questions, and the Place's own shop front, whose lights go on.
- **Heroes**: the picture stands on the fold (`Hero` `pic` is its height), the text in the middle of what is left.
- **Why, in full** (`Why` in `story/why.web.tsx`; owner, 2026-12-22: "much more detail about why they should do this"): four reasons per page, each a card with its argument, one fact and a small picture. The cards pile up as the page scrolls and each keeps its title in sight, so at the end the argument stands there as a list. A title has to fit one line on a phone (about 22 letters), or the next card cuts it. Only what is true today; no invented numbers.
- **`/for-brands`: the choice stands on the counter**, under what it changes, so the blue button is alone under the sentence (owner, 2026-12-22).
- **The ending** (`Ending` in `story/mark.web.tsx`; owner, 2026-12-22: on every page, instead of the other illustrations): the wordmark hops in alone, at the size and in the one second of the site's splash, lifts away, and only then the page's question or form has the place. On `/hello`, `/about` (the two doors), `/partners`, `/for-places`, `/for-organizers`, `/for-brands`. Nobody waits for it who came for the form: the page's buttons (`jumpTo`) focus the form, and focus skips the wordmark; so do Reduce Motion and jumping past it. Drawn from the hand's vector rig (`assets/motion/hand.json`), because the app's film is soft above 190 px.
- **No names of ours** ("Felix & Leon") on these pages (owner, 2026-12-22).
- **The ground acts the line out**: "Werbung wird weggewischt." sweeps the ads away; then the drink sinks, the food is bitten into, the goodie is the bag.
- **Every picture once** (owner): the four friends at the counter are the hero's alone. The one thing every page shares is its ending.
- **The film** (`Film` in `kit.web.tsx`): colours and texts really scroll, the picture stays and changes exactly where the colour's edge crosses it (`scroll.ts`, a clip per slide).
- **Sections are sheets**: each slides over the last with round shoulders that flatten as it arrives (`.sheet`, `--e`), so there is no hard cut. The foot goes on in the last section's colour (`SitePage foot`).
- **Built as plain HTML and CSS** (`css.ts`, classes under `.st`; what `/about` and `/press` alone need is in `about-css.ts` and `press-css.ts` beside them, after it), because they are web pages; the app shows the same words from the site's blocks (`plain.tsx`). `scroll.ts` writes variables and classes, never React state. Nav, fields (`Pill`), questions (`Faq`) and the sticky button (`JoinBar`) are the site's own.
- **Light and dark**: the canvas sections follow, the coloured sheets and the line scenes are fixed. Reduce Motion: everything stands, all words lit.
- **The leads**: the form is below ("The form"). A brand's enquiry waits in the admin inbox's mail lane, "Antworten" opens its conversation ([ADMIN.md](ADMIN.md)). An organizer's is a request without a Place ([MANAGE.md](MANAGE.md)).
- **No price**, as on /for-places. Every number on the pages is marked "Beispiel".
- **Before the web goes live with them**: the backend first (`enquiries.brand`, `requests.organizer`, `requests.start` with their new arguments: an older backend refuses them), and campaigns seen once on a device, since `/for-brands` sells them.

- **`/for-places`: the Place's own link** (`PlaceLinkBand` in `story/link.web.tsx`, owner, 2026-12-24): the address is made of the typed name with the backend's own `suggestHandle`, the phone shows the page behind it ([PLACE_LINK.md](PLACE_LINK.md)), and the section wears its colour, which changes by itself. It does not ask whether the name is free; the line under it says so.

## The header

**The whole window wide on every page** (owner, 2026-12-24), with one set of margins (`data-m=nav` in `motion.tsx`): a page's first `Band` takes `nav`, the story pages' `Hero` brings its own. Never put `SiteNav` inside a column. The splash's wordmark lands on it and turns into its colours on the way (`curtain.tsx`).

`SiteNav` in `shell.tsx`, its menu in `nav.web.tsx` (owner, 2026-12-24: all the pages have to fit). Wide windows: "Für Partner" (overview, Places, organizers, brands), "Hilfe", "Über uns" (about, press, changelog), after launch "App holen"; the two groups open under their word. Below 720 px one button, "Menü", opens all pages over the whole window. The page you are on is marked, also from a page below it (`/help/deals`). A new page of the site gets one line in `nav.web.tsx` and its words in `site.menu`.

The panels are browser popovers (`popover`), so no section can clip them; Escape and a press beside them close them.

## Help

`/help` (owner, 2026-12-24: "make it a real helpdesk, in our design. no tickets needed"). The same pages on the web and in the app (Konto → Hilfe).

- **The articles are data**: one file per topic in `src/screens/site/help/topics/`, German and English side by side, their shape in `types.ts`, put together in `articles.ts`. `*…*` marks a button as the app names it.
- **One order for every article** (owner, 2026-12-29, mock-up `docs/design/mockups/help-articles-2.html`): the answer, what it takes (`needs`), the whole thing as a picture where there is one, the steps, the one warning, the short questions, one action (`cta`), two articles to read next. The blocks (`blocks.tsx`): `time` (a line in two or three stretches), `steps`, `look` (what the screen says, what it means, what to do), `table`, `watch` (at most one), `cap` (the monthly cap, never with a number), `notes`. An article takes only the ones it needs.
- **No rebuilt screens.** A step shows at most the one button to press or the sign to hold up (`see`), under its text, and only where it helps. App cards beside the steps were tried and turned down: "too much, look rebuilt and do not reflect all platforms". A `see` with `to` really leads there once the app is out; the others are pictures, hidden from screen readers.
- **Change the app, change the article.** Labels, limits and times in them were read from the code on 2026-12-24. Nothing checks them automatically.
- **Address**: guests are "du". Articles about Mein Place are "du" too, since the reader has an account; the ones read before that (listing, costs, leaving) say "Sie". Never both in one article.
- **A new article**: one entry in its topic's file. Route, search, sitemap and preview follow. Slugs are English and stay. `help.test.ts` checks that both languages have the same blocks, the marks, the tables' columns and that every button leads to a page.
- **The hero** (`help/hero.web.tsx`; owner, 2026-12-25: the plain one "looks cheap"): on yellow, the last word of "Wo hängt's?" hangs from a pin. In the search it stands straight, left empty it drops again; once something is typed the hero shrinks for the answers. The pages below `/help` keep a slim band in the same yellow (`help/ground.ts`).
- **Search** (`search.ts`) runs in the browser: whole questions, umlauts either way, `words` for what people type but the text does not say. It stores nothing.
- **No tickets, no form**: the end of every page is our address, with the question as the subject.
- **The action at the end** leads into the app once it is out (always in the app). Before that a guest's article offers the one mail (`/get`) in its place. `early` keeps the real link: public pages, Mein Place, and what somebody with an account needs at any time (sign-in, data, deleting).
- `/help` is the support URL for the stores, `/help/delete-account` the account deletion URL Google Play asks for.

## Press

`/press` (owner, 2026-12-24), in "Sie". Three texts to copy, the facts, the logos as SVG and PNG, two pictures, one address. The status line follows `launched`.

- **The hero** is the open press folder: four sheets on the fold, each with the real thing on it (a text, a fact, the logo, a picture), each leads to its section (`.deck` in `press-css.ts`).
- Logos: `public/press-kit/`, written by `scripts/brand-assets.mjs`.
- **The brand rules** (`brand-guide.web.tsx`; owner, 2026-12-25, mock-up `docs/design/mockups/brand-guide-2.html`) are the logos' section and what follows it: logos, room, colours and type, the name, then **every example in one section** as pairs, right on the left, wrong on the right, and at the end who may use what. A check and a cross are the one sign for good and bad, everywhere on the page. Internal rules stay in [BRAND.md](../design/BRAND.md); its "For others" holds the values shown here.
- **Only pictures we may give away.** The capture of Entdecken shows a Place's own photo and is left out on purpose. The event is our house Place's (`store/README.md`) and is named an example.
- The app shows the texts and facts; the files are on the web only.

## Changelog

`/changelog` (owner, 2026-12-25: "there, we publish our version notices"). The same page on the web and in the app (Konto, the version number at the very bottom).

- **The versions are data**: `src/screens/site/changelog/releases.ts`. What goes in, and what stays quiet: [RELEASE.md](RELEASE.md) §4.
- **The hero** (`changelog/hero.web.tsx`): the newest version from edge to edge on ink, each digit in a colour of ours. It opens on the oldest version of the page and rolls to the newest.
- **The counter** (`frame.web.tsx`, digits in `digits.web.tsx`) stands beside the list and rolls to the version being read; on a phone it is a bar on top. It is decoration: every version names itself.
- **A day is one entry** (owner, 2026-12-27: "otherwise, it gets spammed"): its date, then its versions. One version is told in full; several are rows with their titles that open in place (`Unfold` in `shell.tsx`, the row of the `Faq`). `byDay` does it, the data needs nothing.
- **Every change is a bullet point** (`Bullet`; owner, 2026-12-29: as paragraphs they looked like one text), under the tag of its kind.
- The filter leaves out versions with nothing for that reader.
- It starts at 1.45.0 with a selection. Before that nothing was written down for readers.

## Personal links

For the cooperation requests we send (owner, 2026-12-22). The page is about the reader from its first line, and the form at the end is filled in. Everything is optional and can be changed on the page.

| Link | What it does |
|---|---|
| `/for-brands?brand=<name>&type=drink\|food\|goodie` | "Eine Runde Limo geht auf <name>.", its initial on every product, both filled in. Without `type` the hero turns through all three |
| `/for-organizers?organizer=<name>&event=<name>` | The event on the stage and in every slide, both filled in |
| `/for-places?place=<name>&day=1…7` | The Place's name in the search and the slides, the empty evening (1 = Monday) |

A name is cut to one line of 40 characters (`linkName` in `ask-note.ts`, tested), an unknown `type` or `day` is ignored. Spaces and umlauts have to be encoded (`Hof%20am%20Fluss`; browsers do it when the link is pasted). Search engines see one page: the canonical address has no parameters.

## The form

`Ask` in `ask.tsx` (owner, 2026-12-22: asking only for an address "is fast, but not accurate. This tells us nothing"). `/for-brands`, `/for-organizers` (`story/lead.tsx`) and `/for-places/start` share it.

- **One question at a time on one white card.** The first ones are a tap (a single choice goes on by itself, several get "Weiter"), every one of them can be skipped; what has to be typed comes after, the address last. Required are only the brand or organizer name, the person's name and the address.
- **It starts with what the page knows**: what the brand gives away, the event's name, the evening tapped on `/for-places` (`?day=`). The page follows the answers: the brand's name stands in the headline as it is typed.
- **What was tapped goes along as text** (`note` in `ask-note.ts`, tested), in the visitor's language, as `note` of the mutation; name, phone, event and Place have arguments of their own.
- **Nothing is stored before the last step.** That is the trade against the old flow, which stored the address first. If too few finish, move the address forward.
- Sent: three lines of what happens next.

## The lead flow (/for-places → /for-places/start)

Reworked 2026-12-09 (owner: "a standard form, we're losing leads"). Before: ten fields in one card at the very bottom (venue, address, kind, name, email, phone, message), four of them required, nothing stored until all were right. Now the venue starts from its Place.

1. **`/for-places`**: the hero's action is one field, "Wie heißt Ihr Place?" with "Eintrag suchen" (`VenueSearch` in `venue-search.tsx`; a light pill on the ink hero, the poster's colours on the closing poster, where it stands again with the mail link). It sends nothing: the name goes to `/for-places/start?q=…`. The sticky pill jumps to the closing one.
2. **`/for-places/start`** (`venue-start.tsx`, noindex, a poster band): the name is looked up while typing (`requests.lookup`, 250 ms after the last key, the previous rows stay until the next answer). One tap picks a row; the last row is always "„…“ neu eintragen". A link may carry `?place=<id>` (`requests.listing`) and opens on the next step.
3. **The own listing as guests see it** (picture, name, kind, address) with what guests still miss (opening hours, own picture, description; `guestGaps`), then the form ("The form"): their role, the evenings with room, what a group could get, and where the access goes. Sending stores the lead (`requests.start`) and mails the receipt. A Place that already has an owner shows that and the mail link instead. Not listed: name (as typed) and "Ort oder Straße" are the form's first step.
4. **Done**, on the same card: "Angekommen." and what happens next.

Every step has "Lieber per E-Mail? Schreiben Sie uns", a mail to us with subject and text filled in. Errors show under the field they belong to; the server's (address refused, too many tries, Place taken meanwhile) in the same line. Steps fade through each other (`Appear`), the band keeps a minimum height so the footer stays put.

**One frame, one of each** (owner, 2026-12-09: "everything looks different, no reading flow"). The flow page is built like the hero of `/for-places`: the nav, then the step on the page's left edge (headline, then fields, cards and notes in one column of `pillWidth`, the hero field's width), and beside it (under it on a phone) "So geht es weiter": the three steps (Place finden, Zugang anfordern, Wir prüfen kurz und melden uns) with the current one marked, and the mail link under it. The same card on every step, so nothing but the step itself changes. Rules for anything added here:

- **One field shape:** `Pill` (`venue-search.tsx`), with its button inside or without one (`Field` = label + pill). No other input style on these two pages.
- **One card:** `CARD` (`radius.xxl`, the poster's card colour); a picture inside follows at `radius.xl`. A Place is always `Line` (picture, name, where), in the list and on its card.
- **Type by role:** the step's question in `siteType.pitch`, a question inside a step as `headline`, field labels and card labels as `subhead` bold, fine print as `subhead`.
- **Two links, each in its place:** going back ("Anderen Place suchen", underlined) ends the step's column; the way out to mail (chevron) sits under the steps card.

To look at a later step: `node scripts/site-shot.mjs "for-places/start?q=sub" out.png --click "neu eintragen"`, or `?place=<id>` for the listing step. Backend: [MANAGE.md](MANAGE.md#lead-flow-for-places).
