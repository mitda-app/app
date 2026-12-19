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
| **Push notifications** | Five kinds, each with a switch in Konto → Mitteilungen: Wochenend-Drop, Pläne und Runden, Places und Events, Der Morgen danach, Neues von mitda (see "Push kinds" below) | `expo-notifications` | Ask for permission **in context** (after the first plan is shared, a switch in Einstellungen, *Folgen*, or "Sag mir Bescheid" on `/drop` before the Drop is out), never on first launch. A foreground handler shows banners; the notification icon and colour come from the `expo-notifications` plugin in `app.json`. Rich notification with image for the Drop. |
| **Deep / universal links** | `/e/:id`, `/p/:id`, vote links | Expo Router + iOS Associated Domains + Android App Links | Links open the app if installed, else the web page. Already route-based. |
| **Predictive back** | Off (Android) | `android.predictiveBackGestureEnabled: false` | React Native 0.88 registers its back callback only on Android 16+, so with the flag on, back left the app on Android 13–15. Turn it on only after that is fixed. |
| **Edge-to-edge** | Everywhere (Android) | Default in SDK 58 / target SDK 36 | No opt-out exists; pad with insets |
| **App icon** | — | iOS: Icon Composer `.icon` (already `assets/expo.icon`), with default/dark/clear/tinted appearances. Android: adaptive icon **with monochrome layer** (already configured) | Done 2026-11-26: rendered from `docs/design/logo/final` by `scripts/brand-assets.mjs` (flamingo fill, blue hand; splash flamingo / ink in dark). 2026-11-28: the `.icon` has a dark appearance (plum-black fill, the lighter dark-mode hand); clear and tinted are derived by iOS from that layer |
| **Splash** | Launch | `expo-splash-screen` | Single brand-color background + icon only (Android 12 splash rules: no branding image). Hide as soon as the first frame has data. |
| **Dark mode / text size / contrast** | Everywhere | `userInterfaceStyle: automatic` (set), semantic colors, Dynamic Type | See FOUNDATIONS |
| **Localization** | Everywhere | `expo-localization` + i18n (set up) | System language picks DE/EN. Per-app language on Android 13+ / iOS Settings: `supportedLocales: [de, en]` on the `expo-localization` plugin (Android `localeConfig`, iOS `CFBundleLocalizations`). The in-app language choice still wins over it. |
| **Location (coarse, optional)** | "In der Nähe", transit home (P3) | `expo-location`, **when-in-use only, approximate accuracy** preferred | GDPR: on-device only where possible (tech ground rule). App works fully without it. |

## Push kinds (owner, 2026-12-07)

Every push carries one kind (`SendKind` in `convex/lib/pushKinds.ts`; the text's entry in `convex/lib/notify.ts` names it), and the server checks it against the person's switches before sending (`wants`, in `notify.recipients`).

| Kind | Switch in Konto → Mitteilungen | What comes | Stored |
|---|---|---|---|
| `drop` | Wochenend-Drop · "Donnerstags um 17:00: 5 Tipps fürs Wochenende." | The region's Drop | `users.dropOptIn`, opt-in as before (unset = off) |
| `plans` | Pläne und Runden · "Stimmen, Zusagen, deine Crew und Änderungen an deinen Plänen." | Votes and results, round requests and answers, quick messages, crew pushes, changes to an event you planned, voted for or have a round at | `users.pushOff` without `plans` (unset = on) |
| `places` | Places und Events · "Neues von dem, was du merkst und dem du folgst." | Folgen news, changes to an event you only saved | `users.pushOff` without `places` |
| `morning` | Der Morgen danach · "Wie war's gestern?" | The 11:00 question ([VISITS.md](../tech/VISITS.md)) | `users.pushOff` without `morning` |
| `news` | Neues von mitda · "Selten: große Abende, Feste und was neu ist." | An announcement to guests, when it has its push switched on ([ANNOUNCEMENTS.md](../tech/ANNOUNCEMENTS.md)) | `users.pushOff` without `news` |
| `default` | none | A venue's activity (Mein Place), an announcement to venues, admin alerts | — |

The Heimweg reminder is none of these: it has its own switch at the event and belongs to the device ([TRANSIT.md](../tech/TRANSIT.md)). No copy promises that anything "always" arrives. Deliberate (owner): round requests and answers and a cancelled or moved event you planned ride with "Pläne und Runden" and are silent, by push and by mail, while that switch is off; an open request stays visible in the Pläne tab's "Braucht dich".

**The section "Mitteilungen"** (`src/screens/account/mine.tsx`, `usePushSettings`): after Sprache, four switch rows with icon, name and hint, the row "Handy-Einstellungen" last. The phone doesn't allow notifications (and won't ask again): the line "Mitteilungen sind aus. Erlaub sie in den Einstellungen." leads the group with "Handy-Einstellungen" right under it, and the switches are disabled and keep their state. Not asked yet: every switch reads off (nothing reaches this phone) and turning one on asks; a yes shows the stored states. A value still loading is a disabled switch. Guests: four rows that open the sign-in sheet. The web has no section. The permission is read again whenever the app comes to the front.

