# Platforms — iOS, Android, Web

> Part of the [design system](README.md). This doc answers "which component/API do I use for X on each platform?".
> Ladder for every UI need: **Expo Router native → `@expo/ui` → React Native core → custom (content only).**

## Platform targets

| | iOS | Android | Web |
|---|---|---|---|
| Design language | Apple HIG, **Liquid Glass** (iOS 26+, refined in iOS 27) | **Material 3 Expressive** | Neutral brand baseline (no OS imitation) |
| Font | SF Pro (system) | Roboto / Google Sans Flex (system) | System font stack; DM Sans on brand surfaces (vote page) |
| Brand display font | Unbounded ExtraBold (hero only) | same | same |
| Colors | UIKit semantic colors (`Color.ios.*`) | **Dynamic color** (`Color.android.dynamic.*`), Android 12+. `colors` is a getter object read per current scheme; the root layout remounts screens on a scheme switch (`key={scheme}` in `src/app/_layout.tsx`) | Hex fallbacks from theme; brand palette as CSS variables (`src/global.css`) |
| Icons | SF Symbols | Material Symbols | Material Symbols |
| Touch target (`touchTarget`) | 44×44pt | 48×48dp | 48×48px |
| Back | Edge swipe + header back | System back gesture (predictive back is off) | Browser back |
| Fallback | iOS < 26: same components without glass (the system draws pre-26 chrome) | Android < 12: brand-seeded static M3 palette with light/dark pairs | — |

Use `process.env.EXPO_OS` for platform branches (not `Platform.OS`). Use platform files (`*.ios.tsx`, `*.android.tsx`) only in `src/components/` / `src/screens/`, never in `src/app/` (routes).

## Component map

