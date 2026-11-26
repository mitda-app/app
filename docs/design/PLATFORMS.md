# Platforms — iOS, Android, Web

> Part of the [design system](README.md). This doc answers "which component/API do I use for X on each platform?".
> Ladder for every UI need: **Expo Router native → `@expo/ui` → React Native core → custom (content only).**

## Platform targets

| | iOS | Android | Web |
|---|---|---|---|
| Design language | Apple HIG, **Liquid Glass** (iOS 26+, refined in iOS 27) | **Material 3 Expressive** | Neutral brand baseline (no OS imitation) |
| Font | SF Pro (system) | Roboto / Google Sans Flex (system) | System font stack |
| Brand display font | Unbounded ExtraBold (hero only) | same | same |
| Colors | UIKit semantic colors (`Color.ios.*`) | **Dynamic color** (`Color.android.dynamic.*`), Android 12+ | Hex fallbacks from theme |
| Icons | SF Symbols | Material Symbols | Material Symbols |
| Touch target | 44×44pt | 48×48dp | 44×44px |
| Back | Edge swipe + header back | **Predictive back** gesture | Browser back |
| Fallback | iOS < 26: same components without glass (the system draws pre-26 chrome) | Android < 12: brand-seeded static M3 palette | — |

Use `process.env.EXPO_OS` for platform branches (not `Platform.OS`). Use platform files (`*.ios.tsx`, `*.android.tsx`) only in `src/components/` / `src/screens/`, never in `src/app/` (routes).

## Component map

