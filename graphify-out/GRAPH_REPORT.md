# Graph Report - chems  (2026-11-25)

## Corpus Check
- 71 files · ~25,928 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: .example 1, (none) 1, .css 1)

## Summary
- 468 nodes · 916 edges · 35 communities (20 shown, 15 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 6 edges (avg confidence: 0.95)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `e9addd54`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- feed/index.tsx
- convex
- PRODUCT.md
- expo
- backend
- Product Brief — "Chems" (working title)
- devDependencies
- dependencies
- package.json
- tsconfig.json
- Transit — "Wie komm ich heim?"
- Motion & Haptics
- Welcome to your Expo app 👋
- AGENTS.md
- Brand — mitda
- scripts
- System Integration
- CLAUDE.md
- @expo-google-fonts/unbounded
- expo-font@~58.0.12
- Platforms — iOS, Android, Web
- expo-linking@~58.0.17
- expo-localization
- SKILL.md
- expo-status-bar@~58.0.5
- expo-symbols@~58.0.5
- expo-constants@~58.0.16
- share.ts
- expo-web-browser
- expo-haptics
- expo-splash-screen@~58.0.14
- react-dom@19.3.0
- react-native-reanimated
- react-native-web@~0.21.4
- react-native-worklets@0.13.0

## God Nodes (most connected - your core abstractions)
1. `react-native` - 20 edges
2. `ThemedText()` - 20 edges
3. `t` - 18 edges
4. `convex` - 17 edges
5. `EventDetail()` - 17 edges
6. `PlaceDetail()` - 17 edges
7. `Product Brief — mitda` - 16 edges
8. `Touchable()` - 14 edges
9. `colors` - 14 edges
10. `expo` - 13 edges

## Surprising Connections (you probably didn't know these)
- `Component map` --references--> `Button()`  [INFERRED]
  docs/design/PLATFORMS.md → src/components/button.tsx
- `Brand colors (hook-only: `useBrand()`)` --references--> `useBrand()`  [INFERRED]
  docs/design/FOUNDATIONS.md → src/constants/theme.ts
- `Where tokens live` --references--> `useBrand()`  [INFERRED]
  docs/design/FOUNDATIONS.md → src/constants/theme.ts
- `Semantic colors (static-safe)` --references--> `useColorScheme()`  [INFERRED]
  docs/design/FOUNDATIONS.md → src/hooks/use-color-scheme.web.ts
- `Where tokens live` --references--> `shareLink()`  [INFERRED]
  docs/design/FOUNDATIONS.md → src/utils/share.ts

## Import Cycles
- None detected.

## Communities (35 total, 15 thin omitted)

### Community 0 - "feed/index.tsx"
Cohesion: 0.07
Nodes (74): api, components, internal, expo-router, react, react-native, EventRoute(), ErrorBoundary() (+66 more)

### Community 1 - "convex"
Cohesion: 0.07
Nodes (37): get, list, DataModel, Doc, Id, TableNames, action, ActionCtx (+29 more)

### Community 2 - "PRODUCT.md"
Cohesion: 0.05
Nodes (40): Design System — Index & Rules, Named anti-patterns (reject in review), Owner decisions (2026-11-25), Personality, Review checklist (before calling a screen done), The golden rules, Tools for agents, Architecture (proposal) (+32 more)

### Community 3 - "expo"
Cohesion: 0.07
Nodes (26): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, predictiveBackGestureEnabled, reactCompiler, typedRoutes (+18 more)

### Community 4 - "backend"
Cohesion: 0.08
Nodes (23): condition, environment, healthcheck, image, ports, stop_grace_period, stop_signal, volumes (+15 more)

### Community 5 - "Product Brief — "Chems" (working title)"
Cohesion: 0.09
Nodes (22): 10. Weak spots & risks, 11. Metrics & gates (no monetisation before gates), 12. Monetisation (after gates), 13. Growth, 14. Open decisions (owner), 15. Research notes (2026-11-25), 1. One-liner, 2. Competitive landscape (+14 more)

### Community 6 - "devDependencies"
Cohesion: 0.15
Nodes (13): { defineConfig }, expoConfig, devDependencies, eslint@^9.0.0, eslint-config-expo@~58.0.4, @types/node@^26.6.10, @types/react@~19.3.0, typescript@~6.0.3 (+5 more)

### Community 7 - "dependencies"
Cohesion: 0.12
Nodes (17): dependencies, convex@^1.51.0, expo@~58.0.26, expo-clipboard@~58.0.4, expo-device@~58.0.5, expo-router@~58.0.32, expo-system-ui@~58.0.7, i18n-js@^4.5.4 (+9 more)

### Community 8 - "package.json"
Cohesion: 0.15
Nodes (12): expo-glass-effect@~58.0.5, expo-image@~58.0.18, react-native-safe-area-context@~5.11.1, react-native-screens@~4.30.1, main, name, private, version (+4 more)

### Community 9 - "tsconfig.json"
Cohesion: 0.20
Nodes (9): expo/tsconfig.base, compilerOptions, allowImportingTsExtensions, paths, strict, extends, include, @/assets/* (+1 more)

### Community 10 - "Transit — "Wie komm ich heim?""
Cohesion: 0.22
Nodes (9): Algorithm: "last connection home", Caching (essential: keeps load and cost low), Data sources, Failure behaviour, Later, Options, Privacy, Transit — "Wie komm ich heim?" (+1 more)

### Community 11 - "Motion & Haptics"
Cohesion: 0.17
Nodes (12): 1. Should it animate?, 2. Tokens, 3. Transitions, 4. Press & gesture feedback, 5. Haptics, 6. Reduced motion & accessibility, 7. Performance rules, Delight moments (+4 more)

### Community 12 - "Welcome to your Expo app 👋"
Cohesion: 0.29
Nodes (6): Get a fresh project, Get started, Join the community, Learn more, Other setup steps, Welcome to your Expo app 👋

### Community 13 - "AGENTS.md"
Cohesion: 0.33
Nodes (5): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules

### Community 14 - "Brand — mitda"
Cohesion: 0.29
Nodes (7): Brand — mitda, Colour, Name & line, Open, Personality, Reference look: web voting page, Type

### Community 15 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, android, ios, lint, start, web

### Community 16 - "System Integration"
Cohesion: 0.29
Nodes (7): Build mode, MVP: baseline, MVP: home-screen widgets, MVP: Live Activities (iOS) / Live Updates (Android), Permissions etiquette, Post-MVP (documented, not built), System Integration

### Community 17 - "CLAUDE.md"
Cohesion: 0.50
Nodes (3): Design, graphify, Product

### Community 20 - "Platforms — iOS, Android, Web"
Cohesion: 0.29
Nodes (7): Component map, Liquid Glass rules, Material 3 Expressive rules (Android), Navigation structure (proposal, confirm when building tabs), Platform targets, Platforms — iOS, Android, Web, Web rules

### Community 29 - "share.ts"
Cohesion: 0.08
Nodes (24): Brand colors (hook-only: `useBrand()`), Brand display font, Brand layer: where "playful" lives, Color, Elevation, Foundations — Tokens & Brand Layer, Icons, Imagery (+16 more)

## Knowledge Gaps
- **1 isolated node(s):** `expo/tsconfig.base`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 223 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **15 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Foundations — Tokens & Brand Layer` connect `share.ts` to `PRODUCT.md`?**
  _High betweenness centrality (0.262) - this node is a cross-community bridge._
- **What connects `expo/tsconfig.base` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `feed/index.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.07252747252747253 - nodes in this community are weakly interconnected._
- **Why does `Where tokens live` connect `share.ts` to `feed/index.tsx`?**
  _High betweenness centrality (0.247) - this node is a cross-community bridge._
- **Should `convex` be split into smaller, more focused modules?**
  _Cohesion score 0.06936026936026936 - nodes in this community are weakly interconnected._
- **Why does `convex` connect `convex` to `feed/index.tsx`, `package.json`, `dependencies`?**
  _High betweenness centrality (0.197) - this node is a cross-community bridge._
- **Should `PRODUCT.md` be split into smaller, more focused modules?**
  _Cohesion score 0.05241090146750524 - nodes in this community are weakly interconnected._