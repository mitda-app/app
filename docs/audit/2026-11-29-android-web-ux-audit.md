# Android and web: design and UX audit (2026-11-29)

> Goal: bring Android and web to the level of the iOS app. Every finding is listed, including possible ones.
> Build: 1.7.0 working tree. Android: Release APK on the emulator (Pixel 7, Android 15, guest, test backend). Web: `expo export` served on localhost:3000, headless Chrome.
> Nothing was fixed. Delete a row when it is done.
> The tested builds predate the code-audit fixes of the same day (1.7.1, `2026-11-29-code-audit.md`), and the Android bundle was made while those edits were in progress. 1.7.1 moved press feedback into Reanimated (`touchable.tsx`, finding A7), replaced `useCloseSheet` with `useGoBack` (sheets, A2) and moved UI settings to sqlite (A3, tips in A1). Re-check those four on a fresh build before fixing them.

**How each finding was found**

- `[emu]` seen on the Android emulator. Screenshots: `%TEMP%\claude\…\scratchpad\shots\` (pass 2 files start with `p2_`).
- `[web]` seen in headless Chrome at 390 px (`%TEMP%\mitda-ux-shots\w1\`) or at 390–1920 px (`…\scratchpad\w2\`).
- `[code]` read in the code, not seen running. Treat as "probable" until checked.
- *possible* = not sure it is a problem, or seen once.

Not covered: signed-in state, the dashboard behind login, the deal / redeem flow, TalkBack and screen readers, a real phone, real desktop browsers (Safari, Firefox), hover and focus by hand, Android below 15, tablets.

---

## 1. Android

### 1.1 Blockers

| # | Finding | Detail |
|---|---|---|
| A1 | **Crash whenever a tip tooltip shows** `[emu]`, 10+ times | `IllegalStateException: ViewTreeLifecycleOwner not found from PopupWindow$PopupDecorView`. Source: the Compose `RichTooltip` in `modules/tip-anchor/android/…/TipAnchorModule.kt`, driven by `TipSpot` (`src/components/tip.tsx`). Happens on the second open of any event or place page, on the feed after closing the welcome card, on a map pin, on the filter icon. The tip is never marked learned because the app dies first, so it crashes every time from then on. |
| A2 | **System back leaves the app** `[emu]`, confirmed in both passes | Back key and back gesture go to the launcher from pushed pages (Settings, legal, event, Surprise) and from open sheets (filter). The sheet does not close first. Only the toolbar arrow, menus, the keyboard and one confirm sheet react to back. Probably tied to `predictiveBackGestureEnabled` (`app.json:31`). |
| A3 | **Colours are frozen at app start** `[emu]` + `[code]` | `Color.android.dynamic.*` returns a plain hex string once, when `theme.ts` loads (`src/constants/theme.ts:32-43`). Switching the system to dark while the app is open leaves the page and text light while the tab bar and welcome card go dark; the "Tomorrow" chip becomes white on white (`p2_dark_live.png`). The in-app Appearance setting gives the same mix **and keeps it after a restart**, because `theme.ts` loads before `applyAppearance` runs (`p2_appdark_relaunch.png`). |
| A4 | **Crash on double-tap on the detail picture** `[emu]`, seen once | `[Worklets] Tried to synchronously call a Remote Function`, stack through `src/components/zoom-hero.tsx`. Not reproduced a second time because A1 crashes first. |

### 1.2 Major

| # | Finding | Detail |
|---|---|---|
| A5 | Status bar icons are white on the near-white page in light mode `[emu]` | Every light screen. In dark mode they are white on the light pastel hero of detail pages. No `StatusBar` style is set outside the poster and redeem screens. |
| A6 | Sheets have square top corners and no drag handle `[emu]` + `[code]` | Filter, share, save, home stop, region, confirm. `sheetCornerRadius` is not set (`theme.ts:524-531`), `sheetGrabberVisible` does nothing on Android. Our sheets have no Cancel button, so nothing shows they can be closed. The system share sheet next to them has both. |
| A7 | Press feedback is an opacity fade, not a ripple `[emu]` + `[code]` | A long press washes the element out to about 40 %. The ripple colour is `colors.fill` (`src/components/touchable.tsx:31`), the same as the background of tonal buttons, icon buttons and pills, so it is invisible there. |
| A8 | Detail page: floating back and more buttons collide with content once scrolled `[emu]` | No bar surface: the title slides under the buttons, the clock sits on the text, the Follow chip sits under the back button. Expected a solid or collapsing top bar after the hero. |
| A9 | Detail page: the bottom action bar has no container `[emu]` | Rows are cut off behind the buttons ("Getting home" in `p2_dark_event.png`). PLATFORMS.md asks for a solid docked bar on Android. |
| A10 | Pushed pages have a white (dark: grey) top bar over the tinted page `[emu]` + `[code]` | The bar takes `colors.card` from React Navigation's default theme (`src/app/_layout.tsx:89`). Give `ThemeProvider` a theme built from our colours. The same theme shows during transitions. |
| A11 | Search tab looks like Material 2 `[emu]` | White band, underlined field, X shown on an empty field, teal cursor. The teal cursor and selection handles are in every text field (`form.tsx:92`, `sign-in.tsx:131`): no `cursorColor` / `selectionColor`. |
| A12 | Large text: the filter sheet cannot be scrolled `[emu]` | At font 2.0 and at display size 540 the sheet is taller than the screen. "Reset" is cut, at 540 the main button is unreachable, and back leaves the app (A2). |
| A13 | Large text: feed rows break `[emu]` | At 1.5: "Kneipenqu / iz: Chemn…", "Impro-The / ater". Fixed widths in the row; the time column is too wide. |
| A14 | Offline: the feed is a skeleton forever `[emu]` | No error, no retry, no cached content after 25 s. It recovers by itself when the network is back. |
| A15 | Hero title breaks mid-word `[emu]` | "Kneipenquiz: Ch / emnitz-Edition". |
| A16 | Locate button: the Google "turn on device location" dialog loops `[emu]` | "No thanks" brought it back three times. After OK there was no user dot or recentre (possible: the emulator had no fix). |
| A17 | Map: only one pin, half off-screen, label cut; roads barely visible in dark `[emu]` | The camera does not fit today's pins (`p2_dark_map.png`). Only 1.5 day chips fit beside the locate button. |
| A18 | Map attribution is unthemed `[emu]` | A bright blue (i) floating mid-right with a 21 dp target. Its dialog is a white square "MapLibre Android" box with teal uppercase links. |
| A19 | Surprise: the travel-mode segmented control is broken `[emu]` | The selected "Transit 10 min" wraps to two lines and sticks out of the pill. In German "ÖPNV –" shows a dash with no data. |
| A20 | Surprise: the floating "Shuffle again" button covers the stop 2 header and icon; the third pill touches the screen edge `[emu]` | |
| A21 | Something animates forever on four screens `[emu]` | Feed top (welcome card), filter sheet, empty Plans, region picker: the UI never goes idle (`uiautomator` cannot dump them). Costs battery and can disturb TalkBack. |
| A22 | Missing translation `[emu]` | The close button on the email sign-in screen reads `[missing "en.welcome.close" translation]` (German is missing too, see W8). |
| A23 | A shared event carries `mitda:///e/…` `[emu]` | Not tappable in messengers. Expected an https link (possible: a setting of this build). |
| A24 | Long-press on a card does nothing `[emu]` + `[code]` | iOS has the peek and a menu. "Why do I see this?" exists only in that iOS menu (`src/screens/feed/event-card.tsx:117`), so Android cannot reach it. |
| A25 | The keyboard probably covers forms `[code]` | `automaticallyAdjustKeyboardInsets` is iOS-only and edge-to-edge stops `adjustResize`. Affected: report form, setup name, dashboard forms with their pinned bar (`form.tsx:494`, `report-sheet.tsx:63`, `manage/page.tsx:41`). The email sign-in screen was fine on the emulator. |
| A26 | Most haptics are silent below Android 14 `[code]` | `src/utils/haptics.ts:13-43` uses constants that need API 34 (select, toggle) or API 30 (success, error); expo-haptics rejects them and the promise is not caught. |
| A27 | No notification icon or colour `[code]` | `app.json:91`: the plugin has no options, so pushes and the Heimweg notification show a white blob. |
| A28 | No brand palette below Android 12 `[code]` | Falls back to the purple M3 baseline (`theme.ts:33-42`). PLATFORMS.md promises a brand-seeded palette. |
| A29 | Push cannot work yet `[code]`, known in LAUNCH.md | No `android.googleServicesFile`. App links: `assetlinks.json` is not served, `/l/` and `/r/` are missing from the intent filters, `/invite/` is listed twice (`app.json:34-70`). |
| A30 | The sheet's main button may sit under the 3-button navigation bar `[code]` + `[emu]` | `Sheet` has a fixed 24 dp bottom padding (`src/components/sheet.tsx:56-66`). On the emulator "Reset" was cut by the bar (`p2_3b_sheet.png`). |