| Need | iOS | Android | Web | Notes |
|---|---|---|---|---|
| **Tab bar** | `NativeTabs` → floating Liquid Glass bar, `minimizeBehavior="onScrollDown"` | `NativeTabs` → M3 navigation bar | `NativeTabs` web fallback | Icons via `sf`/`md` props. Search tab: `role="search"`, last. Max 4 tabs + search. Tabs never animate. |
| **Screen header** | Native stack, `headerLargeTitleEnabled` on root screens, `headerTransparent` + system scroll-edge effect | Native stack → M3 top app bar | Native stack web header | Title always via stack options, never a custom `<Text>` title. `headerBackButtonDisplayMode: 'minimal'`. |
| **Header actions** | `Stack.Toolbar` buttons (grouped on glass automatically) | `Stack.Toolbar` → app-bar icon buttons | same | Prefer icons over text; don't mix text + icon in one group. |
| **Search** | `Stack.SearchBar` / search tab | `Stack.SearchBar` | same | |
| **Detail / push** | Stack push; **zoom transition** from feed image (`Link.AppleZoom` + `Link.AppleZoomTarget`) | Stack push (M3 default) + predictive back | Route change | |
| **Peek + quick actions** | `Link.Preview` + `Link.Menu` on every feed card | — (Expo Router menus/previews are iOS-only; actions live on the detail screen) | — | Actions: Zum Plan, Teilen, In Karten öffnen (later: Kalender). |
| **Sheet** (filters, compose, deal code) | `presentation: 'formSheet'`, detents, grabber, `contentStyle: { backgroundColor: 'transparent' }` → glass sheet | `formSheet` → M3 bottom sheet | Modal route | If it has its own URL, it's a route sheet; otherwise `@expo/ui` `BottomSheet`. |
| **Confirm destructive** | Native `Alert.alert` | Native `Alert.alert` (M3 dialog) | `confirm` fallback | Only for destructive/irreversible actions. |
| **Menu / overflow** | `Stack.Toolbar.Menu` / `@expo/ui` `Menu` | same → M3 dropdown | same | |
| **Filter menus** (Entdecken: Wann · Was · Extras; Karte: Wann) | `@expo/ui/swift-ui` `Menu` as a capsule button with `Toggle` items (`menu-pill.ios.tsx`) | JS dropdown for now (`menu-pill.tsx`), later Compose `DropdownMenu` | JS dropdown | Three pills hold every filter (owner, 2026-11-26). Grey = default, blue = a choice is set. Extras is multi-select and stays open. |
| **Range switch** (dashboard only since 2026-11-26) | `@expo/ui/swift-ui` `Picker`, segmented style | `@expo/ui/jetpack-compose` `SingleChoiceSegmentedButtonRow` (M3 connected button group) | Custom segmented capsule | ≤ 3 segments. Universal `Picker` only has `menu`/`wheel`, so this is a platform-file component. |
| **Filter toggles** (Kostenlos, Deals, Drinnen, …) | Custom capsule toggles (content layer, not glass) | `@expo/ui/jetpack-compose` `Chip` (M3 filter chip) | Custom capsule | iOS has no chip control; capsules are the HIG-consistent content pattern. |
| **Switch / slider / stepper / date** | `@expo/ui` `Switch`, `Slider`, `@expo/ui/community/datetimepicker` | same (Compose) | same | Never React Native's `Switch`. |
| **Settings / detail rows** | `@expo/ui` `List` + `ListItem` (grouped inset) | same (M3 list items) | same | Short, fixed lists only. Feeds use `FlatList`. |
| **Feed** | `FlatList`, `contentInsetAdjustmentBehavior="automatic"`, `RefreshControl` | same; `RefreshControl` → M3 pull indicator | same | |
| **Primary action on a screen** | Prominent button in a bottom `Stack.Toolbar` or a floating `GlassView` capsule (see glass rules) | **FAB / extended FAB** (`@expo/ui/jetpack-compose` `FloatingActionButton`) or M3 filled button | Filled brand button | One per screen. Brand accent fill. |
| **Buttons (content)** | `Button` (`src/components/button.tsx`): capsule, `filled` (accent) / `tonal` / `plain` | same (capsule = M3 Expressive round button) | same | Filled max one per screen. Inside native trees (sheets/forms) use `@expo/ui` `Button`; on glass `buttonStyle('glassProminent')`. |
| **Loading** | Skeleton (content) / `ActivityIndicator` (inline) | Skeleton / `@expo/ui/jetpack-compose` `LoadingIndicator` (M3 morphing) | Skeleton | Never a full-screen spinner. |
| **Toast / feedback** | No toasts in HIG → inline state change + haptic; symbol effect | `Snackbar` (`@expo/ui/jetpack-compose`) | Inline | e.g. "Link kopiert". |
| **Empty state** | `@expo/ui/swift-ui` `ContentUnavailableView` | Custom (illustration + text + action) | Custom | Witty copy + one next step. |
| **Share** | Native share sheet (see SYSTEM_INTEGRATION) | Android sharesheet | Web Share API / copy | |
| **Map** | Apple Maps (`expo-maps`) | MapLibre native + OpenFreeMap tiles (free, no key; Google Maps looked generic: fixed controls, logo, no pin labels) | MapLibre GL + OpenFreeMap tiles | `src/components/event-map(.android/.web).tsx`. Pins = places with events in range, labelled on iOS/Android. |

`@expo/ui` usage: wrap every tree in `Host` (import from `@expo/ui`). `@expo/ui/swift-ui` is iOS-only, `@expo/ui/jetpack-compose` Android-only: isolate in platform files. See skill `expo:expo-ui`.

## Liquid Glass rules

Glass is a **functional layer that floats above content**: tab bar, headers/toolbars, sheets, menus, popovers. The system draws all of these for free when we use the native components above.

