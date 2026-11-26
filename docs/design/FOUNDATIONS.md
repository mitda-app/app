# Foundations — Tokens & Brand Layer

> Part of the [design system](README.md). Every visual value lives here. Code mirrors this doc in the theme. When they differ, fix one of them in the same change.

## Where tokens live

- **One entry point: `src/constants/theme.ts`** (implemented 2026-11-25). Don't add a second `src/theme/` folder. If it grows past ~200 lines, split it into `src/constants/theme/{colors,type,space,motion}.ts` with an `index.ts`, keeping the same import path.
- Exports: `colors` (semantic, static-safe), `useBrand()` (brand light/dark pairs, hook-only), `type`, `space`, `radius`, `shadow`, `spring`, `ease`, `duration`, `icons`, `iconSize`, `touchTarget`, `MaxContentWidth`.
- Web: semantic colors are CSS variables (`var(--label)` …) defined in `src/global.css` with a `prefers-color-scheme` block, so they need no hook and survive static rendering.
- Shared components: `ThemedText` (`variant`, `tone`), `ThemedView` (`surface`), `Touchable` (platform press feedback), `Button`, `Icon`, `Chip` (+ `.android` M3 FilterChip), `Segmented` (+ `.ios` SwiftUI / `.android` M3), `Badge`, `Skeleton`, `Message` / `DetailState`, `DealBox`. Helpers: `utils/haptics.ts` (`haptic.*`), `utils/share.ts` (`shareLink`, `openInMaps`).
- Text goes through `ThemedText` with a `variant` from the type roles below. Screens never set `fontSize`.
- Components import tokens; screens import components. One-off optical nudges may stay inline **with a comment**.

## Color

### Semantic colors (static-safe)

Resolved on-device via `Color` from `expo-router`. They adapt to light/dark, Increase Contrast, and on Android the wallpaper (dynamic color). Wrap each in `Platform.select` with a web hex fallback (web: light/dark pair via `useColorScheme`).

| Token | iOS (`Color.ios.*`) | Android (`Color.android.dynamic.*`) | Web light / dark | Use |
|---|---|---|---|---|
| `background` | `systemBackground` | `surface` | `#FFFFFF` / `#0B0B0F` | Screen background (plain) |
| `groupedBackground` | `systemGroupedBackground` | `surfaceContainerLow` | `#F2F2F7` / `#000000` | Screens made of grouped lists |
| `surface` | `secondarySystemBackground` | `surfaceContainer` | `#F2F2F7` / `#1C1C1E` | Feed cards, deal box background |
| `surfaceRaised` | `tertiarySystemBackground` | `surfaceContainerHigh` | `#FFFFFF` / `#2C2C2E` | Floating-control fallback, raised rows |
| `fill` | `tertiarySystemFill` | `surfaceContainerHighest` | `#E5E5EA` / `#3A3A3C` | Unselected filter capsule, skeletons |
| `label` | `label` | `onSurface` | `#000000` / `#FFFFFF` | Primary text |
| `secondaryLabel` | `secondaryLabel` | `onSurfaceVariant` | `#3C3C43` (60 %) / `#EBEBF5` (60 %) | Meta text (time · venue) |
| `tertiaryLabel` | `tertiaryLabel` | `outline` | `#3C3C43` (30 %) / `#EBEBF5` (30 %) | Placeholder, disabled |
| `separator` | `separator` | `outlineVariant` | `#C6C6C8` / `#38383A` | Hairlines |
| `control` | brand accent (app tint) | `primary` | brand accent | Switches, links, selected states inside native controls |
| `destructive` | `systemRed` | `error` | `#FF3B30` / `#FF453A` | Delete, errors |
| `success` | `systemGreen` | fixed `#1E8E3E` / `#81C995` | `#34C759` / `#30D158` | Redeemed, "Kostenlos" |

Rules:
- Android: call `useColorScheme()` inside any component rendering these, so React Compiler memoization doesn't hold a stale theme.
- Never pass `Color`/`PlatformColor` values into Reanimated styles (opaque objects). Use static hex there.
- `expo-image` `tintColor` only takes strings: cast or use static hex.

### Brand colors (hook-only: `useBrand()`)