**Android channels:** `default` ("Allgemein") and one per kind with the switch's name and hint, ids `1-drop`, `2-plans`, `3-places`, `4-morning` (Android lists an app's channels by id, so the ids carry the settings' order; the ids `drop`, `plans`, `places` of earlier builds, on which nothing was ever sent, are deleted). The app sends the channels it made with its push token (`notify.registerPushToken` `channels`, kept on `pushTokens`), and the server names a channel only for a device that has it (`channelFor`). A build from before sends none and gets every push without a channel id, on its default channel, as until now. Heimweg keeps the channel of its own module.

**Language:** each push is written in the recipient's language, see [MAIL.md](../tech/MAIL.md#language-owner-2026-12-07). The Heimweg reminder reads the language of the account it was set with (a guest's device: German).

## Quick actions (built 2026-11-27)

Long-press the app icon (iOS Home Screen Quick Actions / Android app shortcuts): **Überrasch mich** (`/surprise`), **Meine Pläne** (`/plans`), **Suchen** (`/search`). The three jumps a planner makes without browsing first; the feed is the normal launch anyway, the account tab is never urgent.

- `expo-quick-actions` (config plugin in `app.json`). `QuickActionRoutes` in `src/utils/quick-actions.ts`, mounted in the root layout: `setItems` with `t('quickActions.*')` on start (so the titles follow the app language), `useQuickActionRouting` navigates to `params.href` with the feed as anchor.
- Icons: SF Symbols on iOS (`dice`, `hand.wave` like the Pläne tab, `magnifyingglass`). Android: adaptive icons from the plugin's `androidIcons` (the matching Material Symbols in brand blue on a light circle, per Google's shortcut guideline), rendered by `scripts/brand-assets.mjs` into `assets/images/shortcuts/`.
- Web: the package's no-op build. Old dev builds without the module: `setItems` is a no-op. **Needs a new dev build.**

## MVP: Live Activities (iOS) / Live Updates (Android)

The "going out" moment is exactly what Live Activities are for: the planner is out with friends, phone locked, and needs one glanceable fact.

| Activity | Shows | Start | End |
|---|---|---|---|
| **Deal** (built 1.45, see "Deal build notes") | Secured: the Place, the tier mark with the perk ("4+ Runde Shots"), "Gesichert · noch 12:03" (system timer to `claimedUntil`). Activated: "Aktiviert 21:14", "noch 8:12" (to `showUntil`), "Ausweis checken" on an alcohol deal, "Am Tresen: antippen und zeigen." **Never the live code, never the sign of the night**: the surface gets the guest to the bar and into the redeem screen, the proof stays in the app | The deal is secured (the redeem screen opens, `useDealLive`) | "Eingelöst." or "Abgelaufen." for 8 s, then gone |
| **Heimweg** (with P3, built 2026-11-27) | "Los in 12:03" (system timer to `leaveAt`), "23:35 ab Bf Mitte", "RB30 › RB2 · 14 Min. zu Fuß", "Echtzeit" marker. From `leaveAt`: "Jetzt los · Fährt in" counting to the departure. `changed`: "Neue Verbindung". `gone`: "Heute nichts mehr" + first morning time, no countdown | User opts in on event/place detail (`startHeimweg`, `src/live/heimweg.ts`) | 2 min after the departure (Android: system timeout; iOS: server `end` push, or the app on next launch) |