1. **Never in the content layer.** No glass cards, glass rows, glass list backgrounds. Content uses semantic backgrounds.
2. **Remove custom bar backgrounds.** Don't set `headerStyle.backgroundColor`, `headerBlurEffect` or tab-bar backgrounds on iOS. Let the system draw glass and the scroll-edge effect.
3. **Custom glass (`GlassView` from `expo-glass-effect`) only for floating controls over content**, max 1–2 per screen. Allowed examples: back/share/save buttons over the full-bleed event hero image; map controls; a floating "Plan teilen" capsule. Use `isInteractive` for pressables.
4. **Group neighbours** in a `GlassContainer` (shared sampling, shapes can merge). Never glass on glass.
5. **Regular vs clear:** regular (default) everywhere. `clear` only over photos/video, with a 35 % black dim layer *under* the glass if the image is bright.
6. **Tint sparingly.** Only the single most likely action may be tinted (brand accent). Toolbar icons stay monochrome.
7. **Shapes:** capsules for controls; containers concentric with their parent (`inner radius = outer radius − padding`). `borderCurve: 'continuous'` on every non-capsule radius.
8. **Don't clip glass.** No `overflow: 'hidden'` on a `GlassView` or its ancestors. Never animate opacity on glass or its ancestors (animate content around it, or switch `glassEffectStyle`).
9. **Guards + fallback:** render `GlassView` only if `isLiquidGlassAvailable() && isGlassEffectAPIAvailable()`. Otherwise (iOS < 26, Android, web), and whenever **Reduce Transparency** is on (`AccessibilityInfo.isReduceTransparencyEnabled()`), render a solid `colors.surfaceRaised` capsule. One shared `FloatingControl` component owns this logic. Never repeat it per screen.
10. iOS 27 adds a user setting from "clear" to "fully tinted" glass. Because we only use system glass, we inherit it automatically. Don't fight it with custom tints.

## Material 3 Expressive rules (Android)

1. **Dynamic color for chrome and surfaces** (`Color.android.dynamic.*`). The brand accent is reserved for deals, the primary CTA/FAB and brand moments ([FOUNDATIONS.md](FOUNDATIONS.md#color)).
2. **Tonal elevation, not shadows.** Raise surfaces by stepping up `surfaceContainerLowest … Highest`. No `boxShadow` on Android content except the FAB (system).
3. **Primary action = FAB or extended FAB**, bottom-right above the nav bar. The FAB menu (Expressive) is OK for "Plan erstellen / Überrasch mich".
4. **Shapes:** M3 corner scale (FOUNDATIONS). Buttons are fully round (Expressive default). Chips 8dp. Cards 16–20dp. Sheets are system-drawn.
5. **Expressive shapes** (Cookie, Burst, Sunny…) are brand content: use them for the deal badge and avatar crops (SVG assets via `expo-image`, identical on all platforms).
6. **Edge-to-edge is mandatory** (target SDK 36: no opt-out). Content scrolls behind the transparent status + nav bars; tappable UI is padded by insets (`contentInsetAdjustmentBehavior` / safe-area-context).
7. **Predictive back** must be enabled (`android.predictiveBackGestureEnabled: true` in `app.json`; currently `false`, fix when implementing). Never intercept back for anything except unsaved input.
8. No iOS idioms: no large-title text, no chevron back buttons, no glass, no iOS-style segmented control (use the button group).

## Web rules

Web exists mainly for **shared links** (`/e/:id`, `/p/:id`, vote page) opened from WhatsApp in a mobile browser. It must load instantly and look like the brand, not like a fake app.

- Same tokens, hex fallbacks. System font stack, brand display font for hero titles.
- No imitation of iOS glass or Material chrome. A sticky header may use CSS `backdrop-filter: blur()` as a neutral frosted bar.
- Mobile-first layout, max content width 720px centered on desktop.
- Every public page has a clear "In der App öffnen" (smart app banner / universal link) without blocking the content.

## Navigation structure (proposal, confirm when building tabs)

**Tab roots have no bar** (owner, 2026-11-26): each tab starts with `ScreenTitle` (display font, same position on all three: "Heute Abend.", "Karte.", "Deine Pläne."), controls sit next to it. Pushed screens and sheets keep the native bar. `NativeTabs` with: **Entdecken** (feed) · **Karte** · **Pläne** (your plans with live votes; icon = the waving hand) · **Konto** (sign-in, dashboard entry; a tab, not a sheet) (all built, 2026-11-26). Web: Expo Router's fallback tab pill is docked at the bottom in `global.css` (it floats at the top by default and covered the titles); `tabBarInset` in the theme keeps content clear of it · later **Deals**, search tab. Event/place pages are pushed on the root stack, over the tabs. Each tab owns a native stack. Event/place details are pushed (zoom on iOS), compose/share and deal code are sheets.