### 1.3 Minor

| # | Finding |
|---|---|
| A31 | Closing the welcome card leaves a hole of about 1000 px, then the list jumps `[emu]`. Expected a collapse. |
| A32 | The region picker opens too short: the field sits on the gesture bar `[emu]`. |
| A33 | A sheet expanded for the keyboard does not cover the status bar; page text shows through `[emu]`. In dark the filter sheet shows the greyed feed title above it with no visible scrim edge. |
| A34 | Day chip row: "Weeke" is cut hard beside the chevron; the first chip gets a clipped edge after scrolling `[emu]`. |
| A35 | Touch targets under 48 dp `[emu]`: "Details" on the vote page, pin buttons and pills in Surprise (40 dp), inline "Terms" / "Privacy" links (16 dp high), search clear, map attribution, the day-row arrow. `hitSlop` cannot reach outside a 40 dp parent on Android `[code]`. |
| A36 | No accessibility label or selected state `[emu]`: day chips, search and filter chips, the Appearance and Language segments, the Haptics switch row, month and year menu items, Walk / Car segments, the sheet scrim. |
| A37 | Large text 1.5–2.0 `[emu]`: tab label "Disco…", filter and location icons half cut, welcome-card and settings-row icons cut, the "+" and "…" on the place page cut, "Everythi / ng" in the segmented control, "Places that always work" on three lines. |
| A38 | Feed rows truncate their own data: "Free · 5.9 km from home ·…", "Kinder- und Jugendha…" `[emu]`. |
| A39 | Tapping the selected Discover tab does not scroll to the top `[emu]`. |
| A40 | Vote page `[emu]`: a sign-in sheet opens right after "Go to the vote"; "Delete plan" sits under the gesture pill; three stacked grey buttons have equal weight; the German title wraps. |
| A41 | Age sheet: the last row of the month and year menus is cut. Home-stop suggestions: the last row is cut by the keyboard `[emu]`. |
| A42 | Email sign-in: after an invalid address the button's label still reads "busy" *(possible)* `[emu]`. |
| A43 | Map tiles went blank grey after one pan, back after panning back *(seen once)* `[emu]`. No compass and rotation is not off, so a rotated map cannot be reset `[code]`. |
| A44 | Legal pages are German only in the English UI `[emu]`. German UI keeps "Place" ("Du hast einen Place?") `[emu]`. |
| A45 | Back leaves `setup` and `blocked` for a moment, then they are pushed again (`gestureEnabled: false` is iOS-only) `[code]`. |
| A46 | Pushed pages end flush at the navigation bar: no bottom inset in `src/components/page.tsx:13-16` `[code]`. The plan bar may float too high (adds `insets.bottom` above the tab bar) *(possible)*. |
| A47 | Pinned and unpinned use the same icon (`keep` for both, `theme.ts:677-678`) `[code]`. |
| A48 | One notification channel only; the permission is asked before a channel exists; the "System notifications" row opens app info, not the notification settings `[code]`. |
| A49 | Extra permissions in the manifest: calendar read/write, external storage, `SYSTEM_ALERT_WINDOW`, fine location `[code]`. Redeem asks for high accuracy and fails without a reason when the user grants only approximate location *(possible)*. |
| A50 | `keyboardDismissMode="interactive"` is iOS-only (`report-sheet.tsx:64`) `[code]`. |
| A51 | The deal was not reachable: the rail showed "Deal for 4+" but the place page had no deal box *(possible, may be the time window)* `[emu]`. |

