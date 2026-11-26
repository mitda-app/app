# Design System — Index & Rules

> Source of truth for **how the app looks, moves and integrates with the OS**. Product intent: [../PRODUCT.md](../PRODUCT.md). Tech: [../tech/README.md](../tech/README.md).
> Coding agents: read this file before any UI work, then the topic doc you need. If a screen can't follow a rule, ask the owner. Don't invent a local exception.
> Status: v1, 2026-11-25. Research basis: Apple HIG + "Adopting Liquid Glass" (iOS 26, refined in iOS 27), Material 3 Expressive, and Expo SDK 58 APIs installed in this repo.

| Doc | Covers |
|---|---|
| [BRAND.md](BRAND.md) | Who mitda is: name, personality, voice, colour roles, fonts, the web voting page look |
| [PLATFORMS.md](PLATFORMS.md) | iOS (Liquid Glass) vs Android (Material 3 Expressive) vs web: which component/API to use for each UI need |
| [FOUNDATIONS.md](FOUNDATIONS.md) | Tokens: color, typography, spacing, shape, elevation, icons, imagery, brand layer |
| [MOTION.md](MOTION.md) | Animation decisions, spring/easing tokens per platform, transitions, haptics, reduced motion |
| [SYSTEM_INTEGRATION.md](SYSTEM_INTEGRATION.md) | OS features (share, calendar, maps, notifications, widgets, Live Activities, …), MVP vs later |

## Owner decisions (2026-11-25)

1. **Native chrome, brand in content.** System fonts, controls, bars, sheets and menus stay 100% native: Liquid Glass on iOS, Material 3 on Android. The brand shows up only in the content layer: a small brand palette with fixed roles ([BRAND.md](BRAND.md)), an expressive display font for hero titles, playful shapes/stickers and editorial voice.
2. **Android color: dynamic chrome + fixed brand accent.** Surfaces, bars and controls use the user's wallpaper palette (Material You, Android 12+). Deals, the primary CTA and brand moments keep the fixed brand accent.
3. **MVP system integrations:** baseline (share sheet, calendar, maps, haptics, context menus/previews, notifications, predictive back, themed icon) **+ Live Activities + home-screen widgets.** App Clip / Instant App is post-MVP.
4. **Stack stays Expo / React Native.** It renders real native UI (UIKit/SwiftUI, Compose) instead of imitating it, which is what makes points 1–3 possible.

## Personality

**Bold, but friendly.** Audience: 18–30 (Gen Z), mostly students. Think "a friend who knows every bar in town", not "a city portal". Full brand: [BRAND.md](BRAND.md).

- **Clean** comes from the platform: native chrome, generous whitespace, few brand fills, system type for everything functional.
- **Playful** comes from content: big expressive display titles, tilted sticker badges, full-bleed photos, springy feedback on the *rare* moments (deal redeemed, plan shared), witty German copy (du-form).
- **Modern** comes from following the *current* OS design (Liquid Glass, M3 Expressive) and updating automatically when the OS does, never a frozen imitation.

## The golden rules

Every UI change must satisfy these. They're ordered by how often they get broken.

