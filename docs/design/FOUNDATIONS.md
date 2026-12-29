# Foundations — Tokens & Brand Layer

> Part of the [design system](README.md). Every visual value lives here. Code mirrors this doc in the theme. When they differ, fix one of them in the same change.

## Where tokens live

- The colours as plain values and the pairing allow-list are in `src/constants/palette.ts` (no imports, so the check and its test can read it). The app still imports everything from the theme.
- **One entry point: `src/constants/theme.ts`** (implemented 2026-11-25). Don't add a second `src/theme/` folder. If it grows past ~200 lines, split it into `src/constants/theme/{colors,type,space,motion}.ts` with an `index.ts`, keeping the same import path.
- Exports: `colors` (semantic, static-safe), `useBrand()` (brand light/dark pairs, hook-only), `brandArt`, `brandSurface`, `usePoster()`, `type`, `space`, `radius`, `shadow`, `touchTarget`, `control`, `titleBar`, `MaxContentWidth`, `icons`, `iconSize`, `outlineIcons`, `withAlpha`, `stateLayer`, `detailHeroMax`, `recap` (the monthly recap's dots, bars and seal; the costs page's track), `chat` (a conversation's bubble, photo and letter widths, the bar's field height), `mapBase` (the MapLibre base map's colours, Apple Maps look); chrome: `stackScreenOptions` / `useStackScreenOptions()`, `navigationTheme()`, `noBarTitle`, `sheetScreenOptions`, `sheetFrame`, `liquidGlass`; motion ([MOTION.md](MOTION.md#2-tokens)): `spring`, `ease`, `duration`, `stagger`, `pop`, `shuffle`, `wave`, `stickerFloat`, `sticker` (an interest sticker's disc, the name sticker's height and picture), `nameRest`, `marquee`.
- Web: semantic colors are CSS variables (`var(--label)` …) defined in `src/global.css` with a `prefers-color-scheme` block, so they need no hook and survive static rendering. The brand and poster palettes are CSS variables too (`src/global.css` "Brand palette"); the palette test fails when they differ from `canvas`, `brandPalette` or `posterPalette`.
- `withAlpha(color, alpha)` is the one way to tint a palette colour (hex gets an alpha suffix; on web the colour is a CSS variable and is mixed). No hand-written `rgba` or hex-plus-alpha strings for palette colours.
- Shared components: the catalogue is [COMPONENTS.md](COMPONENTS.md). A thing that appears twice is one shared component; screens compose them. Helpers: `utils/haptics.ts` (`haptic.*`), `utils/confirm.ts` (`confirm`), `utils/share.ts` (`shareLink`, `openInMaps`).
- Text goes through `ThemedText` with a `variant` from the type roles below. Screens never set `fontSize`.
- Components import tokens; screens import components. One-off optical nudges may stay inline **with a comment**.

## Color

### Semantic colors (static-safe)

**Tinted canvas** (owner, 2026-11-27): on iOS and web these are fixed light/dark pairs with a very subtle brand tint (`tint()` in the theme: `DynamicColorIOS` on iOS, so they still follow dark mode and Increase Contrast without a hook; CSS variables in `global.css` on web). Android keeps the wallpaper palette (`Color.android.dynamic.*`). `destructive` stays the system red.

| Token | iOS + web, light / dark | Android (`Color.android.dynamic.*`) | Use |
|---|---|---|---|
| `background` | `#FFFCFD` / `#0D090B` | `surface` | Screen background (plain) |
| `groupedBackground` | `#F8F3F5` / `#070506` | `surfaceContainerLow` | Screens made of grouped lists |
| `surface` | `#F7F1F4` / `#1C1619` | `surfaceContainer` | Feed cards, a deal's tier rows |
| `surfaceRaised` | `#FFFFFF` / `#2A2227` | `surfaceContainerHigh` | Floating-control fallback, raised rows |
| `fill` | `#EEE6EA` / `#382F34` | `surfaceContainerHighest` | Unselected filter capsule, skeletons |
| `label` | `#2A0A1E` ink / `#FFF5FA` | `onSurface` | Primary text |
| `secondaryLabel` | ink 64 % / `#FFF5FA` 64 % (85 % with Increase Contrast) | `onSurfaceVariant` | Meta text (time · venue) |
| `tertiaryLabel` | ink 32 % / `#FFF5FA` 32 % (60 %) | `outline` | Placeholder, disabled |
| `separator` | `#E0D6DB` / `#3A3035` | `outlineVariant` | Hairlines |
| `destructive` | `systemRed` (web `#FF3B30` / `#FF453A`) | `error` | Delete, errors |

Not defined: there is no `colors.control` and no `colors.success`. Native controls take the app tint (iOS) or dynamic `primary` (Android) themselves; our own selected states use the brand `selected`. Nothing in the app uses a success green; add the token here and in the theme first if one is needed. (`control` in the theme is the control-height token, see [Spacing](#spacing).)

Rules:
- Android: `colors` is a getter object, each read gives the current scheme's value, and the root layout remounts the screens when the scheme changes (`key={scheme}` in `src/app/_layout.tsx`). Read `colors.*` while rendering; never store one in a module-level constant (use a getter, as `cardSurface` does).
- `navigationTheme(dark)` gives React Navigation our background, text and separator on Android and web (iOS keeps the stock theme).
- Never pass `Color`/`PlatformColor` values into Reanimated styles (opaque objects). Use static hex there.
- `expo-image` `tintColor` only takes strings: cast or use static hex.

### Brand colors (hook-only: `useBrand()`)

Three brand colours with fixed roles: **Electric Blue = action, Flamingo = brand surface, Plum = deal.** Why and how: [BRAND.md](BRAND.md#colour). Fixed on every platform (they do **not** follow Android dynamic color). Below Android 12 `colors` are brand light/dark pairs. On web they are CSS variables.

| Token | Light | Dark | Use |
|---|---|---|---|
| `accent` | `#004AFD` Electric Blue | `#3A67FF` | Primary CTA fill, links. Only actions |
| `selected` | `#2A0A1E` Ink | `#FAC7E1` Flamingo | A picked chip, the filter disc, checks, saved, the tab bar's selected icon (iOS, web) |
| `onSelected` | `#FAC7E1` | `#2A0A1E` | Text/icons on `selected` (12.3:1) |
| `onAccent` | `#FFFFFF` | `#FFFFFF` | Text/icons on `accent` |
| `accentContainer` | `#FAC7E1` Flamingo | `#3A1430` | Sticker backgrounds, image fallback, brand surfaces |
| `onAccentContainer` | `#2A0A1E` Ink | `#FAC7E1` | Text on `accentContainer` |
| `sheen` | `#FAC7E1` | `#7A3A62` | The light over a loading block (`Sheen`). Never a surface or text |
| `deal` | `#A5467C` Plum | `#A5467C` | The deal: its "4+" mark, a card's hem, the picked tier, the live screen |
| `onDeal` | `#FFFFFF` | `#FFFFFF` | Text on `deal` |
| `dealText` | `#A5467C` Plum | `#E58BBE` light plum | Deal lines as text (feed card), 5:1 / 7:1 on `surface` |

- All text pairs meet WCAG AA (≥ 4.5:1). The dark `accent` is picked so both white text on it (4.6:1) and accent text on black (4.6:1) pass. On dark cards (`surface`), use accent as a fill, not as text (3.7:1).
- `deal` vs. black background is 3.8:1: fine for the burst shape, never for text.
- **Never put `accent` and `deal` on each other** (1.1:1, they flicker).
- **Budget: max 2 brand-filled *controls* per screen** (e.g. one CTA + one active filter pill). Pictures don't count: brand art, the kind pill, the proof sticker and a card's deal hem are content (owner, 2026-11-26: "more of our colours").
- **Category colours** (`categoryColors`, `categoryFamily`, `categoryColor(categories)`): six families, each `soft` (an area, with `categoryColors.on` ink text, ≥ 12:1) and `strong` (a shape or map pin, never text). Families and where they appear: [BRAND.md](BRAND.md#category-colours-owner-2026-11-27). Fixed in light and dark. `Chip` takes `category` and fills with the soft colour when picked.
- **The monthly recap** (owner, 2026-12-02; Mein Place "Heute", once a month, `screens/manage/recap.tsx`): a brand surface inside Mein Place, `brandSurface.recapGradient` (plum `#8E3A6A` into ink, 160°) over `recap` (the gradient's lightest stop, which text is measured on), the same in light and dark. Text is near-white `onRecap` `#FFF0F8` (6.4:1) and `onRecapMuted` (82 %, 4.8:1): flamingo is too weak for small text there. Shapes: flamingo for the bright dots and the Mon–Thu bars, `recapDim` (flamingo 40 %) for the weekend bars, `recapEdge` (flamingo 35 %) for the seal's and the pill's edge and the foot's hairline, `recapFoot` (ink 38 %) for the "0 €" strip. Layout values: `recap` in the theme (`dot`, `dotGap`, `chart` height, `seal`, and the costs page's track `node` and `line`).
- **The founding certificate** ("Was kostet mitda?", `screens/manage/costs.tsx`): ink with `brandSurface.certGlow` (a plum glow in the bottom corner), flamingo and `onInkMuted` text; the big decorative number in `inkFaint` (flamingo 16 %), hidden from screen readers.
- **Map pins** (`mapPin`): the category's `strong` colour. A deal is the deal glyph in the pin on iOS, a larger pin with a thicker ring on Android and web (`dealRadius`, `dealStroke`).
- **Brand art** (`brandArtFor(kind, categories)` in the theme, `src/components/media.tsx`): the picture of an entry without a photo. Two circles and the category mark in the category's colours, the same in light and dark. Events have the soft colour as ground, places are ink with the strong colour as the circle, so the kind still reads from the picture. The kind pill on top: Event = ink, Ort = flamingo. A deal sits under the picture as the card's plum hem (`DealHem`), never on it.
- iOS and web: the tab bar's selected tint is `selected`; toolbar/header icons stay monochrome (Liquid Glass rule).
- Android: native controls use dynamic `primary`. The accent appears only on our own content components and the FAB.

### Pairings: which colour on which

An allow-list (owner, 2026-11-30): a text or icon colour may sit on a surface only when it is listed for it. Contrast alone is not enough: blue on flamingo is wrong whatever it measures. The list is `pairings` in `src/constants/palette.ts`, and this table mirrors it. `npm run design:check` enforces it, and the palette test measures every pair in light and dark (4.5:1).

| Surface | Text and icons allowed on it |
|---|---|
| Page: `background`, `groupedBackground` | `label`, `secondaryLabel`, `tertiaryLabel` (placeholder, disabled), `destructive`, `accent` (links), `dealText`, `selected` |
| Raised: `surface`, `surfaceRaised`, `fill` | The same without `accent`: the dark blue is 3.7:1 on a dark card. Fill a button instead |
| `accentContainer` | `onAccentContainer` |
| `selected` | `onSelected` |
| `accent` (blue fill) | `onAccent` (white) |
| `deal` (plum fill): the deal mark, a card's hem, the picked tier, the live screen | `onDeal` (white) |
| Soft: flamingo, a category's `soft`, the proof sticker | Ink only: `brandSurface.ink`, `categoryColors.on`, `onSoft.*`. Never blue, plum or the canvas labels |
| The sign of the night (`signColors`) | Full ink only |
| Ink: `brandSurface.ink`, the event kind pill, the founding certificate | Flamingo, a category's `soft`, `onInk` / `onInkMuted`; quiet (no contrast floor): `inkFaint`, only for the certificate's decorative big number |
| Recap: `brandSurface.recap`, its foot `recapFoot` | `onRecap` (near-white), `onRecapMuted` (the note). Flamingo and `recapDim` are shapes there (dots, bars), never text |
| Poster (`usePoster().bg`) | `poster.fg`, `poster.muted`, and the canvas labels |
| Paper on a poster (`usePoster().paper`: a sticker, a reason, the Drop's sample) | `poster.onPaper`, `poster.onPaperMuted` |
| A category's `strong` | Nothing: it is a shape or a pin |

- Plain `ThemedText` takes the canvas `label`, which turns light in dark mode. On a fixed soft colour wrap the block in `<OnSoft.Provider value>` (labels turn ink) or give the text a colour from the list.
- A text colour that has a tone is set with `tone`, not through `style`.
- Known pairs under 4.5:1, accepted and listed in `palette.test.ts`: the system red on the light canvas (2.9 to 3.6:1; an error always comes with words), links in dark mode (4.3:1; a lighter blue would fail white on the filled button), quiet white on plum in the site's live-screen mock (4.2:1).
- A new pair is an owner decision: add it to `pairings` and to this table in the same change.

## Typography

One text font for everything functional: the system's (San Francisco) on iOS, **DM Sans on Android and the web**, in the same sizes and weights (owner, 2026-12-28: they are to look as on iOS). **One brand display font** for hero moments only.

### Roles

Sizes are at the default text size. Everything scales with the user's setting (Dynamic Type / Android font scale).

| Role (`variant`) | iOS (HIG style) | Android, web | Use |
|---|---|---|---|
| `poster` | 44/50 (Android, web: 55), **Unbounded ExtraBold**, −0.5 tracking (web: −1) | same | The poster headline on sign-in and setup ("Bist du mitda?"), the number of a hero `Stepper` |
| `display` | 34/41, same font, no tracking (web: −0.5) | 36/44, same font | Screen titles (tab roots, pushed consumer pages), `ask` sheet titles |
| `displaySmall` | 24/28, same font (Android, web: 30), no tracking (web: −0.3) | same | Deal headline, `moment` sheet titles, `editorial` section headers |
| `displayStub` | 17/22, same font | same | The time on feed cards ("ticket stub"), short numbers only |
| `title` | 22/28 Bold (title2) | same | Section titles inside content |
| `headline` | 17/22 Semibold (headline) | same | Card titles, row titles |
| `body` | 17/22 Regular (body) | same | Running text |
| `subhead` | 15/20 Regular (subheadline) | same | Meta (time · venue), descriptions |
| `label` | 15/20 Semibold | same | Buttons, chips, badges |
| `caption` | 12/16 Regular (caption1) | same | Fine print (deal conditions, attribution) |
| `captionStrong` | 12/16 Semibold | same | Pills and stickers on pictures (kind pill, proof sticker), the perk on a rail card's deal hem |

- **Screen titles** (owner, 2026-11-26; same rule as [PLATFORMS.md](PLATFORMS.md#navigation-structure)). No native large titles anywhere. Tab roots: `display` title at the top of the content, scrolling away with it, only controls pinned (`TitledScreen`, owner 2026-11-27), no native bar (Suche's carries only the search field). Pushed consumer pages: native bar with only the back button; `Page` sets `title` (back labels, web tab) with `headerTitle: ''` and shows the name once as a `display` title in the content (`PageTitle`, `accessibilityRole="header"`). Dashboard and admin pages: a tab root like the app's (display title, empty bar), a pushed page the native bar title and no display title (owner, 2026-12-07). Never both a bar title and a display title.
- **Display titles** spread `titleBreak()` (`screen-title.tsx`): break between words first, hyphenate a long compound, never mid-word. On web the page's own content carries the only h1 (`noBarTitle` keeps the stack's bar title empty).
- **Section headers** (`SectionHeader`): two levels only. `editorial` (`displaySmall`) for the sections of a content page, `group` (`headline`) for rows, settings and forms.
- No Ultralight/Thin/Light weights. Minimum size 11pt/sp.
- `fontVariant: ['tabular-nums']` on times, prices, countdowns and codes.
- `selectable` on text users may want to copy (addresses, deal codes).

### Brand display font

- **Unbounded** (OFL, Google Fonts): wide, chunky, bold (owner decision 2026-11-25, see [BRAND.md](BRAND.md#type)). It's very wide, so keep display lines short and check long German titles at large text sizes.
- One weight (ExtraBold 800) from `@expo-google-fonts/unbounded`, loaded with `useFonts` in the root layout (native waits for it; web doesn't block). Family name `Unbounded_800ExtraBold` on all platforms. Set weight via `fontFamily`, never `fontWeight`.
- **DM Sans** (Regular, SemiBold, Bold) comes from `src/constants/fonts.ts`; iOS does not bundle it. It has a file per weight: set a weight with `textFont(400 | 600 | 700)`, never `fontWeight` (a second, faked bold on top). A text nested in a bolder one sets its own weight again. A Compose `Text` gets a role as `style` (`type.label`, menus `type.body`), a native tab bar `tabLabel`, the bars' titles come from `navigationTheme`. Our files are a copy with fixed-width digits, which DM Sans lacks (`scripts/build-fonts.py`), so `tabular-nums` works as on iOS. Material parts that take no font (the date and time dialogs of `DateDialog`, the snackbar, the tip) get it from `TextTheme` (`modules/tip-anchor`), right inside their `Host`. The Android widgets draw their text as pictures (`WidgetText.kt`). Only the system's own surfaces keep its font: notifications, the Heimweg notification included, and the widget picker's previews.
- Only for the display roles (`poster`, `display`, `displaySmall`, `displayStub`). Never body text, buttons or the native bar.
- **The public site** (`/hello`, `/about`, `/for-places`; [SITE.md](../tech/SITE.md)) has its own three sizes, `siteType` in the theme, passed as `style`: `shout` (the one-word answer, "Doch."), `pitch` (a page's or a band's headline) and `lead` (the one paragraph under a headline, with `brandBody`). On the web they grow with the window (CSS `clamp()`); native gets fixed sizes. Its layout values are `site`: `band` (room above and below a band), `measure` (the widest line of running text), `column` / `wide` (the narrowest a step tile / an answer gets before its row wraps), `rail` (room kept for the event rail while it loads). `brandBody` / `brandBodyBold` are DM Sans on the web and nothing on native. Each block of the start page has its own value set: `siteHero`, `siteBoard`, `sitePicks`, `sitePhone` and `siteShell` (with `cost`, the venue page's "Was es kostet": the width from which its comparison is one table, and the partners' pictures). `siteStory` holds the partner pages' own colours (what a brand gives away, the pale drawings) and sizes; `siteSix` the start page's board game with the light down. The poster's colours by the clock are `sitePhase` (the hours) and `sitePoster` (day, dusk and night). On the web, text on a poster takes `onPoster`, which holds CSS variables; native gets the day values.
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
| Gap between sections | `xl` (24) |
| Chip row gap | `sm` (8) |

Prefer `gap` over margins. Pad scroll content with `contentContainerStyle`, not the ScrollView itself. Max content width 720 (web/tablet), centered. Pages get all of this from `pageContent` (`src/components/page.tsx`); don't retype it.

**Touch target and control heights.** `touchTarget` is 44 on iOS and 48 on Android and web. Heights come from `control`, never from arithmetic on `touchTarget` in a component:

| `control.` | Value (iOS / Android, web) | Use |
|---|---|---|
| `sm` | 36 / 40 | Chips and pills, with `control.slop` (4) as `hitSlop` |
| `md` | 44 / 48 | Buttons |
| `lg` | 52 / 56 | Brand-screen buttons and inputs, a hero stepper's buttons |

`titleBar` (`gap` 12): the room between a tab root's title or pinned controls and the first content.

## Shape

| `radius.` | `xs` | `sm` | `md` | `lg` | `xl` | `xxl` | `full` |
|---|---|---|---|---|---|---|---|
| value | 4 | 8 | 12 | 16 | 20 | 28 | 9999 |

Matches the M3 corner scale (extra-small…extra-large, large-increased = 20).

| Element | iOS | Android |
|---|---|---|
| Feed card, a deal's tier rows | `xl` 20 | `xl` 20 |
| Image inside a padded card | concentric: outer − padding (20 − 8 = `md` 12) | same |
| Filter toggle | `full` capsule | `sm` 8 (M3 chip, system-drawn) |
| Button | `full` (system) | `full` (M3 Expressive, system) |
| Sticker and pill on a picture (proof sticker, kind pill) | `full` capsule | same |
| The deal mark "4+" (`DealMark`) | `md` 12 | same |
| Badge (price, age, category) | `sm` 8 | `sm` 8 |
| Floating control | `full` capsule / circle | `lg` 16 (FAB, system) |
| Sheets, dialogs, menus | system | system |

- Every non-capsule radius: `borderCurve: 'continuous'` (iOS squircle; ignored elsewhere).
- Concentric rule: a nested shape's radius = parent radius − inset.

## Elevation

- **iOS:** content is flat. Separate layers by background contrast (`groupedBackground` vs `surface`), not shadows. Depth comes from glass chrome.
- **Android:** tonal elevation: step up `surfaceContainerLowest → Highest`. No shadows on content.
- **Three shadow tokens** (`boxShadow`, never legacy shadow/elevation props): `shadow.floating = '0 4px 16px rgba(0,0,0,0.12)'` for the non-glass floating fallback and the toast, none on Android (tonal elevation instead); `shadow.fab`, the same value on every platform, for a floating action button (`Fab`, map controls, the reroll button), the one shadow Android keeps; and `shadow.sticker = '0 2px 6px rgba(0,0,0,0.18)'` for brand art: the deal sticker on a picture, the surprise deck, the crop ring.

## Icons

- `SymbolView` from `expo-symbols` with a per-platform name: `name={{ ios: 'calendar.badge.plus', android: 'calendar_add_on', web: 'calendar_add_on' }}`. Keep the mapping for each icon in one place (an `icons` map in the theme), not scattered. The web's two icon fonts hold only the icons of that map: after adding one, run `python scripts/icon-font.py` (`icon-font.test.mjs` fails until then).
- Sizes (`iconSize`): `inline` 16 (with caption), `body` 20 (with body), `button` 24 (buttons, toolbar), `hero` 28 (empty states/hero), `art` 44 (the category mark on brand art).
- Weight matches adjacent text. **Icons are filled** (owner, 2026-12-01): the `.fill` SF Symbol where one exists, Material Symbols' filled style on Android and web. The outline is only the "off" half of an on/off pair (save / saved, add to plan / in plan), listed in `outlineIcons`. Tab bars: filled in both states, the tint marks the selected one. The Entdecken tab icon is `explore` (a compass on Android).
- **One meaning per glyph** (owner, 2026-12-07), by its name in `icons`: `directions` opens the maps app, `map` shows our own map; `trash` destroys, `minus` only takes something out of the plan; `store` is an organizer, `group` a head count; `calendar` is a date, with its own glyph for a birthday and for an event. One illustration per meaning too ([BRAND.md](BRAND.md#the-brand-in-the-app-2026-11-26)). Menus and tab bars take their glyphs from `icons` as well, so they are filled and the same on every platform.
- iOS symbol effects carry meaning (see [MOTION.md](MOTION.md#symbol-effects)). Every icon-only control has an `accessibilityLabel`, worded object + verb ([BRAND.md](BRAND.md#accessibility-labels)).

## Imagery

- `expo-image` always. A `placeholder` (blurhash/thumbhash from the backend) plus a `transition={200}` crossfade. No blank boxes.
- Aspect ratios (built 2026-11-26): feed card **2:1**, detail hero **16:9** with rounded corners below the bar, venue avatar 1:1. An entry can switch its picture off (`noImage`): then there is no picture area at all, and the kind pill moves into the text.
- **Photos of any shape** (owner, 2026-11-30): frames keep their aspect, photos never resize them. Every remote photo goes through `Photo` (`src/components/media.tsx`): close to the frame's shape it is cropped to fill; if filling would cut off more than 40 % (`showsWhole`, `src/utils/photo-fit.ts`: portrait flyers, square logos, panoramas) it shows whole over a blurred, zoomed copy of itself (`photoBackdrop`). The shape is learned on first load and remembered per URL. The owner can frame their picture (`crop`: focus point, zoom, fit; editor `photo-crop.tsx` with live feed / page / tile previews): a framed photo is placed so the focus sits as near the middle as the edges allow, never leaving a gap.
- Text over images: bottom gradient scrim (`experimental_backgroundImage: 'linear-gradient(transparent, rgba(0,0,0,0.6))'`), white text. Never bake text into images.
- Missing image → brand fallback (accent-container color + category symbol), never a gray box.
- **A film's poster** (`filmPoster` token, `src/screens/kino`): 2:3, `radius.md`, through `Media` (no poster: the film category's brand art). `row` (56 pt) leading a film row on the Kino page and the place page, `rail` (108 pt) on a poster card of Entdecken's "Im Kino".
- **A curated list's fan** (`GuideFan`, `guideArt` token): its first three pictures as squares lying fanned (`tilt` −8°, 3°, 9°, the middle one lifted and on top), each with a ring in the surface's colour. `lg` (68 pt) on the rail card (`card`: 172 pt wide), `sm` (40 pt) leading a row. Who wrote a list is a round `AuthorAvatar` (`avatar.size`, `xl` 72 pt in the author sheet); the house wears the brand symbol on flamingo (`mark`: its share of the disc). On a list's web page (`/lists/<slug>`) an entry's picture is a square of `siteGuide.art` (72 px) beside its number.

### Widgets

A home-screen widget can't read the theme at runtime, so its values are one plain object, `widgetPaint`: the poster pair (flamingo and ink, swapped in dark) for a card without a photo or brand art, white on an ink scrim for a card with a photo, plum for the deal's hem, the bubble behind a person's picture, the photo credit's chip, and the sizes of `avatar`. An event without a photo brings its brand art colours on the card itself (`brandArtFor`). Colours with alpha are written as hex there. Text uses system text styles only. Detail: [SYSTEM_INTEGRATION.md](SYSTEM_INTEGRATION.md#home-screen-widgets).

## Brand layer: where "playful" lives

Only in content, only these devices:

1. **Display font** on hero titles (above).
2. **Sticker badges.** Qualitative signals from PRODUCT §4 ("Geheimtipp", "Neu", "Heute fast ausgebucht", "Kostenlos"). Rendered as small `captionStrong` pills on images. The one built so far is the proof sticker (`ProofSticker` in `src/components/media.tsx`): flamingo with a 2 px white edge, `radius.full`, `shadow.sticker`, tilted. The deal has no sticker (owner, 2026-12-01): it is the card's plum hem. Interest stickers on the brand screens take their tilt from `stickerTilt`. Max **one sticker per card**, only on imagery.
3. **The deal mark.** The group size as "4+" in the display font (`displayStub`) on plum: a rounded tile (`DealMark`) at the head of each tier row, set straight on the card's plum hem (`DealHem`). On the plum row of the tier that is yours it turns flamingo with ink. Identical on all platforms because it is brand content; it replaced the tilted deal sticker and the ticket with a tear line (owner, 2026-12-01). The time ring (`TimeRing`, `timeRing` token: `max` 248 pt, `stroke` 12) carries the deal's deadlines.
4. **Springy rewards.** Expressive springs + haptic + symbol effect only on the rare moments listed in [MOTION.md](MOTION.md#delight-moments). Text and cards never scale past 100 %; only brand art overshoots (`Pop`, `pop` token).
5. **Voice.** Short, local, witty, du-form (PRODUCT P4). Emoji are allowed inside editorial copy (Drop descriptions), never as UI icons, and max one per text block.
6. **Empty and error states** get personality ("Heute ist Chemnitz im Winterschlaf. Wie wär's mit dem Wochenende?") plus one concrete next action.