### 1.4 Polish and possible

- The toast covers the Contact row and version line in Settings `[emu]`.
- Art cards and detail heroes stay bright pastel in dark mode: a large light block on a black page `[emu]` (same on web, W-list). Decide whether brand art gets a dark variant.
- Selected chip and tab indicator are slate grey with dark text; reads heavier than M3 `secondaryContainer` *(possible, depends on the wallpaper)*. Android has no brand tint at all on surfaces, by decision (Material You).
- Segmented controls show a checkmark that crowds the label `[emu]`.
- The share sheet "Your plan is set." has a different top radius from other sheets `[emu]`.
- One frame of the push transition shows the old list with the new skeleton and a ghost back arrow *(possible)* `[emu]`.
- Copy `[emu]`: "Rather use an email link", "Got a Place? Add it", "1 has voted", "19 min from home" beside "4.1 km from home", "from home" when home is a station, "Hours unknown" on every place.
- Pinned bars have no tonal step or divider against scrolling content; overscroll stretch may detach the title `[code]`.
- Pull-to-refresh spinner is unthemed; tab icons have no selected variant; icons may appear a frame late (per-icon font load); no symbol effects, the "live" pulse is still `[code]`.
- Filter and page menus are a JS dropdown with a fade and `boxShadow`, not a Compose menu `[code]`.
- Display font may clip umlauts and descenders (tight line boxes, no `includeFontPadding`) *(possible)* `[code]`.
- Row swipe near the screen edge may trigger back; pinch on the hero may lose to the scroll view *(possible)* `[code]`.
- One Compose host per chip (about 14 in the day strip); `MaskedView` around Compose chips redraws while scrolling *(possible perf)* `[code]`.
- White flash between splash and first frame in dark *(possible; not seen in light)* `[code]`.
- `app.json` locks portrait; Android 16 ignores that on large screens `[code]`.
- Not Android-only: no home-screen widgets on either platform, no `setNotificationHandler` (foreground pushes probably not shown).

