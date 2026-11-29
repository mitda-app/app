# Android and web: design and UX audit, what is still open (2026-11-29)

> The audit of 2026-11-29 listed about 130 findings (A1–A51 Android, W1–W46 web). They were fixed the same day and checked in a production web export and on the Android emulator (Pixel 7, Android 15, debug and Release build). The full original list is in git history (`68ae744`). This file lists only what is left. Delete a row when it is done; delete the file when it is empty.

## Owner decisions

| # | Question | Notes |
|---|---|---|
| Tie on "Festmachen" | Let the planner choose between tied options? | Needs a new optional `winnerId` argument on `plans.lock` (backward compatible, see `docs/tech/RELEASE.md`). Today a tie picks one without asking; the standing line already says "Gerade gleichauf". |
| W28 | The feed's first screen is all onboarding (welcome card, art hero, "Was geht für dich?"). | Options: (a) content first, welcome card below the lead card and a one-line banner on later visits; (b) card collapsed to its title, expands on tap; (c) welcome text replaces the art hero on the first visit only. Recommended: (a). |
| A21 | The welcome card's floating figures animate while visible, so the feed top never goes idle. | They now stop when the screen is unfocused or scrolled away. Keep the loop, or stop after one cycle? |
| A48 | Android notification channels (`drop`, `plans`, `places`) exist in the app, but the server sends every push without a channel. | Needs `channelId` in `sendPush` (`convex/notify.ts`); check what an older build does with an unknown channel first. |
| A29 | Android push and app links need files only the owner has. | `google-services.json` (Firebase) plus `android.googleServicesFile`; `ANDROID_CERT_SHA256` of the Play App Signing key for `assetlinks.json`. See `docs/LAUNCH.md`. |
| Predictive back | Off on Android (`app.json`). | React Native 0.88 registers its back callback only on Android 16+, so with the flag on, back left the app on Android 13–15. Cost: no system back preview animation. Turn on again when RN supports it. |
| Vote page copy | Headline ("Freitag. Wer ist mitda?"), intro and "Steht fest: <Sieger>." changed on iOS too (shared content). | Confirm. A long winner title runs to four lines at 390 px. |
| W4 | The hero phone on `/hallo` and `/get` shows an interim screenshot of the web feed. | Replace `assets/images/site-hero-shot.png` with an iPhone screenshot (1179 × 2556). |
| W35, W36, W33 | Disabled buttons keep the low-contrast iOS look on web; the `/age` hint card repeats the subtitle; the place picker says "Nichts gefunden" from two letters. | All three are shared with iOS. |
| Dark art | Art cards and detail heroes stay bright pastel in dark mode (Android and web). The selected chip and tab indicator on Android are a heavy slate grey (Material You). | Brand art dark variants are a design task. |
| iOS map | Android and web fit the camera to the day's pins; iOS still opens on the city centre. | Fit on iOS too? |
| Desktop | The app stays a 720 px column on large screens (rule in PLATFORMS.md). | — |

## Not checked on a device yet (Android)

| # | Check |
|---|---|
| A16 | Locate: the dialog loop is fixed (seen). The recentre after "OK" could not be tested: the emulator gets no location fix. |
| A32, A33 | Region picker height; a keyboard sheet under the status bar. |
| A12 | The filter sheet at display size 540 (checked at font 2.0 only). |
| A25 | Keyboard over the setup name field and the list rename field (report form and sign-in are checked). In the report form "Send" is still below the keyboard until it is dragged away. |
| A34, A36 | Day chip row after the rebuild into one Compose host (edge fade seen; picked day scrolling into view not checked). Labels and selected state of chips and segments in TalkBack. |
| A40, A44, A45, A46, A50 | Vote page bottom inset, legal pages in English, back on `setup` / `blocked`, the end of pushed pages above the navigation bar, keyboard dismiss in the report sheet. |
| A6 | Corners and handle are checked on the age and filter sheets, not on each of the others. |
| A26 | Haptics below Android 14 (no error in the log; the feel needs a phone). One "Unsupported Role: search" log line remains at startup in debug. |
| A15 | German hero and poster titles: descenders and umlauts. |
| Real phone | Material You with a real wallpaper, push channels in system settings, verified app links, Android below 12 (brand palette fallback). |

## Known and not fixed

| What | Where |
|---|---|
| With 3-button navigation the system draws a white bar under the app. | Needs a small config plugin that turns off the navigation bar contrast enforcement, plus a native rebuild. |
| A stray hairline under the last-train card when reminders are not available (Android, iOS). | `src/screens/home/index.tsx` (fixed on web only). |
| A build without `EXPO_PUBLIC_WEB_URL` shares `mitda:///…` links. | Set it for every build (`.env.local` does not have it). |
| Web: no `<main>` landmark. | `Page`, `TitledScreen`, `SitePage`. |
| Web: on pushed pages the app banner sits between the back arrow and the title; a sheet opened cold by URL shows the feed behind it without cards; the map does not re-fit on window resize. | `app-banner.tsx`, `sheet-modal.web.tsx`, `event-map.web.tsx`. |
| Web: Reanimated logs "Couldn't load entering/exiting animation" for the toast and banner (they pop in without the rise). | `motion.tsx` `rise` worklet. |
| Web: German hyphenation of display titles is in the CSS but headless Chrome has no German dictionary, so it was not seen working. Check in Safari and Chrome. | `titleBreak` in `screen-title.tsx`. |
| Web: the Appearance setting is still hidden; scroll position is not restored after a reload. | `src/screens/account/mine.tsx`, inner scroller. |
| Web: fonts are still TTF and not subset (no tooling in the repo); the two Material Symbols fonts are 976 KB and 1.45 MB before compression. | `+html.tsx`. |
| The dev hydration toast "A tree hydrated but some attributes…": one cause is removed (Reanimated's first-render `visibility:hidden`), not confirmed gone. | Open a dev build and read the console diff. |
| Android filter and page menus are still the JS dropdown, not a Compose menu. | `menu-pill.tsx`. |
| Seed data: a "Sonntagsfrühstück" on a Tuesday; "Mittweida" works as a home stop but not as a city. | `convex/seed.ts`, data. |

## Not covered by the audit at all

Signed-in state, the dashboard behind login, the full deal / redeem flow, screen readers, Safari and Firefox, real touch devices, tablets.
