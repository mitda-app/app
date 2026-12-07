# System Integration

> Part of the [design system](README.md). "Feels native" isn't only visuals: the app should plug into the OS wherever that helps a planner. Owner decision 2026-11-25: **Baseline + Live Activities + widgets are MVP.** App Clip / Instant App is post-MVP.
> Every integration degrades gracefully: if the OS feature is unavailable or the permission is denied, the app works without it (tech ground rule).

## Build mode

Expo Go is enough for the baseline. **Widgets and Live Activities require a development build** (`expo-widgets` adds native targets), so from that milestone on we run dev builds via EAS. Set `ios.bundleIdentifier` and `android.package` in `app.json` first.

## MVP: baseline

| Feature | Where in the app | Library / API | Notes |
|---|---|---|---|
| **Native share sheet** | Share event/place, share vote link (P2 option A), share card image (option B) | `Share` (RN) for text/URL; `expo-sharing` for the share-card image file | iOS share sheet / Android sharesheet. Never a custom share UI. Web: Web Share API → copy-link fallback. Event pages and open rounds: when Instagram can take a story, "Teilen" opens the platform's native menu ("Link senden" → this share sheet, "In deine Story" → Instagram's composer); that is a native menu, not a share UI of our own ([SHARING.md](../tech/SHARING.md#story-an-event-or-an-open-round-in-an-instagram-story-2026-12-01)). |
| **Copy link** | Vote link, deal code | `expo-clipboard` | Success haptic + symbol bounce, inline "Kopiert" state |
| **Add to calendar** | Event detail, finished plan | `expo-calendar/legacy` → **system event editor** (`createEventInCalendarAsync`), so no calendar permission and no config plugin is needed (iOS 17+). Web: an `.ics` file made in the browser. `AddToCalendar` in `src/components/add-to-calendar.tsx` | Prefill title, venue address, start/end (3 h without an end), public link in notes |
| **Open in Maps / directions** | Place + event detail | `Linking` to Apple Maps (`maps.apple.com`) / Google Maps (`geo:` / `google.navigation:`) | Offer both on iOS via a menu if Google Maps is installed |
| **In-app map** | Discover map view (PRODUCT §6) | `expo-maps` (Apple Maps on iOS, Google Maps on Android) | Native map, native annotations |
| **Context menus + previews** | Every feed card, place/event links | `Link.Menu`, `Link.Preview` (Expo Router) | Actions: Teilen, Zum Plan, In Karten öffnen, Kalender |
| **Haptics** | See [MOTION.md](MOTION.md#5-haptics) | `expo-haptics` | |
| **Push notifications** | Wochenend-Drop (Thu 17:00), vote result, deal reminder | `expo-notifications` | Ask for permission **in context** (after the first plan is shared, the Drop switch in Einstellungen, or "Sag mir Bescheid" on `/drop` before the Drop is out), never on first launch. Android: channels `default`, `drop`, `plans`, `places` are created client-side (`src/utils/push.ts`) before the permission prompt; the server sends no channel id yet, so every push lands in `default` until `sendPush` in `convex/notify.ts` names one (backward-compatible). A foreground handler shows banners; the notification icon and colour come from the `expo-notifications` plugin in `app.json`. Rich notification with image for the Drop. |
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
- Heimweg build notes: the iOS layout is `src/live/heimweg-activity.tsx` (`'widget'` directive; strings, event name and tint are baked into the layout string on start, because the widget runtime has no i18n and pushes carry only the state). `expo-widgets` with `enablePushNotifications: true` (app group `group.de.mitda.app`, `aps-environment`). Push payloads and limits: [TRANSIT.md "Live surface (native)"](../tech/TRANSIT.md#live-surface-native). **Needs a new dev build** (iOS widget extension, the local module on both platforms). Since 1.45 the surface starts without its page (`src/live/heimweg-sync.tsx` at the root; on Android also from the server's push) and a tap lands on the event's "Wie komm ich heim?" (`mitda://e/<id>?heim=1`); no native code changed for it.
- Design: brand accent as `activityBackgroundTint`/key color, code in `tabular-nums`, at most 2 lines in compact. Don't make it a mini app.

## Home-screen widgets

Built 2026-11-30 for iOS only: each widget sets `"android": null` in app.json, else Android lists it as an empty box (owner: Heute Abend, Als Nächstes and Crew first; the photo fills the widget when there is one; a tap opens the app). Not yet tried on a device. Code: `src/widgets/`.

| Widget | Shows | Without data | Tap |
|---|---|---|---|
| **Heute Abend** (`HeuteAbend`) | The feed's lead for the night: the Wochenend-Drop while it is the week's, else the best event by the feed's own ranking, with time, place and the deal burst. Medium adds the next two | "Was geht heute?" | The event, or the Drop |
| **Als Nächstes** (`AlsNaechstes`) | The next fixed thing (a plan's winner or a round), "Heute" on its day, "Wie war's?" the morning after until the early afternoon | An open vote, else something saved, else tonight's pick. Without an account: "Deine Pläne · Mit Konto siehst du sie hier" (tap: sign in) | The event, place or round; the vote; Pläne |
| **Crew** (`Crew`) | Who of the crew is out tonight, as faces and names, and where if they said | The crew's next fixed plan of the week, else "Heute noch keiner unterwegs". Without an account: "Deine Crew · Mit Konto siehst du sie hier" (tap: sign in), and a late push is ignored | The crew page |

Sizes: small, medium, and on the Lock Screen the rectangle and the line. One layout serves all three (`card.ios.tsx`); what a card says and when is decided in `core.ts` (pure, tested).

**Look.** With a photo: the photo full-bleed under an ink scrim, white text. Without one (none, `noImage`, the tinted Home Screen, the Lock Screen): type on the poster pair, flamingo and ink, swapped in dark. A free stock photo carries "Foto: Name" on the widget too. Values: `widgetPaint` in the theme ([FOUNDATIONS.md](FOUNDATIONS.md#widgets)). System text styles only (the display font isn't in the widget extension), so the text follows the text size setting.

**How a widget stays right.** A widget can't fetch and has no session; the app hands it a timeline of cards, each with the moment it starts to apply, and iOS switches them with the app closed.

- The app writes all three when the account has loaded, each time it comes to the front and once more when it leaves. The week of Heute Abend is fetched at most every 30 minutes, and at once when the viewer changes (signing in or out, new interests). A call that comes while a sync runs is done right after it, so a sign-in is never lost.
- Heute Abend: seven nights ahead. Within a night the card moves on when its event is over; after the seventh night it says "Was geht heute?" instead of something old.
- Als Nächstes: every fixed thing in order, each to the end of its night (06:00). A vote that closes or a time that changes while the app is closed shows at the next opening.
- Crew: who is out is shown for **30 minutes** after the server last said so, and never past the night's end (owner: at most 30 minutes behind). So that it stays while it is true, the server sends the crew's state as a silent push on every change (`setOut`) and again every 15 minutes while anyone is out (`crew.pushWidget`, cron `crew widget`); the app's push task writes the widget from the push alone, with no network and no session. iOS delivers silent pushes when it sees fit and not at all to an app the person swiped away: the widget then falls back to the crew's next plan, it never shows an old claim.
- Pictures are downloaded into the shared widgets directory, named by their URL, and deleted once no widget shows them. A file over 1.5 MB is left out (the widget extension has little memory).

**Config.** `app.json`: the three entries under `expo-widgets` → `widgets` (their `name` is what `createWidget` gets), `contentMarginsDisabled` so the photo reaches the edge; `enableBackgroundRemoteNotifications` on `expo-notifications` for the silent push. Needs a new build. Until the app has run once after install, a widget is empty (no `initialLayout`). The app stores the layouts before it fetches anything (with a starting card), and each widget syncs on its own, so a failing query never leaves a widget blank.

**Android: not built.** `expo-widgets` 58 on Android can't open the app from a tap (a tap only reaches the widget's own code), has no timelines and never redraws by itself, so a widget there could neither be tapped nor change at 06:00. Either the package grows these, or we write the three widgets in Kotlin (Glance) in a local module.

**Left out for now:** the last connection home on Als Nächstes, "Bin dabei" from the Crew widget, large sizes, a widget the person can configure.

**Names in the widget gallery, and the location question:** German and English, from `assets/locales/de.json` and `en.json` (`locales` in `app.json`). The widgets plugin writes each `displayName` and `description` from `app.json` into the widget's code as a key, and the system looks that key up in the locale file's `Localizable.strings`; so a changed German name in `app.json` needs the same new key in both files. The location text is `NSLocationWhenInUseUsageDescription` there. These follow the **phone's** language (or the per-app language in iOS Settings), not the language chosen in the app: the system draws them and knows only its own setting. Other phone languages get English.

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
| **Android widgets** | `expo-widgets` can't open the app from a tap there; see "Home-screen widgets" |

## Permissions etiquette

- Ask only **in context**, right before the feature needs it, with a one-line pre-prompt that says the benefit in our voice.
- Never ask on first launch. Never block a feature behind a permission when a degraded path exists (calendar editor needs none, maps links need none).
- Denied → the feature quietly degrades, with a "Einstellungen öffnen" link only where it truly matters (notifications for the Drop).
