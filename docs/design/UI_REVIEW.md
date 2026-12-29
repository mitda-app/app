# iOS UI review, 2026-12-01

Screenshots of the Release app on an iPhone 17 simulator (iOS 26.5, German, guest, Chemnitz), light and dark, taken by `.maestro/tour.yaml` and `.maestro/detail.yaml` through the "iOS simulator check" workflow. Built from `main` at 0658edb (version 1.25.0).

317 findings: 28 high, 113 medium, 147 low, 29 idea. Sizes are measured from screenshots (about ±2 pt). "Confidence: guess" marks what may be a tour or test-data artefact.

Not covered: signed-in screens (setup, crew with members, venue dashboard), Android, large text, the lower half of the place page, and both detail pages in dark (that run had no network).

## High (28)

### Entdecken (feed)

#### After midnight the strip reads "Heute Nacht · Heute · Wochenende · Morgen"
- Screen: 01-feed-1, 07-feed-weekend-1, light
- Where: day strip (pinned bar)
- Problem: the weekend sits between Heute and Morgen. `RANGES` is `tonight, tomorrow, weekend, day2…` and before 06:00 the names shift by one (`tomorrow` → "Heute", `day2` → "Morgen"), but the order does not, so "Wochenende" lands before "Morgen". In the evening (dark) the order is right: Heute · Morgen · Wochenende · Mi.
- Fix: `src/screens/feed/filters.ts:38` (`dayOptions`): when `lateNight(now)`, emit `tonight, tomorrow, day2, weekend, day3…`. `RANGES` at :15, `LATE_NAMES` at :30.
- Severity: high
- Confidence: sure

#### First screen has no content: welcome card + empty note + age card push everything 2.5 screens down
- Screen: 01-feed-1, 01-feed-2, 01-feed-3, 06-feed-tomorrow-1/2, 07-feed-weekend-1/2, both
- Where: top of the feed
- Problem: the welcome `StoryCard` is about 514 pt tall (of 874), then the empty illustration block (about 200 pt), then a second flamingo `StoryCard` (age, about 380 pt). The first real thing (the "Mit Gruppendeal" rail) starts about 1,200 pt down. Two big pink posters within one screen of each other also break "posters stay rare" and read as one ad after another. On Wochenende the only event is below the fold.
- Fix: never show both. Hold the age card back while the welcome card is up (`askAge` in `src/screens/feed/index.tsx:225` and :242–244), or use the compact age card. Tighten the welcome card: the crew band has about 43 pt of empty room under the blobs before "Neu hier?"; trimming that and the bottom padding saves about 60 pt.
- Severity: high
- Confidence: sure (layout), likely (the fix is an owner call: "the card is great")

#### Status bar collides with scrolled content
- Screen: 01-feed-2, 01-feed-3, 01-feed-4, 01-feed-5, 01-feed-6, 06-feed-tomorrow-2, 07-feed-weekend-2, both
- Where: top 54 pt
- Problem: content scrolls under the status bar at full strength: "09:41" sits on "Leute stimmen per Link ab", on "Satir", on "Burger King"; the battery sits on a row's + button (01-feed-6 light). Over the lead photo in light (07-feed-weekend-2) the dark clock and signal icons nearly vanish on the dark picture. There is only a faint fade below the bar, none behind the clock.
- Fix: give the feed's scroll view the system's top scroll-edge effect (iOS 26 `scrollEdgeEffect` / a native header-less safe-area bar), or a status-bar-high material strip in `TitledScreen` (`src/components/screen-title.tsx:158`, which today does this for Android only). The docs forbid a gradient faking a blur, so use the system material.
- Severity: high
- Confidence: sure

### Filter, place sheet, place list

#### Content runs unprotected under the status bar
- Screen: 10-event-2…5, 11-place-2…5, both
- Where: top 0–60 pt
- Problem: rows scroll at full strength under the clock and the battery: "09:41" sits on "du auch reinkommst", on "Balboa", on a fork icon, on "Alter angeben" (dark 10-event-2: the clock is inside the blue button). Unreadable clock and unreadable row at the same time. Light has a soft white haze around the pinned capsules (y≈65–145 pt), but it stops below the status bar; dark has none.
- Fix: `src/components/screen-title.tsx:109-170`: let the top scroll-edge treatment cover the status bar too. Use the system's scroll-edge effect on the feed's scroll view (iOS 26 soft edge), not a hand-made gradient (COMPONENTS.md forbids that).
- Severity: high
- Confidence: sure

#### "Orte, die immer gehen" is a list of closed places
- Screen: 10-event-3…5, 11-place-2…5, both (worst in dark)
- Where: the whole list
- Problem: under a header that says these always work, and a note that says "Diese Orte gehen trotzdem", nearly every row says "Heute geschlossen" or "Zeiten unbekannt"; not one row in the batch says "Offen". After the deal rows the order is alphabetical (aaltra, Aiko, Al Castello … Espitas), so it reads as a directory, not a recommendation; Burger King is in it.
- Fix: `convex/feed.ts:267`: the sort is score, then name, with no weight for being open. Rank open-now first, then opening soon, and drop closed and unknown places from the "tonight" list (or move them under a quiet "Gerade zu" group). If nothing is open, say so in the note instead of promising places.
- Severity: high
- Confidence: sure

### Karte, Pläne, Konto, Suche

#### Content scrolls under the status bar with no protection
- Screen: 04-account-2/3 (both), 03-plans-2/3 dark, 05-search-results-2 (both), 02-map-1 light (feed)
- Where: top 50 pt, clock and battery
- Problem: Tab roots have no native bar, so there is no scroll edge effect. Scrolled content runs straight through the status bar: the blue hand sits behind "09:41" (black on blue in light), the mushroom is cut by the clock in Pläne, card text "Bar · €€ · Zeiten unbekannt" collides with the clock in dark search, and in the light feed shot "Burger King" overprints the time ("09:41Burger King"). Looks like a bug.
- Fix: give the tab-root scroll view a top edge treatment in `TitledScreen` (`src/components/screen-title.tsx`): the iOS 26 scroll edge effect on the ScrollView, or a canvas-coloured fade/blur over the safe-area inset. One fix covers all four tabs.
- Severity: high
- Confidence: sure

#### Google mark is one colour
- Screen: 04-account-1/2/3 (both)
- Where: "Mit Google anmelden" button
- Problem: The "G" renders black (light) and white (dark). Google's sign-in branding requires the standard four-colour G. The code intends colour (`googleG`, `src/components/sign-in.tsx:109,129`, `tintColor` undefined for Google), but the shots show a monochrome mark, so either the asset is monochrome or a tint is applied anyway.
- Fix: check the `googleG` asset; on iOS a template-rendered image gets tinted, so force original rendering mode or use a PNG/SVG with colours baked in.
- Severity: high
- Confidence: sure about what is on screen; cause is a guess

#### Results are huge photo cards: 1.5 results per screen
- Screen: 05-search-results-1/2 (both)
- Where: result list
- Problem: Each result is a 281 pt card (184 pt photo). With the keyboard up exactly one result is visible; without it, two and a half. Search is for scanning names. The compact rows the feed's places list uses (02-map-1 light: 75 pt rows with brand art) show nine in the same space.
- Fix: render search results as compact rows (thumbnail left, name, meta, plus button); keep photo cards for the feed. `src/screens/search/index.tsx:118-120`.
- Severity: high
- Confidence: sure