Worked well on Android: splash to first frame, native pull to refresh, native menus on the detail page, the share sheet, calendar hand-off, swipe-to-add, empty states for search and region, the keyboard on email sign-in, the tab bar with 3-button navigation.

---

## 2. Web

### 2.1 Blockers

| # | Finding | Detail |
|---|---|---|
| W1 | **Elements stay at a stale position, at zero height or invisible after they enter** `[web]`, seen by two separate test runs | Still wrong after 10 s and after a fresh load. Only checked in headless Chrome: **look once in a real browser first**. Suspect: Reanimated entering / layout animations on web (`src/components/motion.tsx`). Cases: (a) `/surprise` is scrambled: mode switch, last-train card and Merken / Teilen lie on top of stop 1, stops overlap. (b) "Wie komm ich heim?" on event and place pages shows only the header; the answer is in the DOM but invisible. (c) the Pläne title "Fast ein Plan." is invisible. (d) the filter button with zero results is empty and its label "Nichts dabei" sits 280 px below. (e) the account card on a decided vote page is scrambled. |
| W2 | **Tab bar: the selected label is unreadable in light mode** `[web]` + `[code]` | Expo's default pill (`#272727` / `#444`) with our ink tint `#2A0A1E` on top: about 1.8:1. Text only (icons are dropped on web), about 30 px targets, and at 390 px it is wider than the screen: "Suche" reads "Such". The tablist is labelled "Main". Tabs are buttons, not links. Fix in `src/global.css:50-56` or build a small web tab bar. |
| W3 | **No compression and short cache on hashed assets** `[code]`, measured on the local server | `scripts/web-server.mjs:50-58`: the 1.1 MB entry JS goes out uncompressed, no `ETag` / `Last-Modified`, fonts and images under `/assets/` get `max-age=300`. Not a problem if the Coolify proxy already does this: check there. |
| W4 | `/hallo` and `/get` hero phone shows the placeholder "Screenshot / Platzhalter" `[web]`, known in SITE.md | The "Letzte Bahn 00:42" sticker covers it. |

