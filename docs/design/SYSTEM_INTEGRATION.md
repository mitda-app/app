# System Integration

> Part of the [design system](README.md). "Feels native" isn't only visuals: the app should plug into the OS wherever that helps a planner. Owner decision 2026-11-25: **Baseline + Live Activities + widgets are MVP.** App Clip / Instant App is post-MVP.
> Every integration degrades gracefully: if the OS feature is unavailable or the permission is denied, the app works without it (tech ground rule).

## Build mode

Expo Go is enough for the baseline. **Widgets and Live Activities require a development build** (`expo-widgets` adds native targets), so from that milestone on we run dev builds via EAS. Set `ios.bundleIdentifier` and `android.package` in `app.json` first.

## MVP: baseline

| Feature | Where in the app | Library / API | Notes |
|---|---|---|---|
| **Native share sheet** | Share event/place, share vote link (P2 option A), share card image (option B) | `Share` (RN) for text/URL; `expo-sharing` for the share-card image file | iOS share sheet / Android sharesheet. Never a custom share UI. Web: Web Share API → copy-link fallback. |
| **Copy link** | Vote link, deal code | `expo-clipboard` | Success haptic + symbol bounce, inline "Kopiert" state |
| **Add to calendar** | Event detail, finished plan | `expo-calendar/legacy` → **system event editor** (`createEventInCalendarAsync`), so no calendar permission and no config plugin is needed (iOS 17+). Web: an `.ics` file made in the browser. `AddToCalendar` in `src/components/add-to-calendar.tsx` | Prefill title, venue address, start/end (3 h without an end), public link in notes |
| **Open in Maps / directions** | Place + event detail | `Linking` to Apple Maps (`maps.apple.com`) / Google Maps (`geo:` / `google.navigation:`) | Offer both on iOS via a menu if Google Maps is installed |
| **In-app map** | Discover map view (PRODUCT §6) | `expo-maps` (Apple Maps on iOS, Google Maps on Android) | Native map, native annotations |
| **Context menus + previews** | Every feed card, place/event links | `Link.Menu`, `Link.Preview` (Expo Router) | Actions: Teilen, Zum Plan, In Karten öffnen, Kalender |
| **Haptics** | See [MOTION.md](MOTION.md#5-haptics) | `expo-haptics` | |
| **Push notifications** | Wochenend-Drop (Thu 17:00), vote result, deal reminder | `expo-notifications` | Ask for permission **in context** (after the first plan is shared or on the Drop teaser), never on first launch. Android: channels `default`, `drop`, `plans`, `places` are created client-side (`src/utils/push.ts`) before the permission prompt; the server sends no channel id yet, so every push lands in `default` until `sendPush` in `convex/notify.ts` names one (backward-compatible). A foreground handler shows banners; the notification icon and colour come from the `expo-notifications` plugin in `app.json`. Rich notification with image for the Drop. |
| **Deep / universal links** | `/e/:id`, `/p/:id`, vote links | Expo Router + iOS Associated Domains + Android App Links | Links open the app if installed, else the web page. Already route-based. |
| **Predictive back** | Off (Android) | `android.predictiveBackGestureEnabled: false` | React Native 0.88 registers its back callback only on Android 16+, so with the flag on, back left the app on Android 13–15. Turn it on only after that is fixed. |
| **Edge-to-edge** | Everywhere (Android) | Default in SDK 58 / target SDK 36 | No opt-out exists; pad with insets |
| **App icon** | — | iOS: Icon Composer `.icon` (already `assets/expo.icon`), with default/dark/clear/tinted appearances. Android: adaptive icon **with monochrome layer** (already configured) | Done 2026-11-26: rendered from `docs/design/logo/final` by `scripts/brand-assets.mjs` (flamingo fill, blue hand; splash flamingo / ink in dark). 2026-11-28: the `.icon` has a dark appearance (plum-black fill, the lighter dark-mode hand); clear and tinted are derived by iOS from that layer |
| **Splash** | Launch | `expo-splash-screen` | Single brand-color background + icon only (Android 12 splash rules: no branding image). Hide as soon as the first frame has data. |
| **Dark mode / text size / contrast** | Everywhere | `userInterfaceStyle: automatic` (set), semantic colors, Dynamic Type | See FOUNDATIONS |
| **Localization** | Everywhere | `expo-localization` + i18n (set up) | System language picks DE/EN. Per-app language on Android 13+ / iOS Settings: `supportedLocales: [de, en]` on the `expo-localization` plugin (Android `localeConfig`, iOS `CFBundleLocalizations`). The in-app language choice still wins over it. |
| **Location (coarse, optional)** | "In der Nähe", transit home (P3) | `expo-location`, **when-in-use only, approximate accuracy** preferred | GDPR: on-device only where possible (tech ground rule). App works fully without it. |

## Quick actions (built 2026-11-27)

Long-press the app icon (iOS Home Screen Quick Actions / Android app shortcuts): **Überrasch mich** (`/surprise`), **Meine Pläne** (`/plans`), **Suchen** (`/search`). The three jumps a planner makes without browsing first; the feed is the normal launch anyway, the account tab is never urgent.

- `expo-quick-actions` (config plugin in `app.json`). `QuickActionRoutes` in `src/utils/quick-actions.ts`, mounted in the root layout: `setItems` with `t('quickActions.*')` on start (so the titles follow the app language), `useQuickActionRouting` navigates to `params.href` with the feed as anchor.
- Icons: SF Symbols on iOS (`dice`, `hand.wave` like the Pläne tab, `magnifyingglass`). Android: adaptive icons from the plugin's `androidIcons` (the matching Material Symbols in brand blue on a light circle, per Google's shortcut guideline), rendered by `scripts/brand-assets.mjs` into `assets/images/shortcuts/`.
- Web: the package's no-op build. Old dev builds without the module: `setItems` is a no-op. **Needs a new dev build.**