#### Stock photos repeat and mislead
- Screen: 05-search-results-1/2 (both)
- Where: card photos
- Problem: Bazaar Lounge and Black Diamond Pub (and the next card in dark) show the identical bartender photo, three in a row. "aaltra" shows a vintage postcard that says "ROMAN INN … Madison, Wisconsin" in large letters, and Balboa another American postcard. A user takes these for photos of the place. The postcards also bring their own white paper edge, so the image appears 1–2 pt narrower than the card with a white line left and right (clearly visible in dark at the card's edges).
- Fix: for places without their own photo use the category brand art (two circles and mark, BRAND.md "Brand art") instead of stock photos, at least in lists; never the same stock photo on neighbouring cards; exclude images with visible foreign names.
- Severity: high
- Confidence: sure (that they are stock; the credit line says so)

### Settings and sign-in

#### Placeholder looks like a typed address
- Screen: 22-welcome-email-1, both (worst in dark)
- Where: the email field
- Problem: "du@beispiel.de" is 22 pt bold in the poster's `muted` colour (64 %), i.e. near full strength. In dark it is bright pink-white. It reads as a filled-in value, and the blue button next to it looks ready to send it.
- Fix: `placeholderTextColor` at ~32 % of `p.fg` (the tertiary step) instead of `p.muted`: `src/components/sign-in.tsx:189`. Optionally a regular weight for the input (`type.title` is bold, `:193`).
- Severity: high
- Confidence: sure

#### The poster scrolls under the status bar and loses its close button
- Screen: 22-welcome-email-1-2, both
- Where: whole screen after one scroll
- Problem: with the keyboard up the poster scrolls ~300 pt: the blue button ends up under the clock and battery (black time on blue), the title, field, wordmark and the close button are gone, and 70 % of the screen is empty poster. Looks broken.
- Fix: keep the header row (wordmark + close) outside the `ScrollView`, and stop the content from scrolling into the status bar (top padding as `contentInset`, or `scrollEnabled` only when the content is taller than the viewport; today `automaticallyAdjustKeyboardInsets` adds the keyboard height as scroll room). `src/components/poster.tsx:24-40`, `src/screens/welcome/index.tsx:39-42`.
- Severity: high
- Confidence: sure (the tour scrolled by hand; a user reaches the same state with one drag)

#### Feed content bleeds through the glass sheet
- Screen: 23-nudge, 25-age, 26-region, 27-home, both
- Where: the whole sheet body
- Problem: the sheet is glass with no tint of its own, and the feed under it is colourful. Seen: a green blob behind the left of the text, a blue smear (the feed card's button) behind the legal note / the disabled button / the gap above the region card, the dark blurred feed title "Was geht für" as a smudge between body and button (23), behind "hin?" and the subtitle (27), and in 25 the pink bed illustration nearly unblurred behind the grabber and the word "bist". Text stays readable but the sheets look dirty, and each one looks different depending on what is under it.
- Fix: the docs forbid a hand-set background on the sheet body, so this is an owner decision: a faint tint layer in `Sheet` for iOS 26 (e.g. `colors.background` at 55–65 %) or a taller/opaque detent for sheets with a lot of text. `src/components/sheet.tsx:49`, `liquidGlass` in `src/constants/theme.ts`. Check on a device first: the simulator's glass is usually clearer than a phone's.
- Severity: high
- Confidence: likely (real, but strength may be a simulator artefact)

#### Signed out, /setup is a blank poster with no way out
- Screen: 24-setup, 24-setup-2, both
- Where: whole screen
- Problem: expected without a sign-in, but the fallback is an empty flamingo screen: no text, no close button, no redirect. `if (!me) return <Poster>{null}</Poster>` treats "signed out" like "loading" and stays there for good. A stale deep link or a sign-out during setup strands the user.
- Fix: tell `undefined` (loading) from `null` (signed out) and send the signed-out case to `/welcome` (or back). `src/screens/setup/index.tsx:338`.
- Severity: high (for the fallback; nobody reaches it in the normal flow)
- Confidence: likely (did not check whether `useMe` returns `null` for guests or a guest record)

### Sheets, report, Überrasch mich, Drop

#### Scrolled feed text runs through the status bar
- Screen: 30-why-2, both
- Where: top 50 pt
- Problem: the age card's body text ("Sag uns dein Alter. Dann siehst du nur …") scrolls under the clock and the battery with no fade or blur: "09:41" sits on top of "Sag uns", the signal bars on "du nur". Both are unreadable at that moment. The floating day-bar capsules below are fine, but the status bar zone has no scroll-edge treatment. In dark the blue "Alter angeben" button also shines through the pin capsule ("al" readable beside it).
- Fix: tab roots have no native bar, so the system's scroll-edge effect is missing. Add a top scroll-edge effect for `TitledScreen` (iOS 26: `scrollEdgeEffect` on the scroll view / a hard-style edge over the status bar inset), `src/components/screen-title.tsx`.
- Severity: high
- Confidence: likely (a frozen frame mid-scroll; but nothing in the shot suggests the overlap goes away)

### Gemerkt, Crew, Folge ich, fallbacks, venue gate

#### Follow sheet without an event is a title, one line and nothing else
- Screen: 39-follow, both
- Where: the whole sheet
- Problem: "Wem folgen? Wir melden uns, sobald dort was Neues ansteht." and then about 55 pt of empty sheet. No switches, no reason, no button. `FollowSheet` renders `null` both while the event loads and when there is none (`src/screens/crew/follow.tsx:140-145`), so a stale link or a deleted event gives a sheet that asks a question with no way to answer it. An event with neither place nor organizer would give an empty `Section` too.
- Fix: three states in `FollowSheet`: loading (skeleton rows), not found (the body swaps to "Das Event gibt's nicht mehr." plus one button to the feed, as the redeem sheet does at `src/screens/redeem/pick.tsx:46-47`), content. Guard `app/follow.tsx` against a missing `id` the way `src/screens/round/new.tsx:42` does.
- Severity: high
- Confidence: sure (the state is real; how often users reach it is unknown)

#### Save sheet without an item shows a skeleton bar that never resolves
- Screen: 38-save and 38-save-2, both
- Where: the bar between the title and "Neue Liste"
- Problem: a blank 44 pt bar sits there in both shots (seconds apart), so `api.lists.forItem` never answered. The sheet then offers "Neue Liste" for an item that does not exist. The bar also has about 8 pt corners, while the card right below it has about 24 pt, so even as a loading state it does not match the row it stands for.
- Fix: in `src/app/save.tsx` / `SaveSheet` (`src/screens/list/index.tsx:146-206`) handle a missing `id` (fallback body plus a button, like round and redeem); give the skeleton the section's radius, or wrap it in `Section`. For a guest, check whether the sheet should be the sign-in gate instead.
- Severity: high
- Confidence: likely (endless skeleton is certain in these shots; the cause, missing id versus guest, is not)

### Site pages inside the app

#### TestFlight intro runs under the status bar: dots and "Überspringen" collide with clock and battery
- Screen: 45-hallo-testflight, 45-hallo-testflight-2, both
- Where: top row of the full-screen intro (progress dots left, "Überspringen" right)
- Problem: the overlay is `absoluteFill` with only `padding: space.lg`, so its first row sits at about y = 30-45 pt, inside the status bar. The progress dots sit under "09:41" (the long dot pokes out left of the clock, the two short ones are hidden behind it), and "Überspringen" is printed straight through the signal, Wi-Fi and battery icons. Neither is readable; "Überspringen" is also hard to hit there. The native back button then sits below this row at y = 62-105 pt, so the order top to bottom is: intro chrome, then app chrome.
- Fix: `src/screens/site/testflight.tsx:117-120`: add the safe-area top inset plus the native header height to the top padding on native (`useSafeAreaInsets()` / `useHeaderHeight()`), or put the dots and "Überspringen" on the same line as the back button (dots centred, skip as `headerRight`). Simplest: hide the native header while `intro` is true and keep the intro's own row below the inset.
- Severity: high
- Confidence: sure

#### Empty canvas strip above every page (white in light, black in dark) before the first band starts
- Screen: 43-about, 44-hallo, 46-for-places, 47-get, 48-warteliste, both
- Where: status bar plus back-button area, y = 0-116 pt
- Problem: `contentInsetAdjustmentBehavior="automatic"` pushes the first band below the transparent native bar, and the area above shows the page canvas. Result: a 116 pt white (light) or near-black (dark) slab, then a hard edge into flamingo or ink. On 46-for-places light it is white against ink, the hardest cut in the batch. It looks like a web view below a browser bar. Every other pushed page in the app has one background running under the bar.
- Fix: `src/screens/site/shell.tsx:113-125`: let the first band's colour run under the bar. Either give `SitePage` a `top` tone prop that colours the `ThemedView` / the scroll view's background above the content (also fixes the pull-down overscroll colour), or switch to `contentInsetAdjustmentBehavior="never"` on native and add `headerHeight` as `paddingTop` inside the first band (`SiteHero`, shell.tsx:290, and the hand-rolled first bands in about.tsx:69 and warteliste.tsx:45).
- Severity: high
- Confidence: sure

#### Web nav and web footer shown inside the app, next to the native back button
- Screen: 43-about, 44-hallo, 46-for-places, 47-get, 48-warteliste (header); 47-get-2, 48-warteliste (footer), both
- Where: wordmark + "Für Places / Über uns" row under the back button; again as footer
- Problem: the comment on `SitePage` says "The native bar (back button) is the root layout's; the web has `SiteNav`", but `SiteNav` renders on native too (shell.tsx:291, about.tsx:70, warteliste.tsx:46). So each page has two navigation rows: native back, then a website header with logo and page links, including the web "current page" underline (43-about "Über uns", 46 "Für Places"). The footer repeats logo and both links a third time. On 48-warteliste both rows are on one screen with two sentences between them. The wordmark links to `START_PATH`, which pushes a further site page instead of going back.
- Fix: on native drop `SiteNav` (shell.tsx:238) and the nav half of `Footer` (shell.tsx:165-172); keep the footer's fine print and legal links, or move "Für Places" / "Über uns" into one grouped `Section` + `ListRow` at the page end, which is how the rest of the app links on. If the wordmark should stay as brand, show it alone, not as a link row.
- Severity: high
- Confidence: sure

#### Dark mode: posters stay day-pink, so pages alternate black and bright flamingo
- Screen: 43-about, 44-hallo, 44-hallo-2, 45-hallo-testflight, 47-get, 47-get-2, 48-warteliste, dark
- Where: every `poster` band, the photo card's band, the welcome cards
- Problem: `onPoster` is fixed to `sitePoster.day` on native (`theme.ts:306-309`), while canvas bands follow the scheme. In dark mode the page is black strip, full-bleed bright pink, black, pink card. It is the brightest screen in the app at night, and the design rule is "check dark mode first". The web already has a night poster (`sitePoster.night`); the run was at midnight, when the web would show ink.
- Fix: on native pick the poster by colour scheme: `useColorScheme() === 'dark' ? sitePoster.night : sitePoster.day` (a hook like `usePoster`, theme.ts:312-316, already does this for the app's poster). `Home` (shell.tsx:141-151) then needs the dark wordmark on native too.
- Severity: high
- Confidence: sure (that it is so); likely (that the owner wants it changed, since the doc says "native keeps the day poster")

#### Status bar unreadable while scrolled over fixed-colour content
- Screen: 44-hallo-2 dark, 47-get-2 dark, 45-hallo-testflight dark, 46-for-places-2 light, 43-about-2 dark
- Where: status bar row
- Problem: the status bar follows the scheme, the content under it does not. 44-hallo-2 dark: white "09:41" on the white phone mock, and the icons sit on the "Letzte Bahn 00:42" sticker ("Letzte Ba…0:42"). 47-get-2 dark: "09:41" merges with the mock's "Heute Abend." headline. 45 dark: white clock on flamingo, about 1.5:1. 46-for-places-2 light: the link "Lieber persönlich? Schreiben Sie uns" runs through the clock at full strength. 43-about-2 dark: the hero's "Man kriegt es nur nicht mit." shows under the clock on a muddy mauve gradient.
- Fix: goes away mostly with the two findings above (band colour under the bar, poster by scheme). For the rest set `statusBarStyle` per screen for pages whose top band has a fixed colour (for-places is always ink: `light`), and give the bar a real scroll-edge effect by not leaving the header fully transparent on these routes (`_layout.tsx:169-174`).
- Severity: high
- Confidence: sure

### Legal pages and fallbacks

#### Scrolled text collides with the status bar clock and the back button
- Screen: 49-legal-imprint-2, 50-legal-privacy-2, 51-legal-terms-2, 53-legal-partners-2, both
- Where: top ~90 pt of the screen once scrolled
- Problem: body text runs under the status bar and the floating back button with only a weak fade. The clock sits right on top of words: "1. Wer09:41antwortlich ist" (50 light), "Felix 09:41" (49 light), "Begr09:41g ablehnen" and the signal/wifi/battery over "Anspruch auf" (53 light), "Wer einen 09:41 Place" (53 dark). In dark the faded text is still clearly readable behind the clock and inside the back disc ("09112 Chemnitz" through the button in 49 dark). On a page that is only text this is the most visible flaw, and it looks like a bug.
- Fix: the iOS 26 soft scroll-edge effect is too weak for dense text. `src/screens/legal/index.tsx:95` builds its own `ScrollView` instead of the shared `Page` (`src/components/page.tsx`); use `Page` so it gets whatever edge treatment the other pushed pages have, and if those show the same collision, switch the top scroll edge to the hard style for text pages (or give the status bar strip an opaque `background` band of `insets.top` height, as Android already does in `screen-title.tsx:158-167`).
- Severity: high
- Confidence: sure (that it looks like this); likely (that the fix belongs in the shared page, not only here)

#### Status bar and pinned day bar sit directly on card text when scrolled
- Screen: 54-confirm-2, 55-banned-2, both
- Where: top 110 pt
- Problem: the clock overlaps "du auch reinkommst" ("du09:41 reinkommst"), wifi/battery overlap "Deals, die"; in dark the body text is fully legible behind the status bar. The glass place button refracts whatever is under it and turns solid blue over the "Alter angeben" button (54-2, 55-2 dark) or green over the mascot (55-2 light), which looks exactly like a "selected/active" state of that button (the doc says a picked place puts it on a coloured disc). The day capsule covers the top half of the blue CTA and its label ("Alter angeben" is cut to "ang" in 54-2 light).
- Fix: `TitledScreen` / `Floating` in `src/components/screen-title.tsx`: a firmer top scroll edge (opaque status strip as on Android, l.158-167) and a less transparent glass variant for the round buttons so content colour cannot imitate the selected state.
- Severity: high
- Confidence: sure (seen), likely (fix)

### Event and place detail, offline states

#### Tip bubble hides the place's name and deciding line
- Screen: 61-place-1…6, light
- Where: "Doppeltipp zum Merken" bubble, y ≈ 250–335 pt, over the title block
- Problem: The tip is about the picture, but the popover opens below the hero and lies over the whole title block. Of the eyebrow only "Bar · D", of the name only "M", of the deciding line only "Of" is readable. On the page's first view the most important text is covered until the user closes the tip. The arrow touches the hero's bottom edge, right on the photo credit.
- Fix: `src/components/detail.tsx:172` passes no `arrowEdge`, so `modules/tip-anchor/ios/TipAnchorModule.swift:166-175` returns `.any` and UIKit picks "below". Pass `arrowEdge="bottom"` (arrow pointing down, bubble above its anchor) and anchor the tip to a small view in the lower-middle of the picture instead of the whole hero, so the bubble sits on the picture it explains. Check the bubble then clears the back/menu buttons.
- Severity: high
- Confidence: sure

#### Photo credit on the hero: unreadable, cut off, and hidden behind the deal sticker
- Screen: 61-place-1, 60-event-1, light
- Where: bottom right of the hero, y ≈ 218–228 pt
- Problem: The credit tag is white caption text. The hero's fade into the title colour is drawn over it, so tag background and text are washed out: white on pale blue (event) and white on peach (place) is close to invisible. On the place page it is also truncated ("Foto: Tichnor Brothers, Publisher · Public dom…") and its start ("Foto: T…") is covered by the "Deal ab 4" sticker (sticker ends at x ≈ 175 pt, credit starts at ≈ 128 pt). The same credit stands in full in the footer, so it appears twice.
- Fix: The tag is drawn in `src/components/media.tsx:113-118`, the fade over it in `src/components/detail.tsx:191-196`. Simplest: no corner tag on a detail hero (the footer's `PhotoCredit` carries the full, linked credit; the docs say "nothing appears twice"). Add a `credit` off-switch to `Media` for `heroOf`.
- Severity: high
- Confidence: sure

#### Tapping the map opens Apple's own place card
- Screen: 64-map-tap-1, light
- Where: full-height white sheet "Chemnitz / Details / Adresse / Koordinaten / Route berechnen / In Apple Karten öffnen"
- Problem: A tap on the map's city label opens MapKit's system detail sheet. It is pure white with system blue and black, not the app's tinted canvas, covers the whole screen, and its two actions lead out of the app. It breaks the "our sheets only" rule, and any tap on a label, shop or stop on the base map will do this.
- Fix: `src/components/event-map.tsx:54-60`: turn off selection of base-map features (expo-maps `properties.selectionEnabled: false`; check the installed version's `AppleMapsProperties`) and hide points of interest if the option exists. Only our own markers should react.
- Severity: high
- Confidence: likely (which map feature was hit is a guess; the sheet is certain)

#### Pläne never leaves the skeleton offline
- Screen: 63-plans-draft-1…3, dark
- Where: whole tab
- Problem: Three shots in a row show the same skeleton. Rule 12 and COMPONENTS.md say a screen shows `OfflineMessage` after 8 s offline. Pläne does not use `useOffline` at all (`src/screens/plans/index.tsx:510` renders `PlansSkeleton` only; only `src/screens/feed/index.tsx:292` has the hook). A guest without network sees grey blocks forever, with no word and no retry.
- Fix: `useOffline(loading)` in `PlansScreen` and swap skeleton for `OfflineMessage`, as the feed does at `feed/index.tsx:582`. Check the other data screens (detail pages, search, Konto) for the same gap.
- Severity: high
- Confidence: sure

#### Map shows an empty grid with no word
- Screen: 64-map-tap-1, dark
- Where: whole map
- Problem: Offline the map is a blank grey grid with no pins and no hint. The day bar and locate button look fully usable. No loading, error or empty state at all (`src/screens/map/index.tsx` has no `useOffline`).
- Fix: A glass hint pill under the day bar ("Verbindung weg · Nochmal versuchen"); the screen already has hint pills there per COMPONENTS.md.
- Severity: high
- Confidence: sure

## Medium (113)

### Entdecken (feed)

#### "Heute Nacht" next to "Heute" is confusing, and the long label leaves only 2.5 days visible
- Screen: 01-feed-1…6, light
- Where: day strip
- Problem: two entries start with "Heute"; a reader cannot tell that the second means the coming day/evening. "Heute Nacht" is also so wide that the third entry is cut to "Woche" under the chevron.
- Fix: name the second one by what it is ("Heute Abend" or the weekday, "Di") in `feed.range.*` for the late-night case (`LATE_NAMES`, `filters.ts:30`); or shorten the first to "Jetzt".
- Severity: medium
- Confidence: likely

#### "Diese Orte gehen trotzdem." points at the age card, not at places
- Screen: 01-feed-2, 06-feed-tomorrow-2, light; 01-feed-3 dark
- Where: empty note (bed) and the block after it
- Problem: the sentence promises places, the next block is "Was geht für dich? / Alter angeben". The places come two blocks later.
- Fix: `src/screens/feed/index.tsx:223–226`: push `age` after `deals` (or after the places header), so `note` is followed by places.
- Severity: medium
- Confidence: sure

#### The three glass capsules take three different looks over content
- Screen: 07-feed-weekend-2 light (filter grey, place white, day strip dark with white text); 01-feed-5/6 dark (the two round buttons turn solid orange-brown, the strip stays dark); 01-feed-5 light (orange smears in the round buttons only)
- Where: pinned bar
- Problem: each `Floating` is its own `GlassView`, so each one adapts by itself to what is under it: one flips to dark, its neighbour stays light. It looks like a rendering fault rather than one bar. The round buttons also look like a clearer glass than the strip.
- Fix: put the three in one `GlassContainer` (expo-glass-effect) so they sample and flip together, and give all three the same `glassEffectStyle` ("regular") and tint. `Floating` in `src/components/screen-title.tsx:224`, row in `src/screens/feed/day-bar.tsx:33`.
- Severity: medium
- Confidence: likely (static shots of a live material)

#### Content reads through the gaps and the glass of the pinned bar
- Screen: 01-feed-2 light ("Ab", "sag", an icon disc between the buttons, smeared text in the strip), 01-feed-3 dark ("He… ste…" beside the strip), 06-feed-tomorrow-2 dark (the purple bus-stop roof as a hard-edged block across "Heute")
- Where: pinned bar
- Problem: half-words show in the 8 pt gaps and to the left of the strip; saturated art makes a hard colour edge inside the strip.
- Fix: same as the status-bar finding: one system scroll-edge material behind the whole pinned row removes both.
- Severity: medium
- Confidence: sure

#### Day strip is 4 pt lower than the round buttons
- Screen: all with the bar, both
- Where: pinned bar
- Problem: buttons are 44 pt (`size="md"`), the strip is 36 + 2×2 = 40 pt. Side by side the capsules have different heights and the strip's top and bottom edges sit 2 pt inside the circles'.
- Fix: `src/screens/feed/day-bar.tsx:59`: `padding: space.xs` (36 + 8 = 44), or give the strip `minHeight: control.md`.
- Severity: medium
- Confidence: sure

#### Pinned bar starts at 8 pt, everything else at 16 pt
- Screen: 01-feed-1, 06-feed-tomorrow-1, both
- Where: left edge of the filter button vs the title and cards; right edge of the strip
- Problem: the bar has `paddingHorizontal: space.sm` (8), the title and cards `space.lg` (16). Under the title "Heute Nacht." the filter button hangs 8 pt to the left of the H, and the strip ends 8 pt to the right of the cards.
- Fix: `src/components/screen-title.tsx:180`: `space.lg` on iOS too, so the title, bar and cards share one edge. If the overhang is wanted for glass, it should be optical (the icon, not the disc, on the 16 pt line).
- Severity: medium
- Confidence: sure (measured), likely (may be intended)

#### Photo credit is cut off on the card, licence included
- Screen: 01-feed-3 ("Foto: Tichnor Brothers, P…", "Foto: J. A. F"), 07-feed-weekend-2 ("Foto: Corey Kopischke Photography · CC B…"), both
- Where: bottom right of card pictures
- Problem: the label truncates with "…" and the part that goes missing is the licence, the one piece a credit must show. On the second rail card the credit is clipped by the card edge with no ellipsis. The opaque black box is also the strongest thing on the picture after the sticker.
- Fix: `src/components/media.tsx:113–120`: put the licence first or in its own non-shrinking text, shorten the creator instead (`flexShrink` on the creator only); or show just "Foto: CC BY 2.0" on cards and the full credit on the detail page (`PhotoCredit` already exists). Lower the box to about 50 % black.
- Severity: medium
- Confidence: sure

#### "Zeiten unbekannt" on most place rows
- Screen: 01-feed-4, 01-feed-5, 01-feed-6, both
- Where: meta line of place rows
- Problem: about two thirds of the rows say "we don't know", row after row. The list looks unfinished, and COMPONENTS.md says a deciding line is never a "we don't know".
- Fix: drop the segment when hours are unknown ("Bar · €€"); `placeMeta()` in `src/screens/feed/event-card.tsx:81`, `hoursLabel` in `src/components/hours.tsx:27`.
- Severity: medium
- Confidence: sure

#### "Orte, die immer gehen" lists places that are "Heute geschlossen"
- Screen: 01-feed-4, 01-feed-5, 01-feed-6, dark; 01-feed-5/6 light (Bräu-Stübl, Club Krone)
- Where: places list
- Problem: the header says they always work, most rows under it say closed today (dark: 8 of the 14 visible). "Burger King · Heute geschlossen" also looks like wrong hours data.
- Fix: sort open and opening-later first, closed last or out, when the list stands in for events (`src/screens/feed/index.tsx:205`, `byNearest`); or rename the header for this state.
- Severity: medium
- Confidence: sure (display), guess (data)

#### The home feed ends in an A–Z directory of every place
- Screen: 01-feed-4…6, both
- Where: places list
- Problem: after three deal places the list is alphabetical ("aaltra", Aiko, Al Castello, … Delphi, …) and runs on for dozens of rows; lowercase "aaltra" sorts first. It reads like a phone book, not "a friend who knows every bar".
- Fix: cap at about 8–10 ranked rows and end with one row "Alle Orte" (search or map); `index.tsx:238`.
- Severity: medium
- Confidence: likely

#### Place thumbnails lose their top half in dark
- Screen: 01-feed-4, 01-feed-5, 01-feed-6, dark
- Where: brand-art tiles of place rows
- Problem: the tile's ink ground (#2A0A1E) on the dark card (#1C1619) is nearly invisible, so the tile reads as an orange blob with a flat bottom, not a rounded square; the top corners are gone.
- Fix: a hairline `separator` border on the tile in dark, or a lighter ink ground for place art in dark (`brandArtFor` in the theme, `src/components/media.tsx`).
- Severity: medium
- Confidence: sure

#### "Keine Lust zu suchen?" row: tiny grey icon, wrong column, same glyph as the tab
- Screen: 01-feed-3 light, 01-feed-4 dark
- Where: surprise row
- Problem: the sparkle is about 14–16 pt and tertiary grey beside a two-line row, so the row looks empty at the start; its text starts at 64 pt while the list rows under it start at 92 pt. The glyph is the Entdecken tab's sparkle (`icon="drop"`), so it says nothing about "surprise". The quiet look also undersells a fun feature.
- Fix: `src/screens/feed/index.tsx:457`: a `dice` (SF `dice` / Material `casino`) at `iconSize.button` in `label` colour, or a `leading` tile the size of the row thumbnails so the columns line up.
- Severity: medium
- Confidence: sure

#### Light: the bed illustration has a grey slab behind it
- Screen: 01-feed-1, 01-feed-2, 06-feed-tomorrow-2, light
- Where: empty note illustration
- Problem: a light-grey rounded rectangle shows behind and below the bed (about 70 × 120 pt), like a non-transparent background or a baked shadow. Not visible in dark. BRAND.md asks for objects with a plain transparent background.
- Fix: clean the asset `assets/images/illustrations/sleepy-bed` (remove the ground plate) or re-crop.
- Severity: medium
- Confidence: likely

### Filter, place sheet, place list

#### Glass sheet lets the feed's shapes read straight through
- Screen: 08-filter-button-1/2, 09-place-button-1, light (dark: milder)
- Where: whole sheet body
- Problem: the sheet is so clear that the welcome card underneath colours the upper ~75 % of the sheet pink and its bottom edge shows as a hard two-tone seam at y≈680 pt (pink above, grey below, the card's rounded corner visible as a notch at the right edge). The three blobs show as coloured smudges behind the "Was" header, and blurred text lines sit behind the chip rows. In 09 the seam runs exactly through the top edge of the search field. The sheet looks different depending on what happens to be under it, and the seam looks like a rendering bug.
- Fix: give the glass sheet body a tint so it is a surface, not a window: e.g. a `withAlpha(colors.background, ~0.6–0.75)` layer behind the `Sheet` content on iOS 26, or stop making the content transparent for tall sheets (`src/constants/theme.ts:656-662`, `contentStyle: { backgroundColor: 'transparent' }`; body in `src/components/sheet.tsx:49`).
- Severity: medium
- Confidence: sure (that it looks off), likely (the fix)

#### Disabled "Zurücksetzen" is almost invisible in dark, and looks like a link in light
- Screen: 08-filter-button-1/2, both
- Where: plain button under "30 Sachen zeigen"
- Problem: with nothing filtered it is disabled: in dark a dim navy on the dark sheet (roughly 2:1, hard to read at all); in light a washed-out blue that still reads as an active link. A disabled control in accent colour is neither clearly off nor clearly on.
- Fix: `src/screens/feed/filter-sheet.tsx:63-72`. Keep the reserved height but draw the disabled plain button in `tertiaryLabel` (the one disabled look), or fade it out (`opacity 0`, still taking its room) while nothing is filtered.
- Severity: medium
- Confidence: sure

#### Last chip row is cut by the action area
- Screen: 08-filter-button-1/2, both
- Where: "Für dich" row ("Auch solo", "Folge ich"), just above the blue button
- Problem: the chips' lower edge sinks into the footer haze (in light the bottom ~4 pt of both chips are faded), and the gap chip → button is ~15 pt while every other group has 24+ pt under it. It looks squeezed in, as if the sheet were one row too short.
- Fix: more bottom padding on the scrolling part, or a gap of `space.xl` between the last group and the actions (`src/components/sheet.tsx`, actions slot; `filter-sheet.tsx:58`).
- Severity: medium
- Confidence: likely

#### Sheet offers only "Chemnitz"
- Screen: 09-place-button-1, both
- Where: "Regionen" group
- Problem: one chip, already picked, and nothing else: no "Überall", no distance steps, no nearby towns (COMPONENTS.md promises them). Picking a place here is a sheet with one option that cannot be changed. The code shows this branch on purpose ("No towns to narrow to", `place-sheet.tsx:89-90`), but as a state it looks unfinished.
- Fix: in this state say why in one quiet line ("Bisher nur Chemnitz. Mehr Städte kommen."), or hide the place button on the day bar while there is nothing to choose.
- Severity: medium
- Confidence: likely (may be the test data: one region, no towns)

#### Grey box behind the bed illustration
- Screen: 10-event-1, 11-places-rail, 11-place-1, light (not visible in dark)
- Where: "sleepy-bed" illustration under the day bar
- Problem: a light grey rounded rectangle sits behind the bed, sticking out left, right and below it: the picture's baked-in shadow or a half-transparent background plate. It looks like a broken image box on the near-white canvas.
- Fix: clean the asset `assets/images/illustrations/sleepy-bed.png` (remove the plate, keep at most a soft ground shadow); mapping at `src/components/screen-state.tsx:21`.
- Severity: medium
- Confidence: sure

#### "Diese Orte gehen trotzdem." is followed by an ad for your age, not by places
- Screen: 10-event-1, 11-places-rail, 11-place-1, both
- Where: the note under the bed, then the full-size age card (~375 pt tall)
- Problem: the note points at "these places", and the next thing is a story card that fills the rest of the screen. The first place appears more than a screen later. The promise and the layout disagree.
- Fix: `src/screens/feed/index.tsx:398` / row order near `:230`: in the no-events state put the age card after the deal rail (or use the `compact` one), so the note is followed by places.
- Severity: medium
- Confidence: sure

#### Letter fragments between the glass capsules
- Screen: 10-event-3, 10-event-4, 11-place-3, 11-place-5, both
- Where: the gaps between filter disc, place disc and the day strip
- Problem: titles pass behind the row and single letters show in the 8 pt gaps ("a", "Sati", "lu", "ff"), and thumbnails tint the two discs orange, pink or blue. In light 10-event-2 the place disc is solid blue from the button under it, which reads as "a place is picked" in the wrong colour.
- Fix: same as above: a soft scroll edge behind the whole pinned row dims what passes under it. Possibly a slightly stronger glass tint on `Floating` (`screen-title.tsx:224-231`).
- Severity: medium
- Confidence: likely (partly how Liquid Glass behaves)

#### Tab bar never minimises
- Screen: 10-event-2…5, 11-place-2…5, both
- Where: tab bar
- Problem: after up to five scrolls down the bar is still full size, although `minimizeBehavior="onScrollDown"` is set (`src/app/(tabs)/_layout.tsx:31`). It covers the last ~90 pt of the list in every shot.
- Fix: check on a device whether the feed's scroll view is the one the tab bar tracks (a wrapping view or `Animated.ScrollView` can break the link).
- Severity: medium
- Confidence: guess (scripted swipes may not trigger it)

#### Photo credit is loud and truncated
- Screen: 10-event-2, 11-place-2 light; 10-event-2, 11-places-rail, 11-place-1 dark
- Where: black tag bottom right of each picture: "Foto: Tichnor Brothers, P…", "Foto: J. A. F"
- Problem: the tag is as large as the meta text, black with white text, covers up to 70 % of the picture's width and still ends in "…". It competes with the plum deal sticker for attention.
- Fix: `src/components/media.tsx:113-118`: smallest type (11 pt), creator only on cards (licence on the detail page, where `PhotoCredit` has it), a softer scrim; or drop it on rail cards and keep it on the detail page if the licence allows.
- Severity: medium
- Confidence: sure

#### Stock pictures with English postcard text
- Screen: same as above, both
- Where: both rail pictures
- Problem: 1940s US postcards ("Alpena Hotel, Alpena, Michigan", "Good Food attractively served") stand for bars in Chemnitz, with their printed captions readable under the deal sticker. It reads as fake.
- Fix: content: other stock pictures, or brand art until a real photo exists.
- Severity: medium
- Confidence: likely (test data?)

#### The rail's two places are also the list's first two rows
- Screen: 10-event-2, 11-place-2 light; 11-place-2 dark
- Where: "Mit Gruppendeal" rail, then "Orte, die immer gehen"
- Problem: Maroon Bar and Satir appear as posters and, 150 pt further down, again as the first two rows with the same deal. COMPONENTS.md: "Nothing appears twice."
- Fix: `src/screens/feed/index.tsx` (rows built around `:230-266`): leave the rail's places out of the list, or drop the rail when the list follows directly.
- Severity: medium
- Confidence: sure

#### "Heute geschlossen" for a place that was open today
- Screen: 10-event-3…5, 11-place-2…5, dark
- Where: meta line (Maroon Bar, Aiko, Bologna, Burger King …)
- Problem: the light run, a little later, shows the same places with "Öffnet 18 Uhr" / "Öffnet 9 Uhr", so they have hours every day. Late in the evening `hoursLabel` falls through to "Heute geschlossen" once today's span is over, which says "closed all day".
- Fix: `src/components/hours.tsx:36-39`: after closing, say "Schon zu" or "Öffnet morgen 9 Uhr" (`state.next` with `day === 1`); keep "Heute geschlossen" for a day without a span.
- Severity: medium
- Confidence: likely

#### "Zeiten unbekannt" on most rows
- Screen: 10-event-3…5, 11-place-2…5, both
- Where: meta line
- Problem: roughly two of three rows end in "Zeiten unbekannt". The design doc says a line never carries a "we don't know"; here it is the most repeated phrase on the screen.
- Fix: `src/screens/feed/event-card.tsx:81-89` (`placeMeta`): leave the unknown case out of card and row meta; the place page has the look-up row for it.
- Severity: medium
- Confidence: sure

#### Meta line changes its order from row to row, and "€€" is on every row
- Screen: 10-event-3…5, 11-place-2…5, both
- Where: meta line
- Problem: "Öffnet 18 Uhr · Bar · €€" on one row, "Bar · €€ · Zeiten unbekannt" on the next: the category jumps between first and second place, so the column cannot be scanned. Every single row says "€€", which tells nothing. In dark "Heute geschlossen · Café · Esse…" is cut off.
- Fix: `placeMeta` (`event-card.tsx:81-89`): always category first, then the hours; show the price level only when it is not the default; with "Zeiten unbekannt" gone the truncation goes too.
- Severity: medium
- Confidence: sure

#### A wall of the same orange tile
- Screen: 10-event-3…5, 11-place-2…5, both
- Where: row thumbnails
- Problem: about 60 % of rows carry the identical orange wine-glass tile, most of the rest the orange fork and knife. The thumbnail takes 52 pt of every row and says only what the meta line already says ("Bar"). At this size the art's second circle sits on the glass's right shoulder and reads as a bump or an ear, not as a design.
- Fix: for rows without a photo use a smaller, simpler mark (category glyph on the soft colour, no circles) or drop the thumbnail and lead with a 28 pt glyph; `brandArtFor` in `src/constants/theme.ts`, drawn by `src/components/media.tsx`.
- Severity: medium
- Confidence: likely

#### Place brand art loses its top half in dark
- Screen: 10-event-3…5, 11-place-2…5, dark
- Where: row thumbnails
- Problem: place art has an ink ground (`#2A0A1E`) on a dark card (`#1C1619`): the upper third of the tile melts into the card, so the tile looks like an orange blob with no top corners instead of a rounded square. In light the square is clear.
- Fix: in dark give place art a lighter ground or a hairline edge (`brandArt` in `src/constants/theme.ts`); the doc says "the same in light and dark", which is what breaks here.
- Severity: medium
- Confidence: sure

#### Deal line cut off: "1 große Portion Nachos…"
- Screen: 10-event-3, 11-place-3 light; 10-event-3, 11-place-2 dark
- Where: Zur Südkurve, third line
- Problem: the one line that sells the row ends in "…" before saying what the deal is. "ab 4 Pers.: 1 Runde Shots", "1 Eintritt gratis" also read stiffly with the leading "1".
- Fix: allow two lines for the deal line in rows, and shorten the prefix ("Ab 4: Runde Shots aufs Haus"); teaser built by `teaserFor` (`event-card.tsx:42`).
- Severity: medium
- Confidence: sure

#### The list ends without a word
- Screen: 11-place-5, dark
- Where: after "Espitas Chemnitz"
- Problem: the alphabetical list stops at "E" (`PLACE_CAP`, `convex/feed.ts:268`) and then there is only empty canvas: no "Alle Orte", no hint that there is more, no closing line.
- Fix: a closing row "Alle Orte auf der Karte" / "Mehr Orte suchen" after the last row (`src/screens/feed/index.tsx`, after the places rows near `:266`).
- Severity: medium
- Confidence: likely

### Karte, Pläne, Konto, Suche

#### Pinned glass controls sit on list text without an edge fade
- Screen: 02-map-1 light (feed, places list)
- Where: filter button, pin button and day capsule at y≈65–110 pt
- Problem: The row under the controls is half visible ("Café im Weltecho" is sliced through by the capsule, readable neither above nor below). Glass refracts the orange brand art into smears on both round buttons.
- Fix: same top fade as above, extended to the bottom edge of the pinned row, so content dissolves before it reaches the controls.
- Severity: medium
- Confidence: sure

#### Day row is cut mid-word behind a chevron
- Screen: 02-map-1 dark ("Woc|>"), 02-map-1 light ("Woche|>")
- Where: day capsule, right end
- Problem: The third day label is clipped mid-letter and a chevron is drawn over it. It reads as truncation, not as "scroll for more". In dark the fade is nearly invisible, so the letters just stop.
- Fix: in `DayBar`, size segments so the clip falls between labels, or widen the fade to ~24 pt and keep the chevron outside the text. With the locate button in the row (map) there is only room for two full labels: show two and a clean fade.
- Severity: medium
- Confidence: sure

#### Empty hint is a two-line pill with weak text over the map
- Screen: 02-map-1 dark
- Where: glass capsule under the day row, "Heute ist nichts auf der Karte. Schau aufs Wochenende."
- Problem: (1) The text wraps to two lines inside a full-radius capsule, so the shape becomes a fat lozenge, wider (383 pt) than the control row above it. (2) Text is `secondaryLabel` on glass over a busy map: grey on grey-teal, a map label and a POI glow show through the first line. (3) It tells you to look at the weekend but is not tappable.
- Fix: `src/screens/map/index.tsx:118-129`: tone `label` instead of `secondaryLabel`; shorten `map.emptyTonight` (`src/i18n/de.ts:146`) to one line, e.g. "Heute ist hier nichts los." and add a real "Wochenende" action (a tappable chip that switches the day), or make the whole pill a button.
- Severity: medium
- Confidence: sure

#### Second round button: unclear icon
- Screen: 02-map-1 (both)
- Where: second circle in the pinned row (pin on a stick)
- Problem: A bare map pin next to the filter button does not say what it toggles (events vs places?). On the map tab a pin icon is doubly ambiguous. It also looks selected in dark only because of the map tint behind it.
- Fix: if it switches Events/Orte, use a two-segment control with labels, or an icon that changes with state plus a selected fill (`selected`/`onSelected` ink).
- Severity: medium
- Confidence: guess (function inferred from the screenshot)

#### Title says "Noch nichts vor." above a poster asking "Worauf hast du Lust?"
- Screen: 03-plans-1 (both)
- Where: display title and poster title
- Problem: Two display-font headlines within 180 pt, both the same weight, the second one larger in visual mass. No clear hierarchy: the eye lands on the poster and the page title becomes noise. In dark a third header ("Heute Abend") follows.
- Fix: in the starter state either drop the poster title to `title` size in system font, or make the page title the question and the poster carry only art, body and buttons.
- Severity: medium
- Confidence: sure

#### Poster gradient ends in a dark smudge in the corner (light)
- Screen: 03-plans-1, 04-account-1/2 light
- Where: bottom-right corner of the poster
- Problem: The pink runs into a saturated plum only in the last ~60 pt of the corner. It looks like a dirty or burnt corner, not a gradient. On Konto the grey "Lieber per E-Mail-Link" and on Pläne the dark "Was geht heute?" sit on the changing part, so their contrast varies along the word.
- Fix: start the plum earlier and end it softer (lower end opacity), or keep text off the gradient's last third. Dark mode has the same gradient and looks fine.
- Severity: medium
- Confidence: sure

#### "Worauf hast": word gap too tight in the display font
- Screen: 03-plans-1 (both)
- Where: poster title, first line
- Problem: The space between "Worauf" and "hast" is about as wide as a letter gap ("Woraufhast"). Same in the page title "Noch nichts vor." and on Konto "Bist du mitda?" to a lesser degree. Negative tracking on Unbounded eats the word space.
- Fix: loosen `letterSpacing` on the display variants by ~0.5 pt, or add word spacing where the platform allows (`src/constants/theme.ts`, display type tokens).
- Severity: medium
- Confidence: sure

#### Rail with one card leaves 40 % of the row empty
- Screen: 03-plans-1/2/3 dark
- Where: "Heute Abend" rail
- Problem: One 232 pt card and then 155 pt of black. A rail implies more to the right; here there is nothing.
- Fix: when `picks.length === 1`, render the card full width (or as a row) in `src/screens/plans/index.tsx:383-392`.
- Severity: medium
- Confidence: sure

#### "Läuft gerade 23:00" and "Heute Abend" after midnight
- Screen: 03-plans-1/2/3 dark
- Where: rail card meta line and section header
- Problem: "Läuft gerade 23:00 · Transit" joins a state and a start time with no separator, so it reads as "runs at 23:00". The header says "Heute Abend" for something already running at night.
- Fix: "Läuft gerade · seit 23 Uhr · Transit" or drop the time while it runs (`src/screens/plans/cards.tsx`, `RailPoster`). Header: use the same "Heute Nacht" wording the feed uses after midnight.
- Severity: medium
- Confidence: likely (night-run timing, but the string join is real)

#### "Places" next to "Orte": two words for the same thing
- Screen: 03-plans-1 (both), 04-account-2 (both), 05-search-* (both)
- Where: "Places, von denen du hörst", "Du hast einen Place? Trag ihn ein" vs search field "Events und Orte", header "Orte", sticker "Ort"
- Problem: The app says "Place" in two rows and "Ort" everywhere in search. Pick one.
- Fix: `src/i18n/de.ts:347` (`followingHint`), `src/i18n/manage/shell.ts:213` (`accountJoin`). "Orte, von denen du hörst" and "Du hast einen Laden? Trag ihn ein" (Laden fits bars and clubs better than Ort).
- Severity: medium
- Confidence: sure

#### Row icons are small and faint
- Screen: 03-plans-1, 04-account-1/2 (both)
- Where: leading icons of `ListRow`
- Problem: ~17 pt glyphs in secondary grey next to 20 pt semibold two-line titles. They look like bullet marks, and the filled ones (crew, bell, house) and outlined ones (calendar, gear, shop) are mixed in one list.
- Fix: one style (all outline or all fill), ~22 pt, tone `label`; or tinted icon tiles as in iOS Settings. `ListRow` in `src/components/form.tsx`.
- Severity: medium
- Confidence: sure

#### "Lieber per E-Mail-Link" looks disabled
- Screen: 04-account-1/2 (both)
- Where: bottom of the poster
- Problem: Muted grey-plum, semibold, on the gradient. In light it is mid-grey on pink turning plum; in dark grey on plum. It is a real third sign-in path but reads as inactive text. There are also ~40 pt above it and ~45 pt below, so it floats.
- Fix: poster `fg` colour (as "Was geht heute?" on Pläne uses, `src/screens/plans/index.tsx:380`), or underline it; reduce the gap above to `space.md`. `src/components/sign-in.tsx` (`emailToggle`).
- Severity: medium
- Confidence: sure

#### Legal note: small, low contrast, bad break
- Screen: 04-account-1/2 (both)
- Where: under the Google button
- Problem: ~12 pt grey on pink (light) is at the edge of readable; the underlined links are the same grey. Three centred lines with a ragged shape, the second line starts with a link and the last ends in "Datenschutz." alone-ish.
- Fix: footnote size at poster `fg` with reduced opacity ≥ 4.5:1 on the poster's lightest and darkest stop; shorter copy on two lines: "Mit der Anmeldung akzeptierst du die Nutzungsbedingungen. Mehr im Datenschutz." (`LegalNote note="signIn"`).
- Severity: medium
- Confidence: likely (contrast not measured)

#### Rows: value shown as subtitle, single-line rows are shorter
- Screen: 04-account-2 (both)
- Where: Alter / Zuhause / Einstellungen
- Problem: "Alter" and "Zuhause" are 69 pt tall with "Nicht angegeben" under the title; "Einstellungen" is 46 pt. Three rows, two heights, and "Nicht angegeben" twice reads as an error list. Settings is also a different kind of thing than two profile fields.
- Fix: value trailing on the right in secondary ("Alter … Angeben ›") so all rows are one line, and move "Einstellungen" into its own section or together with "Du hast einen Place?".
- Severity: medium
- Confidence: sure

#### Display title looks washed out at the top
- Screen: 05-search-1, 05-search-results-1 (both)
- Where: "Wohin geht's?"
- Problem: Compared with "Dein Konto." and "Noch nichts vor." the title has a vertical gradient: the upper third of the letters is lighter (grey-plum in light, grey in dark). Looks like the native bar's scroll edge effect lying over the title while the content is at rest.
- Fix: the search tab keeps a native bar for the field (README 2026-11-27 item 4). Push the display title below the bar's edge-effect zone or turn the top edge effect off for this screen (`src/screens/search/index.tsx`, stack options of the search route).
- Severity: medium
- Confidence: likely

#### Two questions and three magnifiers in the idle state
- Screen: 05-search-1 (both)
- Where: title "Wohin geht's?", message "Wonach suchst du?", icons
- Problem: The page asks twice in different words, and shows a magnifier in the message, in the field, and (with the keyboard) on the return key. The message icon is also thin and small (≈22 pt) against a 20 pt bold title.
- Fix: drop the message title and icon; keep one muted line ("Ein Name, ein Wort oder eine Kategorie.") or, better, fill the idle state with something useful: recent searches, "Gerade beliebt". `src/screens/search/index.tsx:159`, `src/i18n/de.ts:300`.
- Severity: medium
- Confidence: sure

#### Chips offer only event categories
- Screen: 05-search-1 (both)
- Where: chip row (Quiz, Musik, Party, Kultur, Comedy…)
- Problem: The field says "Events und Orte", but there is no chip for place kinds (Bar, Club, Café). Typing "bar" returns only places, so place kinds are clearly a main use. The row is also clipped at "Comed" with no fade, the same mid-word cut as the day row.
- Fix: add place kinds or an Events/Orte switch; end the row with a fade (`src/screens/search/index.tsx:147`).
- Severity: medium
- Confidence: likely

#### Photo credit overlay is truncated and crude
- Screen: 05-search-results-1/2 (both)
- Where: bottom-right of each photo, "Foto: J. A. Fagan Publishing Co., Madison,…", "Foto: Tichnor Brothers, Publisher · Public…"
- Problem: A square-cornered black box flush in the corner, cut off with "…" so the licence is lost (an attribution that drops the licence is not a full attribution). Its left edge lands in the middle of the picture at a random x per card. In light it also sticks out ~1 pt past the photo's right edge on the postcard images.
- Fix: `src/components/media.tsx:117-118`: on cards show only the creator, shortened ("Foto: Tichnor Bros."), in a small rounded chip inset `space.sm` from the corner; keep the full credit with licence on the detail page (`PhotoCredit`, `src/components/media.tsx:233`). Goes away entirely for places if brand art replaces stock photos.
- Severity: medium
- Confidence: sure

#### "Zeiten unbekannt" on most results, and the meta order changes
- Screen: 05-search-results-1/2 (both), 02-map-1 light
- Where: card meta line
- Problem: Four of five results say "Bar · €€ · Zeiten unbekannt". Repeating a gap in our data on every card is a small "Dead Room". When hours are known the status comes first ("Öffnet 17 Uhr · Bar · €€"), when unknown it comes last, so the kind jumps between first and second position and the column cannot be scanned.
- Fix: leave the hours part out when unknown (`src/components/hours.tsx:27`, `src/i18n/hours.ts:8`), and keep one order: kind · price · status.
- Severity: medium
- Confidence: sure

#### Plus button: thin, grey, unlabelled
- Screen: 05-search-results-1/2 (both), 02-map-1 light
- Where: right side of each card/row
- Problem: A 24 pt outlined circle-plus in secondary grey. It is the main action on the card but the faintest element, and "+" does not say what gets added (plan? saved?). Visual size is well under 44 pt; I cannot see the hit area.
- Fix: label tone and ~28 pt glyph, verify `hitSlop` to 44 pt; consider the bookmark/"merken" metaphor if that is what it does.
- Severity: medium
- Confidence: likely

### Settings and sign-in

#### Haptik row uses a different type scale than every other row
- Screen: 20-settings, 20-settings-2, both
- Where: the "Haptik" card vs. "Wochenend-Drop", "Tipps wieder zeigen", the legal rows
- Problem: `ListRow` titles are 17 pt semibold with a 15 pt subtitle; the Haptik row (`SwitchRow`) is 17 pt regular with a 12 pt caption. Two cards apart, the same kind of thing (title + explanation) is drawn in two styles, and the Haptik hint is the smallest text on the page although it is as long as the others.
- Fix: give `SwitchRow` the row's type (title `headline`, hint `subhead`), or the reverse, but one of them. `src/components/form.tsx:169-190` (the SwiftUI `Switch label` + `Caption`).
- Severity: medium
- Confidence: sure

#### Chevrons on rows that do not open a page
- Screen: 20-settings, 20-settings-2, both
- Where: "Tipps wieder zeigen", "Mitteilungen in den Handy-Einstellungen", "Kontakt"
- Problem: all three show the push chevron. "Tipps wieder zeigen" resets and shows a toast (no page), the notifications row leaves the app for iOS Settings, Kontakt opens the mail app. The chevron promises a page each time.
- Fix: `accessory="external"` on the notifications and Kontakt rows, no accessory (or a plain/tonal button look) on the tips reset. `src/screens/account/mine.tsx:127` and `:147-156`; Kontakt is further down in the same file.
- Severity: medium
- Confidence: likely (did not check which accessories `ListRow` draws by default for `onPress`)

#### "Danke an" is half a sentence
- Screen: 20-settings-2, both
- Where: "Rechtliches & Kontakt", fifth row
- Problem: the row title reads "Danke an" and stops. It looks like a truncated string. Its icon is the generic info circle.
- Fix: "Danke an …" is still odd as a label; "Credits" or "Danke" reads complete. Icon: a heart (`heart`) fits better than `info.circle`. `src/i18n/de.ts:470`.
- Severity: medium
- Confidence: sure

#### "Lieber per E-Mail-Link" looks disabled, most of all in dark
- Screen: 21-welcome, 23-nudge, 22 ("Andere Optionen"), dark more than light
- Where: text link under the legal note
- Problem: grey semibold on the plum glow (dark) is roughly 4:1 and reads as an inactive control; it is also the only way in for people without Apple/Google. In light it is fine on the left, weaker toward the plum corner.
- Fix: use the poster's `fg` at full strength (or underline it like the legal links) instead of `tone="secondaryLabel"`. `src/screens/welcome/index.tsx:57-58`, `src/components/sign-in.tsx:387`.
- Severity: medium
- Confidence: likely (contrast estimated by eye)

#### Send button is smaller than the field above it
- Screen: 22-welcome-email-1, both
- Where: field (52 pt) and "Login-Link schicken" (44 pt)
- Problem: the field is `control.lg`, the button the default `md`; on the poster one screen earlier the provider buttons are 52 pt. The stacked pair has two heights and the primary action is the smaller one. FOUNDATIONS: brand-screen buttons are `lg`.
- Fix: the large size on this `Button`, `src/components/sign-in.tsx:370`.
- Severity: medium
- Confidence: sure

#### Empty band at the bottom of every sheet
- Screen: 23-nudge, 25-age, 26-region, 27-home, both
- Where: below the last line
- Problem: 55–75 pt of nothing under the last element, in which the blurred tab bar icons show as ghosts. The sheet looks taller than its content.
- Fix: bottom padding = home-indicator inset + `space.lg`, not more; check `Sheet`'s bottom room on iOS 26 (the floating sheet already has its own margin).
- Severity: medium
- Confidence: likely

#### The same sentence three times
- Screen: 25-age, both
- Where: subtitle, poster card, fine print
- Problem: "Monat und Jahr reichen. Dann zeigen wir dir nur, wo du auch reinkommst." is followed 200 pt lower by a card saying "Monat und Jahr, und du siehst, was drin ist." The card costs ~137 pt and, before a pick, shows only a lone "?" in display type. The sheet covers three quarters of the screen for two wheels.
- Fix: show the card only once month and year are picked (it then carries the age number, which is its point), with `Appear`; or give the empty card other words. `src/screens/age/index.tsx`, `src/i18n/de.ts:593`.
- Severity: medium
- Confidence: sure

#### Disabled "Passt" is see-through
- Screen: 25-age, both
- Where: primary button
- Problem: the disabled state is the button at reduced opacity, and on glass the blue smear of the feed shows through its left half: the button is two-toned (blue left, lilac right). White on that lilac is about 2:1.
- Fix: on glass, a disabled button needs an opaque look (`fill` background with `tertiaryLabel` text) instead of opacity. `Touchable` / `Button` disabled style.
- Severity: medium
- Confidence: sure

#### A picker with one option
- Screen: 26-region, both
- Where: the card with the single "Chemnitz" chip
- Problem: one picked chip alone in a full-width card. Nothing to choose, no hint that more is coming, and the card is mostly empty (chip 96 pt wide in a 339 pt box).
- Fix: with one region, do not offer the sheet (hide its entry in Konto), or add a line "Mehr Städte kommen. Welche fehlt dir?" with the waitlist link. `src/screens/account/region.tsx:12-23`.
- Severity: medium
- Confidence: sure

#### Grammar: "Mein Standort verwenden"
- Screen: 27-home, both
- Where: the location row
- Problem: accusative is missing. It must be "Meinen Standort verwenden".
- Fix: `src/i18n/de.ts:546`.
- Severity: medium
- Confidence: sure

#### Field and row have different shapes and opposite tones
- Screen: 27-home, both
- Where: the text field and "Mein Standort verwenden" under it
- Problem: the field is a rounded rectangle (~12 pt radius, 41 pt high), the row under it a capsule (44 pt high). In light the field's fill is almost the sheet's own colour (hard to see where to tap) while the row is near white; in dark the field is lighter than the sheet and the row is black. Two neighbouring controls, nothing in common. The email field on the poster is a capsule, so fields also differ between screens.
- Fix: one shape for both (the `Field` radius), and the location row as a `tonal` button or a row on the same fill as the field. `src/screens/home/index.tsx:131-145`.
- Severity: medium
- Confidence: sure

### Sheets, report, Überrasch mich, Drop

#### Feed bleeds through the glass sheet as coloured blobs
- Screen: 28-filter, 28-filter-2, both (worse in light)
- Where: whole sheet body; behind "Events" (pink/brown bed blob), behind "Club" and "Extras" (green blob), under the blue button (a second blurred blue shape, offset left and below), bottom 75 pt (ghost of the tab bar icons)
- Problem: the glass sheet is transparent enough that the feed's illustration, the green blob character and the age card's blue button stay recognisable shapes behind the controls. The green patch sits exactly behind the "Club" chip and makes it look selected or coloured; the blue smear under "30 Sachen zeigen" reads as a misplaced shadow of the button; the upper third of the sheet is grey and the lower two thirds pink, so the sheet has a visible horizontal colour seam at about y=420 pt. It looks unintended, not like "glass".
- Fix: this is the system glass on a tall sheet over saturated content. Options: (a) give tall `ask` sheets with many controls a faint own tint layer so shapes blur into one tone (a `colors.background` at ~60-70 % under the content; the docs forbid a hand-set background, so this is an owner decision), or (b) open the filter at a large detent, where iOS 26 makes the sheet material more opaque by itself. `src/constants/theme.ts` (`sheetScreenOptions`, `liquidGlass`), `src/components/sheet.tsx:126-132`.
- Severity: medium
- Confidence: sure (that it looks messy); likely (the fix)

#### Section labels are indented 4 pt against the title and the chips
- Screen: 28-filter, 29-place, both
- Where: "Was", "Extras", "Für dich" (filter); "Regionen" (place)
- Problem: the sheet title, the segmented control and the chips start at x≈31 pt; the group labels start at x≈35 pt. Three left edges in one column. In the place sheet it is worse: "Ort suchen" (field label, x≈31) and "Regionen" (x≈35) sit right under each other with different insets.
- Fix: `SectionHeader` adds `paddingHorizontal: space.xs` for `level="group"` (`src/components/card.tsx:40`), meant for headers above rounded `Section` cards. In a sheet above chips it should be flush: give `SectionHeader` a `flush` prop (or drop the inset in `Group`, `src/screens/feed/filter-sheet.tsx:19-26`).
- Severity: medium
- Confidence: sure

#### "Zurücksetzen" nearly invisible when disabled, worst in dark
- Screen: 28-filter, both
- Where: plain button under "30 Sachen zeigen"
- Problem: with no filter set it is disabled and drawn as faded blue. Light: pale blue on pink glass, weak. Dark: dark blue on near-black, close to unreadable (roughly 2:1). It also still looks like a link, just a broken one.
- Fix: the comment says it is kept for the sheet's height (`filter-sheet.tsx:62-71`). Keep the room but make the disabled state `tertiaryLabel` grey instead of translucent accent (the one disabled look lives in `Touchable`/`Button`), or keep the room and hide the label (opacity 0) until a filter is set, then fade it in.
- Severity: medium
- Confidence: sure

#### The age card's title smears through the sheet's top edge
- Screen: 29-place, 29-place-2, both
- Where: behind the grabber and above "Wo soll's sein?"
- Problem: the feed card's display title "Was geht für dich?" sits exactly at the sheet's top edge: its upper half is sharp above the sheet, its lower half is a dark blurred smear inside it, right behind the grabber and touching the sheet title. Two Unbounded headlines collide. The blue "Alter angeben" button also shows as a blue blob exactly behind "Regionen", which then looks highlighted.
- Fix: same cause as the filter sheet (clear glass over busy content). A small sheet over the feed needs a stronger dim/tint. See first finding.
- Severity: medium
- Confidence: sure

#### "Regionen" with one chip that is already picked
- Screen: 29-place, both
- Where: group under the search field
- Problem: the sheet asks "Wo soll's sein?" and offers exactly one answer, "Chemnitz", already selected. Tapping it does nothing useful. The docs describe "Überall", distance steps and nearby towns; with no towns listed the sheet falls back to a list of regions that has one entry. The sheet looks unfinished.
- Fix: `src/screens/feed/place-sheet.tsx:88-92`: with a single region and no towns, either hide the pin button on the day bar, or show the distance steps (Überall / 2 km / 5 km …) that work without towns. At least don't render a one-item choice.
- Severity: medium
- Confidence: likely (may be test data: only one region with nothing in its towns)

#### Illustrations carry a flat grey shadow that looks dirty on the light canvas
- Screen: 30-why, 29-place (bed), 33-drop (clock), light
- Where: sleepy bed (a grey rectangle about 4 pt wider than the bed on each side and below), clock (a grey crescent under it)
- Problem: the art has an opaque mid-grey shadow baked in. On the warm off-white canvas it reads as a grey box behind the bed, like a badly cut-out picture. In dark mode the shadow disappears, so the same art looks clean there.
- Fix: re-export `assets/images/illustrations/sleepy-bed.png` and `clock.png` without the shadow shape, or with a soft translucent one (alpha), so it tints with the canvas.
- Severity: medium
- Confidence: likely (judged from the screenshot, the PNG was not opened)

#### "Zeiten unbekannt" on cards
- Screen: 30-why-2, 32-surprise, 32-surprise-2, both
- Where: meta line of place cards and rows ("Bar · €€ · Zeiten unbekannt")
- Problem: the design rule for the deciding line is "never a we-don't-know". Here it is on four of five cards; in the "Mit Gruppendeal" rail it is also the part that gets cut off ("Zeiten un"). Repeated negative info makes the list look empty-handed.
- Fix: leave the hours part out of the card's meta line when unknown (`hoursLabel` in `src/components/hours.tsx`; the place page already has the look-up row).
- Severity: medium
- Confidence: sure (that it shows); owner call whether to drop it

#### "Melden" is filled and active with nothing picked
- Screen: 31-report, both
- Where: the blue button
- Problem: no reason is selected, yet the primary button is fully blue. Tapping it gives an error line ("needReason"). COMPONENTS.md: "Primary not ready: `disabled` on the Button", and the motion vocabulary has "Ready: button goes from disabled to filled".
- Fix: `src/components/report-sheet.tsx:81`: `disabled={!reason || (dsa && !note.trim())}`; the `needReason` error then never shows.
- Severity: medium
- Confidence: sure

#### Large gap between the form card and the button, then an empty lower third
- Screen: 31-report, both
- Where: between the card's bottom edge (y≈619 pt) and "Melden" (y≈671 pt); below the button to the screen bottom
- Problem: 52 pt between card and button (section gap 24 + reserved status line ~20 + gap 8), more than twice the page's rhythm, and then about 160 pt of nothing. The button floats in the middle of the screen, tied to neither the form nor the bottom edge.
- Fix: the reserved `StatusLine` makes the gap (`report-sheet.tsx:79-82`). On a page the docs say the line should take room only when it appears and the rest glides (`reserve` is for sheets and glass): drop `reserve` here. Optional: pin the button at the bottom above the keyboard, as `NameBar` does.
- Severity: medium
- Confidence: sure

#### The three pills are system grey with regular 17 pt text: off-palette and unlike every other chip
- Screen: 32-surprise, both (worse in light)
- Where: "4 Leute ⌄", "€€ pro Kopf ⌄", "Lust auf ⌄"
- Problem: in light the pills are a cool neutral grey (about #CFCDCF) on the warm tinted canvas, clearly darker and colder than the app's own `fill` chips (#EEE6EA) seen in the filter sheet and report page. The label is regular weight at body size, while chips use semibold 15 pt. They are the first thing under the title and look like a different app. Dark is closer but still regular weight.
- Fix: `src/components/menu-pill.ios.tsx:17-29`: the SwiftUI `bordered` style with a hierarchical tint gives system grey. Set `tint` to the theme's ink so the bordered fill is ink-tinted, and add `font` modifiers (subheadline, semibold) on the label `Text` to match `type.label`.
- Severity: medium
- Confidence: sure

#### "Neu mischen" covers the next card's picture and credit
- Screen: 32-surprise, both
- Where: floating blue button, bottom centre
- Problem: on the first screen it sits in the middle of the second card's photo, 6 pt above its credit tag, and hides the place's sign ("G-A-Y" letters in dark). A solid blue capsule with a shadow on a photo is the most prominent thing on the page, more than the first result. With only three single picks ("Heute ist wenig los") reshuffling is also the least likely next action.
- Fix: `src/screens/surprise/index.tsx:421-425`. Options: a glass capsule with the accent tint (PLATFORMS "Primary action": floating `GlassView` capsule), or in the `single` case show it as a tonal button at the end of the list instead of floating.
- Severity: medium
- Confidence: likely

#### Stock postcards with their own lettering clash with the overlays
- Screen: 32-surprise, 32-surprise-2, light ("POST CARD / STAMP HERE" back side for Evil Fly; "Hotel Carmen, Sturgeon Bay, Wisconsin")
- Where: card pictures
- Problem: a card for a Chemnitz bar shows the back of a US postcard with an address block, or a hotel's name in another state. With the "Ort" pill on top of that text it looks like a wrong picture, not a mood picture.
- Fix: content: filter the stock pool to pictures without lettering, or use brand art when no real photo exists (the rule in FOUNDATIONS "Missing image → brand fallback").
- Severity: medium
- Confidence: likely (may be placeholder data)

#### "Zum Feed": tech word, and the same thing as the back button
- Screen: 33-drop, both
- Where: tonal button under the message
- Problem: "Feed" is not a word the app uses anywhere else (the tab is "Entdecken"; other empty states say "Was geht heute?", `de.ts:352, 848`). The button also only calls back, 430 pt below a back button that does the same.
- Fix: i18n `drop.toFeed` (`de.ts:740`, and `surprise.toFeed` `de.ts:119`): "Was geht heute?" Better next step for this state: "Sag mir Bescheid" (a reminder for Thursday 17:00), if notifications exist.
- Severity: medium
- Confidence: sure

### Gemerkt, Crew, Folge ich, fallbacks, venue gate

#### "Folge ich" empty state has a small icon where its siblings have an illustration
- Screen: 36-following, both (compare 34-saved, 35-crew)
- Where: centre block under the page title
- Problem: Gemerkt shows the heart stool and Crew the lips sofa at 120 pt; Folge ich shows a 28 pt black bell glyph. Next to the other two it reads as an unfinished or error-style state, although it is the same kind of friendly guest state. BRAND.md lists an illustration per friendly empty state and has none for following.
- Fix: give `following` its own illustration (not pink: the two neighbours are both pink, and BRAND.md asks for a mix) and pass it in `src/screens/crew/follow.tsx:173` and `:178` instead of `icon="following"`. New art goes into the `illustrations` map in `src/components/screen-state.tsx:20`.
- Severity: medium
- Confidence: sure

#### "Folge ich" is printed twice
- Screen: 36-following, both
- Where: page title "Folge ich" (display) and the message title "Folge ich" 75 pt below it
- Problem: the guest message reuses the page title as its headline (`title={t('social.crew.following')}`), so the same two words appear twice and the headline says nothing. Gemerkt and Crew have a real sentence there.
- Fix: a headline of its own in `src/screens/crew/follow.tsx:173`, e.g. "Nichts mehr verpassen." with a new key in `src/i18n/social/crew.ts` near line 29.
- Severity: medium
- Confidence: sure

#### Empty states hang in the top half, the bottom half of the screen is empty
- Screen: 34-saved, 35-crew, 36-following, both
- Where: whole page below the message button
- Problem: the block is top-aligned under the title with `paddingVertical: space.xxxl`. Content ends at about 49 % (36), 56 % (34) and 62 % (35) of the screen height, and the rest is blank. The feed's empty state is centred in the visible space (BRAND.md "centred in the space below the day bar"); these three are not, so they look top-heavy and each sits at a different height.
- Fix: wrap the `Message` in `VisibleCenter` (`src/components/screen-state.tsx:117`) in `src/screens/list/index.tsx:219-228`, `src/screens/crew/index.tsx:117-132` and `src/screens/crew/follow.tsx:173-183`. `VisibleCenter` subtracts the tab bar height, which these pushed pages do not have, so check the centring by eye. In `MyLists` it would sit inside `Swap`; its own comment says it must not sit inside a moving parent, so check that too.
- Severity: medium
- Confidence: sure (that it is off), likely (the fix)

#### The sign-in button is the quietest thing on the screen
- Screen: 34-saved, 35-crew, 36-following, both
- Where: "Eigene Liste starten" / "Anmelden" capsule
- Problem: the only action on the page is a tonal capsule: pale grey-pink on a near-white canvas in light, dark grey on black in dark. It has less weight than the illustration and the headline, and there is no filled control on the screen at all (the rule allows 1 to 2). For the step that gets a guest signed up it is too quiet.
- Fix: let `Message` take a variant for its action and use `filled` on these guest states; `src/components/screen-state.tsx:77` hardcodes `variant="tonal"`. Keep tonal for "Zum Feed" style secondary empties and for errors.
- Severity: medium
- Confidence: likely (a design call for the owner)

#### Crew says the same thing three times
- Screen: 35-crew, both
- Where: subtitle, message headline, message body
- Problem: "Wer mit Account bei deinen Plänen abstimmt, ist drin. Von allein, keiner muss wen adden." / "Deine Crew findet sich von allein" / "Wer bei deinen Plänen abstimmt, landet hier." Three statements of one fact on an otherwise empty page, 12 lines apart.
- Fix: while the page is empty or the user is a guest, drop the subtitle (`src/screens/crew/index.tsx:109`) or shorten the message body to what is new: "Dafür brauchst du ein Konto." (`src/i18n/social/crew.ts:40`).
- Severity: medium
- Confidence: sure

#### Opening /save or /follow without an id replaces the page underneath with the error screen
- Screen: 38-save, 39-follow, both
- Where: behind the sheet
- Problem: instead of the feed there is a full-screen "Hier wird gerade gebaut. Etwas ist bei uns schiefgelaufen, nicht bei dir." with a retry button. 37 and 40, taken the same way, show the healthy feed. So the two sheets that query with an undefined id seem to take the screen below down with them.
- Fix: do not run the query without an id (`'skip'`) in `src/screens/crew/follow.tsx:137` and `src/screens/list/index.tsx:149`; render the fallback instead.
- Severity: medium
- Confidence: guess (the cause is inferred from which two shots show it; it could also be a backend hiccup in that minute of the tour)

#### That error screen: Wi-Fi-off icon with "our fault, not yours" copy
- Screen: 38-save, 39-follow, both
- Where: error message behind the sheet
- Problem: the icon is `wifi.slash` (no connection), the text says something broke on our side. The icon contradicts the text and sends people to check their network. Also "Noch mal versuchen" here but "Nochmal versuchen" in `src/i18n/de.ts:50` and "nochmal" in `de.ts:674`: two spellings.
- Fix: a neutral icon for the crash boundary (`src/app/(tabs)/(feed)/index.tsx:24` and the other tab boundaries), keep `offline` for real offline states. Spell it "noch mal" everywhere (Duden).
- Severity: medium
- Confidence: sure (icon and spelling), likely (file)

#### Round sheet fallback is a dead end, and its text guesses the wrong reason
- Screen: 37-round-new, both
- Where: the sheet
- Problem: "Runde aufmachen" as the title, then "Dafür ist es zu spät: Das Event läuft schon oder ist weg.", then nothing. The title still promises the action, and there is no button; the user has to know to swipe down. The redeem fallback (40) does offer a way on, so the two fallbacks differ.
- Fix: `src/screens/round/new.tsx:42`: add `actions` with one button to the feed (as `src/screens/redeem/pick.tsx:47`), and consider a title that fits the state ("Zu spät dafür.").
- Severity: medium
- Confidence: sure

#### Redeem fallback: the text says one thing, the button does another
- Screen: 40-redeem, both
- Where: body and button
- Problem: "Hier fehlt der Deal. Öffne ihn nochmal auf der Seite vom Place." and directly under it "Deals in Entdecken". The text sends you to the place page, the button to the feed. The title "Deal sichern" is the action that just failed. "Seite vom Place" is clumsy, and "nochmal" is the second spelling (see above).
- Fix: `src/i18n/de.ts:674-677`: e.g. title "Deal nicht gefunden.", body "Such ihn dir in Entdecken noch mal raus.", button "Zu Entdecken".
- Severity: medium
- Confidence: sure

#### Blue smear from the feed's button shows through the glass behind the sheet text
- Screen: 37-round-new, 40-redeem, both (strongest in light)
- Where: 37: behind the word "aufmachen" in the title; 40: behind "Seite vom Place." in the body, just above the blue button
- Problem: these short sheets are glass, and the welcome card's blue button lies right behind them. It comes through as a saturated blue blur about 150 pt wide, exactly under the text. In 40 light, the grey body text sits on light blue and loses contrast, and the blur looks like a second, ghost button above the real one. The tab bar icons also ghost through the bottom 40 pt of the sheet.
- Fix: iOS 26 glass at a small detent is this transparent by design, so the options are: give the `ask` sheets an opaque or more strongly tinted background (`backgroundColor` in `src/components/sheet.tsx:131`, sheet options in `src/constants/theme.ts:656`), or accept it. Check on a device first; the simulator renders glass more see-through than hardware in places.
- Severity: medium
- Confidence: likely (visible in all four shots; real-device strength unknown)

#### /manage/join as a guest is the same screen as /manage, with the wrong sentence
- Screen: 42-manage-join versus 41-manage, both
- Where: whole page
- Problem: the two are identical: bar title "Mein Place", "Melde dich an, um deinen Place zu verwalten." Someone who follows a link to register a place does not have one yet; nothing says they are in the right spot or what happens after signing in. COMPONENTS.md describes a story card ("So geht's weiter", the `shop` object) above the join form; the guest sees none of it.
- Fix: `src/screens/manage/layout.tsx:23` is one gate for every route below /manage. Pass an intro per route (join: "Melde dich an, um deinen Place einzutragen."), and show the join story card above the sign-in.
- Severity: medium
- Confidence: sure

#### The gate has no visual anchor: one grey sentence, then buttons, then an empty page
- Screen: 41-manage, 42-manage-join, both
- Where: content from 110 pt to 370 pt, the rest blank
- Problem: the only explanation is a single line in secondary grey at body size, about 12 pt above the Apple button. Nothing on the page has weight except the two sign-in buttons, and about 60 % of the screen is empty. Next to the consumer empties (illustration, headline, body, button) it looks like a different, plainer app. Docs do say dashboard pages use the native bar title, so the small centred "Mein Place" is as intended.
- Fix: give the intro the `label` colour or a headline of its own in the `SignIn` block, and more air above the buttons (`space.lg`); consider the dashboard's welcome art here. `src/screens/manage/layout.tsx:23`.
- Severity: medium
- Confidence: likely (a design call)

#### Google button uses a one-colour "G"
- Screen: 41-manage, 42-manage-join, both
- Where: "Mit Google anmelden"
- Problem: the "G" is drawn in ink (light) and in white (dark). Google's sign-in branding asks for the standard four-colour "G" on its button; a monochrome one is also less recognisable at a glance. In dark the button is a dark fill with a thin grey outline beside the solid white Apple button, so the pair looks unbalanced.
- Fix: use the colour "G" asset in the Google button of the shared `SignIn` component (I did not open that component, so no line). Check Google's current sign-in branding guidelines before changing it.
- Severity: medium
- Confidence: likely (the guideline is from memory, not checked here)

#### "Lieber per E-Mail-Link" does not look tappable
- Screen: 41-manage, 42-manage-join, both
- Where: text under the legal lines
- Problem: semibold grey text, the same grey as the legal copy above it, no tint, no underline, no chevron. The legal links right above are underlined, so the one real alternative action looks less like a link than the fine print does. BRAND says blue is the action.
- Fix: draw the plain button in the action colour, or as a tonal capsule (`emailToggle`, `src/i18n/de.ts:477`; the `SignIn` component).
- Severity: medium
- Confidence: sure

### Site pages inside the app

#### TestFlight intro: bottom button has no bottom safe-area inset
- Screen: 45-hallo-testflight, both
- Where: "Los geht's" button at the bottom
- Problem: button bottom edge is at about 856 pt of 874, 18 pt from the screen edge (16 pt padding). The home indicator sits in that zone, about 5 pt below the button. Other primary actions in the app keep the 34 pt inset.
- Fix: `testflight.tsx:118`: `paddingBottom: space.lg + insets.bottom` on native.
- Severity: medium
- Confidence: sure

#### "Bald als App", waitlist and "Hol dir mitda" shown to someone who is in the app
- Screen: 44-hallo, 44-hallo-2, 47-get, both
- Where: hero pill "Chemnitz · Bald als App"; mail field "Sag mir Bescheid"; 47 lead "Bald im App Store und bei Google Play. Lass deine Adresse da …"
- Problem: the pre-launch web offer is rendered unchanged in the installed app. Telling an app user the app comes soon and asking for a mail address to be told about it is contradictory.
- Fix: on native treat the app as present: in `src/screens/site/index.tsx:55` and `get.tsx:59-78` skip the `Waitlist`, the "Bald als App" pill and `JoinBar` when `process.env.EXPO_OS !== 'web'`, and offer "Zum Feed" (`router.replace('/')`) instead. Or do not register `hallo` and `get` as in-app pages and let the deep links land on the feed.
- Severity: medium
- Confidence: likely (may be accepted as "these routes are only for the web")

#### Waitlist error page: footer floats mid-screen, half the screen is empty
- Screen: 48-warteliste, 48-warteliste-2, both
- Where: below the footer, y = 660-874 pt
- Problem: the page is shorter than the screen. Poster ends at 490 pt, footer at about 660 pt, then 210 pt of blank canvas. Together with the strip on top the page is four stacked slabs (canvas, pink, canvas with footer, canvas).
- Fix: `shell.tsx:118`: `contentContainerStyle={{ flexGrow: 1 }}` and let the last content band take `flexGrow: 1` (or `justifyContent: 'space-between'`), so the poster fills the screen and the footer sits at the bottom. `src/app/warteliste.tsx:45`.
- Severity: medium
- Confidence: sure

#### Display headlines: word spaces collapse ("Abendin", "Chemnitzist", "nichttot", "Holdir")
- Screen: 43-about ("Chemnitz ist nicht tot."), 45 ("dein Abend in"), 47-get ("Hol dir mitda."), 46 ("Ihr Dienstag ist"), both
- Where: every headline set in `siteShell.type.statement`
- Problem: `letterSpacing: -1.5` at 40 pt (`theme.ts:517`) also shrinks the space character on native. Word gaps are about 5-6 pt, narrower than the letters' own counters; "Abend in" reads as one word and the d's ascender touches the i in "dir". The app's own display style uses -0.5 at 34 pt (`theme.ts:346`), `quote` and `answer` (-0.5) look fine on 43-about-2.
- Fix: on native use about -0.8 for `statement` and -1 for `closing` / `shout` (the `fluid(...)` helper already has a native value for size; do the same for tracking).
- Severity: medium
- Confidence: sure

#### "Place eintragen" button stops 10 pt short of the column edge
- Screen: 46-for-places, both
- Where: primary button under the lead paragraph
- Problem: the button runs from 16 pt to about 376 pt; the column and the paragraph above run to 386 pt. `Cta` caps the button at `site.wide` = 360 (shell.tsx:430) although its comment says "full width on a phone". On 402 pt wide phones it is neither full width nor clearly its own width; the waitlist pill on 44 and 47 does use the full 370 pt.
- Fix: shell.tsx:430: no `maxWidth` when the row is narrower than e.g. 2 × `site.wide`, or on native `alignSelf: 'stretch'`.
- Severity: medium
- Confidence: sure

### Legal pages and fallbacks

#### Display title has three different sizes across the five legal pages
- Screen: 49, 50, 52 vs 51, 53 (top shots), both
- Where: page title
- Problem: "Impressum", "Datenschutz", "Danke an" are the full 34 pt display size (cap height ~20 pt). "Nutzungsbedingungen" is shrunk to roughly 26 pt and "Partnerbedingungen" to roughly 28 pt, so siblings reached from the same list have visibly different title sizes, and the two shrunk ones also differ from each other. The shrunk titles are centred in the 41 pt line box, so they sit ~6 pt lower and closer to "Stand: November 2026" than the full-size ones (title-to-date gap looks tighter on 51/53). Both run to the last point of the right margin (ends at ~384 pt of 402), which reads as "just about squeezed in".
- Fix: `LegalPage` uses `ScreenTitle` (`src/screens/legal/index.tsx:47`), the tab-root title that is one line with `adjustsFontSizeToFit` / `minimumFontScale={0.7}` (`src/components/screen-title.tsx:39-41`). Pushed consumer pages are meant to use `PageTitle` (`src/components/page.tsx:52`, COMPONENTS.md "Pushed page"), which wraps instead of shrinking. Use `PageTitle` with `subtitle` for the date, and give the two long words a soft hyphen ("Nutzungs­bedingungen", "Partner­bedingungen") so they break cleanly onto two full-size lines. If one line is preferred, set all five to the same reduced size instead of letting each fit itself.
- Severity: medium
- Confidence: sure

#### "§" stranded at a line end, separated from its number
- Screen: 49-legal-imprint, both
- Where: heading "Verantwortlich für redaktionelle Inhalte nach § / 18 Abs. 2 MStV"
- Problem: the line breaks between "§" and "18". A paragraph sign must stay with its number; the same can happen at other widths and text sizes with "§ 5 DDG", "§ 27a UStG", "Art. 6 Abs. 1 lit. f DSGVO" (in 50-2 "lit. f / DSGVO" already breaks inside the citation), "Abs. 2", "Nr. 2".
- Fix: non-breaking spaces (` `) inside legal citations in `src/screens/legal/index.tsx` (lines 108, 110, 111, 171, 225, 241, 453 for "§"; all "Art. … DSGVO" strings). Cheapest: one `replace` in `LegalPage` before rendering, e.g. `/(§§?|Art\.|Abs\.|Nr\.|lit\.) /g` to the same with ` `.
- Severity: medium
- Confidence: sure

#### Section headings barely stand out from the body
- Screen: 49-53, both
- Where: every heading ("Kontakt", "1. Wer verantwortlich ist", "Quellen" …)
- Problem: headings are `headline` 17 pt semibold over 17 pt regular body: same size, same colour, only the weight differs. On a full screen of text (50-2, 51-2, 53-2) the structure is hard to scan; the numbered sections of Datenschutz (11+ sections) are the worst case. The gap above a heading is 24 pt and below 8 pt, same as between paragraphs (8 pt), so paragraphs and "heading + first paragraph" have the same rhythm.
- Fix: `src/screens/legal/index.tsx:61`: use `variant="title"` (22/28 bold, the role FOUNDATIONS.md names "Section titles inside content") for headings, or keep `headline` and raise the section gap to `space.xxl` (32) so sections separate by space. Two-line headings like the MStV one then also read as headings rather than bold sentences.
- Severity: medium
- Confidence: sure (observation); likely (which of the two fixes the owner prefers)

#### "Danke an" is a dangling title, and "Stand: November 2026" under it reads oddly
- Screen: 52-legal-credits, both
- Where: title block
- Problem: "Danke an" is half a sentence ("thanks to …") set as a 34 pt hero title with nothing completing it; directly below comes "Stand: November 2026", so it reads "Danke an / Stand: November 2026". The first body sentence then repeats "Danke an alle, die …". As a row label in settings "Danke an" may work; as a page title it does not. A date stamp also makes little sense on a thank-you page (the code comment says "Thanks, not a legal text").
- Fix: page title "Danke" or "Danke an alle" (`settings.credits` in i18n is shared with the settings row; give the page its own key), and let `LegalPage` skip the `legal.updated` line for credits (`src/screens/legal/index.tsx:49`, e.g. an optional `dated` prop).
- Severity: medium
- Confidence: sure

#### Privacy text describes a proxy in front of the server
- Screen: 50-legal-privacy-2, both
- Where: paragraph "Vor unserem Server steht Cloudflare … das die Verbindung verschlüsselt, Inhalte zwischenspeichert und Angriffe abwehrt"
- Problem: not visual. The project notes say hosting is Traefik with Cloudflare as DNS only (no proxy, no CDN). If that is the current state, this paragraph (and "Cloudflare" in the list of processors, `index.tsx:158`, `:263`) describes processing that does not happen. Worth checking before the lawyer pass.
- Fix: confirm the real setup, then correct `src/screens/legal/index.tsx:158` and `:263`.
- Severity: medium
- Confidence: guess (depends on the live setup; the shots only show the text)

#### The one action is a quiet grey button
- Screen: 56-no-such-page, both
- Where: "Zur Startseite"
- Problem: the only next step on an otherwise empty screen is a tonal grey capsule (light: `fill` on near-white, low presence; dark: dark grey on black). Nothing on the screen is filled, so the "max 2 brand-filled controls" budget is unused and the eye has no target. It also sits only ~52 pt from the body text and is narrow (~110 pt) in a 402 pt screen.
- Fix: `Message`'s `action` in `src/components/screen-state.tsx` renders the tonal variant; for `ScreenMessage` (whole-screen states, where the action is the only control) use the filled primary. Call site: `src/app/+not-found.tsx:21`.
- Severity: medium
- Confidence: likely (tonal may be deliberate for every `Message`; then it is a system-wide choice to revisit)

#### Grey box behind the bed illustration in light mode
- Screen: 54-confirm, 55-banned, light
- Where: bed on the "Heute steht kein Event mehr drin" empty state
- Problem: a grey rounded rectangle (~70 x 120 pt) is visible behind and below the bed, like a baked-in shadow slab or a non-transparent margin of the PNG. In dark mode it is gone. Looks like an asset bug.
- Fix: the bed asset in `src/assets/images/illustrations/` (map in `src/components/screen-state.tsx` ~l.30): re-export without the shadow plate or with a soft elliptical ground shadow.
- Severity: medium
- Confidence: likely

### Event and place detail, offline states

#### Back and menu buttons nearly invisible on the bright photo
- Screen: 61-place-1, light
- Where: glass back button (top left) and ··· (top right)
- Problem: Chevron and dots are a washed brown on peach glass, far weaker than on the event page (dark glyph on white glass). Probably the system dims controls behind a presented popover (the tip), so this goes away with the tip; if not, the glyphs fail contrast on warm photos.
- Fix: Re-check without the tip. If still weak, a short dark top scrim on the hero (also helps the status bar, next finding).
- Severity: medium
- Confidence: guess (likely a side effect of the tip)

#### Status bar and baked-in postcard caption collide; no top scrim
- Screen: 61-place-1, light
- Where: top 40 pt of the hero
- Problem: The photo is a scanned postcard with its printed caption ("…'s Cocktail Bar — The Bright Spot of the North, Alpena Hotel, Alpena, Michigan") and a handwritten "678" at the top. The white clock sits on top of the caption text, and the white status icons on light orange wood have weak contrast (battery outline almost gone). A light strip of the postcard's paper border shows at y = 0–3 pt.
- Fix: A top gradient scrim on photo heroes (FOUNDATIONS "Text over images" asks for a scrim under white text), in `detail.tsx` next to the bottom fade at :191. The picture itself is the next finding.
- Severity: medium
- Confidence: sure

#### Stock photo shows a different, named venue
- Screen: 61-place-1 and 60-event-1/2, light
- Where: hero picture and its credit
- Problem: A Chemnitz bar is shown as a 1940s postcard of a hotel bar in Alpena, Michigan, with that name printed on it. The event at Atomino (Chemnitz) shows "Strings Music Pavilion, Steamboat Springs, Colorado", and the footer credit says so in full. A guest reads the hero as "this is the place". Text baked into a picture also breaks FOUNDATIONS "Never bake text into images".
- Fix: Content pipeline, not layout: reject stock photos with visible text or of an identifiable other venue, or fall back to the brand-art band (`heroOf`, `detail.tsx:338`). May be seed data only.
- Severity: medium
- Confidence: likely (could be test data)

#### Deal box: plum fades to near black right at the perforation
- Screen: 61-place-1, light
- Where: "Gruppen-Deal / Shot-Runde" ticket, bottom of the plum part (y ≈ 420–440 pt)
- Problem: The plum fill darkens to almost black at its bottom right edge and then meets the light flamingo stub in a hard line. It reads as a dirty shadow, not as a ticket. The dashed perforation is grey on pink and barely visible.
- Fix: Flat plum (`deal`), or a much shorter and lighter gradient. Draw the perforation in ink at ~30 %.
- Severity: medium
- Confidence: sure

#### "Deal ansehen" is a grey button on flamingo
- Screen: 61-place-1, light
- Where: button in the ticket stub
- Problem: The neutral `fill` grey-lilac on the pink surface looks dull and disabled. It is the deal's only action.
- Fix: On brand surfaces use ink fill with flamingo text (`selected` / `onSelected`) or a white `surfaceRaised` capsule.
- Severity: medium
- Confidence: sure

#### Empty "Demnächst hier" takes the prime spot above the facts
- Screen: 61-place-1, light
- Where: editorial header under the deal, then ~45 pt of blank, then the cactus illustration behind the action bar
- Problem: This place has no events, yet the big display header and an illustrated empty state ("Hier ist gerade Pause.", `src/screens/place/index.tsx:163-165`) come before address, hours and everything a guest needs. The first screen ends in a header with nothing under it, and green blur from the cactus bleeds through the glass bar next to "Route" like a stain.
- Fix: With no upcoming events move the block below the facts, or shrink it to one quiet row with Follow ("Gerade nichts geplant. Folgen, dann sagen wir Bescheid"). Keep the editorial header for when there is a list.
- Severity: medium
- Confidence: likely (page did not scroll, so the rest is unseen)

#### Scrolled title block ghosts through the status bar
- Screen: 60-event-2…6, light
- Where: top 45 pt
- Problem: After scrolling, the pale-blue title block slides under the status bar. "Fr. 20:00" and the "ab 16" badge show through as faded text, and "ab 16" sits exactly behind the clock "09:41". The block's rounded bottom corners end right at the buttons' top edge, so it looks like a second, half-transparent header.
- Fix: With a transparent header and `contentInsetAdjustmentBehavior="never"` (`detail.tsx:162`) iOS draws only a weak edge effect. Once the hero has scrolled away, fade in a status-bar backing (the page background, as Android and web already get at `detail.tsx:234-236`), or give the scroll view a hard top scroll-edge effect.
- Severity: medium
- Confidence: sure

#### "Folgen" does not say whom, and floats alone
- Screen: 60-event-1/2, light
- Where: grey pill under the facts card
- Problem: A 120 pt tonal pill on its own line between two sections, with no object. Follow the venue? The artist? The organiser? It also looks like a leftover chip, since everything else on the page is a row in a card.
- Fix: Label "Atomino folgen" (the place name is known), or make it the last row of the facts card with a toggle accessory. `EventFollowButton` in `src/screens/event/index.tsx`.
- Severity: medium
- Confidence: sure

#### "Offene Runden" has no rounds; the row is a slogan
- Screen: 60-event-2, light
- Where: section "Offene Runden", row "Allein da? Mach eine Runde auf."
- Problem: The header promises open rounds, the only content is an invitation. The row title is two sentences with a full stop in headline weight, unlike every other row title on the page ("Route", "In den Kalender"). The leading figure icon is very small and narrow (about 5 × 12 pt of ink) next to the 20 pt calendar and link icons.
- Fix: `src/screens/round/index.tsx:134`, `src/i18n/social/rounds.ts:6`. Title "Runde aufmachen", subtitle "Allein da? Finde Leute, die mitkommen." No header while there are none, or header "Nicht allein hin". A wider symbol (person.2 / figure.2).
- Severity: medium
- Confidence: sure

#### "Places" in German copy
- Screen: 63-plans-draft-1…3, light
- Where: row "Folge ich", subtitle "Places, von denen du hörst"
- Problem: English leftover. The app says "Orte" everywhere else.
- Fix: `src/i18n/de.ts:347` → "Orte, von denen du hörst".
- Severity: medium
- Confidence: sure

#### Pläne skeleton does not match what a guest gets
- Screen: 63-plans-draft-1 dark vs 63-plans-draft-1 light
- Where: skeleton shape
- Problem: The skeleton draws a group header, a hero card with a picture, another header and a block. A guest's content is a story card and one group of two rows with no headers, so everything jumps on arrival. The title also changes from "Pläne" to "Noch nichts vor.". The second block has small corners (≈ 8 pt) while the card above has 20 pt, and the header bars are 22 pt tall blocks that read as buttons.
- Fix: `PlansSkeleton` (`plans/index.tsx:67-87`): for guests / no cached plans, one tall card and one two-row block without headers; give the row block `cardSurface` radius. Keep the title neutral ("Pläne") until data is there, then `Swap`.
- Severity: medium
- Confidence: sure

#### Offline message hangs in the top third
- Screen: 60-event-*, 61-place-*, 62 dark
- Where: icon at y ≈ 240 pt, button ends at ≈ 410 pt, then 380 pt of black down to the tab bar
- Problem: The message is top-aligned under the day bar, not centred in the visible area. On a tall phone it looks stranded.
- Fix: Wrap it in `VisibleCenter` (`src/components/screen-state.tsx`, made for exactly this) at `feed/index.tsx:582`.
- Severity: medium
- Confidence: sure

## Low (147)

### Entdecken (feed)

#### Scroll hints sit on top of half-cut words
- Screen: 01-feed-1 light ("Woche›"), 01-feed-1 dark ("Wochenend›"), 07-feed-weekend-1 light ("‹ eute", "Morg›"), dark ("‹ orgen")
- Where: both ends of the day strip
- Problem: the fade is only a few points wide, so a word is cut mid-letter and the chevron touches it; "Wochenend›" reads like a typo.
- Fix: widen the `EdgeMask` fade to about the chevron's width plus 12 pt so text is gone before the chevron (`src/components/scroll-hint.tsx`), and add `scrollHint` room in the strip's content padding so a selected day never rests under a chevron.
- Severity: low
- Confidence: sure

#### Maroon Bar and Satir appear twice on one screen
- Screen: 01-feed-3 light, 01-feed-4 dark
- Where: "Mit Gruppendeal" rail and the first rows of the list right under it
- Problem: the same two places, same deal, 300 pt apart.
- Fix: leave the rail's places out of the list, or drop the rail when it has only what the list leads with (`index.tsx:226`).
- Severity: low
- Confidence: sure

#### Place rows are 8 pt apart, the docs say 12
- Screen: 01-feed-4…6, both
- Where: gap between row cards
- Problem: `row: space.sm` (8). FOUNDATIONS says "Gap between feed cards: md (12)". With 20 pt corners the 8 pt gap looks pinched.
- Fix: `src/screens/feed/index.tsx:97` → `space.md`, or change the doc.
- Severity: low
- Confidence: sure

#### "In der Nähe" does not line up with the right edge, and squeezes the header onto two lines
- Screen: 01-feed-3 light, 01-feed-4 dark
- Where: places header
- Problem: the link ends about 24 pt from the screen edge; cards end at 16 pt and the + icons are centred at about 27 pt, so it lines up with neither. Because of it "Orte, die immer gehen" breaks after "die".
- Fix: `PlacesHeader` in `src/components/near.tsx`: no trailing padding on the accessory (keep the hit area with `hitSlop`). For the break, a shorter title ("Geht immer") fits one line.
- Severity: low
- Confidence: sure

#### "Morgen" empty state has no next step
- Screen: 06-feed-tomorrow-2, dark
- Where: "Dafür steht noch kein Event drin."
- Problem: one line and nothing to do, where the rule is "one line, one next step". "Dafür" also has nothing to refer to on screen.
- Fix: "Für morgen steht noch nichts drin." plus a link to the next day that has events or "Wochenende ansehen" (`note` row in `src/screens/feed/index.tsx`; the full `empty` case at :486 only offers it for tonight).
- Severity: low
- Confidence: sure

#### Story cards: text tones differ between the two cards and between light and dark
- Screen: 01-feed-1/2 light, 01-feed-1/3 dark
- Where: "Neu hier?" eyebrow, the age card's body
- Problem: light: the eyebrow is muted and the welcome steps are full ink, but the age card's body is muted grey-ink. Dark: the eyebrow is full white, brighter than the flamingo title under it, so the quiet line is the loudest. Same component, four tones.
- Fix: in `src/components/story-card.tsx` use one body tone (the poster's text colour) and one quiet tone (the same colour at 64 %) in both schemes.
- Severity: low
- Confidence: sure

#### Story cards: text runs into the plum corner of the gradient
- Screen: 01-feed-2 light ("Dauert drei Sekunden."), 01-feed-1 light (last step)
- Where: lower right of both cards
- Problem: the small caption beside the button sits where the gradient is already mid-plum; muted ink on plum is under 4.5:1 (BRAND.md: ink on plum 3.8:1). It is the smallest text on the darkest part.
- Fix: use the soft glow (`gradientSoft`, made "because text stands everywhere on it") on story cards, or start the plum later; caption in full ink.
- Severity: low
- Confidence: likely

#### Age card: caption beside the button, and a widow in the title
- Screen: 01-feed-2 light, 01-feed-3 dark
- Where: "Alter angeben" + "Dauert drei Sekunden."; "Was geht für / dich?"
- Problem: the caption floats to the right of the button on the button's centre line, which reads as a second, disabled action. The title leaves "dich?" alone on line two.
- Fix: caption under the button as fine print (the sheet's slot order: actions → fine print), or drop it. Title: break as "Was geht / für dich?" with a non-breaking space between "für" and "dich".
- Severity: low
- Confidence: sure

#### Welcome card: "App." alone on a line, and "heute" on every day
- Screen: 01-feed-1, 07-feed-weekend-1, both
- Where: step 2 and step 1
- Problem: step 2 ends with the one-word line "App."; step 1 says "was heute geht" on the Wochenende and Morgen pages too.
- Fix: "Sammel 2–5 Sachen mit +. Deine Leute stimmen per Link ab, ohne App." (drops "ganz", fits two lines); "Such dir was raus: Events und Orte." (`src/i18n/de.ts`, welcome steps).
- Severity: low
- Confidence: sure

#### Deal lines: "1 Eintritt gratis" and a cut-off deal
- Screen: 01-feed-3 light, 01-feed-4 dark
- Where: plum deal line of place rows
- Problem: "ab 4 Pers.: 1 Eintritt gratis" is not German anyone says ("1× Eintritt frei" / "Einer kommt gratis rein"); "ab 5 Pers.: 1 große Portion Nachos…" loses its end, and the end is the offer.
- Fix: let the deal line wrap to two lines in `FeedRow` (`src/screens/feed/event-card.tsx:431`); word the count as "1×". Data wording is the venue's, so a formatter for the leading "1 ".
- Severity: low
- Confidence: sure

#### Lead card title in capitals
- Screen: 07-feed-weekend-2, both
- Where: "LIVE: ZARTMANN"
- Problem: source data in caps shouts next to the sentence-case rest; BRAND.md: "no hype in caps".
- Fix: normalise all-caps titles on ingest (title case when the whole title is upper case), not in the card.
- Severity: low
- Confidence: likely (may be seed data)

#### Text shows under the tab bar
- Screen: 01-feed-1, 06-feed-tomorrow-1, both
- Where: below the tab bar capsule
- Problem: the empty note's line "Heute steht kein Event mehr drin. Diese" is readable in the 20 pt strip between the tab bar and the screen edge, and the bed shows through the bar in full colour.
- Fix: system behaviour of the floating tab bar; a bottom scroll-edge effect on the list softens it. Nothing to do if the top edge effect is added the same way.
- Severity: low
- Confidence: sure

### Filter, place sheet, place list

#### Group headers are indented 4 pt against everything else
- Screen: 08-filter-button-1/2 and 09-place-button-1, both
- Where: "Was", "Extras", "Für dich", "Regionen" vs the title, segmented control, chips and "Ort suchen"
- Problem: title, chips, segmented control and the field label start at x≈31 pt, the group headers at x≈35 pt. Four left edges on one, the headers on another.
- Fix: `src/components/card.tsx:41` gives `group` headers `paddingHorizontal: space.xs` (right for headers above inset `Section` cards, wrong above flush chips). In `Group` (`src/screens/feed/filter-sheet.tsx:19-24`) cancel it or add a `flush` prop to `SectionHeader`.
- Severity: low
- Confidence: sure

#### "Was" right under "Was soll's sein?"
- Screen: 08-filter-button-1/2, both
- Where: first group header
- Problem: the title asks "Was soll's sein?" and the first header answers "Was". Redundant, and the header then labels both the Alles/Events/Orte switch and the 15 category chips, which are two different questions.
- Fix: drop the first header (the title is the label), or name it "Art" / split "Kategorie" (`src/i18n/de.ts:160`).
- Severity: low
- Confidence: likely

#### Segmented control reads weaker than the chips under it
- Screen: 08-filter-button-1/2, both
- Where: "Alles / Events / Orte"
- Problem: its labels are ~13 pt regular, the chips right below are 15 pt semibold and taller (36 pt vs ~30 pt). The top-level choice looks like the least important control on the sheet. In dark the selected segment is a flat mid-grey, while "picked" is flamingo everywhere else (chips, "Chemnitz" in 09).
- Fix: it is the native control, so either accept it, or use three `Chip`s (single choice) so picked looks the same as on the rest of the sheet (`filter-sheet.tsx:75`).
- Severity: low
- Confidence: likely

#### Feed text sliver under the sheet
- Screen: 08-filter-button-1/2, 09-place-button-1, both
- Where: below the sheet's bottom edge, last ~10 pt of the screen
- Problem: half a line of feed text ("Heute steht kein Event…") is visible, cut through the middle, under the floating sheet; the tab bar icons also ghost through the sheet around "Zurücksetzen".
- Fix: comes with the clear glass (first finding); a denser sheet tint hides both.
- Severity: low
- Confidence: likely (may be how iOS 26 floats a sheet)

#### Two different header styles for two sibling groups
- Screen: 09-place-button-1, both
- Where: "Ort suchen" (regular, secondary, 31 pt from the left) and "Regionen" (semibold, primary, 35 pt)
- Problem: one is a field label, the other a group header; stacked they look like an inconsistency in weight, colour and indent.
- Fix: `src/screens/feed/place-sheet.tsx:83`: drop the field's label (the placeholder "Stadt oder Gemeinde" plus a magnifier says it) or make both `group` headers.
- Severity: low
- Confidence: sure

#### Search field is hard to see in light and has no search glyph
- Screen: 09-place-button-1, light
- Where: "Stadt oder Gemeinde" field
- Problem: the field's fill is nearly the same grey as the sheet behind it (the seam from the card above runs along its top edge), so it reads as a blank band, not an input. Nothing marks it as a search.
- Fix: a leading `magnifyingglass` icon and a slightly stronger fill on glass (`Field` in `src/components/form.tsx`).
- Severity: low
- Confidence: likely

#### Place button icon reads as a needle
- Screen: all with the day bar, both
- Where: second glass disc
- Problem: `mappin` at this size is a thin stick with a dot: next to the filter glyph it looks like a sewing pin or a match, not "place". It is also optically thinner than the three filter lines.
- Fix: `src/constants/theme.ts:781`: try `mappin.and.ellipse`, `location` or `map` for the day bar's button (keep `mappin` for rows).
- Severity: low
- Confidence: likely

#### The note breaks mid-sentence
- Screen: 10-event-1, 11-places-rail, 11-place-1, both
- Where: "Heute steht kein Event mehr drin. Diese / Orte gehen trotzdem."
- Problem: the second sentence is split after its first word; two sentences would sit better one per line. The text is body size in secondary grey, which is large for a note that already has a 96 pt picture.
- Fix: `src/i18n/de.ts:37` put a line break between the sentences, or `textWrap: 'balance'`; consider `subhead` (`src/screens/feed/index.tsx:419`).
- Severity: low
- Confidence: sure

#### Age card: big empty band, lonely last word
- Screen: 10-event-1, 11-places-rail, 11-place-1, both
- Where: age card ("Was geht für dich?")
- Problem: the bush stands alone in a ~110 pt band with nothing beside it but the ×, so a third of the card is empty pink. The title wraps to "Was geht für / dich?" with one word on line two. In light, "Dauert drei Sekunden." sits on the darkening part of the gradient in secondary ink, the weakest contrast on the card.
- Fix: `src/screens/feed/age-card.tsx`: smaller crew band here or the compact card; `titleBreak`/balance for the title; primary ink for the caption on the gradient.
- Severity: low
- Confidence: likely

#### Day strip: last label is cut mid-letter under the chevron
- Screen: all with the day bar, both
- Where: "Woche›" (light), "Wochenend›" (dark)
- Problem: the fade starts late and the chevron sits on the last letters, so the word ends in a half "e"/"d" right against the arrow. It looks clipped, not faded.
- Fix: `src/components/day-strip.tsx` / `scroll-hint.tsx`: widen the `EdgeMask` so the text is gone before the chevron, or give the chevron `scrollHint.inset` more room.
- Severity: low
- Confidence: sure

#### White line around the photos in dark
- Screen: 10-event-2, 11-places-rail, 11-place-1, dark
- Where: top, left and right edge of both rail pictures
- Problem: a 1 px white edge runs along three sides of the picture and stops at the bottom: the postcard's own paper border, invisible in light, a stray outline in dark.
- Fix: content: crop the stock picture, or zoom such photos by a few percent in `Photo` (`src/components/media.tsx`).
- Severity: low
- Confidence: likely

#### "Deal ab 4" says four of what?
- Screen: same as above, both
- Where: deal sticker
- Problem: without the list row's "ab 4 Pers." the sticker is cryptic.
- Fix: `src/i18n/de.ts:40`: "Ab 4 Leuten" or "Deal ab 4 Pers.".
- Severity: low
- Confidence: likely

#### "Überrasch mich" row: icon too small and too faint
- Screen: 10-event-2, 11-place-2 light; 11-places-rail, 11-place-1 dark
- Where: row "Keine Lust zu suchen? / Überrasch mich"
- Problem: the sparkle is ~18 pt, thin and grey beside two lines of 17 pt text, and it is the same glyph as the Entdecken tab right below it. The action ("Überrasch mich") is the grey subtitle, the question is the bold title.
- Fix: `src/screens/feed/index.tsx:457`: a `dice` or `shuffle` glyph at `iconSize.button` in label colour; swap the lines (title "Überrasch mich", subtitle "Keine Lust zu suchen?").
- Severity: low
- Confidence: likely

#### A microphone for "Club"
- Screen: 10-event-3…5, 11-place-3…5, both
- Where: plum tiles (Atomino, Brauclub, Club FX, Club im Weltecho)
- Problem: `music.mic` says karaoke or a concert, not a club night. Android gets `nightlife`, so the platforms even differ in meaning.
- Fix: `src/constants/theme.ts:857`: `figure.dance`, `speaker.wave.3.fill` or `headphones`.
- Severity: low
- Confidence: likely

#### Header "Orte, die immer gehen" wraps to two lines beside "In der Nähe"
- Screen: 10-event-2, 11-place-2 light; 11-places-rail, 11-place-1 dark
- Where: section header with its accessory
- Problem: the accessory takes the right 40 %, so the display header breaks into "Orte, die / immer gehen", twice as tall as "Mit Gruppendeal" one section above. The blue "In der Nähe" ends ~24 pt from the screen edge while the cards below end at 16 pt, so the right edges do not line up.
- Fix: `src/components/near.tsx:67`: pull the plain button's trailing padding out (negative margin or `hitSlop` instead of padding) so its label ends on the content edge; shorter header ("Geht immer") or the accessory as an icon-only button so the title stays on one line.
- Severity: low
- Confidence: sure

#### Straight and curly apostrophes mixed
- Screen: 10-event-5, 11-place-4, 11-place-5, both
- Where: "Christel's Bier-Pub" (straight) under "Bull’s Eye Sportsbar" (curly)
- Problem: two rows apart, two apostrophes. Small, but visible in 17 pt semibold.
- Fix: normalise names on display or at import (' → ’).
- Severity: low
- Confidence: sure

#### Thumbnail inset is not concentric with the card
- Screen: 10-event-3…5, 11-place-2…5, both
- Where: place rows
- Problem: card radius 20, thumbnail radius ~12, but the thumbnail sits ~12 pt from the card's edge. FOUNDATIONS asks for outer − inset (20 − 12 = 8), so the tile's corners look a little too round for where it sits. The + on the right is ~14 pt from the edge, the tile 12 pt.
- Fix: thumbnail radius `sm` (8) at this inset, or inset 8 with radius 12 (row frame in `src/screens/feed/card-frame.tsx`).
- Severity: low
- Confidence: guess (measured from the screenshot)

### Karte, Pläne, Konto, Suche

#### Tab bar: selected tab picks up coloured blobs from the content
- Screen: 02-map-1 light (orange glow in the "Entdecken" pill), 02-map-1 dark (teal tint in "Karte" and "Konto")
- Where: tab bar
- Problem: Native Liquid Glass lensing, so not a defect in our code, but over saturated brand art the selected pill looks stained.
- Fix: none needed; the bottom fade from the first finding would calm it. Noted for completeness.
- Severity: low
- Confidence: likely

---

#### Map label "Küchwald" pokes out between the controls and the hint
- Screen: 02-map-1 dark
- Where: under the pin button, y≈110 pt
- Problem: A blue map label is squeezed into the 10 pt gap between the pin button and the hint pill, and tints the pin button blue. Reads as a stray caption of the button.
- Fix: pass the height of the pinned stack as the map's top layout margin/padding so Apple Maps keeps its labels and POIs out of that band (the `inset` at `src/screens/map/index.tsx:135` seems to cover the title only; check that it includes the hint).
- Severity: low
- Confidence: likely

#### Day labels differ between Entdecken and Karte
- Screen: 02-map-1 light ("Heute Nacht · Heute · Woche…") vs dark ("Heute · Morgen · Woc…")
- Where: day capsule
- Problem: README says Karte pins the same row as Entdecken. The two shots show different sets. Probably the light shot was taken after midnight in "Heute Nacht" mode and the dark one not, but worth a check.
- Fix: verify both tabs render the same `DayBar` state at the same time.
- Severity: low
- Confidence: guess (likely a timing artefact)

#### Apple Maps legal line sits tight on the tab bar
- Screen: 02-map-1 dark
- Where: " Karten · Rechtl. Informationen", bottom left
- Problem: Only ~8 pt above the tab bar and partly under its glow; a street label runs through the link.
- Fix: raise the map's bottom layout margin by `space.sm`.
- Severity: low
- Confidence: sure

---

#### Poster: big empty field next to the mushroom
- Screen: 03-plans-1 (both)
- Where: top half of the poster
- Problem: The mushroom is ~85 pt wide and left-aligned; ~250 × 110 pt to its right is blank. With the 26 pt top padding and ~28 pt gap to the title, the poster is 358 pt tall for two lines of title, two of body and one button row. On light the result is a large flat pink field.
- Fix: art to the right, overlapping the title block's top edge, or art at 1.5× size; or reduce the gap between art and title to `space.md`. `PosterCard` in `src/components/poster.tsx:47`.
- Severity: low
- Confidence: sure

#### Mushroom shadow reads as a grey puck (light)
- Screen: 03-plans-1 light
- Where: under the mushroom
- Problem: The contact shadow is a flat mauve-grey ellipse, as wide as the stem base and offset left of the cap. On pink it looks like a plate. In dark it disappears.
- Fix: softer, lower-opacity shadow tinted with the poster colour, or none.
- Severity: low
- Confidence: likely

#### "Heute Abend" header is not on the cards' left edge
- Screen: 03-plans-1/2/3 dark
- Where: section header above the rail
- Problem: Header text starts at ~20 pt, the rail card and the poster at 16 pt. 4 pt step.
- Fix: `SectionHeader` inset vs `Rail` content inset; align both to the screen margin (`src/screens/plans/index.tsx:385-390`).
- Severity: low
- Confidence: sure

#### "Folge ich" as a row title
- Screen: 03-plans-1 (both)
- Where: second row
- Problem: Next to the noun "Deine Crew" a verb phrase in first person reads oddly, while the subtitle addresses "du". Mixed voice inside one row.
- Fix: "Deine Orte" or "Gefolgt" (`src/i18n/social/crew.ts:25`, `src/i18n/de.ts:190`). The same string is a filter label elsewhere, where "Folge ich" works; the row may need its own key.
- Severity: low
- Confidence: likely

#### Row separator starts at the icon, not the text
- Screen: 03-plans-1, 04-account-2 (both)
- Where: hairlines between rows
- Problem: The line starts at ~32 pt (icon's left edge) and runs to the card's right edge. iOS convention is to start at the title's left edge (65 pt here). As drawn it underlines the icon.
- Fix: separator inset = icon column + gap in `ListRow`/`Section`.
- Severity: low
- Confidence: sure

#### Poster mixes left-aligned and centred text
- Screen: 04-account-1/2 (both)
- Where: inside the sign-in poster
- Problem: Hand, title and body are left-aligned at 24 pt; the legal note and "Lieber per E-Mail-Link" are centred. Two axes in one card.
- Fix: centre nothing or everything. Simplest: left-align the legal note and make the e-mail link a left-aligned plain button, or keep both centred under the full-width buttons and accept it (then tighten the gap so they read as belonging to the buttons).
- Severity: low
- Confidence: sure

#### Body text leaves a widow
- Screen: 04-account-1/2 (both)
- Where: "Melde dich an, dann bekommst du Ergebnisse und Erinnerungen zu euren / Plänen."
- Problem: The third line is one word.
- Fix: shorten: "Melde dich an und du bekommst Ergebnisse und Erinnerungen zu euren Plänen." still breaks; better "Mit Konto bekommst du Ergebnisse und Erinnerungen zu euren Plänen." (two lines), or `textWrap: balance` equivalent.
- Severity: low
- Confidence: sure

#### "du" and "euren" in one sentence
- Screen: 04-account-1/2 (both)
- Where: poster body
- Problem: "bekommst du … zu euren Plänen" switches from singular to plural. Understandable (plans are shared) but it stumbles.
- Fix: "zu deinen Plänen".
- Severity: low
- Confidence: likely

#### Apple and Google buttons differ in weight
- Screen: 04-account-1/2 (both)
- Where: the two provider buttons
- Problem: Apple is a solid fill; Google has a visible ~1.5 pt grey outline that makes it look 2 pt larger and a bit heavy, especially in dark (light grey ring on near-black). The Apple logo is also optically smaller than the G (≈17 vs 20 pt tall at the same `iconSize.body` box).
- Fix: Google border at hairline width or `separator` colour (`providerButton.google.*.border` in the theme); scale the Apple mark so both glyphs have the same visual height (`src/components/sign-in.tsx:129`).
- Severity: low
- Confidence: sure

#### "Du hast einen Place? Trag ihn ein" nearly fills the row
- Screen: 04-account-2 (both)
- Where: last row
- Problem: The title ends ~35 pt before the chevron at default text size; at a larger Dynamic Type size it will wrap or truncate. Two sentences as a row title.
- Fix: title "Deinen Laden eintragen", optional subtitle "Für Bars, Clubs und Veranstalter".
- Severity: low
- Confidence: likely

#### Page title adds nothing for a guest
- Screen: 04-account-1 (both)
- Where: "Dein Konto." above "Bist du mitda?"
- Problem: Same stacking as on Pläne: two display headlines. A guest has no account, so "Dein Konto." is also slightly off.
- Fix: for guests, let the poster title be the page's only headline, or title "Konto".
- Severity: low
- Confidence: likely

---

#### Idle copy is long and breaks badly
- Screen: 05-search-1 (both)
- Where: "Ein Name, ein Wort oder eine Kategorie. Du findest alles, was noch kommt, nicht nur heute."
- Problem: Three centred lines, the last is the single word "heute." and line one ends on "Du".
- Fix: two sentences on two lines: "Ein Name, ein Wort oder eine Kategorie. / Auch alles, was erst noch kommt."
- Severity: low
- Confidence: sure

#### "Ort" sticker on every card under the header "Orte"
- Screen: 05-search-results-1/2 (both)
- Where: pink pill top-left on each photo
- Problem: The section is titled "Orte" and every card repeats "Ort". Pure noise here, and it covers part of the photo (and the "Roman Inn" postcard text, making a mess of letters around it).
- Fix: hide the kind pill when the list is already grouped by kind (`KindPill`, `src/components/media.tsx:174`; pass a prop from the search list).
- Severity: low
- Confidence: sure

#### "aaltra" in lowercase heads the list
- Screen: 05-search-results-1 (both)
- Where: first card title
- Problem: Lowercase name next to capitalised ones; probably the venue's own spelling, but "aaltra" sorted first for the query "bar" also suggests results are alphabetical, not ranked (aaltra, Balboa, Bazaar, Black Diamond, Bohnen Meister).
- Fix: rank by relevance (name match, open now, distance) before alphabet; data check for the name.
- Severity: low
- Confidence: guess

#### Search field over the results smears the card below it
- Screen: 05-search-results-1 (both)
- Where: glass search field at y≈485–530 pt, above the keyboard
- Problem: The field sits exactly on the seam between two cards: the lower half of the field shows a blurred orange band from the next photo, and a sliver of the next card with a cut "Ort" pill is visible between field and keyboard (12 pt strip). In light the keyboard itself is tinted orange/pink by the photo behind it.
- Fix: native behaviour for the most part. A bottom scroll edge effect (or content inset so the list ends above the field) would remove the sliver.
- Severity: low
- Confidence: sure

#### Collapsed bar shows a Konto icon next to the search field
- Screen: 05-search-results-2 (both)
- Where: bottom, round button left of the field
- Problem: After scrolling, the tab bar minimises to a single round button showing the person icon (the tab visited before search). Native iOS 26 behaviour, but on the search screen a profile icon beside the field reads as "account", not "back to tabs". In light the button is tinted pink by the "Ort" pill underneath.
- Fix: none in our code unless `minimizeBehavior` is turned off for the search tab; consider that if testers stumble over it.
- Severity: low
- Confidence: likely

#### Section header "Orte" in the display font is heavy for a results list
- Screen: 05-search-results-1 (both)
- Where: "Orte" under the chips
- Problem: Title (display), chips, then another display header: the top 230 pt of the screen is chrome before the first result, and with the keyboard up that leaves one card.
- Fix: `group` level header for search results (`src/screens/search/index.tsx:122`), or let the display title collapse once there is a query.
- Severity: low
- Confidence: sure

### Settings and sign-in

#### "Mitteilungen in den Handy-Einstellungen" wraps to two bold lines
- Screen: 20-settings, 20-settings-2, both
- Where: second row of "Mitteilungen"
- Problem: the title breaks at the hyphen ("Handy-" / "Einstellungen") into two semibold lines, with no subtitle. It is the heaviest block in the group for the least important row, and it repeats the section's own header word.
- Fix: shorter title, e.g. "Handy-Einstellungen" (the section already says Mitteilungen), optionally with a subtitle "Töne, Banner, Sperrbildschirm". `src/i18n/de.ts:459`.
- Severity: low
- Confidence: sure

#### Wrong icon metaphors in the legal list
- Screen: 20-settings-2, both
- Where: "Nutzungsbedingungen" (question mark in a circle), "Partnerbedingungen" (storefront)
- Problem: a question mark means help/FAQ, not terms. The storefront glyph is drawn with filled parts and looks heavier than the outline icons around it.
- Fix: `doc.text` for Nutzungsbedingungen (and `doc.text` / `signature` for Partnerbedingungen, or keep the storefront but in an outline variant).
- Severity: low
- Confidence: sure

#### "Schalter folgen deinem Handy." is hard to understand
- Screen: 20-settings, both
- Where: hint under "Haptik"
- Problem: the second sentence is developer-speak (system switches keep the system's own haptics). A user reads "switches follow your phone" and has no idea what that means.
- Fix: drop it, or "Schalter vibrieren weiter, das regelt dein Handy." `src/i18n/de.ts:461`.
- Severity: low
- Confidence: sure

#### Segmented controls sit in their own card
- Screen: 20-settings, both
- Where: "Darstellung" and "Sprache"
- Problem: each segmented control is wrapped in a 16 pt padded card, so there is a pill inside a rounded box inside the page: three nested shapes for one control, and 72 pt of height each. In dark mode the card (#1C1619) and the control's track are nearly the same tone, so it reads as a smudge around the control.
- Fix: render the `Segmented` directly under the group header without the `Section` surface (or a `bare` variant of `Section`). `src/screens/account/mine.tsx:85-116`.
- Severity: low
- Confidence: sure

#### Three left edges at the top of the page
- Screen: 20-settings, both
- Where: display title, group headers, cards
- Problem: cards start at 16 pt, the title "Einstellungen" at ~17.5 pt, group headers ("Darstellung") and footers at ~20.5 pt, row content at 32 pt. The header's 4 pt extra inset is neither aligned with the card edge nor with the card's content, so it looks like a slip.
- Fix: put group headers and footers on the card's content edge (32 pt, iOS convention) or on the card edge (16 pt). `SectionHeader` / `Section` in `src/components/form.tsx:193-200`.
- Severity: low
- Confidence: sure

#### Scrolled content shows through the status bar
- Screen: 20-settings-2, both
- Where: top 130 pt
- Problem: the "Mitteilungen" header sits above the clock and "Wochenend-Drop" directly under it; both are only dimmed, not blurred, so the clock and the battery share the space with readable grey text. The back button also overlaps the sparkle icon. In light there is a large grey halo around the back button reaching the screen edge.
- Fix: this is the system scroll-edge effect of a transparent header; check on a device whether it blurs there. If not, a hard-style scroll edge effect for `Page` would keep the status bar clean.
- Severity: low
- Confidence: guess (simulator rendering of the edge effect may differ from a device)

#### Sparkle icon is smaller and lighter than its neighbours
- Screen: 20-settings, both
- Where: "Wochenend-Drop" row
- Problem: the sparkles glyph is visually ~70 % of the bell under it and has thinner strokes, so the icon column wobbles.
- Fix: another glyph with the same optical size (`sparkles` at a larger scale, or `calendar.badge.clock` / `gift`), `icons.drop` in `src/constants/theme.ts`.
- Severity: low
- Confidence: sure

#### Word gap in the poster headline is too tight
- Screen: 21-welcome, 22-welcome-email-1, both
- Where: "Bist du" and "Link per Mail."
- Problem: with −1 tracking on Unbounded at 44 pt the space between words is ~12 pt, about the width of the "i". "Bist du" reads as "Bistdu", "per Mail" as "perMail".
- Fix: less negative tracking for `type.poster` (0 or −0.5), `src/constants/theme.ts`. Same for `display` ("Wie alt bist du?", "Wo bist du").
- Severity: low
- Confidence: sure

#### Order at the bottom: the legal note splits the options
- Screen: 21-welcome, 23-nudge, both
- Where: Apple, Google, legal note, then the email link
- Problem: the legal note sits between the two provider buttons and the third option, so the email link looks like a footer link that belongs to the small print, and the consent sentence appears to apply only to the buttons above it.
- Fix: buttons, email link, then the legal note last (fine print is the last slot in the sheet order too).
- Severity: low
- Confidence: sure

#### Icons of the two provider buttons do not line up
- Screen: 21-welcome, 23-nudge, both
- Where: Apple and Google buttons
- Problem: both labels are centred as a group, so the Apple mark starts at ~110 pt and the G at ~103 pt; the G is also bigger (≈20 pt vs ≈17 pt) and sits closer to its text. Stacked, the two icons visibly jump.
- Fix: a fixed-width icon slot and one optical size for both marks. `src/components/sign-in.tsx:118-130`.
- Severity: low
- Confidence: sure

#### Subtitle copy stumbles
- Screen: 21-welcome, both
- Where: "Ein Konto, und deine Pläne, Ergebnisse und Deals sind überall mit dabei."
- Problem: the comma after "Ein Konto" reads like the start of a list, so the first read is "an account, and your plans, results and deals". "Ergebnisse" is vague without context (vote results).
- Fix: "Mit Konto hast du deine Pläne, Abstimmungen und Deals überall dabei." (`welcome.body` in `src/i18n/de.ts`).
- Severity: low
- Confidence: sure

#### Headline touches the right margin
- Screen: 22-welcome-email-1, both
- Where: "Link per Mail."
- Problem: the line ends ~1 pt before the 24 pt margin. One step of Dynamic Type or the English string wraps it to two lines and pushes the field down.
- Fix: check at larger text; a shorter line ("Per Mail.") or `titleMaxScale` as on `StoryCard`.
- Severity: low
- Confidence: likely

#### Three names for the same thing
- Screen: 21-welcome, 22-welcome-email-1, both
- Where: "Lieber per E-Mail-Link", "Link per Mail.", "Login-Link schicken", "Login-Link und einen Code"
- Problem: E-Mail-Link, Link per Mail, Login-Link; and "Mail" next to "E-Mail".
- Fix: one word, e.g. "Login-Link" everywhere: "Lieber per Login-Link", "Login-Link per Mail." (`src/i18n/de.ts:478` and neighbours).
- Severity: low
- Confidence: sure

#### Mail icon in the button is too small and thin
- Screen: 22-welcome-email-1, both
- Where: "Login-Link schicken"
- Problem: the envelope is ~13 pt with a hairline stroke next to a 17 pt semibold label.
- Fix: icon at `iconSize.body` (20) with semibold weight, or no icon.
- Severity: low
- Confidence: sure

#### "Andere Optionen" floats alone
- Screen: 22-welcome-email-1, both
- Where: below the legal note
- Problem: 44 pt gap above, nothing around it, grey. In dark it is close to unreadable against the glow. Same look problem as "Lieber per E-Mail-Link".
- Fix: same as there; and "Zurück zu Apple & Google" says what it does.
- Severity: low
- Confidence: sure

#### Body text ends on a one-word line
- Screen: 23-nudge, both
- Where: "… und erinnern dich / rechtzeitig."
- Problem: centred three-line paragraph with a widow.
- Fix: shorter copy: "Mit Konto erfährst du, wofür sich alle entschieden haben." (`nudge.vote.body`).
- Severity: low
- Confidence: sure

#### Title is as wide as the sheet
- Screen: 23-nudge, both
- Where: "Abgestimmt. Willst du wissen, wie's ausgeht?"
- Problem: the second line runs from padding to padding (wider than the buttons look). Any larger text size makes it three lines of Unbounded.
- Fix: shorter: "Abgestimmt. Und jetzt?" or drop "Abgestimmt." (the toast already said it).
- Severity: low
- Confidence: sure

#### "was drin ist" is unclear
- Screen: 25-age, both
- Where: poster card
- Problem: "und du siehst, was drin ist" can mean what is in the app or what is possible. The subtitle says it better ("wo du auch reinkommst").
- Fix: with the fix above the line goes; otherwise "… und du siehst nur, wo du reinkommst."
- Severity: low
- Confidence: sure

#### Wheel is inset differently from the text
- Screen: 25-age, both
- Where: the two wheel columns
- Problem: title, subtitle, card and button share the 22 pt edge; the wheel's selection pills start 9 pt further in on both sides and have a 29 pt gap between them, so the picker is the one block that does not sit on the grid.
- Fix: let the picker `Host` span the full content width.
- Severity: low
- Confidence: sure

#### Chips inside a card inside a sheet
- Screen: 26-region, both
- Where: the `Section` around `ChoiceChips`
- Problem: the surface around the chips adds a third layer; in dark it is darker than the sheet and looks like a hole, in light it is a white slab on pink glass.
- Fix: chips directly on the sheet, no `Section`. `src/screens/account/region.tsx:12`.
- Severity: low
- Confidence: sure

#### Chevron on "Mein Standort verwenden"
- Screen: 27-home, both
- Where: row end
- Problem: the row asks for the location and fills the field; it opens no page. Its filled location arrow is also the only filled icon in this batch.
- Fix: no accessory; outline `location` icon. `src/screens/home/index.tsx:145`.
- Severity: low
- Confidence: likely

#### Title leaves "hin?" alone and does not say "home"
- Screen: 27-home, both
- Where: "Wo musst du / hin?"
- Problem: one short word on the second display line, and the question alone does not say it is about the way home (the subtitle has to rescue it).
- Fix: "Wo wohnst du?" or "Wo geht's heim?" fits one line and says it. `home.title` in `src/i18n/de.ts`.
- Severity: low
- Confidence: sure

### Sheets, report, Überrasch mich, Drop

#### Unpicked chips have almost no edge on the light glass
- Screen: 28-filter, light
- Where: chips in the upper, grey part of the sheet (Quiz, Musik, Party, Kultur, Comedy, Kino …)
- Problem: chip fill (`fill`, #EEE6EA) on the grey-white glass is nearly the same tone; the chips read as floating words with a faint halo, while the ones lower down (on the pink area) show clear shapes. Uneven within one grid. Dark mode is fine.
- Fix: on glass the chip needs a slightly stronger fill or a hairline (`separator`) edge; `src/components/chip.tsx` (an `onGlass` look, or a darker fill when `liquidGlass`).
- Severity: low
- Confidence: likely

#### "Was" directly under "Was soll's sein?"
- Screen: 28-filter, both
- Where: first group label
- Problem: the title asks "Was soll's sein?" and the first label 12 pt below answers "Was". Redundant, and the label is then followed by two different controls (kind segments and category chips) with no label between them.
- Fix: drop the first label, or split it: no label over the segmented control, "Kategorie" over the chips (`filter-sheet.tsx:74-81`, i18n `filter.what`).
- Severity: low
- Confidence: sure

#### Title to first group is tighter than group to group
- Screen: 28-filter, both
- Where: gap under "Was soll's sein?"
- Problem: title baseline to "Was": about 16 pt; chips to the next label ("Extras", "Für dich"): about 16 pt as well, but the label to its own chips is 12 pt. So a label sits almost as close to the group above as to its own chips; the groups don't separate. The display title also has no more air than a group label.
- Fix: sheet column gap is `space.lg` everywhere (`sheet.tsx:121`); use `space.xl` between groups (and after the title), keep `space.md` inside a group (`filter-sheet.tsx:21`).
- Severity: low
- Confidence: likely

#### About 75 pt of empty glass under "Zurücksetzen"
- Screen: 28-filter, both
- Where: sheet bottom
- Problem: under the last action there is a strip about 75 pt high (24 padding + plain button's lower half + home-indicator inset) in which the blurred tab bar shows through. The sheet looks like it has an unused footer. The place sheet has the same strip under "Chemnitz" (about 55 pt).
- Fix: on a floating iOS 26 sheet the body does not need both `padding: space.xl` and the full bottom safe-area inset; reduce the bottom padding on iOS (`sheet.tsx:128`) or check whether the route adds the inset twice.
- Severity: low
- Confidence: guess (needs a look at how the inset is applied)

#### Two label styles in one small sheet
- Screen: 29-place, both
- Where: "Ort suchen" (regular, secondary colour) vs "Regionen" (semibold, primary)
- Problem: the field label and the group header are 4 pt apart in inset, different weight and different colour, although both label a block of the same rank.
- Fix: drop the field's label (the placeholder "Stadt oder Gemeinde" plus a magnifier glyph says it), keep it as `accessibilityLabel`; or use a `Group` for the field too. `place-sheet.tsx:83`.
- Severity: low
- Confidence: sure

#### Empty-state line breaks mid-sentence
- Screen: 30-why, 29-place, both
- Where: "Heute steht kein Event mehr drin. Diese / Orte gehen trotzdem."
- Problem: the second sentence starts with one word at the end of line 1. Reads bumpy for a two-sentence message.
- Fix: put the sentences in title and body (`Message` `title` + `body`), or a line break between them. i18n feed empty text.
- Severity: low
- Confidence: sure

#### Photo credit tag is a hard dark box, often truncated
- Screen: 30-why-2, 32-surprise, 32-surprise-2, both
- Where: bottom right of card pictures ("Foto: Tichnor Brothers, P…", "Foto: J. A. Fagan Publishing Co., Madison,…")
- Problem: a dark rectangle up to 70 % of the picture's width, one square corner rounded 4 pt, ending in "…". It is the loudest text on the picture after the sticker and it competes with the "Deal ab 4" sticker. On the narrow rail card it covers more than half the width and still cuts the name.
- Fix: `src/components/media.tsx:113-121`: show only the creator's short form on cards (license on the detail page's `PhotoCredit`), lower the scrim alpha, and round to match the picture's corner; or replace the box with white caption text on the picture's own bottom gradient.
- Severity: low
- Confidence: sure

#### "Keine Lust zu suchen?" row: faint icon, not aligned with the list below
- Screen: 30-why-2, both
- Where: row between the deal rail and "Orte, die immer gehen"
- Problem: the sparkle is small (about 16 pt), tertiary grey and sits at x≈35 pt, while every row below has a 52 pt thumbnail starting at x≈28 pt. The text therefore starts at x≈64 pt here and x≈92 pt in the rows below. The row looks like a leftover between two strong sections.
- Fix: give the row a leading tile of the thumbnail's size (brand art or a `StubTile` with the sparkle) so text columns line up; `src/screens/feed/index.tsx` (the surprise entry row).
- Severity: low
- Confidence: likely

---

#### Hairline inside the card runs to the right edge but starts inset
- Screen: 31-report, both
- Where: separator between the chips and "Was genau? (freiwillig)"
- Problem: the line starts at the card's inner padding (x≈32 pt) and ends flush with the card's right edge. That is the list-row separator; between a chip cloud and a text field it looks like a broken line. The chips and the field are also one question ("what is wrong" + "details"), so a divider is not needed.
- Fix: no separator between `ChoiceChips` and `Field` in a `Section` (a `Section` option, `src/components/form.tsx`), or inset it on both sides.
- Severity: low
- Confidence: sure

#### Six reasons as wrapping chips: ragged, long labels each on their own row
- Screen: 31-report, both
- Where: reason chips
- Problem: rows of 2, 2, 1, 1 chips with very different widths ("Fällt aus" vs "Awareness-Angabe stimmt nicht"). For a single choice out of six sentences-like options this reads as a pile, and there is no radio affordance: nothing says only one can be picked.
- Fix: use `ListRow`s with `selected` (the check) in the `Section`: one option per line, clear single choice, bigger targets. `report-sheet.tsx:70`.
- Severity: low
- Confidence: likely (taste; rows are the documented pattern for "a reason")

#### Subtitle ends in a one-word line
- Screen: 31-report, both
- Where: "Sag uns kurz, was los ist. Wir schauen es uns / an."
- Problem: "an." alone on line 2.
- Fix: shorten: "Sag kurz, was los ist. Wir schauen's uns an." (i18n `report.body`), or `textWrap: 'pretty'`-style balancing in `PageTitle`'s subtitle.
- Severity: low
- Confidence: sure

#### "Lust auf" is half a sentence
- Screen: 32-surprise, both
- Where: third pill
- Problem: with nothing chosen the pill reads "Lust auf ⌄". The other two state a value ("4 Leute", "€€ pro Kopf"). It reads like a cut-off label.
- Fix: i18n `surprise.vibe` (`src/i18n/de.ts:77`): "Lust auf …" or "Egal was" / "Alles" as the default value, keeping "Lust auf" as the menu's section title.
- Severity: low
- Confidence: sure

#### "Ort" pill and "Deal ab 4" sticker: two sizes, two heights on one picture
- Screen: 32-surprise, both
- Where: top corners of the first card's picture
- Problem: the "Ort" pill is about 22 pt high at y≈376 pt, the deal sticker about 29 pt high at y≈378 pt, tilted, with a white edge. Their centres are 2 pt apart and their text sizes differ (12 vs ~13 pt), so the top of the picture looks unlevel beyond the intended tilt. The flamingo "Ort" pill also lies across the postcard's own lettering ("Hotel Carmen / Bar and Lounge").
- Fix: align both to one centre line and one text size (`captionStrong`), `src/components/media.tsx` (`DealSticker`, kind pill). On a page where every card is a place ("Ort" ×3) the kind pill carries no information and could be dropped.
- Severity: low
- Confidence: likely

#### Card gap is wider than the feed's
- Screen: 32-surprise, 32-surprise-2, both
- Where: between result cards
- Problem: about 20 pt between cards (16 gap + inner spacing), FOUNDATIONS says 12 between feed cards. With pictures this tall the list feels stretched; only one full card fits a screen.
- Fix: `index.tsx:323` `gap: space.lg` → `space.md` for the `single` hand.
- Severity: low
- Confidence: likely (measured from a scaled image)

#### Results under the status bar: "Satir" behind the clock
- Screen: 32-surprise-2, both
- Where: top 100 pt
- Problem: the scrolled-away card (title "Satir", meta line, deal line) stays readable at about 30 % under the status bar and the back button; "Satir" sits directly behind "09:41", the deal line runs under the back button. The system's scroll-edge fade is there but too weak to separate them.
- Fix: this page builds its own scroll view (`index.tsx:262`); check that the scroll-edge effect style matches `Page`'s (hard vs soft) so content is faded out fully under the bar.
- Severity: low
- Confidence: likely

#### Two places with the same photo
- Screen: 32-surprise (light): Satir and Fledermaus die Kellerbar; 30-why-2: Satir again
- Where: card pictures
- Problem: the same "Hotel Carmen" postcard on two consecutive cards. Looks like a duplicate result.
- Fix: seed/stock data (`convex/lib/stock.ts` picks): avoid giving neighbours the same stock photo. Probably test data only.
- Severity: low
- Confidence: guess (data artefact)

#### The page never says "Wochenend-Drop"
- Screen: 33-drop, both
- Where: whole page
- Problem: no display title; the only hint is "Der Drop" inside the message. Someone arriving from a push or a link sees a clock and has to infer where they are. The message title is system semibold 17 pt, so the page has no brand moment at all, although the Drop is listed as one.
- Fix: `src/screens/drop/index.tsx:84-95`: keep `PageTitle` "Wochenend-Drop" (or the message title in `displaySmall`) above the `ScreenMessage`.
- Severity: low
- Confidence: likely

#### Message body wraps to a one-word line
- Screen: 33-drop, both
- Where: "Donnerstag um 17 Uhr gibt's frische Picks fürs / Wochenende."
- Problem: "Wochenende." alone on line 2 under a full first line.
- Fix: balance the lines (narrower max width on `Message` body, about 280 pt) or shorten: "Donnerstag, 17 Uhr: frische Picks fürs Wochenende."
- Severity: low
- Confidence: sure

#### Clock illustration: grey crescent shadow
- Screen: 33-drop, light
- Where: under the clock
- Problem: see "Illustrations carry a flat grey shadow" above; here it is a hard grey crescent on the off-white canvas.
- Fix: same as there.
- Severity: low
- Confidence: likely

### Gemerkt, Crew, Folge ich, fallbacks, venue gate

#### Headline punctuation differs between the three
- Screen: 34-saved, 35-crew, 36-following, both
- Where: message headline
- Problem: "Mach deine eigene Liste." ends with a full stop, "Deine Crew findet sich von allein" does not, "Folge ich" is a label. The signed-in empties are mixed as well: "Du folgst noch niemandem." with, "Noch keine Crew" without.
- Fix: pick one rule (full sentences get the stop, as the display titles do) and apply it in `src/i18n/social/crew.ts:26,35,39` and `src/i18n/social/lists.ts:42`.
- Severity: low
- Confidence: sure

#### Page titles: "Deine Crew." has a full stop, "Gemerkt" and "Folge ich" do not
- Screen: 34-saved, 35-crew, 36-following, both
- Where: display title
- Problem: Crew uses a hero line with a stop and a subtitle (`PageTitle`, `src/screens/crew/index.tsx:109`); Saved and Following use a bare `Page title` (`src/screens/account/mine.tsx:29-39`). The feed has "Heute Nacht." with a stop. Side by side the three sibling pages look like two different templates.
- Fix: either give all three a stop, or none; and decide whether Saved and Following get a one-line subtitle like Crew, or Crew loses its subtitle while empty (see the next finding).
- Severity: low
- Confidence: sure

#### "Account" on one page, "Konto" on the next
- Screen: 35-crew ("Dafür brauchst du einen Account", "Wer mit Account …"), 36-following ("Dafür brauchst du ein Konto"), both
- Where: message body, crew subtitle
- Problem: two words for the same thing on sibling pages. The sign-in nudges use "Konto" (`src/i18n/de.ts:513`).
- Fix: "Konto" everywhere: `src/i18n/social/crew.ts:5` and `:40`.
- Severity: low
- Confidence: sure

#### "Places", "Location", "Orte": three names for a venue
- Screen: 36-following ("Folg Places und Veranstaltern"), 40-redeem ("Seite vom Place"), feed behind 37/40 ("Diese Orte gehen trotzdem"), both
- Where: body copy
- Problem: the venue is called Place, Ort and (in the signed-in following empty, `crew.ts:27`, not on screen) Location. "Places" next to the German "Veranstaltern" reads oddly.
- Fix: one word for the consumer app; `src/i18n/social/crew.ts:27,29`, `src/i18n/de.ts:674`.
- Severity: low
- Confidence: sure

#### Widow in the following body
- Screen: 36-following, both
- Where: message body, third line "du ein Konto."
- Problem: three centred lines, the last one much shorter and split mid-clause ("Dafür brauchst / du ein Konto.").
- Fix: shorter copy (two sentences of about 40 characters each), or a non-breaking space between "ein" and "Konto" plus `textWrap: 'balance'` where supported; `src/i18n/social/crew.ts:29`.
- Severity: low
- Confidence: sure

#### Baked ground shadow of the illustrations looks dirty on the light canvas
- Screen: 34-saved, 35-crew, light
- Where: under the heart stool and the sofa
- Problem: the art carries an opaque neutral-grey ground shadow (a grey heart under the stool, about 120 pt wide; a grey strip under the sofa). On the pink-tinted light canvas it reads as a grey smudge. In dark it disappears into the background, so the stool and sofa look different in the two schemes (grounded in light, floating in dark).
- Fix: re-export `assets/images/illustrations/heart-stool.png` and `lips-sofa.png` with a softer, semi-transparent, warm-tinted shadow, or none. The bed in the feed has the same grey slab.
- Severity: low
- Confidence: sure

#### Faint lighter patch around the back button in light mode
- Screen: 34-saved, 35-crew, 36-following, 41-manage, 42-manage-join, light
- Where: top-left, around the glass back button, out to about 85 pt from the corner
- Problem: a soft, slightly whiter rectangle-ish glow surrounds the button and runs to the screen edge; against the tinted canvas it is just visible as a patch.
- Fix: probably the system's shadow or scroll-edge effect for the iOS 26 bar button over a non-white background. Nothing to do unless it is also visible on a device; check there.
- Severity: low
- Confidence: guess (may only show in simulator captures)

#### The same sheet is pink over the feed and grey over a plain page
- Screen: 37-round-new and 40-redeem (pink in light, plum in dark) versus 38-save and 39-follow (neutral grey), both
- Where: sheet surface
- Problem: follows from the finding above: the glass picks up whatever is behind it. Over the pink welcome card the sheet turns clearly pink, the title's ink loses a little contrast, and the four sheets do not look like one family.
- Fix: same as above; a fixed tint would make them match.
- Severity: low
- Confidence: likely

#### Save sheet: three surfaces nested, and a loose gap above the button
- Screen: 38-save, both
- Where: "Neue Liste" block and the space under it
- Problem: the input sits in a card that sits in the sheet (sheet grey, card off-white, field pink-grey in light; three greys in dark). For one text field that is a lot of boxes ("Everything's a Card"). Below it the gap to the button is about 43 pt, against 16 pt between the bar and the card and 23 pt under the title, because the status line is reserved even when empty. The rhythm goes tight, tight, loose.
- Fix: render the `Field` without the `Section` wrapper (`src/screens/list/index.tsx:194-203`). The reserved status line is a deliberate rule (no jumping sheets, `src/components/sheet.tsx:110`); without the card the gap will read better, otherwise leave it.
- Severity: low
- Confidence: sure (the look), likely (the fix)

#### Disabled "Liste anlegen" is hard to read
- Screen: 38-save, both
- Where: the primary button while the field is empty
- Problem: light: white text on a washed-out light blue; dark: grey text on dark blue. As a disabled state it is recognisable, but the label is close to unreadable in light (roughly 2.5:1 by eye).
- Fix: check the disabled filled style in `src/components/button.tsx:65-68`: on iOS it stays `filled` at reduced opacity, on other platforms it turns `tonal`. A tonal look on iOS too would keep the label readable.
- Severity: low
- Confidence: likely (contrast is estimated by eye)

#### Sheet titles break into two lines with one word left over
- Screen: 37-round-new ("Runde / aufmachen"), 38-save ("Auf welche / Liste?"), both
- Where: sheet title
- Problem: at the 34 pt display size both titles need two lines on a 402 pt phone, which makes these small sheets about 40 pt taller and leaves "Liste?" alone on its line. "Wem folgen?" and "Deal sichern" fit on one.
- Fix: shorter titles ("Welche Liste?", "Neue Runde"), or `displaySmall` for `ask` sheets in `src/components/sheet.tsx:91`.
- Severity: low
- Confidence: sure

#### Too much empty sheet below the text when there are no actions
- Screen: 37-round-new, 39-follow, both
- Where: bottom of the sheet
- Problem: about 55 pt between the last text line and the sheet's lower edge, against about 28 pt between the grabber and the title. Without a button the sheet looks bottom-heavy.
- Fix: goes away once both fallbacks get a button (see above); otherwise nothing.
- Severity: low
- Confidence: sure

### Site pages inside the app

#### Waitlist page without a token says "the link expired"
- Screen: 48-warteliste, both
- Where: headline "Der Link gilt nicht mehr." / "Er war 48 Stunden gültig."
- Problem: with no token at all (the tour's case, or a mangled link) the page claims a 48-hour link ran out. Acceptable as a fallback, but it is a wrong statement for a link that never was one. "Trag dich auf der Startseite einfach nochmal ein" then leads to a start page that, in the app, should not ask for a mail (see above).
- Fix: `src/app/warteliste.tsx:29`: a separate `none` result with "Der Link ist unvollständig." or reuse the site's not-found art (`screens/site/lost.tsx`).
- Severity: low
- Confidence: likely

#### TestFlight intro: content column 21 pt narrower than every other page
- Screen: 45-hallo-testflight, both
- Where: headline, paragraph and button, left edge at 37 pt
- Problem: the intro has `maxWidth: site.wide` (360) plus 16 pt padding, so on a 402 pt screen the text starts at 37 pt and the button is 328 pt wide. All other site pages and the rest of the app use 16 pt margins (370 pt column). On a 375 pt phone it would be 16 pt, so the margin depends on the device.
- Fix: `testflight.tsx:118`: drop `maxWidth` on native or raise it to `WideBreakpoint` like `Band` (shell.tsx:93).
- Severity: low
- Confidence: sure

#### TestFlight intro: headline breaks as "mitda ist / dein Abend in / Chemnitz."
- Screen: 45-hallo-testflight, both
- Where: intro headline
- Problem: "in" hangs at the end of line two and the first line is short. With the full column width (previous finding) it can break "mitda ist dein / Abend in Chemnitz."
- Fix: wider column; or a non-breaking space in the string between "in" and "Chemnitz" (`site.beta.intro.what.title`).
- Severity: low
- Confidence: sure

#### TestFlight intro copy: "Du bist eine der Ersten"
- Screen: 45-hallo-testflight, both
- Where: intro paragraph, last sentence
- Problem: "eine der Ersten" addresses the reader as female. Everywhere else the copy is neutral du-form.
- Fix: "Du gehörst zu den Ersten, die es testen." (`site.beta.intro.what.body`)
- Severity: low
- Confidence: sure

#### For-places headline: "leer." alone on its own line
- Screen: 46-for-places, both
- Where: "Ihr Dienstag ist / leer. / Unsere Gruppen / haben Zeit."
- Problem: four lines, the second is one short word, and the pale / flamingo colour split falls between line two and three, so the pale half looks ragged.
- Fix: with looser tracking it will not fit better; set this headline one step smaller on native (36 → 32 pt) so "Ihr Dienstag ist leer." is one line, or accept it. `siteShell.type.statement` native value, `theme.ts:517`.
- Severity: low
- Confidence: likely

#### Chairs illustration has boxy shadow plates
- Screen: 46-for-places-2, both
- Where: art at the top of the "Was Sie bekommen" card
- Problem: under each chair there is a flat grey-pink rounded rectangle and under the table a flat disc. They read as leftover image backgrounds, not as shadows, on the flamingo card.
- Fix: re-export the asset with soft elliptical ground shadows or none (asset used by `TileCard` in `src/screens/site/venues.tsx`).
- Severity: low
- Confidence: likely (it is in the asset, could be intended style)

#### Phone mock shows the Android look inside the iOS app
- Screen: 44-hallo, 44-hallo-2, 47-get, 47-get-2, both
- Where: the phone screenshot in the hero (`Shot`, `src/screens/site/hero.tsx:158`)
- Problem: the mock has a Material tab bar (pill behind "Entdecken", Material icons, non-system font), not the Liquid Glass tab bar the user sees one level back. Inside the iOS app that is "the wrong uniform". Also "Entdecken" touches the bezel's bottom-left corner: the label starts at the screen's inner edge and is wider than its pill.
- Fix: a neutral mock is fine for the web; on native either hide the phone mock (the user is in the real app) or ship an iOS variant of the screen. Give the mock tab labels 4-6 pt side padding either way.
- Severity: low
- Confidence: sure

#### Stickers cover the mock's art and a heading, leaving stray fragments
- Screen: 44-hallo, 44-hallo-2, 47-get-2, both
- Where: "Ab 4 Leuten: was aufs Haus" over the yellow card; "Kostenlos, kein Abo" over the next section
- Problem: under the first sticker a black dome and a short black bar of the brand art stick out above and below it; right of the third sticker a single clipped glyph ("Z") of a hidden heading remains. Both look like rendering glitches.
- Fix: move sticker one up or down by about 20 pt so it covers the art's figure fully or not at all; move the "Kostenlos" sticker right by about 10 pt or down onto the tab bar edge (`sitePhone` / sticker positions in `hero.tsx`).
- Severity: low
- Confidence: sure

#### Trust ticks wrap 2 + 1 and the ticks are heavier than their text
- Screen: 44-hallo-2, 47-get, both
- Where: three ticks under the mail field
- Problem: "Kostenlos, kein Abo" and "Genau eine Mail" share line one, "Danach löschen wir die Adresse" is alone on line two, so the block has a ragged, accidental shape. The tick icons are full ink (`onPoster.label`), the text is 72 % ink, so the ticks stand out more than what they confirm.
- Fix: `waitlist.tsx:76-84`: stack the three as a column on narrow widths; tick colour `onPoster.secondaryLabel` or text in `label`.
- Severity: low
- Confidence: sure

#### Canvas stripe between the hero poster and the pink welcome card
- Screen: 44-hallo-2, both
- Where: y = 685-735 pt, between the end of the hero band and the "Was dich erwartet" card
- Problem: pink band, 48 pt of white (light) or black (dark), then a pink card again. The stripe reads as a gap in one surface, most in dark. The pink mascot on the pink card also has little contrast.
- Fix: put the `Features` card on a `soft` band or give the card a different fill than the hero (`src/screens/site/features.tsx`); fixed with "poster by scheme" in dark.
- Severity: low
- Confidence: likely

#### About: the "why" statement is five lines of display type
- Screen: 43-about-2, both
- Where: "Niemand weiß, was los ist. Keiner hat eine Idee, was man machen könnte. Am Ende sitzt man doch zuhause."
- Problem: three sentences in the heavy display face at 26 pt, five lines. The design docs keep the display font for hero titles; here it carries a paragraph and is tiring to read, and it competes with the goals right below, which are set in the same face at nearly the same size (28 pt).
- Fix: `about.tsx:83-85`: only the first sentence in `quote`, the other two as lead `P`; or set goals one step smaller so the two blocks differ.
- Severity: low
- Confidence: likely

#### About goals: small icon in a big circle, items run together
- Screen: 43-about-2, both
- Where: three goals with pastel circles
- Problem: the circles are 52 pt (`control.lg`), the icons inside about 16 pt (`size="body"`), so they look lost. The gap between goals (16 pt) is about the same as the line gap inside a goal, so the three statements read as one seven-line paragraph. The third goal breaks into three lines ("Und dass ihr / wieder / heimkommt.").
- Fix: `about.tsx:91-100`: icon one size up (about 22-24 pt), `gap: space.xl` between goals, and `answer` at 24-26 pt on native so the third goal fits two lines.
- Severity: low
- Confidence: sure

#### Hero pill icon is a thin pin that reads as a needle
- Screen: 44-hallo, both
- Where: "Chemnitz · Bald als App" pill, leading icon
- Problem: the glyph is a hairline pin with a small head, lighter than the 17 pt semibold text beside it and not recognisable as "place" at that size. The mock two lines below uses the filled map-pin outline for the same idea.
- Fix: `hero.tsx:273` area: use the same location icon as the feed's place control, at the label's weight.
- Severity: low
- Confidence: guess (small in the screenshot)

#### Footer legal links are small and close together
- Screen: 47-get-2 dark, 48-warteliste, both
- Where: "Datenschutz · Nutzungsbedingungen"
- Problem: about 13 pt text, the two underlined links 10 pt apart, clearly under the 44 pt touch target, and smaller than the fine print line above it.
- Fix: in the app render them as two `ListRow`s or give each link `minHeight: control.md` and `gap: space.lg` (`LegalNote`, used at shell.tsx:178).
- Severity: low
- Confidence: likely (hitSlop may exist, not visible in a screenshot)

#### Photo card: credit pill and corner radius
- Screen: 43-about, both
- Where: "Foto: Maximilian Scheffler / Unsplash" pill, top right of the photo
- Problem: the pill sits 12 pt from the top and right edges, inside a card with a 42 pt corner radius, so it crowds the curve; it is also the highest-contrast element on the photo after the headline. The 42 pt radius itself (`site.cardRadius`) is much rounder than the app's cards.
- Fix: `src/screens/site/city.tsx`: move the credit to the bottom right at caption size and 60 % opacity, or below the card; consider `radius.xxl` for the card on native.
- Severity: low
- Confidence: likely

### Legal pages and fallbacks

#### Links are underlined ink, not the action colour, and the small ones are hard to hit
- Screen: 49-legal-imprint, 49-2, 50-legal-privacy, 50-2, both
- Where: "hallo@mitda.de", "+49 1567 8692146"
- Problem: links are label-coloured text with an underline. FOUNDATIONS.md gives links the `accent` role ("Primary CTA fill, links"), and elsewhere in the app tappable text is blue ("In der Nähe"). Underlined ink reads as emphasis more than as tappable, especially in dark mode where the underline is thin white on black. The tap target is the 22 pt line height (rule 10 asks for 44 pt); e-mail and phone sit on directly adjacent lines in "Kontakt", so a miss hits the other one.
- Fix: `src/screens/legal/index.tsx:69`: give the `Link` the accent colour from `useBrand()` (dark `accent` on `background` is 4.6:1, fine; keep the underline for non-colour cue). For "Kontakt" consider two `ListRow`s (mail, phone, `accessory="external"`) instead of inline links, which solves the target size.
- Severity: low
- Confidence: sure

#### Web address in the credits is plain text
- Screen: 52-legal-credits, both
- Where: "Kitbitz (kitbitz.art)"
- Problem: the only web address on the page is not a link, while e-mail and phone on the other pages are. Also "OpenStreetMap", "OpenFreeMap", "Google Fonts" would be natural links on a thank-you page.
- Fix: `CONTACTS` regex (`src/screens/legal/index.tsx:31`) only knows the e-mail and the phone. Extend it to bare domains, or add an optional `links` per block.
- Severity: low
- Confidence: sure

#### Body text of long legal pages is full-strength ink at 17/22: dense
- Screen: 50-2, 51-2, 53-2, both
- Where: running text
- Problem: 17/22 system text at full `label` contrast, ~38-42 characters per line, paragraphs of up to 13 lines (the Cloudflare paragraph in 50-2 fills more than half a screen) with only 8 pt between paragraphs. Line length is fine; leading and paragraph spacing are tight for long reading. Several lines end ragged very early because of long German compounds ("Datenschutzbeauftragten", "Auftragsverarbeiter", "Veröffentlichung"), leaving 30-40 % of a line empty (50: "und Leon Trepesch. Einen /"; 49-2: "Einträge sehen wir meist vor der /").
- Fix: for `LegalPage` only: paragraph gap `space.md` (12) instead of `sm` (`index.tsx:59`), and `lineHeight` 24-25 on the body; iOS hyphenation for German (`textBreakStrategy`/`lineBreakStrategyIOS="standard"` plus `android_hyphenationFrequency`, or soft hyphens) to even out the rag. Splitting the longest paragraphs is a content change for the lawyer pass.
- Severity: low
- Confidence: likely

#### "Places" (English) next to "Orte" in German legal text
- Screen: 49-2, 51, 51-2, 53, both
- Where: "Inhalte von Places und Veranstaltern", "Für Places und Veranstalter", "der Place bzw. Veranstalter", "einen neuen Place anlegen"
- Problem: the same texts say "Angaben zu Orten", "Events, Orte und Gruppen-Deals" a line away. In the app's UI the tab and lists say "Orte". "Place" as the term for the venue-as-business is used consistently in the legal texts, but a reader meets two words for what looks like one thing, and the inflected forms read awkwardly ("mit dem jeweiligen Place", "allein der Place").
- Fix: decide the term once (PRODUCT/BRAND voice): either define it on first use ("Places (Orte mit eigenem Zugang)") or use "Orte/Betriebe" throughout. Copy lives in `src/screens/legal/index.tsx` (IMPRINT l.119-121, TERMS, PARTNERS).
- Severity: low
- Confidence: likely (might be a deliberate product term)

#### Sign illustration: dark plate disappears on the dark background, and the shadow differs by scheme
- Screen: 56-no-such-page, dark vs light
- Where: the one-way sign
- Problem: in dark mode the sign's near-black plate and frame merge with the `#0D090B` background; only the white arrow and a faint top bevel remain, and the pole's foot simply ends (no ground shadow), so the sign floats. In light mode there is a grey ground disc under the pole, slightly wider than the pole and off-centre to the left by ~1-2 pt.
- Fix: `src/assets/images/illustrations/one-way-sign.png` (registered at `src/components/screen-state.tsx:30`): the shadow is baked into the PNG for light only. Either a dark variant with a light rim/lighter plate, or draw the ground shadow in the component for both schemes.
- Severity: low
- Confidence: sure

#### Illustration is small and thin for a whole-screen state
- Screen: 56-no-such-page, both
- Where: centre
- Problem: the sign is ~61 pt wide and ~146 pt tall (aspect 280/684): a thin vertical stroke in the middle of a 402 pt wide empty page. The text block under it is ~340 pt wide, so the art reads as a detail rather than the hero. The bed on the feed's empty state is about the same width but far more massive.
- Fix (idea): size whole-screen illustrations by height budget rather than a shared width, or pick/crop art with a squarer aspect for this state (sign with a shorter pole).
- Severity: low
- Confidence: likely

#### Copy: "(mehr)" in brackets
- Screen: 56-no-such-page, both
- Where: "Diese Seite gibt es nicht (mehr). Vielleicht war der Link alt, oder ein Buchstabe ist verrutscht."
- Problem: the bracket is form-letter German in an otherwise friendly voice, and the comma before "oder" is not needed. The line also wraps with "der" hanging at the end of line one.
- Fix: `site.lost.missing.body` in i18n: e.g. "Diese Seite gibt es nicht oder nicht mehr. Vielleicht war der Link alt oder ein Buchstabe ist verrutscht."
- Severity: low
- Confidence: sure

#### Opened without content, both sheets vanish without a trace
- Screen: 54-confirm, 54-confirm-2, 55-banned, 55-banned-2, both
- Where: whole screen (the feed is shown)
- Problem: no sheet, no message. For `/banned` that is right (gate closes it for a non-banned guest). For `/confirm` reached by a stray link it is also the best outcome. Only note: neither sheet's look could be reviewed from this tour; they need a run with a pending confirm and a banned account. From the code, `/banned` has two actions, a filled "OK"-type button and a plain mail button, plus the address again as `footnote` (`src/app/banned.tsx:23-30`): the e-mail address then appears as a button and as fine print on the same sheet; check that on a real shot.
- Fix: add both to the tour with real state (call `confirm()` from a page; a banned test account).
- Severity: low
- Confidence: sure (that nothing was shown); guess (the duplicate address, from code only)

#### Section title bleeding through the tab bar
- Screen: 54-confirm, 55-banned, both; 54-2/55-2 dark
- Where: bottom tab bar
- Problem: the display header "Mit Gruppendeal" (top shots) and the plum deal line (dark -2: garbled magenta glyphs under "Karte/Pläne") show through the glass tab bar as distorted, half-readable letters right behind the tab labels. Big bold display type is the worst content to put under clear glass.
- Fix: system behaviour for the most part; a bottom scroll-edge effect or a slightly more opaque tab bar material helps. Lower priority than the top edge.
- Severity: low
- Confidence: likely

### Event and place detail, offline states

#### Place action bar has four controls, and an unlabeled +
- Screen: 61-place-1, light
- Where: bottom bar: Route, plus.circle, bookmark, share
- Problem: COMPONENTS.md says "filled button + save + share". Here a third icon squeezes "Route" to ~188 pt. The lone plus.circle does not say "Zum Plan" (it could be add anything), and next to a bookmark the difference between "merken" and "zum Plan" is unclear.
- Fix: Move share into the ··· menu on place pages, or drop the + to the menu. If it stays, the event page's bar should be the model: the plan action carries its label.
- Severity: low
- Confidence: sure

#### Tip uses system blue and black, not the app's colours
- Screen: 61-place-1, light
- Where: tip icon (hand.tap) and title
- Problem: The icon is iOS default blue (lighter than Electric Blue #004AFD two rows below) and the title pure black, not ink.
- Fix: Set the tip view's tint to the accent in `TipAnchorModule.swift`. Native TipKit otherwise, fine.
- Severity: low
- Confidence: likely

---

#### Floating back/menu buttons sit on the first row
- Screen: 60-event-2, light
- Where: back button over the calendar icon, ··· over the row's +
- Problem: In this scroll position "In den Kalender" stands between the two glass buttons at the same height and reads like a bar title; its leading icon and its + are hidden under the buttons. Any scroll position has this for whatever row passes.
- Fix: Same as above: a backing bar under the buttons once the hero is gone solves both.
- Severity: low
- Confidence: sure

#### Three questions in a row for the way home
- Screen: 60-event-2, light
- Where: "Wie komm ich heim?" → "Wo musst du hin?" → "Dann siehst du hier deine letzte Verbindung."
- Problem: Header question, title question, then a sentence that wraps with "Verbindung." alone on the second line. Wordy for one row.
- Fix: Title "Heimweg einrichten", subtitle "Zeigt dir die letzte Bahn nach Hause." (one line), or drop the header when the row is only the setup prompt.
- Severity: low
- Confidence: sure

#### Footer credits: three underlined lines, licence orphaned
- Screen: 60-event-2, light
- Where: small print under "Quelle"
- Problem: The whole photo credit including the prefix "Foto:" is underlined over two lines, then "CC BY 3.0" drops to a line of its own, also underlined. It is the heaviest thing in the small print. The work title is a raw English file caption ("Strings Music Pavilion Steamboat Springs Colorado live music venue").
- Fix: `src/components/media.tsx:233-250`: one text block with nested link spans, so the licence continues inline ("… von Corey Kopischke Photography · CC BY 3.0"); underline only the title and the licence, leave "Foto:" and "von …" plain. Consider creator + licence only when the title is long.
- Severity: low
- Confidence: sure

#### Transit data credit without transit data on screen
- Screen: 60-event-2, light
- Where: "Daten: DELFI e.V. über GTFS.DE (…), © OpenStreetMap-Mitwirkende"
- Problem: The way-home row shows no connection yet (home is not set), but two lines of data licence text are already there.
- Fix: Show the transit credit only once a connection is shown.
- Severity: low
- Confidence: likely

#### Three left edges on one page
- Screen: 60-event-2, light
- Where: left margins
- Problem: Title, cards and the Folgen pill start at 16 pt, group headers ("Offene Runden") and the small print at 20 pt, row icons at 32 pt. The 4 pt step between header and card edge reads as a misalignment, not as an indent.
- Fix: Put group headers and the footer notes on the card edge (16 pt) or on the row text's edge. `DetailFooter` adds `paddingHorizontal: space.xs` at `detail.tsx:327`; `SectionHeader` has the same inset.
- Severity: low
- Confidence: sure

#### Row separators start at the icon, not at the text
- Screen: 60-event-1/2, light
- Where: hairlines in the facts card
- Problem: The lines start at x ≈ 32 pt (icon's left edge) and run to the card's right edge. The iOS grouped-list pattern starts them at the title's left edge (≈ 64 pt); as drawn they cut between the icons.
- Fix: Inset the separator to the title column when a row has a leading icon (`ListRow` in `src/components/form.tsx`).
- Severity: low
- Confidence: sure

#### Leading icons differ in weight and size
- Screen: 60-event-1/2, light
- Where: calendar, pin, route diamond, figure, tram, link
- Problem: The pin is a thin needle, the figure tiny, the calendar and tram are full 20 pt glyphs. The column of icons looks uneven. Trailing glyphs (+, ›, ↗) are a lighter grey than the leading ones.
- Fix: `mappin.and.ellipse` or `mappin.circle` for the place row; one symbol weight for the column.
- Severity: low
- Confidence: sure

#### Deciding line has no price; badge spacing
- Screen: 60-event-1, light
- Where: "Fr. 20:00", badge "ab 16"
- Problem: The docs promise "when · price"; here only the time, so a guest cannot tell free from paid ("never a 'we don't know'" is respected, but then the ticket/price question stays open on the whole page: there is no ticket row either). In the badge the gap between "ab" and "16" is visibly wider than a word space (tabular figures), and the badge text is regular weight although the `label` role is semibold.
- Fix: Nothing for missing data. For the badge, no `tabular-nums` on non-numeric labels.
- Severity: low
- Confidence: likely

#### Glass bar picks up fragments of the content behind
- Screen: 60-event-1, light
- Where: left rim and top edge of the action bar
- Problem: The header "Offene Runden" behind the bar is mirrored as a smeared strip along the bar's top edge, and a black comma-shaped fragment of its "O" sits at the left rim (x ≈ 20 pt). Below the bar, "Allein da? Mach eine Runde auf." is cut through the middle. It looks like a rendering glitch at first glance.
- Fix: Native Liquid Glass lensing; nothing to fix in code. A soft bottom scroll-edge effect on the scroll view would calm it.
- Severity: low
- Confidence: sure

---

#### "Folge ich" as a row title
- Screen: 63-plans-draft-1, light
- Where: second row of the group
- Problem: A verb phrase next to the noun "Deine Crew". Reads like a filter label.
- Fix: "Deine Orte" / "Gefolgt" (`src/i18n/de.ts:190`).
- Severity: low
- Confidence: sure

#### Filled row icons here, outlined on the detail pages
- Screen: 63-plans-draft-1, light
- Where: person.2.fill and bell.fill
- Problem: FOUNDATIONS: "Outline when inactive, .fill when selected". These rows are plain navigation; the event page's rows use outlines. The crew glyph is also smaller than the bell.
- Fix: `person.2` and `bell`, same point size.
- Severity: low
- Confidence: sure

#### Story card: text gets weaker towards the plum corner
- Screen: 63-plans-draft-1, light
- Where: bottom right of "Worauf hast du Lust?"
- Problem: The flamingo-to-plum gradient darkens under the end of the body line ("lass den Zufall ran.", ink at 64 %) and under "Was geht heute?". Contrast drops visibly at the right end of both.
- Fix: Start the gradient lower or keep it out of the text column; body text in full ink on the poster.
- Severity: low
- Confidence: likely

#### The tour's "add to plan" left no trace
- Screen: 62-feed-collected-1, 63-plans-draft-1, light
- Where: lead card's +, Pläne tab
- Problem: After the tour's tap the + is still an outlined plus, there is no toast and Pläne is empty. Either the tap missed, or it opened the detail page (60/61 are from that flow), or a guest's + does nothing visible. Worth one manual check that a guest tapping + gets a toast or the sign-in sheet.
- Fix: None known.
- Severity: low
- Confidence: guess (probably a tour artefact)

#### Day strip: half a word behind the chevron
- Screen: 62-feed-collected-1 light and dark, 64 dark
- Where: left end of the day capsule
- Problem: "orgen" (Morgen without its M) stands next to the "‹" chevron at about half opacity. The edge mask fades it, but a readable truncated word looks like a bug. On the map the capsule is narrower (the locate button takes room) and only "n" and "D" are left either side of "Wochenende".
- Fix: After picking, scroll so the neighbour is either fully visible or fully under the mask (snap to item edges), or widen the mask to a whole chevron width plus 12 pt. `src/components/day-strip.tsx`.
- Severity: low
- Confidence: sure

#### Lead card: flyer cropped through its text; hyphen in the title
- Screen: 62-feed-collected-1, light
- Where: "Good Feeling" card
- Problem: The flyer is cropped at top and bottom: a cut white date fragment in the top left corner and a cut white frame at the bottom centre. The title "Good Feeling - Die 2010er Party Dez 26" uses a hyphen with spaces instead of a dash and carries the source's "Dez 26".
- Fix: Lower the `showsWhole` threshold for pictures with text (flyers), or accept. Typographic clean-up of " - " → " – " on import.
- Severity: low
- Confidence: sure

---

#### Offline copy: widow and a mixed message
- Screen: 60-event-*, 62 dark
- Where: body text and button
- Problem: Three lines with "weiter." alone on the last. The text says it continues by itself, the button says try again. "Sobald du wieder drin bist" is vague (in what?).
- Fix: `src/i18n/de.ts:228` → "Ohne Netz kommt hier nichts an. Sobald du wieder online bist, geht's weiter." (two lines). Keep the button.
- Severity: low
- Confidence: sure

#### Offline state: fine points
- Screen: 60-event-*, 62 dark
- Where: icon, title, button
- Problem: The wifi.slash icon is full white at 28 pt and the title is also full white, so icon, title and button have equal weight; the body in between is grey. The title "Heute Abend." / "Am Wochenende." and the live day strip stay above an error, promising content. The button is the same grey as the selected day pill.
- Fix: Icon in `secondaryLabel`. Otherwise acceptable: icon, one line, one next step are all there, and the retry is correctly not a filled brand button.
- Severity: low
- Confidence: sure

#### Tab bar in dark: selected icon is pink, its label white
- Screen: all dark shots
- Where: selected tab (Entdecken, Pläne, Karte)
- Problem: The selected icon takes the flamingo `selected` tint, the label under it stays white like the unselected ones. In light both are ink.
- Fix: Selected label colour = `selected` in the native tabs' tint settings.
- Severity: low
- Confidence: likely

## Idea (29)

### Entdecken (feed)

#### The list is one colour: bar, café and food all get the same orange tile
- Screen: 01-feed-4…6, both
- Where: place thumbnails
- Problem: Bar, Café and Essen share the orange family, so 12 of 14 rows have the same tile and only the glyph differs; the category colours stop doing their job here.
- Fix: give Essen its own family (green or yellow) in `categoryFamily`, or show a photo where one exists.
- Severity: idea
- Confidence: sure

#### The + on rows is a grey outline
- Screen: 01-feed-4…6, 07-feed-weekend-2, both
- Where: trailing + of rows and of the lead card
- Problem: the welcome card teaches "Sammel 2–5 Sachen mit +", and the + is the quietest thing in the row (secondary colour, thin ring). On the lead card it is the same small ring next to a display-size time.
- Fix: `PlanToggle` (`src/screens/feed/event-card.tsx:115`): `label` colour at rest, or a tonal `fill` disc; keep blue out (it is not the page's one action).
- Severity: idea
- Confidence: likely

### Filter, place sheet, place list

#### Category chips are all grey
- Screen: 08-filter-button-1/2, both
- Where: the 15 category chips
- Problem: four rows of identical grey capsules; the category colours and marks only appear once one is picked, so nothing helps the eye find "Kino" or "Bar".
- Fix: idea: the category mark (16 pt) in front of each label, or a small dot in the family's strong colour (`filter-sheet.tsx:78`, `Chip` `category`).
- Severity: idea
- Confidence: guess

#### "Heute Nacht" appears twice, and "Heute Nacht" next to "Heute"
- Screen: 10-event-1, 11-places-rail, light
- Where: display title and the picked day right below it; first two days
- Problem: the title repeats the picked segment word for word, 12 pt apart. And after midnight the strip offers "Heute Nacht" and "Heute" side by side, which is hard to tell apart at 0:30.
- Fix: idea: after midnight name the second day by its weekday ("Dienstag") in `src/screens/feed/day-bar.tsx`.
- Severity: idea
- Confidence: likely

#### Every row is its own card
- Screen: 10-event-3…5, 11-place-2…5, both
- Where: the place list
- Problem: 30+ separate rounded cards with 8 pt gaps, each holding two lines of text. It costs ~10 pt per row against a grouped list and makes the long list feel longer; the design doc names this "Everything's a Card". On the light canvas the cards (`#F7F1F4` on `#FFFCFD`) barely separate anyway.
- Fix: idea: for the plain place directory use one grouped `Section` with `ListRow`s and hairlines; keep cards for rows with a deal or a photo.
- Severity: idea
- Confidence: guess

### Karte, Pläne, Konto, Suche

#### Light page ends in a large empty area
- Screen: 03-plans-1 light
- Where: below the two rows, 150 pt of nothing above the tab bar
- Problem: Acceptable, but the starter state without the rail feels unfinished: poster, two rows, void.
- Fix: idea: when there are no picks for tonight, show the weekend's picks in the same rail instead of hiding it.
- Severity: idea
- Confidence: sure

---

### Settings and sign-in

#### The switch is system green
- Screen: 20-settings, 20-settings-2, both
- Where: Haptik switch
- Problem: the only saturated colour on the page is iOS green, which is nowhere in the palette ("picked is ink", BRAND rule 7; FOUNDATIONS says there is no success green). It also sits 2 pt closer to the card edge than the chevrons below it (right inset ~14 pt vs ~19 pt).
- Fix: tint the switch with `selected` (ink / flamingo) through the SwiftUI `tint` modifier in `SwitchRow`, `src/components/form.tsx:185`. Owner decision, since docs say native controls keep the app tint.
- Severity: idea
- Confidence: sure (that it is green), guess (that the owner wants it changed)

#### Separators start at the icon, not at the text
- Screen: 20-settings-2, both
- Where: hairlines in "Mitteilungen" and "Rechtliches & Kontakt"
- Problem: the hairline starts at the icon's left edge (32 pt) and runs to the card's right edge. iOS grouped lists start it at the text (here 64 pt), which lets the icon column read as one column.
- Fix: inset the separator by the leading slot when a row has `icon`/`leading`.
- Severity: idea
- Confidence: sure

#### Hand appears twice within 120 pt
- Screen: 21-welcome, both
- Where: wordmark i-dot and the big hand under it
- Problem: the wordmark already carries the blue hand; the hero hand repeats it left-aligned right below, with ~118 pt of empty poster between them. The eye gets logo, gap, the same logo bigger.
- Fix: none needed if the owner likes the wave as the moment; otherwise drop the wordmark on this screen (the headline says mitda) or centre the hero block higher.
- Severity: idea
- Confidence: sure

#### "Monat" / "Jahr" as wheel entries between real values
- Screen: 25-age, both
- Where: selection row
- Problem: the placeholder row sits between Juni and Juli and between 2007 and 2006, so the list reads "Juni, Monat, Juli". Understandable, but it looks like a data error at first glance.
- Fix: put the placeholder at the top of each wheel, or keep it and style it as secondary text.
- Severity: idea
- Confidence: sure

#### No visible action
- Screen: 27-home, both
- Where: below the field
- Problem: nothing on the sheet says how the typed address is confirmed (no button, no results yet). Probably results appear while typing; from the shot alone the sheet looks unfinished.
- Fix: none if suggestions appear on the first letters; otherwise a disabled primary under the field.
- Severity: idea
- Confidence: guess (the tour did not type)

### Sheets, report, Überrasch mich, Drop

#### Category chips: last row leaves a hole
- Screen: 28-filter, both
- Where: 15 category chips in 4 rows (4/4/4/3)
- Problem: rows end at different x (ragged right is normal), but the right 60-70 pt of every row stays empty while a 5th chip would not fit: the block looks narrower than the segmented control and the button above and below it.
- Fix: optional: order chips so rows fill better, or let chips in a sheet grow to justify the row (`flexGrow: 1` on chips in `chips`, `filter-sheet.tsx:27`). Only if the owner dislikes the ragged edge.
- Severity: idea
- Confidence: sure

---

#### Search field has no search glyph
- Screen: 29-place, both
- Where: "Stadt oder Gemeinde" field
- Problem: it is a search, but looks like a form input (no magnifier, no clear button visible). The Suche tab uses the system search field; this one looks different.
- Fix: a leading `magnifyingglass` in `Field` (a `leading` icon prop) or reuse the search field look of `src/screens/search/field.tsx`.
- Severity: idea
- Confidence: sure

---

#### `/why` without an item shows nothing at all
- Screen: 30-why, both
- Where: whole screen
- Problem: the deep link opened no sheet; the feed is shown as if nothing happened. Expected for the tour, and a real user can't get here without an item, so only a note. The sheet itself is unreviewed.
- Fix: none needed; re-shoot with a long-press on a pick to review `src/screens/feed/why-sheet.tsx`.
- Severity: idea
- Confidence: sure

#### The page does not say what is being reported
- Screen: 31-report, both
- Where: under the title
- Problem: the form names no event or place. Opened from a detail page it is clear enough, but after a moment at the keyboard, or with two reports in a row, there is no anchor. (In the tour it was opened without parameters, so a missing name here could be the tour; the code has no name slot for events and places either: `report-sheet.tsx:65-66`.)
- Fix: pass the name and show it in the subtitle ("Maroon Bar: sag uns kurz, was los ist.").
- Severity: idea
- Confidence: likely

#### Empty multiline field is a big blank block
- Screen: 31-report, both
- Where: "Was genau? (freiwillig)"
- Problem: about 87 pt tall with no placeholder; in light it is a flat pink-grey slab that looks disabled.
- Fix: a placeholder ("z. B. beginnt erst um 21 Uhr") via `Field placeholder`.
- Severity: idea
- Confidence: sure

---

#### Title has no full stop, tab titles do
- Screen: 32-surprise, both
- Where: "Euer Abend"
- Problem: tab roots read "Heute Nacht." with the full stop as a brand habit; this pushed page's display title has none. Small voice inconsistency.
- Fix: decide once (BRAND.md shows full stops on statements); i18n `surprise.evening` (`de.ts:87`).
- Severity: idea
- Confidence: sure

---

#### Message block sits slightly high-heavy, with the button detached
- Screen: 33-drop, both
- Where: vertical placement
- Problem: illustration top at y≈297 pt, button bottom at y≈576 pt on an 874 pt screen: the block is centred on the full screen, but with the back button's bar on top the free space above the art (about 190 pt under the bar) and below the button (about 300 pt) is unequal by eye. Fine, only noted because the button then hangs in the middle of nowhere.
- Fix: none needed; if touched, centre in the space under the bar (`ScreenMessage`).
- Severity: idea
- Confidence: guess

### Gemerkt, Crew, Folge ich, fallbacks, venue gate

#### "Neue Liste" plus "Liste anlegen" plus a "+": the same thing three times
- Screen: 38-save, both
- Where: field label, button label, button icon
- Problem: the field label says "Neue Liste", the placeholder gives an example, the button says "+ Liste anlegen". The label and the button label carry the same meaning 60 pt apart.
- Fix: idea only: label the field "Name" (`social.lists.newLabel`), keep the button.
- Severity: idea
- Confidence: likely

#### Legal lines: two centred lines of different length, links in the same grey
- Screen: 41-manage, 42-manage-join, both
- Where: under the Google button
- Problem: small point: the two sentences break as two lines of unequal width, and the underlined words have the same colour as the text around them. Readable, but slightly fussy.
- Fix: leave as is, or put the second sentence in the same line flow with balanced wrapping.
- Severity: idea
- Confidence: sure

#### A guest who is not a venue owner gets no way out except back
- Screen: 41-manage, both
- Where: whole page
- Problem: the page assumes you own a place. Someone who opened it out of curiosity learns nothing about what "Mein Place" is.
- Fix: idea: one quiet line or link to the "Für Places" page (`src/app/for-places.tsx`).
- Severity: idea
- Confidence: likely

### Site pages inside the app

#### "Kostenlos, kein Abo" three times within one and a half screens
- Screen: 44-hallo-2, 47-get, 47-get-2, both
- Where: blue sticker on the phone, first trust tick under the mail field, footer line "Kostenlos. Kein Abo. Kein Konto nötig."
- Problem: the same claim in three styles close together. On 47-get the eyebrow "Chemnitz · Kostenlos" is a fourth.
- Fix: give the sticker another proof (e.g. "Ohne Konto") or drop the first tick; `hero-proofs.ts`, `waitlist.tsx:78`.
- Severity: idea
- Confidence: sure

### Legal pages and fallbacks

#### Credits page: half the screen empty, and it is the one legal page that could carry some brand
- Screen: 52-legal-credits, both
- Where: below "Software", ~35 % of the screen is blank
- Problem: the page thanks Kitbitz for "die glänzenden Objekte und die kleinen Büsche" but shows none of them. It is the only non-legal page of the five and looks exactly like the Impressum. "Software: React und React Native (MIT)." as its own section with one six-word line looks thin.
- Fix (idea): show one Kitbitz object or the bush from the blob crew at the top or bottom (BRAND allows illustrations on friendly states); fold "Software" into one closing line. Not a rule violation as is.
- Severity: idea
- Confidence: sure

#### Sentences starting with lowercase "mitda"
- Screen: 50, 51, 51-2, 53-2, both
- Where: "mitda zeigt dir, …", "mitda ist eine kostenlose App …", "mitda zeigt Angebote …", "mitda ist für Partner …"
- Problem: four paragraphs begin with a lowercase letter directly under a bold heading. It is the brand spelling, but at a paragraph start it looks like a typo, more so in a legal text.
- Fix (idea): rephrase the openers so the name is not first ("Die App mitda …", "Für Partner ist mitda …").
- Severity: idea
- Confidence: sure

#### No bar title after the display title has scrolled away
- Screen: 49-2, 50-2, 51-2, 53-2, both
- Where: native bar while scrolled
- Problem: once the title is gone the page shows only a back button over anonymous text; on the long pages (Datenschutz, Partnerbedingungen) nothing says where you are. This follows the rule "native bar with only the back button" (`headerTitle: noBarTitle`, `index.tsx:94`), so it is by design, but long text pages are where the rule costs most.
- Fix (idea): for `LegalPage` let the native inline title fade in once the display title is off screen (never both at once, so the rule's intent holds), or leave as is.
- Severity: idea
- Confidence: sure

#### Title is a plain 17 pt headline; the block sits slightly high
- Screen: 56-no-such-page, both
- Where: "Hier geht’s nicht weiter." and the whole group
- Problem: the title is `headline` (17 semibold), barely larger than the 15 pt body under it; for a full-screen moment `displaySmall` (Unbounded 24/28) would carry the brand voice the copy already has. The group (art + text + button) spans ~290-585 pt of 874, i.e. its centre is ~437 pt: mathematically centred, but with the tall thin art on top the visual weight (text + button) sits low and the upper third (below the back button) is empty. Fine as is; an optical lift of ~20 pt would balance it.
- Fix: `Message` title variant for `ScreenMessage` in `src/components/screen-state.tsx`; optional `paddingBottom` on the centred container (`:139`).
- Severity: idea
- Confidence: sure (measurement), guess (taste)

#### Back button and "Zur Startseite" do the same thing here
- Screen: 56-no-such-page, both
- Where: top left and centre
- Problem: opened by deep link over the feed, back and "Zur Startseite" both land on the feed. Harmless, but two exits to the same place on an otherwise empty page. (When the bad link was tapped inside the app, back returns to where the user was, which is the better exit; then "Zur Startseite" is the odd one.)
- Fix (idea): keep both; if only one, keep back and label the button by what it does in context.
- Severity: idea
- Confidence: likely

### Event and place detail, offline states

#### Hero fade covers a third of the photo in haze
- Screen: 60-event-1, 61-place-1, light
- Where: lower 45 % of the picture
- Problem: The fade to the title colour starts mid-picture. On the event photo the whole street and forecourt are under blue fog; the picture looks washed out, not blended. (Owner decision of 2026-11-27, so only a tuning note.)
- Fix: `detail.tsx:194`: shorten to ~30 % or ease the gradient (transparent for the first half, e.g. stops at 0 %, 55 %, 100 %).
- Severity: idea
- Confidence: sure

#### All-caps source title in the display font
- Screen: 60-event-1, light
- Where: "LIVE: ZARTMANN"
- Problem: Unbounded ExtraBold in capitals is very loud and wide; other titles are mixed case. It comes from the source's spelling.
- Fix: Normalise all-caps titles to title case on import ("Live: Zartmann").
- Severity: idea
- Confidence: sure