### 2.2 Major

| # | Finding | Detail |
|---|---|---|
| W5 | Every sheet is a full blank page on web `[web]` + `[code]` | Filter, age, region, save, follow, why, home, nudge, redeem, share: the page below is hidden, no scrim, no Escape, no transition, no focus move; at desktop width mostly empty space. `formSheet` → `transparentModal` on web plus a scrim and card drawn by `Sheet`. |
| W6 | No `<title>` on most app routes, and the title never changes on client navigation `[web]` + `[code]` | Feed, map, search, plans, account, age, welcome, settings, manage, `/legal/*`: the tab shows the URL. `/legal/*` is in the sitemap without title, description or canonical. App pages (`/settings`, `/saved`, `/surprise`…) have no `noindex`. |
| W7 | Search: no visible field `[web]` | An empty header bar with one unlabelled magnifier; the field appears after a tap, square with a hard white focus border; closing clears the query. At 1280 the icon is 250 px from the column. |
| W8 | Missing translation `[web]` | `/welcome` close button: `[missing "de.welcome.close" translation]`. |
| W9 | Text inside `Swap` / `entering` views is `visibility:hidden` in the server HTML `[code]`, verified in the HTML | Buttons on `/hallo` are empty capsules and the feed title is hidden until about 5.5 MB of JS has run. Likely related to W1. |
| W10 | Fonts and icons arrive late `[code]`, verified in the HTML | No `@font-face`, preload or `font-display` for Unbounded (422 KB TTF) and DM Sans. Every icon is blank until a 976 KB Material Symbols font loads, so back, close, filter and "+" are invisible at first. Subset and preload. |
| W11 | 5.5 MB of JS on every page, the vote page included `[code]` | 1.64 MB of it is the layout chunk, mostly `@sentry/react-native`. MapLibre CSS (71 KB) blocks rendering on every page. No `<img>` in any server HTML (hero images arrive last, no alt text). |
| W12 | "mitda kommt aufs Handy" banner floats over content on every app route `[web]` | Covers the venue row, the Folgen button, settings rows, the first feed card; with the tab bar it takes half of a 500 px high window. It also shows on the site page `/warteliste`. |
| W13 | `/warteliste` shows the stack header with the raw route name "warteliste" above the site nav `[web]` | |
| W14 | `/saved` as a guest is an empty page: title only `[web]` | Rule 12: an empty state with a next step. |
| W15 | Display titles do not fit at 390 `[web]` | "Familiennachmi / ttag" breaks mid-word; legal titles truncate ("Nutzungsbedi…"); "Noch nichts vor." wraps and the card covers the second line. `adjustsFontSizeToFit` does nothing on web. Use `hyphens: auto` with `lang="de"`, two lines, or a `clamp()` size. |
| W16 | Sign-in wall without a reason `[web]` | "Folgen" and "Merken" on an event send a guest to the generic `/welcome` ("Bist du mitda?"). Nothing says why, or what is followed. |
| W17 | The plan never shows what is in it `[web]` | Pläne says "2 Sachen gesammelt" with no list and no way to remove one; "Dein Plan steht." does not list the options; "Wann? Heute 20:00" is asked although one option is a fixed event on another day; no count on the Pläne tab; no confirmation after "Zum Plan". |
| W18 | "Link zur Abstimmung teilen" gave no feedback *(possible)* `[web]` | Three taps, no toast, no busy state, nothing recorded as shared or copied. May be the test driver. |
| W19 | Map `[web]` | The attribution is MapLibre's white pill, expanded, at the top, clipped at 390 and bright white in dark; only one pin, half off-screen; roads barely visible in dark; a pin tap goes straight to the page with no preview; no zoom buttons on desktop; pins have no labels (native has them). |
| W20 | Pinned filter / day row has no clean backdrop `[web]` | Content shows through and collides with the chips; in dark over bright art it becomes a blotchy halo wider than the column; a smudge sits in the corner. |
| W21 | Dark mode: brand colours flash light until hydration `[code]` | `useBrand()` is JS, so the selected chip, day and tab are ink on near-black at first. Put the brand palette into CSS variables. English browsers get German HTML, then a full re-render in English (`src/i18n/index.ts:14-15`), `lang` stays "de". |
| W22 | `accessibilityState` is dropped on web (38 uses) `[code]` | No `aria-selected`, `aria-checked`, `aria-expanded`, `aria-busy`. Vote options are `role=checkbox` without a checked state. Map it once in `Touchable`. |
| W23 | Every section heading is an `<h1>` `[code]`, verified | 22 on `/legal/privacy`. Add `aria-level`. No `<main>` landmark. |
| W24 | No hover and no styled focus ring in the app `[code]` | `src/components/touchable.tsx:23-28` only dims on press. The site pages already have both. |
| W25 | Desktop: the app is a 720 px phone column `[web]` | By rule in PLATFORMS.md, but at 1920 the welcome card and half an event fill the window. Back and more buttons sit in the window corners, far from the column, white on white in light mode; at 390 they are flush at x = 0. The hero has square corners flush to the window top. The pushed-page header is a separate white (dark: grey) band with the arrow at the far left. |
| W26 | `/get` links into the web app before launch ("Im Browser weiter") `[web]`; `/legal/*` opens in app chrome, back leads to the feed `[code]` | SITE.md: the site never links into the app before launch. |