- iOS: `expo-widgets` → `createLiveActivity(name, component)`, `start/update/end`. Layout regions: `banner` (Lock Screen), `compactLeading/Trailing`, `minimal`, `expanded*` (Dynamic Island). Countdown via system timer text, not per-second updates.
- Server updates (e.g. a delay on the last train) need `enablePushNotifications: true` and APNs live-activity pushes from Convex. The deal activity is local-only (see "Deal build notes").
- Android: no Live Activities API. Equivalent: an ongoing notification, using Android 16 **Live Updates** (promoted ongoing notification / progress style) where available. *Checked 2026-11-27 for Heimweg:* `expo-widgets` `createCustomNotification` renders `RemoteViews`, which Android never promotes to a Live Update and which has no system countdown, and `expo-notifications` has no chronometer. So Heimweg uses a small local module (`modules/heimweg-live`, Kotlin): a standard `BigTextStyle` notification with a counting-down chronometer (`setWhen` + `setUsesChronometer` + `setChronometerCountDown`), `setRequestPromotedOngoing` and `POST_PROMOTED_NOTIFICATIONS` on Android 16+ (status bar chip with the countdown), a plain ongoing notification below that. An alarm at `leaveAt` swaps to the departure countdown.
- Heimweg build notes: the iOS layout is `src/live/heimweg-activity.tsx` (`'widget'` directive; strings, event name and tint are baked into the layout string on start, because the widget runtime has no i18n and pushes carry only the state). `expo-widgets` with `enablePushNotifications: true` (app group `group.de.mitda.app`, `aps-environment`). Push payloads and limits: [TRANSIT.md "Live surface (native)"](../tech/TRANSIT.md#live-surface-native). **Needs a new dev build** (iOS widget extension, the local module on both platforms). Since 1.45 the surface starts without its page (`src/live/heimweg-sync.tsx` at the root; on Android also from the server's push) and a tap lands on the event's "Wie komm ich heim?" (`mitda://e/<id>?heim=1`); no native code changed for it.
- Deal build notes (1.45, mock-up `mockups/v145-system.html` part A; **not yet run on a device**): built like the Runde activity. iOS layout `src/live/deal-activity.tsx` (strings, the Place and the plum baked in at start; `dealText` as the tint, the lighter one on the island; hierarchical styles on Always-On; island: tag symbol and countdown in compact, the symbol in minimal, Place / perk / state / countdown one per region when expanded). Android: slot `deal` of `modules/heimweg-live` (title the Place, text the perk, header "Gesichert" or "Aktiviert 21:14" with the chronometer, promoted chip on Android 16+). State and rules: `src/live/deal-core.ts` (pure, tested).
  - **One deadline**: the state's `until` is the row's `claimedUntil`, then `showUntil`, the same number the in-app ring runs to (`redeemDeadline`).
  - **Local only, no server update.** Securing, activating, redeeming and giving back all happen on the redeem screen, which drives the surface (`useDealLive` in `src/live/deal-live-sync.tsx`). A deadline that passes with the phone locked needs no push: iOS re-renders at the `staleDate` (= `until`) and the layout then says "Abgelaufen." (secured) or "Eingelöst." (activated) without a countdown; Android removes the notification at `timeoutAt` (= `until`). Limit on iOS: that ended banner stays on the Lock Screen until the app next runs (`DealLiveSync` at the root clears it) or the system drops it; only a server `end` push at the deadline could remove it sooner (it would need the activity's token on the redemption and a scheduled send, as rounds do it). Also local: a deal activated or given back on another device is only noticed at the deadline.
  - Two deals in one night: starting one ends the other (one activity, one slot). A surface the guest swiped away is not started again. Live Activities or notifications off: nothing starts, the app behaves as before; it never asks for a permission. A guest under 18 gets the row's own perk (the alcohol-free wording) and no "Ausweis checken"; a trial reads "Place · Probelauf". **Needs a new build on Android** (the slot is native; older builds skip it); iOS needs none beyond the one that has `expo-widgets`.
- Design: at most 2 lines in compact. Don't make it a mini app.
- **The mould since 1.71.0** (owner, 2026-12-19; mock-up [mockups/live-rework.html](mockups/live-rework.html); iOS layouts rewritten, **not yet seen on a device**). Where the table and the build notes above differ, this wins.
  - **One question per glance:** each surface has one answer, big, in the display font (`livePaint.font`): "Los in 9:00", "Treffen in 12:03", "Gesichert · noch 12:03". Everything else is one step quieter.
  - **Something runs towards the goal,** drawn by the system with the phone locked (`ProgressView` with `timerInterval`): Heimweg's bar fills over the last hour before leaving, then over the walk; the deal has the redeem screen's circle timer, then a bar that drains. On the Runde the people are the progress: the bush pictures of who said "Bin da" (files the widgets copied, picked by the name's hash as `AvatarStack` does).
  - **The moment has a colour:** when it is time to act the whole banner fills (`activityBackgroundTint`) with the role's colour from `livePaint`: blue "Jetzt los.", flamingo "Treffpunkt jetzt.", plum for the activated deal. Before that the banner is the system's. Always-On: no fill, hierarchical styles.
  - **The app's own parts:** lines as tickets ("41 › 1"), the deal's mark and the card's hem, the pictures for people.
  - **Said only when true:** "Letzte heute" for the night's last connection (`final`), the old time struck before the new one on a change (`was`). The stop loses its leading town (`shortStop`).
  - **An ending:** "Komm gut heim." after the departure (with the end push, until it is dismissed), "Alle da." once everyone is, "Eingelöst."
  - Open: the display font is asked for by name and the system's heavy type shows until the font file is part of the widget extension (no build step for that yet). The "Bin da" button on the Runde's banner is not built. Android keeps the system's template; only "Letzte heute" joined its text, the progress bar of the mock-up is not built (it would need a tick per minute).

## Home-screen widgets

Built 2026-11-30 for iOS, 2026-12-07 for Android (see "Android" below; in app.json each `expo-widgets` entry keeps `"android": null`, because Android's three are our own module, not that package's). The same three widgets, words and rules on both (owner: Heute Abend, Als Nächstes and Crew first; the photo fills the widget when there is one; a tap opens the app). New look 2026-12-16 (1.59, "Look" below). Not yet tried on a device. Code: `src/widgets/` (`core.ts`: which card and when, pure and tested; `feed.ts`: fetches and words the cards for both platforms; `target.ios.ts` / `target.android.ts`: where they go), `modules/mitda-widgets` (Android's drawing).

| Widget | Shows | Without data | Tap |
|---|---|---|---|
| **Heute Abend** (`HeuteAbend`) | The feed's lead for the night, as a card of the app: the title, then the time and the place, and the deal as the card's plum hem. The Wochenend-Drop while it is the week's, else the best event by the feed's own ranking. A later night's time carries its weekday. Medium puts the lead beside the next two ("Auch heute") | "Heute steht nichts an" | The event, or the Drop |
| **Als Nächstes** (`AlsNaechstes`) | The next fixed thing (a plan's winner or a round): its time as the big figure under its weekday ("Heute" on its day), the title, and the place or when and where the round meets. "Wie war's?" the morning after until the early afternoon. Medium shows the photo beside it, with who is coming on it | An open vote ("3 zur Wahl" and the first options), else something saved, else "Noch nichts geplant" (owner, 2026-12-16: no longer tonight's pick, that is the other widget's). Without an account: "Deine Pläne · Mit Konto siehst du sie hier" (tap: sign in) | The event, place or round; the vote; Pläne |
| **Crew** (`Crew`) | Who of the crew is out tonight, in the app's pictures for people. One person: their name and where, if they said. Several: the count ("4 unterwegs") and the names; medium lists a row each for those who said where, the rest share one | The crew's next fixed plan of the week, else "Noch niemand unterwegs". Without an account: "Deine Crew · Mit Konto siehst du sie hier" (tap: sign in), and a late push is ignored | The crew page |

Sizes: small, medium, and on the Lock Screen the rectangle and the line (the title or the count, then when and where). One layout function serves all three (`card.ios.tsx`), drawing whichever parts a card has; what a card says and when is decided in `core.ts` (pure, tested).

**Look (owner, 2026-12-16: the app's own parts, mock-ups `mockups/widgets-rework.html` and `widgets-rework-2.html`).** A widget never repeats its own name and never tells the person to tap. Each answers one question with the parts the app already has:

- **People** are the pictures of `AvatarStack` (picked from the name, the same picture the app shows), in its bubbles with a ring and "+n", never initials. The app copies the pictures to where the widgets read once (`copyFaces` in `feed.ts`).
- **A deal** is the hem of the app's cards: a plum band at the foot with the deal's icon, "Gruppen-Deal" and the group size ("4+"). In medium's list it is the plum group-size mark of the app's rows. It never names what the deal is, so there is nothing about alcohol on a widget for anyone ([AGE.md](../tech/AGE.md)).
- **Time and place** stand as on a card (`EventMeta`): the time strong, then where. A count or the time of one's own plan is the big figure.
- **Ground:** a photo full-bleed under an ink scrim, white text, the credit of a free stock photo as the chip of the app's pictures. Without a photo an event wears the app's brand art (`brandArtFor`: the category's colour, the circle and the category's icon, ink text in light and dark); everything else is the poster pair, flamingo and ink, swapped in dark. Als Nächstes keeps its photo off the ground so the big time stands calm: medium shows it as a tile beside the text.
- **Icons** are the theme's `icons`, sent under the platform's own name: SF Symbols on iOS, on Android drawables of the same Material Symbols (`scripts/widget-icons.py` draws them from the icon font; `android.test.ts` checks every icon a card can name has one).
- On the tinted Home Screen and the Lock Screen: type and icons only, in the system's styles.

Values: `widgetPaint` in the theme ([FOUNDATIONS.md](FOUNDATIONS.md#widgets)). System text only, heavy for times and counts: the display font is not in the widget extension, and Android's widget toolkit takes no custom font (open: try bundling it on a device build). The text follows the text size setting.

**How a widget stays right.** A widget can't fetch and has no session; the app hands it a timeline of cards, each with the moment it starts to apply, and iOS switches them with the app closed.

- The app writes all three when the account has loaded, each time it comes to the front and once more when it leaves. The week of Heute Abend is fetched at most every 30 minutes, and at once when the viewer changes (signing in or out, new interests). A call that comes while a sync runs is done right after it, so a sign-in is never lost.
- Heute Abend: seven nights ahead. Within a night the card moves on when its event is over; after the seventh night it says "Was geht heute?" instead of something old.
- Als Nächstes: every fixed thing in order, each to the end of its night (06:00). A vote that closes or a time that changes while the app is closed shows at the next opening.
- Crew: who is out is shown for **30 minutes** after the server last said so, and never past the night's end (owner: at most 30 minutes behind). So that it stays while it is true, the server sends the crew's state as a silent push on every change (`setOut`) and again every 15 minutes while anyone is out (`crew.pushWidget`, cron `crew widget`); the app's push task writes the widget from the push alone, with no network and no session. iOS delivers silent pushes when it sees fit and not at all to an app the person swiped away: the widget then falls back to the crew's next plan, it never shows an old claim.
- Pictures are downloaded into the shared widgets directory, named by their URL, and deleted once no widget shows them. A file over 1.5 MB is left out (the widget extension has little memory).

**Config.** `app.json`: the three entries under `expo-widgets` → `widgets` (their `name` is what `createWidget` gets), `contentMarginsDisabled` so the photo reaches the edge; `enableBackgroundRemoteNotifications` on `expo-notifications` for the silent push. Needs a new build. Until the app has run once after install, a widget is empty (no `initialLayout`). The app stores the layouts before it fetches anything (with a starting card), and each widget syncs on its own, so a failing query never leaves a widget blank.

### Android (built 2026-12-07, new look 2026-12-16; not yet compiled or tried on a device)

`expo-widgets` 58 on Android can't open the app from a tap, has no timelines and never redraws by itself, so the three widgets are a local module, `modules/mitda-widgets`: Kotlin with Jetpack Glance, its receivers and resources merged from the module's own manifest (no config plugin, like `modules/heimweg-live`). Mock-up: `mockups/v145-system.html`, part B.

- **Sizes:** 2×2 and 4×2, resizable in width between them (`SizeMode.Responsive`, the wide layout from 250 dp, the least four cells are wide). 4×2 is iOS's medium: the lead beside the next two (Heute Abend), the photo as a tile with who is coming on it (Als Nächstes), a row per person (Crew).
- **Look:** the same parts as on iOS (above), drawn in `CardView.kt`. A widget is content (owner, 2026-12-07), so it wears the app's colours, not the wallpaper's. The platform owns the shape (system corner radius, `system_app_widget_background_radius`), the picker and the type (system font in sp). A person's picture is decoded at 160 px with its transparency, a photo at 600 px without.
- **Tap:** the whole widget is one target and opens the card's deep link (`mitda://e/<id>`, `r/<id>`, `v/<token>`, `crew`, `plans`, `account`, `drop`), the way the Heimweg notification opens the app.
- **Never stale.** Android has no timeline: a widget redraws only when something tells it to. The app hands the module the same list of cards iOS gets as a timeline (`MitdaWidgets.set(kind, json)`), the module keeps it in its own preferences and picks the card for the clock each time it draws. A card's end is the next card's start, so every card carries its own expiry. The module sets **its own alarm** for the next change of any widget (`Widgets.schedule`, set again on every draw, so also after a restart or an app update) and redraws then; no push is involved. Without the exact-alarm permission an alarm comes within a window of at least 10 minutes, so the window is put *before* the moment and a card is taken up to 10 minutes early, never shown late (`SLACK_MS`). The alarm does not wake the phone; it is delivered as the phone wakes. `updatePeriodMillis` (one hour) is the net under it.
  - Before the app has run: "Heute steht nichts an", and the two that need an account say so ("Deine Pläne" / "Deine Crew" · "Mit Konto siehst du sie hier", tap: sign in). Nobody is signed in on a phone the app has never run on, so that is true; the picker previews show the same three cards. Once the app has run it hands over a first card of its own before it fetches (`start`, kept only while a widget has no cards), so a first sync that fails never tells a signed-in person to sign in. From the Android string resources (German, else English, by the phone's language; `src/widgets/android.test.ts` keeps them equal to `src/i18n/widgets.ts` and the iOS names). Every later card arrives worded by the app, in the app's language and formats.
  - After the night's end: Heute Abend's list ends in "Heute steht nichts an" (as on iOS). Als Nächstes: on Android (`Target.strict`) the card shown when nothing is fixed also ends by itself (`expire` in `core.ts`): something saved after its night, then "Noch nichts geplant". iOS keeps that card until the app is opened again (unchanged).
  - Crew: Who is out ends 30 minutes after the app last heard so and at the night's end, then the crew's next plan or the quiet line. With the 10 minutes above it shows for 20 to 30 minutes. The server's silent `crew` push goes to iPhones only (`crew.widgetStates` filters `platform === 'ios'`), so on Android the claim is as fresh as the app's last opening; sending it to Android too is a backend change to try on a device first. For the same reason "Noch niemand unterwegs" ends with the night on Android, for "Deine Crew" alone, which claims nothing about tonight; and an open vote ends after the night of its last option.
  - Signed out: the sync that runs on sign-out writes the guest cards, as on iOS.
  - What the phone holds: only the cards (their final words, a picture's file, the link), per widget, and cards that are over are dropped at every redraw, so a name that is no longer true is not kept either. Pictures sit in the app's cache folder and are decoded small (600 px, RGB_565) for the widget.
- **Build:** needs a new dev build (a native module; Glance 1.2.0 exactly, the version `expo-widgets` pins for the whole build). No `app.json` change.
- **Nothing placed, nothing fetched.** The sync asks the module whether any widget is on the home screen (`placed()`) and without one only hands over the first cards (no network). Adding a widget tells the app if it is alive (`onPlaced`), which syncs at once; with the app closed the widget shows its first card until the app is next opened. Removing the last widget cancels the alarm.
- **Not there:** Lock Screen sizes (Android has none). A preview image for the picker on Android 8 to 11 can wait (the app icon shows there). Before Android 12 the poster has its corners from a drawable (16 dp); a photo card is square there.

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

## Permissions etiquette

- Ask only **in context**, right before the feature needs it, with a one-line pre-prompt that says the benefit in our voice.
- Never ask on first launch. Never block a feature behind a permission when a degraded path exists (calendar editor needs none, maps links need none).
- Denied → the feature quietly degrades, with a "Einstellungen öffnen" link only where it truly matters (notifications for the Drop).
