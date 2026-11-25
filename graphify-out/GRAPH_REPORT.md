# Graph Report - chems  (2026-11-26)

## Corpus Check
- 190 files · ~125,232 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: .example 1, (none) 1, .css 1)

## Summary
- 1162 nodes · 3528 edges · 73 communities (57 shown, 16 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 57 edges (avg confidence: 0.88)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `ef9f8ea7`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- theme.ts
- http.ts
- expo
- backend
- Product Brief — "Chems" (working title)
- devDependencies
- dependencies
- package.json
- tsconfig.json
- build6.py
- Motion & Haptics
- Welcome to your Expo app 👋
- AGENTS.md
- Brand — mitda
- scripts
- System Integration
- CLAUDE.md
- expo-router
- ThemedText
- Platforms — iOS, Android, Web
- Auth & Accounts
- ThemedText
- SKILL.md
- convex
- convex/manage.ts
- build4.py
- build.py
- lib/manage.ts
- Foundations — Tokens & Brand Layer
- convex/admin.ts
- convex/series.ts
- convex/team.ts
- card.tsx
- auth.ts
- de.ts
- formatEuro
- vote/index.tsx
- schema.ts
- place.tsx
- Design System — Index & Rules
- Logo — mitda
- Transit — "Wie komm ich heim?"
- Architecture (proposal)
- "Überrasch mich" — Evening Builder (+ Kneipentour preset)
- Weather-aware Suggestions
- Sharing & Voting
- Data Model (proposal)
- form.tsx
- Message
- api.js
- t
- app/_layout.tsx
- ManageSeries
- expo-haptics
- ManageDeal
- series.tsx
- ManageEvent
- { signOut, refreshSession, isAuthenticated }
- convex/requests.ts
- expo-splash-screen@~58.0.14
- Color
- Technical Documentation — Index
- expo-device@~58.0.5
- expo-linking
- expo-symbols
- expo-system-ui@~58.0.7
- i18n-js
- react-dom@19.3.0
- react-native-worklets@0.13.0
- @resvg/resvg-wasm
- satori

## God Nodes (most connected - your core abstractions)
1. `t` - 118 edges
2. `convex` - 59 edges
3. `expo-router` - 56 edges
4. `ThemedText()` - 56 edges
5. `Button()` - 42 edges
6. `react-native` - 41 edges
7. `Message()` - 39 edges
8. `Section()` - 36 edges
9. `ListRow()` - 34 edges
10. `react` - 33 edges

## Surprising Connections (you probably didn't know these)
- `Trust and review` --references--> `isTrusted()`  [INFERRED]
  docs/tech/MANAGE.md → convex/lib/access.ts
- `Component map` --references--> `Button()`  [INFERRED]
  docs/design/PLATFORMS.md → src/components/button.tsx
- `Brand colors (hook-only: `useBrand()`)` --references--> `useBrand()`  [INFERRED]
  docs/design/FOUNDATIONS.md → src/constants/theme.ts
- `Code map` --references--> `requireAdmin()`  [INFERRED]
  docs/tech/MANAGE.md → convex/lib/access.ts
- `Roles` --references--> `requireAdmin()`  [INFERRED]
  docs/tech/MANAGE.md → convex/lib/access.ts

## Import Cycles
- None detected.

## Communities (73 total, 16 thin omitted)

### Community 0 - "theme.ts"
Cohesion: 0.09
Nodes (23): maplibre-gl@^6.19.0, maplibre-gl, EventMap(), camera, EventMapProps, EventMap(), AnimatedPressable, TouchableProps (+15 more)

### Community 1 - "http.ts"
Cohesion: 0.29
Nodes (7): httpAction, cors, http, clientIp(), hit(), ipHash(), step()

### Community 3 - "expo"
Cohesion: 0.06
Nodes (30): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, intentFilters, package, predictiveBackGestureEnabled (+22 more)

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
Cohesion: 0.08
Nodes (24): dependencies, convex@^1.51.0, expo@~58.0.26, expo-localization@~58.0.5, expo-maps@~58.0.11, expo-router@~58.0.32, expo-sharing@~58.0.23, expo-status-bar@~58.0.5 (+16 more)

### Community 8 - "package.json"
Cohesion: 0.10
Nodes (20): expo-clipboard@~58.0.4, expo-constants@~58.0.16, expo-font@~58.0.12, expo-glass-effect@~58.0.5, expo-image@~58.0.18, react-native-reanimated@4.7.1, react-native-safe-area-context@~5.11.1, react-native-screens@~4.30.1 (+12 more)

### Community 9 - "tsconfig.json"
Cohesion: 0.20
Nodes (9): expo/tsconfig.base, compilerOptions, allowImportingTsExtensions, paths, strict, extends, include, @/assets/* (+1 more)

### Community 10 - "build6.py"
Cohesion: 0.06
Nodes (47): add(), ang(), cap(), finger(), hand(), left_n(), lerp(), mark() (+39 more)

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
Cohesion: 0.29
Nodes (7): scripts, android, ios, lint, postinstall, start, web

### Community 16 - "System Integration"
Cohesion: 0.29
Nodes (7): Build mode, MVP: baseline, MVP: home-screen widgets, MVP: Live Activities (iOS) / Live Updates (Android), Permissions etiquette, Post-MVP (documented, not built), System Integration

### Community 17 - "CLAUDE.md"
Cohesion: 0.50
Nodes (3): Design, graphify, Product

### Community 18 - "expo-router"
Cohesion: 0.19
Nodes (14): expo-router, MagicLinkRoute(), FeedRoute(), FeedTabLayout(), MapRoute(), EventMap(), ThemedView(), ThemedViewProps (+6 more)

### Community 19 - "ThemedText"
Cohesion: 0.23
Nodes (24): Where tokens live, EventRoute(), PlaceRoute(), Badge(), Button(), Chip(), Deal, DealBox() (+16 more)

### Community 20 - "Platforms — iOS, Android, Web"
Cohesion: 0.29
Nodes (7): Component map, Liquid Glass rules, Material 3 Expressive rules (Android), Navigation structure (proposal, confirm when building tabs), Platform targets, Platforms — iOS, Android, Web, Web rules

### Community 21 - "Auth & Accounts"
Cohesion: 0.29
Nodes (7): Account deletion, Auth & Accounts, Backend requirement, Deployment env vars (`npx convex env set …`), Flows, Open, Stack

### Community 22 - "ThemedText"
Cohesion: 0.17
Nodes (9): @expo/ui, ChipProps, SegmentedProps, CATEGORIES, Flag, FLAGS, Range, RANGES (+1 more)

### Community 24 - "convex"
Cohesion: 0.11
Nodes (31): crons, deliver, send, get, list, internal, action, env (+23 more)

### Community 25 - "convex/manage.ts"
Cohesion: 0.18
Nodes (33): needsReview(), publishState(), Access, createDeal, createEvent, deal, dealDoc(), dealFields (+25 more)

### Community 26 - "build4.py"
Cohesion: 0.11
Nodes (29): bounds(), curve(), D(), ellipse(), from_d(), grow(), line(), roundoff() (+21 more)

### Community 27 - "build.py"
Cohesion: 0.09
Nodes (17): save(), svg(), word(), wordmark(), ymax(), face(), lockup(), m_path() (+9 more)

### Community 28 - "lib/manage.ts"
Cohesion: 0.16
Nodes (12): cents(), checkDeal(), checkEvent(), DealInput, EventInput, labels(), deal, event (+4 more)

### Community 29 - "Foundations — Tokens & Brand Layer"
Cohesion: 0.20
Nodes (10): Brand display font, Brand layer: where "playful" lives, Elevation, Foundations — Tokens & Brand Layer, Icons, Imagery, Roles, Shape (+2 more)

### Community 30 - "convex/admin.ts"
Cohesion: 0.17
Nodes (21): allPlaces(), approveRequest, auditLog, checkCoords(), EVENT_STATUSES, hide, nameOf(), organizers (+13 more)

### Community 31 - "convex/series.ts"
Cohesion: 0.09
Nodes (45): addDays(), fromDay(), isDate(), isTime(), localDate(), nthWeekday(), occurrences(), Rule (+37 more)

### Community 32 - "convex/team.ts"
Cohesion: 0.16
Nodes (25): audit(), requireRole(), requireUser(), roleCovers(), isLastOwner(), acceptInvite, createInvite, invite (+17 more)

### Community 33 - "card.tsx"
Cohesion: 0.14
Nodes (10): euro(), ready, render, require, time, DM_SANS_600, UNBOUNDED_800, require (+2 more)

### Community 34 - "auth.ts"
Cohesion: 0.09
Nodes (17): allowedRedirectOrigins, auth, completeSignInWithApple, completeSignInWithGoogle, sendEmailMagicLink, SendEmailRef, signInWithEmailMagicLink, startSignInWithApple (+9 more)

### Community 35 - "de.ts"
Cohesion: 0.09
Nodes (17): de, Strings, en, de, en, de, en, de (+9 more)

### Community 36 - "formatEuro"
Cohesion: 0.27
Nodes (7): Form kit (`@/components/form`), Routes (`src/app/manage/**` = thin files, screens live here), Screen pattern, Strings and errors, Venue dashboard screens ("Mein Laden"), formatEuro(), parseEuro()

### Community 37 - "vote/index.tsx"
Cohesion: 0.12
Nodes (23): ShareRoute(), generateMetadata(), VoteRoute(), MaxContentWidth, i18n, Plan, planText(), shareImageAndText() (+15 more)

### Community 38 - "schema.ts"
Cohesion: 0.22
Nodes (7): DataModel, Doc, Id, TableNames, review, role, setting

### Community 39 - "place.tsx"
Cohesion: 0.18
Nodes (16): ManageClaimRoute(), ManagePlaceRoute(), FormScreen(), DetailState(), Segmented(), ManageClaim(), ManageJoin(), Sent() (+8 more)

### Community 40 - "Design System — Index & Rules"
Cohesion: 0.29
Nodes (7): Design System — Index & Rules, Named anti-patterns (reject in review), Owner decisions (2026-11-25), Personality, Review checklist (before calling a screen done), The golden rules, Tools for agents

### Community 42 - "Logo — mitda"
Cohesion: 0.29
Nodes (6): Decided, Logo — mitda, Parked (backup), Rejected, Rules for the hand (owner feedback), The logo (round 7, waiting for the owner's sign-off)

### Community 43 - "Transit — "Wie komm ich heim?""
Cohesion: 0.22
Nodes (9): Algorithm: "last connection home", Caching (essential: keeps load and cost low), Data sources, Failure behaviour, Later, Options, Privacy, Transit — "Wie komm ich heim?" (+1 more)

### Community 44 - "Architecture (proposal)"
Cohesion: 0.25
Nodes (8): Architecture (proposal), Auth model, Background job rules, Compliance checklist (must exist before public launch), Components, Local development, Stack, Place

### Community 45 - ""Überrasch mich" — Evening Builder (+ Kneipentour preset)"
Cohesion: 0.29
Nodes (7): Algorithm, Failure behaviour, Inputs, Kneipentour (not a prominent feature), Output → existing flows, Reuse, "Überrasch mich" — Evening Builder (+ Kneipentour preset)

### Community 46 - "Weather-aware Suggestions"
Cohesion: 0.29
Nodes (7): Classification per time window, Data requirement, Data source, Failure behaviour, Pipeline, Ranking effect, Weather-aware Suggestions

### Community 47 - "Sharing & Voting"
Cohesion: 0.25
Nodes (8): Deep links (mitda.de), Guest voting, Measuring, Option A — vote link, Option B — image & text, Rate limit caveat, Share sheet: two options, clear hierarchy, Sharing & Voting

### Community 48 - "Data Model (proposal)"
Cohesion: 0.50
Nodes (4): Core entities, Data Model (proposal), Deal, Visibility rules

### Community 49 - "form.tsx"
Cohesion: 0.16
Nodes (15): BadgeSpec, dateOpts, localIso(), Mode, pad, timeOpts, two(), Skeleton() (+7 more)

### Community 50 - "Message"
Cohesion: 0.13
Nodes (32): AppAuthBounce(), ManageEventsRoute(), ManageHomeRoute(), ErrorBoundary(), ErrorBoundary(), ListRow(), reviewBadge(), Section() (+24 more)

### Community 51 - "api.js"
Cohesion: 0.22
Nodes (15): api, react, react-native, Finish, oauth(), SignIn(), Start, ThemedTextProps (+7 more)

### Community 52 - "t"
Cohesion: 0.15
Nodes (15): generateMetadata(), InviteRoute(), ManageTeamRoute(), TabsLayout(), MapTabLayout(), t, InvitePage(), WEEKDAYS (+7 more)

### Community 53 - "app/_layout.tsx"
Cohesion: 0.15
Nodes (16): @expo-google-fonts/dm-sans@^0.4.2, @expo-google-fonts/unbounded@^0.4.1, expo-secure-store@~58.0.3, @expo-google-fonts/dm-sans, @expo-google-fonts/unbounded, expo-secure-store, convex, RootLayout() (+8 more)

### Community 54 - "ManageSeries"
Cohesion: 0.21
Nodes (9): ManageSeriesRoute(), ManageSeriesListRoute(), ManageSeriesNewRoute(), dayName(), ManageSeries(), ManageSeriesList(), nthKey(), NTHS (+1 more)

### Community 56 - "ManageDeal"
Cohesion: 0.60
Nodes (3): ManageDealRoute(), ManageDealNewRoute(), ManageDeal()

### Community 57 - "series.tsx"
Cohesion: 0.13
Nodes (45): Caption(), ChoiceChips(), DateTimeField(), Field(), MoneyField(), showLocal(), SwitchRow(), DealData (+37 more)

### Community 58 - "ManageEvent"
Cohesion: 0.60
Nodes (3): ManageEventRoute(), ManageEventNewRoute(), ManageEvent()

### Community 60 - "convex/requests.ts"
Cohesion: 0.24
Nodes (10): app, claimState, contactFields(), mine, pendingOf(), submitClaim, submitJoin, text() (+2 more)

### Community 62 - "Color"
Cohesion: 0.50
Nodes (4): Brand colors (hook-only: `useBrand()`), Color, Semantic colors (static-safe), useColorScheme()

## Knowledge Gaps
- **2 isolated node(s):** `expo/tsconfig.base`, `{ signOut, refreshSession, isAuthenticated }`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 385 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **16 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `convex` connect `convex` to `theme.ts`, `http.ts`, `dependencies`, `package.json`, `expo-router`, `ThemedText`, `ThemedText`, `convex/manage.ts`, `lib/manage.ts`, `convex/admin.ts`, `convex/series.ts`, `convex/team.ts`, `card.tsx`, `auth.ts`, `vote/index.tsx`, `schema.ts`, `place.tsx`, `form.tsx`, `Message`, `api.js`, `app/_layout.tsx`, `series.tsx`, `convex/requests.ts`?**
  _High betweenness centrality (0.189) - this node is a cross-community bridge._
- **What connects `expo/tsconfig.base`, `{ signOut, refreshSession, isAuthenticated }` to the rest of the system?**
  _2 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `theme.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09365079365079365 - nodes in this community are weakly interconnected._
- **Why does `t` connect `t` to `theme.ts`, `vote/index.tsx`, `place.tsx`, `form.tsx`, `expo-router`, `ThemedText`, `Message`, `app/_layout.tsx`, `api.js`, `ThemedText`, `ManageDeal`, `series.tsx`, `ManageEvent`, `ManageSeries`?**
  _High betweenness centrality (0.044) - this node is a cross-community bridge._
- **Should `expo` be split into smaller, more focused modules?**
  _Cohesion score 0.06451612903225806 - nodes in this community are weakly interconnected._
- **Why does `Venue & Admin Dashboard ("Mein Laden")` connect `convex/team.ts` to `PRODUCT.md`?**
  _High betweenness centrality (0.043) - this node is a cross-community bridge._
- **Should `backend` be split into smaller, more focused modules?**
  _Cohesion score 0.08333333333333333 - nodes in this community are weakly interconnected._