### 2.3 Minor

| # | Finding |
|---|---|
| W27 | Day strip is cramped at 390: about 1.5 chips; the active filter / Ort button becomes a 96 px pink circle, bigger than the row `[web]`. |
| W28 | The first screen is all onboarding: "Neu hier?", a huge art hero, "Was geht für dich?"; real content starts about three screens down `[web]`. |
| W29 | Detail pages: the More menu does not line up with its button; content shows through under the bottom bar; the hero art has a muddy fade band and a hard edge `[web]`. |
| W30 | Rows and wordmarks are not links (`ListRow` uses `router.push`; legal rows in settings, the vote wordmark, the banner): no new tab, no copy link. Email and phone in the Impressum are plain text `[web]` + `[code]`. |
| W31 | External links go through `window.open` and may be blocked after an `await`; `mailto:` can leave an empty tab; a web visitor on an iPhone gets Google Maps, not Apple Maps `[code]`. |
| W32 | Vote page `[web]`: the email sheet pops up after the first tick and blocks more ticks, same pink as the page, no scrim; "Gerade vorn: …, 1 dabei" is a Dead Room count and wrong on a tie; "Festmachen" on a tie picks one without asking; "Es steht fest." does not name the winner and lists the loser first; the planner's own view includes the "Was ist mitda?" block; chips lose their pill on the selected card; a stray hairline under the last-train card. At 1280+ two decorative spheres appear (the "Bubble Wallpaper" anti-pattern). |
| W33 | Place picker `/place`: blank before typing; a two-letter prefix already says "Fr? Da buddeln wir noch."; "Mittweida" is not a city but works as a home stop `[web]`. Home chip says "Bahnhof", not "Mittweida, Bahnhof". First tap on a stop result did nothing *(possible)*. |
| W34 | The wordmark is a blurry raster on `/welcome`, `/v`, 404; the Google "G" is grey, not the colour mark, and soft `[web]`. |
| W35 | Segmented control: the selected segment is darker than the track and reads as recessed; disabled buttons ("Zurücksetzen", "Passt", "Fertig") are very low contrast `[web]`. |
| W36 | `/age`: native selects look unlike every other input, blue-black in dark; the hint card repeats the subtitle; the column is 16 px narrower than other pages `[web]`. |
| W37 | `/redeem` without a deal is a dead end with only a close button `[web]`. |
| W38 | Back labels "(tabs), back" and "Go back"; control labels on the map are English `[web]`. |
| W39 | At 768+: tab-root titles sit about 15 px left of the cards; rails are cut hard at the column edge and run 15 px past the cards; scrollbars are hidden and the chevron is decorative, so a mouse cannot reach cards past the third `[web]` + `[code]`. |
| W40 | Sticky waitlist pill on site pages covers body text; truncated to "Kostenlos ein…" on `/for-places` at 390. "Letzte Bahn" sticker clipped at 768 `[web]`. |
| W41 | `theme-color` is flamingo on every route, also over the dark app; no web manifest; no `viewport-fit=cover`, so `env(safe-area-inset-bottom)` is always 0 `[web]` + `[code]`. |
| W42 | Keyboard: map pins react to Enter only; day and segment tabs have no arrow keys; the dropdown does not focus its first item and is not flipped or clamped; `Field`'s label is not a `<label for>`; `role="togglebutton"` is invalid `[code]`. |
| W43 | Focus stays on the hidden trigger after navigation; scroll is not restored after reload (inner scroller, `body{overflow:hidden}`); `usePreventRemove` cannot stop browser back *(possible)* `[code]`. |
| W44 | Share: desktop browsers get the OS share dialog where "link copied" is expected; the clipboard call is not caught `[code]`. |
| W45 | The Appearance setting is hidden on web; `RefreshControl` does nothing; a render error returns an empty 500; HTML has no charset or `Cache-Control`; the `mitda_seen` cookie has no `Secure` flag `[code]`. |
| W46 | Konto: the tab bar overlaps the Einstellungen row; no home-stop row; two rows share the sparkle icon; "Mitteilungen" is offered on web *(possible)* `[web]`. |

