---
name: design-rules
description: "mitda design system rules. Use before ANY UI, styling, layout, component, animation, haptics, icon, color, typography or OS-integration work in this app (screens, components, widgets, Live Activities, sheets, navigation), and when reviewing UI. Ensures native Liquid Glass (iOS) / Material 3 Expressive (Android) output that looks the same every time."
---

# mitda design rules

1. Read `docs/design/README.md` (decisions, golden rules, review checklist, anti-patterns). It is short; read all of it.
2. Then read only the topic doc you need:
   - Which component/API per platform, glass rules, M3 rules, web: `docs/design/PLATFORMS.md`
   - Colors, type roles, spacing, radius, icons, imagery, brand layer: `docs/design/FOUNDATIONS.md`
   - Any animation, transition, gesture, haptic: `docs/design/MOTION.md`
   - Share, calendar, maps, notifications, widgets, Live Activities: `docs/design/SYSTEM_INTEGRATION.md`
3. Load the matching Expo skill for API details (`expo:expo-router`, `expo:expo-ui`, `expo:expo-native-ui`, `expo:expo-animation`). Where it conflicts with `docs/design/`, the docs win.
4. Values come only from the theme (`src/constants/theme.ts`). If a token is missing, add it to the theme **and** to FOUNDATIONS.md in the same change.
5. Before calling UI work done, run the review checklist in `docs/design/README.md` and report which items you could not check (e.g. no device available).
6. If a design need isn't covered or a rule blocks it, ask the owner. Don't invent a local exception.