## MVP: Live Activities (iOS) / Live Updates (Android)

The "going out" moment is exactly what Live Activities are for: the planner is out with friends, phone locked, and needs one glanceable fact.

| Activity | Shows | Start | End |
|---|---|---|---|
| **Deal active** | Venue, deal tier, redemption code, "gültig bis 23:00" | Planner taps "Deal einlösen" | Redeemed (success state for 5 s) or validity ends |
| **Heimweg** (with P3, built 2026-11-27) | "Los in 12:03" (system timer to `leaveAt`), "23:35 ab Bf Mitte", "RB30 › RB2 · 14 Min. zu Fuß", "Echtzeit" marker. From `leaveAt`: "Jetzt los · Fährt in" counting to the departure. `changed`: "Neue Verbindung". `gone`: "Heute nichts mehr" + first morning time, no countdown | User opts in on event/place detail (`startHeimweg`, `src/live/heimweg.ts`) | 2 min after the departure (Android: system timeout; iOS: server `end` push, or the app on next launch) |

- iOS: `expo-widgets` → `createLiveActivity(name, component)`, `start/update/end`. Layout regions: `banner` (Lock Screen), `compactLeading/Trailing`, `minimal`, `expanded*` (Dynamic Island). Countdown via system timer text, not per-second updates.
- Server updates (e.g. a delay on the last train) need `enablePushNotifications: true` and APNs live-activity pushes from Convex. Local-only is fine for the MVP deal activity.
- Android: no Live Activities API. Equivalent: an ongoing notification, using Android 16 **Live Updates** (promoted ongoing notification / progress style) where available. *Checked 2026-11-27 for Heimweg:* `expo-widgets` `createCustomNotification` renders `RemoteViews`, which Android never promotes to a Live Update and which has no system countdown, and `expo-notifications` has no chronometer. So Heimweg uses a small local module (`modules/heimweg-live`, Kotlin): a standard `BigTextStyle` notification with a counting-down chronometer (`setWhen` + `setUsesChronometer` + `setChronometerCountDown`), `setRequestPromotedOngoing` and `POST_PROMOTED_NOTIFICATIONS` on Android 16+ (status bar chip with the countdown), a plain ongoing notification below that. An alarm at `leaveAt` swaps to the departure countdown.
- Heimweg build notes: the iOS layout is `src/live/heimweg-activity.tsx` (`'widget'` directive; strings, event name and tint are baked into the layout string on start, because the widget runtime has no i18n and pushes carry only the state). `expo-widgets` with `enablePushNotifications: true` (app group `group.de.mitda.app`, `aps-environment`). Push payloads and limits: [TRANSIT.md "Live surface (native)"](../tech/TRANSIT.md#live-surface-native). **Needs a new dev build** (iOS widget extension, the local module on both platforms).
- Design: brand accent as `activityBackgroundTint`/key color, code in `tabular-nums`, at most 2 lines in compact. Don't make it a mini app.

## MVP: home-screen widgets

| Widget | Sizes | Content | Tap |
|---|---|---|---|
| **Heute Abend** | small (top pick), medium (3 picks) | Tonight's picks with time + deal burst | Opens event |
| **Wochenend-Drop** | medium, large | The 5 curated picks, updated Thursday 17:00 | Opens the Drop |

- `expo-widgets`: `createWidget(name, component)`, `updateSnapshot(props)` after the feed loads and from background refresh; iOS can use `updateTimeline` for evening schedules. `enableAndroid: true` for Android widgets.
- Widget components use the `'widget'` directive: no hooks/state/imports, data comes in as props. Layout with `@expo/ui/swift-ui` (iOS) / `@expo/ui/jetpack-compose` (Android).
- iOS: support **tinted and clear** home-screen modes (`widgetAccentedRenderingMode`), `containerBackground` required. Android: dynamic colors, rounded per the launcher.
- Images: copy to `widgetsDirectory`. Keep widget data small.

## Post-MVP (documented, not built)

| Feature | Why later |
|---|---|
| **App Clip / Android Instant App** for the vote link | Native mini-app for voters without install. High wow effect, but the web vote page already works without install. Needs `@bacons/apple-targets` + extra review overhead. Revisit when vote-link conversion data exists. |
| **Siri / App Intents / App Shortcuts, Spotlight indexing** | "Was geht heute in Chemnitz?" Nice to have, needs native module work |
| **Control Center / Lock Screen controls** | Little planner value |
| **Interactive widgets** (vote from widget) | After basic widgets prove useful |
| **Apple Wallet / Google Wallet pass** for deal codes | Good fit for redemption, but needs pass signing infrastructure |
| **Configurable widgets** (pick category) | iOS 17+, after basic widgets |
| **Lottie celebration** on deal redeemed | Polish |
| **Background app refresh** for widgets | After widgets ship |

## Permissions etiquette

- Ask only **in context**, right before the feature needs it, with a one-line pre-prompt that says the benefit in our voice.
- Never ask on first launch. Never block a feature behind a permission when a degraded path exists (calendar editor needs none, maps links need none).
- Denied → the feature quietly degrades, with a "Einstellungen öffnen" link only where it truly matters (notifications for the Drop).