| Need | iOS | Android | Web | Notes |
|---|---|---|---|---|
| **Tab bar** | `NativeTabs` → floating Liquid Glass bar, `minimizeBehavior="onScrollDown"` | `NativeTabs` → M3 navigation bar | `NativeTabs` web fallback | Icons via `sf`/`md` props. Search tab: `role="search"`, last. Max 4 tabs + search. Tabs never animate. |
| **Screen title, tab root** | `TitledScreen`: display title in the content, scrolls away; pinned controls are floating Liquid Glass capsules (`Floating`) | `TitledScreen`: the same title; pinned controls in a solid M3 top app bar, solid status bar; it steps up a tone when content scrolls under | `TitledScreen`: the same title; pinned controls in a solid bar, same step | Owner, 2026-11-27 (one mould, see COMPONENTS.md "Tab root"). Karte has no title. Suche: same title; on Android and web our pinned `SearchField` sits under it. |
| **Screen header, pushed page** | Native stack, `headerTransparent` + system scroll-edge effect | Native stack → M3 top app bar | Native stack web header | `navigationTheme()` (theme.ts) gives the Android and web bars our background. Options come from `useStackScreenOptions()` (`headerBackButtonDisplayMode: 'minimal'`). Consumer pages: back button only, the title is `PageTitle` (display font) in the content via `Page`; `title` is still set (back labels, web tab) with `headerTitle: ''`. Dashboard pages: native bar title, no display title. Never both. Event and place pages (`DetailPage`) get a top app bar on Android and web that fades in once the hero has scrolled away. On web the page's own content carries the only h1 (`noBarTitle`). |
| **Header actions** | `Stack.Toolbar` buttons (grouped on glass automatically) | `Stack.Toolbar` → app-bar icon buttons | same | Prefer icons over text; don't mix text + icon in one group. |
| **Search** | `Stack.SearchBar` / search tab | our pinned `SearchField` (`src/screens/search/field.tsx`) under the title, M3 search bar | same | No keyboard on tab entry on Android and web; it opens on a tap. |
| **Detail / push** | Stack push; **zoom transition** from feed image (`Link.AppleZoom` + `Link.AppleZoomTarget`) | Stack push (M3 default) | Route change | |
| **Peek + quick actions** | `Link.Preview` + `Link.Menu` on every feed card | Long-press on a card opens the same actions in the Compose `DropdownMenuPopup` at the finger (`src/components/card-menu.android.tsx`); no peek | — | Actions: Zum Plan, Teilen, In Karten öffnen (later: Kalender). |
| **Sheet** (compose, deal code, age, a round, a list) | `sheetScreenOptions`: `formSheet`, fit-to-content, grabber; on iOS 26+ transparent content → glass sheet (`glassSheet`) | `sheetScreenOptions` → M3 bottom sheet: our own frame (28dp top corners on `surfaceContainerLow`, drawn handle, system bar inset) | `transparentModal` route with a modal `<dialog>` card (`src/components/sheet-modal.web.tsx`): bottom-docked on phones, centred above 720px | The body is always `Sheet` (`ask` or `moment`, see [COMPONENTS.md](COMPONENTS.md#sheet)). The OS owns the transition (web: the card springs in, no exit animation). On Android and web the body scrolls and the actions stay pinned. No Cancel or "Später" button on native: swiping down is cancel. If it has its own URL, it's a route sheet; otherwise `@expo/ui` `BottomSheet` with the same body. |
| **Confirm** | Our `/confirm` sheet | Our `/confirm` sheet | Our `/confirm` sheet | Always through `confirm()` (`src/utils/confirm.ts`). For delete, remove, cancel; `destructive: false` for approve / publish. No native popups (`Alert`, `window.confirm`, action sheets) unless only the OS can ask: permissions, share sheet, Android date picker. |
| **Menu / overflow** | `Stack.Toolbar.Menu` / `@expo/ui` `Menu` | Our ··· `IconButton` opening the Compose `DropdownMenuPopup` (`page-menu.android.tsx`) | JS `Dropdown` | |
| **Filter menus** (Entdecken: Wann · Was · Extras; Karte: Wann) | `@expo/ui/swift-ui` `Menu` as a capsule button with `Toggle` items (`menu-pill.ios.tsx`) | `@expo/ui/jetpack-compose` `FilterChip` with a dropdown arrow (8dp, outlined while off, ink once picked) opening `DropdownMenuPopup`, a `DropdownMenuGroup` per section, `SelectableDropdownMenuItem`s (`menu-pill.android.tsx`) | JS dropdown | Three pills hold every filter (owner, 2026-11-26). iOS and web: grey = default, blue = a choice is set; Android: outlined = default, ink = a choice is set. TalkBack hears the chip's "selected", not "expanded" (the Compose modifiers can't set it). Extras is multi-select and stays open. |
| **Segmented switch** (`Segmented`: dashboard forms, feed, settings, Überrasch mich) | `@expo/ui/swift-ui` `Picker`, segmented style | `@expo/ui/jetpack-compose` `SingleChoiceSegmentedButtonRow` (M3 segmented buttons). The Expressive connected button group waits for `@expo/ui` to expose `ToggleButton` shapes / `ButtonGroup` | Custom segmented capsule | ≤ 3 segments. Universal `Picker` only has `menu`/`wheel`, so this is a platform-file component. |
| **Filter toggles** (Kostenlos, Deals, Drinnen, …) | Custom capsule toggles (content layer, not glass) | `@expo/ui/jetpack-compose` `Chip` (M3 filter chip) | Custom capsule | iOS has no chip control; capsules are the HIG-consistent content pattern. |
| **Text field** (`Field`) | Filled box, label above | M3 outlined text field: the label rests inside and floats into a notch in the outline (`spring.fast`, instant under Reduce Motion), 1dp outline, 2dp accent when focused, error colour on error, supporting text below inset 16dp; the placeholder shows once the label has floated | Filled box, label above | RN `TextInput` (a native EditText), not Compose `TextField`: autofill, keyboard types, submit and the keyboard lift need it. |
| **Switch / slider / stepper / date** | `@expo/ui` `Switch`, `Slider`, `@expo/ui/community/datetimepicker` | same (Compose) | same | Never React Native's `Switch`. |
| **Settings / detail rows** | `Section` + `ListRow` (`src/components/form.tsx`) | same | same | Our own on every platform, so rows look the same everywhere (owner, 2026-11-26); not `@expo/ui` `List`. Never hand-build a row. Short, fixed lists only. Feeds use `FlatList`. |
| **Feed** | `FlatList`, `contentInsetAdjustmentBehavior="automatic"`, `RefreshControl` | same; `RefreshControl` → M3 pull indicator | same | |
| **Primary action on a screen** | Prominent button in a bottom `Stack.Toolbar` or a floating `GlassView` capsule (see glass rules) | **Extended FAB** (`Fab`, `src/components/fab.tsx`): brand accent, 56dp, 16dp corners that square off while pressed, bottom right; quiet actions beside it in a `FloatingToolbar` (64dp tonal pill on `surfaceContainerHigh`, no shadow, icon buttons without discs). Built in RN: `@expo/ui`'s Compose FAB needs XML drawables and has no busy state | Filled brand button | One per screen. Brand accent fill. Event and place pages: the pinned action bar of `DetailPage` (a `GlassView` capsule on iOS; on Android the floating toolbar plus the extended FAB made from the bar's filled button, above the nav bar inset, or the solid docked bar when there is no filled button; solid on web). Plan tray: toolbar (clear, count) plus FAB. Dashboard lists: `AdminScreen` `add` (Android phone: a FAB that folds to its icon while scrolling down; elsewhere the "Neu" row). See [COMPONENTS.md](COMPONENTS.md#screens). |
| **Buttons (content)** | `Button` (`src/components/button.tsx`): capsule, `filled` (accent) / `tonal` / `plain` | same (capsule = M3 Expressive round button), squares off while pressed (`pressedCorner`) | same | Filled max one per screen. Inside native trees (sheets/forms) use `@expo/ui` `Button`; on glass `buttonStyle('glassProminent')`. |
| **Loading** | Skeleton (content) / `ActivityIndicator` (inline) | Skeleton / `@expo/ui/jetpack-compose` `LoadingIndicator` (M3 morphing). Pull-to-refresh stays RN's `RefreshControl` (`secondaryLabel` on `surfaceRaised`): `PullToRefreshBox` would wrap the RN list in `RNHostView`, whose nested scroll is built for sheets | Skeleton | Never a full-screen spinner. After 8 s offline a screen shows an error with retry (`useOffline`, `OfflineMessage`) and recovers alone. |
| **Toast / feedback** | `useToast()` (`src/components/toast.tsx`) | same | same | Our own JS toast on every platform, mounted once at the root (owner, 2026-11-26). Success only ("Gespeichert", "Link kopiert"), optional undo. Errors go inline in a `StatusLine` above the action. No Done pages except at the end of a multi-step flow. Full map: [COMPONENTS.md](COMPONENTS.md#feedback-one-rule-per-outcome). |
| **Empty state** | `Message` (`src/components/screen-state.tsx`) | same | same | Our own on every platform (owner, 2026-11-26); not `ContentUnavailableView`. Icon, witty copy + one next step. |
| **Share** | Native share sheet (see SYSTEM_INTEGRATION) | Android sharesheet | Web Share API / copy | |
| **Map** | Apple Maps (`expo-maps`) | MapLibre native + OpenFreeMap tiles (free, no key; Google Maps looked generic: fixed controls, logo, no pin labels) | MapLibre GL + OpenFreeMap tiles | `src/components/event-map(.android/.web).tsx`. Android and web draw our own base style in the Apple Maps look (`src/utils/map-style.ts`, colours `mapBase` in the theme: warm ground, green parks, blue water, white streets, yellow main roads, capitalised district names, no POI icons), so the map looks alike on every platform. Pins = places with events in range, labelled on iOS/Android. Android and web: north-up (no rotation or tilt), our own credit and zoom buttons (`src/components/map-chrome.tsx`), the camera fits the day's pins, the locate button floats bottom right (iOS: row end). |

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
9. **Guards + fallback:** render `GlassView` only if `isLiquidGlassAvailable() && isGlassEffectAPIAvailable()`. Otherwise (iOS < 26, Android, web), and whenever **Reduce Transparency** is on (`AccessibilityInfo.isReduceTransparencyEnabled()`), render a solid `colors.surfaceRaised` capsule. One shared `FloatingControl` component owns this logic (not built yet). Never repeat it per screen.
10. iOS 27 adds a user setting from "clear" to "fully tinted" glass. Because we only use system glass, we inherit it automatically. Don't fight it with custom tints.
11. **Glass sheets:** on iOS 26+ the system draws a sheet as glass when our content has no background. `sheetScreenOptions` sets the transparent `contentStyle` and `Sheet` lays one thin layer of the canvas over it (`glassSheetTint`, 72 %), so the page under a tall sheet never reads through as shapes (owner, 2026-12-01: keep glass, fix legibility). Never set any other background on a sheet body by hand.
12. **Tab roots: the title scrolls, controls float** (owner, 2026-11-27, replaces the pinned glass title panel of 2026-11-26). The display title is content and scrolls away; only a tab's controls stay pinned, each in its own `Floating` glass capsule, and they count as the screen's floating glass controls (rule 3). Before iOS 26 they are solid `colors.surfaceRaised` capsules; under Reduce Transparency the system makes the glass opaque itself. Never mask a system material with a gradient to fake a fading blur: iOS fades the tint but not the blur, which leaves a hard edge.
13. **The status bar is the system's scroll edge effect, never a hand-built gradient** (owner, 2026-12-01). Whatever scrolls up under the status bar gets iOS 26's own edge effect on every screen: pushed pages from their transparent native bar (`Page`); tab roots (`TitledScreen`, which has no bar) and the poster (`Poster`) from `ScrollEdge` (`modules/scroll-edge`, a `UIScrollEdgeElementContainerInteraction` over the status bar and the pinned row). A new screen with its own scroll view and no native bar adds a `ScrollEdge` strip of `insets.top` over it, as `Poster` does. Before iOS 26 and elsewhere `ScrollEdge` is a plain view.
14. **The tab bar minimises on the list a `ScrollEdge` sits over.** iOS 26 shrinks the bar (`minimizeBehavior="onScrollDown"`) only on the selected tab controller's content scroll view, and UIKit does not find it through the tab's nested stack (the bar stayed full size on every tab). `ScrollEdge` hands its list to the tab (`setContentScrollView`, bottom edge) each time its screen comes into the window, so the page in front owns the bar. A tab screen without a `ScrollEdge` (the admin area, search) hands nothing over, so its bar most likely stays full size.

## Material 3 Expressive rules (Android)

1. **Dynamic color for chrome and surfaces** (`Color.android.dynamic.*`). The brand accent is reserved for deals, the primary CTA/FAB and brand moments ([FOUNDATIONS.md](FOUNDATIONS.md#color)).
2. **Tonal elevation, not shadows.** Raise surfaces by stepping up `surfaceContainerLowest … Highest`. `shadow.floating` resolves to none on Android; a raised control there sits on `surfaceRaised` (surfaceContainerHigh). Only a FAB keeps a shadow (`shadow.fab`): `Fab`, a control over a map (`MapControl`: the map ground is as light as the surface) and the surprise screen's floating reroll button. Brand art (`shadow.sticker`) is not elevation and stays.
3. **Primary action = extended FAB** (`Fab`), bottom-right above the nav bar, its quiet neighbours in a `FloatingToolbar`. Round buttons square off while pressed (M3 shape morph, `pressedCorner`, on `spring.effects`). The FAB menu (Expressive) is OK for "Plan erstellen / Überrasch mich".
4. **Shapes:** M3 corner scale (FOUNDATIONS). Buttons are fully round (Expressive default). Chips 8dp. Cards 16–20dp. Sheets are system-drawn.
5. **Expressive shapes** (Cookie, Burst, Sunny…) are brand content: use them for the deal badge and avatar crops (SVG assets via `expo-image`, identical on all platforms).
6. **Edge-to-edge is mandatory** (target SDK 36: no opt-out). Content scrolls behind the transparent status + nav bars; tappable UI is padded by insets (`contentInsetAdjustmentBehavior` / safe-area-context).
7. **Predictive back is off** (`android.predictiveBackGestureEnabled: false` in `app.json`): React Native 0.88 registers its back callback only on Android 16+, so with the flag on, back leaves the app on Android 13–15. Never intercept back for anything except unsaved input.
8. **Status bar:** the root `<StatusBar style="auto">` follows the scheme.
9. No iOS idioms: no chevron back buttons, no glass, no blur chrome (a tab's pinned controls sit in a solid top app bar), no iOS-style segmented control (use the button group). The display title in content is brand, not an iOS large title, and is the same on every platform.

## Web rules

Web exists mainly for **shared links** (`/e/:id`, `/p/:id`, vote page) opened from WhatsApp in a mobile browser. It must load instantly and look like the brand, not like a fake app.

- Same tokens, hex fallbacks. System font stack, brand display font for hero titles.
- No imitation of iOS glass or Material chrome. Bars are solid, no blur.
- Sheets have no swipe on web, so `Sheet` shows a close button there; Escape and a click on the scrim close it. Body text on brand surfaces (vote page) is DM Sans, loaded on web only.
- Mobile-first layout, max content width 720px centered on desktop. The public site (`/hallo`, `/about`, `/for-places`) is the exception: full-width bands, a column up to `WideBreakpoint`, type that grows with the window ([SITE.md](../tech/SITE.md)). On the web it has its own nav instead of the stack's bar.
- Focus ring and hover layer: `src/global.css` "Focus and hover". Share: Web Share API on phones only, a desktop copies the link. One h1 per page, from the page content.
- Every public page has a clear "In der App öffnen" (smart app banner / universal link) without blocking the content.

## Navigation structure

**Titles** (owner, 2026-11-26; [FOUNDATIONS.md](FOUNDATIONS.md#typography) says the same):

- **Tab roots have no bar** (except Suche, whose native bar carries only the search field). Every tab root opens with its display title in the content ("Heute Abend.", "Heute Abend steht.", "Dein Konto.", "Wohin geht’s?"), which scrolls away; Karte has none. Only controls stay pinned (`TitledScreen`, see COMPONENTS.md "Tab root"). Content (lists, the map) runs full-bleed.
- **Pushed consumer pages:** native bar with only the back button, the title in the display font in the content (`Page` with `title`).
- **Dashboard pages:** native bar title only (a work tool: dense, no hero), except the dashboard's own overview pages.
- Sheets have no bar; the title is part of the `Sheet` body.

`NativeTabs` with: **Entdecken** (feed) · **Karte** · **Pläne** (your plans with live votes; icon = the waving hand) · **Konto** (sign-in, dashboard entry; a tab, not a sheet) (all built, 2026-11-26). Web: our own tab bar (`src/components/web-tabs.tsx`): five links with icon and label, a badge on Pläne, docked at the bottom; `tabBarInset` in the theme keeps content clear of it · **Suche** (`role="search"`, last: every upcoming event and every place by name, word or category, independent of the feed's filters; built 2026-11-26) · later **Deals**. Event/place pages are pushed on the root stack, over the tabs. Each tab owns a native stack. Event/place details are pushed (zoom on iOS), compose/share and deal code are sheets.