Three brand colours with fixed roles: **Electric Blue = action, Flamingo = brand surface, Plum = deal.** Why and how: [BRAND.md](BRAND.md#colour). Fixed on every platform (they do **not** follow Android dynamic color).

| Token | Light | Dark | Use |
|---|---|---|---|
| `accent` | `#004AFD` Electric Blue | `#3A67FF` | Primary CTA fill, links, app tint |
| `onAccent` | `#FFFFFF` | `#FFFFFF` | Text/icons on `accent` |
| `accentContainer` | `#FAC7E1` Flamingo | `#3A1430` | Deal box, sticker backgrounds, image fallback, brand surfaces |
| `onAccentContainer` | `#2A0A1E` Ink | `#FAC7E1` | Text on `accentContainer` |
| `deal` | `#A5467C` Plum | `#A5467C` | Deal burst (the signature deal marker) |
| `onDeal` | `#FFFFFF` | `#FFFFFF` | Text on `deal` |
| `dealText` | `#A5467C` Plum | `#E58BBE` light plum | Deal lines as text (feed card), 5:1 / 7:1 on `surface` |

- All text pairs meet WCAG AA (≥ 4.5:1). The dark `accent` is picked so both white text on it (4.6:1) and accent text on black (4.6:1) pass. On dark cards (`surface`), use accent as a fill, not as text (3.7:1).
- `deal` vs. black background is 3.8:1: fine for the burst shape, never for text.
- **Never put `accent` and `deal` on each other** (1.1:1, they flicker).
- **Budget: max 2 brand-filled *controls* per screen** (e.g. one CTA + one active filter pill). Pictures don't count: brand art, the kind pill and the deal sticker on a card or hero are content (owner, 2026-11-26: "more of our colours").
- **Brand art** (`brandArt` in the theme, `src/components/media.tsx`): the picture of an entry without a photo. Two circles and the category mark in poster colours, the same in light and dark. Events are pink (flamingo or plum), places are ink with a blue circle, so the kind reads from the colour. The kind pill on top: Event = ink, Ort = flamingo. The deal sticker: plum, white edge, tilted 4°.
- iOS: set the accent as the app tint, except toolbar/header icons, which stay monochrome (Liquid Glass rule).
- Android: native controls use dynamic `primary`. The accent appears only on our own content components and the FAB.

## Typography

System fonts for everything functional. **One brand display font** for hero moments only.

### Roles

Sizes are at the default text size. Everything scales with the user's setting (Dynamic Type / Android font scale).

| Role (`variant`) | iOS (HIG style) | Android (M3 role) | Use |
|---|---|---|---|
| `display` | 34/41, **Unbounded ExtraBold**, −0.5 tracking | 36/44, same font | Hero titles: Wochenend-Drop, Überrasch-mich result, event/place hero title |
| `displaySmall` | 24/28, same font | same | Deal headline, share-sheet headline |
| `displayStub` | 17/22, same font | same | The time on feed cards ("ticket stub"), short numbers only |
| `title` | 22/28 Bold (title2) | 24/32 Regular (headlineSmall) | Section titles inside content |
| `headline` | 17/22 Semibold (headline) | 16/24 Medium (titleMedium) | Card titles, row titles |
| `body` | 17/22 Regular (body) | 16/24 Regular (bodyLarge) | Running text |
| `subhead` | 15/20 Regular (subheadline) | 14/20 Regular (bodyMedium) | Meta (time · venue), descriptions |
| `label` | 15/20 Semibold | 14/20 Medium (labelLarge) | Buttons, chips, badges |
| `caption` | 12/16 Regular (caption1) | 12/16 Regular (bodySmall) | Fine print (deal conditions, attribution) |

- Screen titles come from the **native stack header** (large title on iOS root screens). Exception, detail screens: set `title` (back labels, web tab) with `headerTitle: ''`, and show the name once as a `display` hero with `accessibilityRole="header"`.
- No Ultralight/Thin/Light weights. Minimum size 11pt/sp.
- `fontVariant: ['tabular-nums']` on times, prices, countdowns and codes.
- `selectable` on text users may want to copy (addresses, deal codes).

### Brand display font

- **Unbounded** (OFL, Google Fonts): wide, chunky, bold (owner decision 2026-11-25, see [BRAND.md](BRAND.md#type)). It's very wide, so keep display lines short and check long German titles at large text sizes.
- One weight (ExtraBold 800) from `@expo-google-fonts/unbounded`, loaded with `useFonts` in the root layout (native waits for it; web doesn't block). Family name `Unbounded_800ExtraBold` on all platforms. Set weight via `fontFamily`, never `fontWeight`.
- Body text on brand surfaces outside native screens (web voting page, share cards) uses **DM Sans**, not installed yet. Inside the app everything else stays the system font.
- Only for the `display` role and the deal headline. Never body text, buttons or navigation.
- Exception to rule 6: `display` may use `maxFontSizeMultiplier={1.6}` (huge hero text pushes content off-screen at AX sizes). Everything else scales without a cap.

## Spacing

4-pt grid. Named by size, not use.

| `space.` | `xxs` | `xs` | `sm` | `md` | `lg` | `xl` | `xxl` | `xxxl` |
|---|---|---|---|---|---|---|---|---|
| value | 2 | 4 | 8 | 12 | 16 | 24 | 32 | 48 |

| Context | Value |
|---|---|
| Screen edge padding | `lg` (16) |
| Card inner padding | `lg` (16) |
| Gap between feed cards | `md` (12) |
| Gap inside a card (title ↔ meta) | `xs` (4) |
| Gap between sections | `xxl` (32) |
| Chip row gap | `sm` (8) |

Prefer `gap` over margins. Pad scroll content with `contentContainerStyle`, not the ScrollView itself. Max content width 720 (web/tablet), centered.

## Shape

| `radius.` | `xs` | `sm` | `md` | `lg` | `xl` | `xxl` | `full` |
|---|---|---|---|---|---|---|---|
| value | 4 | 8 | 12 | 16 | 20 | 28 | 9999 |

Matches the M3 corner scale (extra-small…extra-large, large-increased = 20).

| Element | iOS | Android |
|---|---|---|
| Feed card, deal box | `xl` 20 | `xl` 20 |
| Image inside a padded card | concentric: outer − padding (20 − 8 = `md` 12) | same |
| Filter toggle | `full` capsule | `sm` 8 (M3 chip, system-drawn) |
| Button | `full` (system) | `full` (M3 Expressive, system) |
| Sticker badge | `sm` 8 | `sm` 8 |
| Floating control | `full` capsule / circle | `lg` 16 (FAB, system) |
| Sheets, dialogs, menus | system | system |

- Every non-capsule radius: `borderCurve: 'continuous'` (iOS squircle; ignored elsewhere).
- Concentric rule: a nested shape's radius = parent radius − inset.

## Elevation

- **iOS:** content is flat. Separate layers by background contrast (`groupedBackground` vs `surface`), not shadows. Depth comes from glass chrome.
- **Android:** tonal elevation: step up `surfaceContainerLowest → Highest`. No shadows on content.
- **One shadow token** for the non-glass floating fallback: `shadow.floating = '0 4px 16px rgba(0,0,0,0.12)'` (`boxShadow`, never legacy shadow/elevation props).

## Icons

- `SymbolView` from `expo-symbols` with a per-platform name: `name={{ ios: 'calendar.badge.plus', android: 'calendar_add_on', web: 'calendar_add_on' }}`. Keep the mapping for each icon in one place (an `icons` map in the theme), not scattered.
- Sizes: 16 (inline with caption), 20 (inline with body), 24 (buttons, toolbar), 28 (empty states/hero).
- Weight matches adjacent text. Outline when inactive, `.fill` / filled when selected.
- iOS symbol effects carry meaning (see [MOTION.md](MOTION.md#symbol-effects)). Every icon-only control has an `accessibilityLabel`.

## Imagery

- `expo-image` always. A `placeholder` (blurhash/thumbhash from the backend) plus a `transition={200}` crossfade. No blank boxes.
- Aspect ratios (built 2026-11-26): feed card **2:1**, detail hero **16:9** with rounded corners below the bar, venue avatar 1:1. An entry can switch its picture off (`noImage`): then there is no picture area at all, and the kind pill moves into the text.
- Text over images: bottom gradient scrim (`experimental_backgroundImage: 'linear-gradient(transparent, rgba(0,0,0,0.6))'`), white text. Never bake text into images.
- Missing image → brand fallback (accent-container color + category symbol), never a gray box.

## Brand layer: where "playful" lives

Only in content, only these devices:

1. **Display font** on hero titles (above).
2. **Sticker badges.** Qualitative signals from PRODUCT §4 ("Geheimtipp", "Neu", "Heute fast ausgebucht", "Kostenlos"). Rendered as small `label`-weight stickers on images: `accentContainer` or white background, `radius.sm`, rotated **−3°**. Max **one sticker per card**, only on imagery.
3. **Deal burst.** The deal marker is a burst/cookie shape (M3 Expressive shape language) in `deal` (plum) with `onDeal` text, shipped as an SVG asset rendered with `expo-image`. It's identical on all platforms because it is brand content. This is our signature element.
4. **Springy rewards.** Expressive springs + haptic + symbol effect only on the rare moments listed in [MOTION.md](MOTION.md#delight-moments).
5. **Voice.** Short, local, witty, du-form (PRODUCT P4). Emoji are allowed inside editorial copy (Drop descriptions), never as UI icons, and max one per text block.
6. **Empty and error states** get personality ("Heute ist Chemnitz im Winterschlaf. Wie wär's mit dem Wochenende?") plus one concrete next action.
