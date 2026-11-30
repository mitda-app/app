---
name: design-rules
description: "mitda design system rules. Use before ANY UI, styling, layout, component, animation, haptics, icon, color, typography or OS-integration work in this app (screens, components, widgets, Live Activities, sheets, navigation), and when reviewing UI. Ensures native Liquid Glass (iOS) / Material 3 Expressive (Android) output that looks the same every time."
---

# mitda design rules

1. Read `docs/design/README.md` (decisions, golden rules, review checklist, anti-patterns). It is short; read all of it.
2. Read `docs/design/COMPONENTS.md` (the shared components, the feedback and haptics map, the motion vocabulary). Reused UI is one shared component: compose these, never rebuild a row, card, sheet body, stepper, confirm or error line in a screen.
3. Then read only the topic doc you need:
   - Which component/API per platform, glass rules, M3 rules, web: `docs/design/PLATFORMS.md`
   - Colors, type roles, spacing, radius, icons, imagery, brand layer: `docs/design/FOUNDATIONS.md`
   - Any animation, transition, gesture, haptic: `docs/design/MOTION.md`
   - Share, calendar, maps, notifications, widgets, Live Activities: `docs/design/SYSTEM_INTEGRATION.md`
4. Load the matching Expo skill for API details (`expo:expo-router`, `expo:expo-ui`, `expo:expo-native-ui`, `expo:expo-animation`). Where it conflicts with `docs/design/`, the docs win.
5. Values come only from the theme (`src/constants/theme.ts`). If a token is missing, add it to the theme **and** to FOUNDATIONS.md in the same change. If a shared component is missing or needs a variant, add it to the component **and** to COMPONENTS.md in the same change.
6. Pick components from the generated index at the top of COMPONENTS.md ("Usage cards"): its "Not for" column says what to use instead. A new shared component gets its usage card (`@use`, `@not`) in the same change, then `npm run design:check -- --index`.
7. Colours go by the pairing allow-list (FOUNDATIONS.md "Pairings"): only the listed text and icon colours on each surface.
8. `npm run design:check` runs after each of your edits to a UI file and stops you on a finding. Fix the code. Write `// design-ok: <why>` only where the code is right and the check cannot see it, never to get past a rule. A design that needs a new pair or token: ask the owner.
9. Before calling UI work done, run `npm run design:check` and the review checklist in `docs/design/README.md` and report which items you could not check (e.g. no device available).
10. If a design need isn't covered or a rule blocks it, ask the owner. Don't invent a local exception.