1. **Use the native thing first.** Before building any control, check [PLATFORMS.md](PLATFORMS.md#component-map). Expo Router (stack, `NativeTabs`, `formSheet`, `Link.Menu`/`Link.Preview`) → `@expo/ui` → React Native core → custom. Custom components are allowed only for **content** (cards, badges, deal tiers), never for chrome (tab bars, headers, back buttons, sheets, switches, menus).
2. **Each platform wears its own uniform.** No FAB, ripple or Material chips on iOS. No glass, iOS back chevrons, large-title text or iOS switches on Android. Web gets the neutral brand baseline (see PLATFORMS.md).
3. **Glass is for the navigation/control layer only.** Never on cards, rows or backgrounds. Custom glass (`GlassView`) only for a few floating controls over content. See [PLATFORMS.md](PLATFORMS.md#liquid-glass-rules).
4. **No hardcoded visual values.** Colors, sizes, spacing, radii, shadows and motion come from the theme (`src/constants/theme.ts`, see [FOUNDATIONS.md](FOUNDATIONS.md#where-tokens-live)). A literal that appears twice is a token.
5. **Semantic colors, brand colours by role.** Text/backgrounds/separators use platform semantic colors (they adapt to dark mode, contrast settings and Material You). Brand colours keep their roles (blue = action, flamingo = brand surface, plum = deal, see [BRAND.md](BRAND.md#colour)), and there are **max 1–2 brand-filled controls per screen** (pictures, brand art and stickers on cards are content and don't count, see [FOUNDATIONS.md](FOUNDATIONS.md)).
6. **Text always scales.** Never `allowFontScaling={false}`, never fixed heights around text. Check at the largest accessibility size.
7. **Motion needs a purpose and the right tier** ([MOTION.md](MOTION.md#1-should-it-animate)). Frequent actions get no or near-invisible motion; delight is reserved for rare moments. Springs come from the tokens, never ad-hoc numbers. Reduce Motion is handled in the same change.
8. **Navigation transitions are native.** Never rebuild push/pop, sheets or tab switches in JS. Tabs never slide.
9. **Haptics: one per user action, same frame as the visual, never the only feedback.**
10. **Touch targets: 44×44pt iOS, 48×48dp Android** (use `hitSlop` if the visual is smaller). Every pressable has a pressed state.
11. **Icons: one component, two families.** `SymbolView` from `expo-symbols` with `name={{ ios: 'sf.name', android: 'material_name', web: 'material_name' }}`. Never emoji as icons, never Ionicons/FontAwesome.
12. **Every data screen has four states:** loading (skeleton matching the layout), error (with retry), empty (with a next step), content. Never flash "empty" during the first load.
13. **Both color schemes, both platforms.** Check dark mode first. It's the evening, going-out use case.

## Review checklist (before calling a screen done)

Take screenshots on **iOS and Android, light and dark**, and run through:

- [ ] Chrome is native: header, tab bar, sheets, menus, controls (rule 1–2)
- [ ] No glass in the content layer; custom glass has a Reduce Transparency fallback (rule 3)
- [ ] No hex/px literals outside the theme; accent used ≤ 2 times (rules 4–5)
- [ ] Largest text size: nothing clipped, primary action reachable (rule 6)
- [ ] Reduce Motion on: no translation/scale/overshoot, state changes still visible (rule 7)
- [ ] Back works everywhere: iOS edge swipe, Android predictive back, web browser back
- [ ] Hierarchy: the one most important thing on screen is obvious within 1 second
- [ ] Long German strings (e.g. "Veranstaltungsort", compound words) and EN both fit
- [ ] Loading / error / empty / content states all designed (rule 12)
- [ ] Screen reader: every icon-only control has a label; order makes sense
- [ ] Feel-check on a real device (release build) for anything that animates or responds to gestures

## Named anti-patterns (reject in review)

| Name | Looks like | Instead |
|---|---|---|
| **The Web Modal** | Centered custom dialog for picking/composing | `formSheet` route, `@expo/ui` BottomSheet, or `Link.Menu` |
| **Everything's a Card** | Each detail row in its own shadowed box | Grouped `@expo/ui` `List`/`ListItem`; cards only for feed items with imagery |
| **Glass Soup** | Glass cards, glass on glass, tinted glass everywhere | Glass only on chrome + max 1–2 floating controls |
| **The Wrong Uniform** | FAB on iOS, iOS chevron on Android | Per-platform map in PLATFORMS.md |
| **Emoji Iconography** | 🔥🎉 as icons | `SymbolView`; emoji only inside editorial copy |
| **Bounce Everything** | Overshoot on menus, lists, tab switches | Standard springs; expressive springs only on rare moments |
| **The Spinner Blink** | Full-screen spinner between states | Layout-shaped skeleton, then content |
| **Accent Confetti** | Brand blue or pink on every label, icon and border | Semantic colors; accent ≤ 2 per screen |
| **Dead Room** | "0 votes", "1 attendee" | Qualitative signals (PRODUCT §4) |

## Tools for agents

- Expo skills (installed plugin): `expo:expo-native-ui`, `expo:expo-ui`, `expo:expo-router`, `expo:expo-animation`, `expo:expo-design-system`. Load the matching one before building. **This folder overrides them where they differ** (e.g. our brand layer, Android dynamic color).
- Project skill `.claude/skills/design-rules/` loads these docs automatically for UI work.
- Sources: [Adopting Liquid Glass](https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass), [HIG Materials](https://developer.apple.com/design/human-interface-guidelines/materials), [HIG Typography](https://developer.apple.com/design/human-interface-guidelines/typography), [HIG Motion](https://developer.apple.com/design/human-interface-guidelines/motion), [HIG Haptics](https://developer.apple.com/design/human-interface-guidelines/playing-haptics), [M3 Expressive](https://m3.material.io/blog/building-with-m3-expressive), [M3 motion tokens](https://github.com/material-components/material-components-android/blob/master/lib/java/com/google/android/material/motion/res/values/tokens.xml), [M3 shape tokens](https://github.com/material-components/material-components-android/blob/master/lib/java/com/google/android/material/shape/res/values/tokens.xml), [Android haptics principles](https://developer.android.com/develop/ui/views/haptics/haptics-principles), [Edge-to-edge](https://developer.android.com/develop/ui/views/layout/edge-to-edge), [Predictive back](https://developer.android.com/guide/navigation/custom-back/predictive-back-gesture).