### 2.4 Polish and possible

- Feed: "Wetter: Deutscher Wetterdienst" is credited with no weather shown; place cards have 90 px of blank space; "Aus Chemnitz" is a rail with one card; "34 Sachen" mixes events and places; filter chips are monochrome until picked `[web]`.
- Art heroes and cards stay light pastel in dark mode `[web]`.
- Site pages: tick list indented 8 px; the column stops growing at 1920; "Laden eintragen" vs "Place eintragen"; the join form fields have no border; dim text on the photo card in dark; a slightly different black on `/about` `[web]`.
- Short windows (1280 × 500): the event hero fills the window; the waitlist field is below the fold `[web]`.
- `/manage/join` shows a sign-in wall where SITE.md describes a form *(possible docs mismatch)*.
- `og:image` points at another host and `/og` is 404 locally; site JSON-LD has relative URLs without `EXPO_PUBLIC_WEB_URL` *(possible, test setup)*.
- The dev toast "A tree hydrated but some attributes…": cause not found. Candidates: `useId` drift in the tab bar, `useReducedMotion()` as a module constant, the header's title width. The browser console of a dev build prints the exact diff.
- `border-curve: continuous` is written into every inline style on web `[code]`.
- Seed data: a "Sonntagsfrühstück" on a Tuesday.

Worked well on web: browser back everywhere, Escape closes menus, live vote updates across two browsers, the search empty state, the 404 page, email validation, the Impressum, feed cards as real links, no native `alert` / `confirm` anywhere, the marketing pages at every width.

---

## 3. Suggested order

**Android**
1. A1 tooltip crash, A2 system back, A4 double-tap crash. Until these are fixed nobody can use the app past the second detail page.
2. A3 frozen colours (also fixes the in-app Appearance setting).
3. The shell: A5 status bar, A6 sheets, A7 ripple, A10 header colour, A8 / A9 detail bars, A11 search and cursor.
4. A12–A14 large text and offline, A25 keyboard, A26 haptics.
5. A24 long-press menu, A27–A29 notifications and links.

**Web**
1. Open `/surprise` and an event page in a real browser to confirm W1; then fix it together with W9.
2. W2 tab bar, W5 sheets, W7 search field: the three places where web shows an unstyled fallback.
3. W3, W10, W11: delivery (compression, fonts, icon font, JS weight).
4. W6 titles and metadata, W22 / W23 / W24 accessibility and hover.
5. W12–W17 content and layout.
