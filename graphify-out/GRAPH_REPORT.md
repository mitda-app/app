# Graph Report - chems  (2026-11-26)

## Corpus Check
- 307 files · ~211,906 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: .example 1, (none) 1, .css 1)

## Summary
- 1934 nodes · 7240 edges · 94 communities (81 shown, 13 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 77 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `8bd83897`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- lib/surprise.ts
- useBrand
- PRODUCT.md
- expo
- backend
- Product Brief — "Chems" (working title)
- devDependencies
- dependencies
- expo-router
- tsconfig.json
- build5.py
- convex/team.ts
- Welcome to your Expo app 👋
- AGENTS.md
- access.ts
- scripts
- System Integration
- CLAUDE.md
- content/events.tsx
- lists.ts
- Platforms — iOS, Android, Web
- Auth & Accounts
- redemptions.ts
- SKILL.md
- feed.ts
- convex/manage.ts
- build4.py
- convex/series.ts
- t
- screens/manage/admin/organizers.tsx
- adminContent.ts
- form.tsx
- rounds.ts
- card.tsx
- ThemedText
- manage/index.ts
- convex/notify.ts
- convex/drop.ts
- package.json
- build7.py
- Design System — Index & Rules
- convex/stock.ts
- Logo — mitda
- Transit — "Wie komm ich heim?"
- Architecture (proposal)
- "Überrasch mich" — Evening Builder (+ Kneipentour preset)
- Weather-aware Suggestions
- Sharing & Voting
- build6.py
- ThemedText
- convex
- admin/place.tsx
- convex/admin.ts
- Button
- guest.ts
- isTrusted
- pick.tsx
- Page
- screens/manage/admin/queue.tsx
- { signOut, refreshSession, isAuthenticated }
- series.tsx
- users.ts
- Product Marketing Context — mitda
- screens/manage/admin/content.tsx
- screens/manage/admin/log.tsx
- Data Model (proposal)
- server.d.ts
- Section
- expo@~58.0.26
- build.py
- formatEuro
- card.tsx
- build2.py
- build3.py
- plan-tray.ts
- expo-dev-client@~58.0.21
- Age & alcohol
- lib/manage.ts
- surprise/index.tsx
- expo-glass-effect@~58.0.5
- @expo-google-fonts/dm-sans
- Brand — mitda
- screens/manage/admin/organizers.tsx
- expo-sharing
- ManageEvents
- ManageSeries
- ManageDeal
- ManageEvent
- alcohol.ts
- expo-font@~58.0.12
- expo-secure-store
- expo-symbols
- localIso

## God Nodes (most connected - your core abstractions)
1. `t` - 249 edges
2. `ThemedText()` - 152 edges
3. `Button()` - 99 edges
4. `convex` - 94 edges
5. `expo-router` - 93 edges
6. `react` - 78 edges
7. `react-native` - 78 edges
8. `Icon()` - 75 edges
9. `space` - 66 edges
10. `Message()` - 66 edges

## Surprising Connections (you probably didn't know these)
- `Component map` --references--> `Button()`  [INFERRED]
  docs/design/PLATFORMS.md → src/components/button.tsx
- `Brand colors (hook-only: `useBrand()`)` --references--> `useBrand()`  [INFERRED]
  docs/design/FOUNDATIONS.md → src/constants/theme.ts
- `Where tokens live` --references--> `useBrand()`  [INFERRED]
  docs/design/FOUNDATIONS.md → src/constants/theme.ts
- `3. Transitions` --references--> `useStaggeredPins()`  [INFERRED]
  docs/design/MOTION.md → src/utils/map-pins.ts
- `Roles` --references--> `requireRole()`  [INFERRED]
  docs/tech/MANAGE.md → convex/lib/access.ts

## Import Cycles
- None detected.

## Communities (94 total, 13 thin omitted)

### Community 0 - "lib/surprise.ts"
Cohesion: 0.12
Nodes (19): buildEvenings(), Candidate, Evening, Options, Placed, placeStopType(), random(), Relax (+11 more)

### Community 1 - "useBrand"
Cohesion: 0.06
Nodes (50): Brand colors (hook-only: `useBrand()`), Brand display font, Brand layer: where "playful" lives, Color, Elevation, Foundations — Tokens & Brand Layer, Icons, Imagery (+42 more)

### Community 3 - "expo"
Cohesion: 0.05
Nodes (36): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, intentFilters, package, predictiveBackGestureEnabled (+28 more)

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
Cohesion: 0.07
Nodes (29): dependencies, convex@^1.51.0, @convex-dev/auth@^2.1.0, expo-clipboard@~58.0.4, expo-device@~58.0.5, expo-haptics@~58.0.8, expo-image@~58.0.18, expo-maps@~58.0.11 (+21 more)

### Community 8 - "expo-router"
Cohesion: 0.19
Nodes (17): expo-router, AppAuthReturn(), MagicLinkRoute(), ErrorBoundary(), ErrorBoundary(), ErrorBoundary(), ErrorBoundary(), ErrorBoundary() (+9 more)

### Community 9 - "tsconfig.json"
Cohesion: 0.20
Nodes (9): expo/tsconfig.base, compilerOptions, allowImportingTsExtensions, paths, strict, extends, include, @/assets/* (+1 more)

### Community 10 - "build5.py"
Cohesion: 0.12
Nodes (21): add(), ang(), cap(), finger(), hand(), left_n(), lerp(), mark() (+13 more)

### Community 11 - "convex/team.ts"
Cohesion: 0.11
Nodes (25): DataModel, Doc, Id, TableNames, countApproval(), requireRole(), roleCovers(), isLastOwner() (+17 more)

### Community 12 - "Welcome to your Expo app 👋"
Cohesion: 0.29
Nodes (6): Get a fresh project, Get started, Join the community, Learn more, Other setup steps, Welcome to your Expo app 👋

### Community 13 - "AGENTS.md"
Cohesion: 0.33
Nodes (5): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules

### Community 14 - "access.ts"
Cohesion: 0.14
Nodes (14): claimable(), HOUSE_NAME, isClaimable(), RANK, Role, TRUST_AFTER, D, claimState (+6 more)

### Community 15 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, android, ios, lint, postinstall, start, web

### Community 16 - "System Integration"
Cohesion: 0.21
Nodes (7): Build mode, MVP: baseline, MVP: home-screen widgets, MVP: Live Activities (iOS) / Live Updates (Android), Permissions etiquette, Post-MVP (documented, not built), System Integration

### Community 17 - "CLAUDE.md"
Cohesion: 0.40
Nodes (4): Design, graphify, Ownership, Product

### Community 18 - "content/events.tsx"
Cohesion: 0.10
Nodes (35): ManageRedemptionsRoute(), Skeleton(), i18n, dateFmt, Filter, longDayFmt, ProgramSkeleton(), Row (+27 more)

### Community 19 - "lists.ts"
Cohesion: 0.15
Nodes (25): newShareToken(), checkListTitle(), checkRound(), DEFAULT_LIST, hasItem(), Item, LIST_MAX_ITEMS, LISTS_MAX (+17 more)

### Community 20 - "Platforms — iOS, Android, Web"
Cohesion: 0.29
Nodes (7): Component map, Liquid Glass rules, Material 3 Expressive rules (Android), Navigation structure (proposal, confirm when building tabs), Platform targets, Platforms — iOS, Android, Web, Web rules

### Community 21 - "Auth & Accounts"
Cohesion: 0.20
Nodes (10): Account deletion, Auth & Accounts, Backend requirement, Buttons per platform, Deployment env vars (`npx convex env set …`), Flows, Nudge, Open (+2 more)

### Community 22 - "redemptions.ts"
Cohesion: 0.16
Nodes (23): ageAt(), checkId(), DealRules, MAX_GROUP, pickTier(), RedeemError, redeemPerk(), SHOW_MS (+15 more)

### Community 24 - "feed.ts"
Cohesion: 0.09
Nodes (51): get, eventRow(), list, myFollows(), placeRow(), places, internalQuery, query (+43 more)

### Community 25 - "convex/manage.ts"
Cohesion: 0.14
Nodes (41): announce(), needsReview(), publishState(), Access, clearNote(), createDeal, createEvent, deal (+33 more)

### Community 26 - "build4.py"
Cohesion: 0.11
Nodes (30): bounds(), curve(), D(), ellipse(), from_d(), grow(), line(), roundoff() (+22 more)

### Community 27 - "convex/series.ts"
Cohesion: 0.14
Nodes (33): addDays(), fromDay(), isDate(), isTime(), nthWeekday(), occurrences(), Rule, startMs() (+25 more)

### Community 28 - "t"
Cohesion: 0.08
Nodes (29): generateMetadata(), InviteRoute(), ManageHomeRoute(), AccountTabLayout(), sheet, FeedTabLayout(), TabsLayout(), MapTabLayout() (+21 more)

### Community 29 - "screens/manage/admin/organizers.tsx"
Cohesion: 0.18
Nodes (25): AdminDropRoute(), PlacePreview(), Message(), confirm(), AdminDrop(), buttons, Drop, DropPane() (+17 more)

### Community 30 - "adminContent.ts"
Cohesion: 0.14
Nodes (33): allPlaces(), setOrganizerStatus, adoptCurated, cached(), cityArgs, cityOf(), createOrganizer, deals (+25 more)

### Community 31 - "form.tsx"
Cohesion: 0.08
Nodes (57): expo-image, react, react-native, react-native-safe-area-context, ChipProps, dateOpts, Mode, pad (+49 more)

### Community 32 - "rounds.ts"
Cohesion: 0.20
Nodes (25): crewOf(), list, notifyPlan, remove, signals, votesOf(), requireUser(), pushTo() (+17 more)

### Community 33 - "card.tsx"
Cohesion: 0.10
Nodes (11): @resvg/resvg-wasm@^2.6.2, @resvg/resvg-wasm, canvas(), inner(), require, require, MAP, out (+3 more)

### Community 34 - "ThemedText"
Cohesion: 0.09
Nodes (47): api, expo-notifications, FeedRoute(), MapRoute(), categoryIcons, ScreenTitle(), useTitleInset(), SignIn() (+39 more)

### Community 35 - "manage/index.ts"
Cohesion: 0.09
Nodes (17): de, Strings, en, de, en, de, en, de (+9 more)

### Community 36 - "convex/notify.ts"
Cohesion: 0.10
Nodes (23): Copy, COPY, copyOf(), deliver, Lang, Notice, NotifyKind, pushToUsers (+15 more)

### Community 37 - "convex/drop.ts"
Cohesion: 0.14
Nodes (24): adminGet, adminList, candidates, cityBySlug(), current, itemValidator, nextSlot, publish() (+16 more)

### Community 38 - "package.json"
Cohesion: 0.08
Nodes (24): expo-constants@~58.0.16, @expo-google-fonts/unbounded@^0.4.1, expo-linking@~58.0.17, expo-localization@~58.0.5, expo-status-bar@~58.0.5, expo-system-ui@~58.0.7, @maplibre/maplibre-react-native@^11.5.1, react-dom@19.3.0 (+16 more)

### Community 39 - "build7.py"
Cohesion: 0.16
Nodes (12): measure(), board(), fills(), glyph(), hand(), icon(), in_tile(), in_word() (+4 more)

### Community 40 - "Design System — Index & Rules"
Cohesion: 0.29
Nodes (7): Design System — Index & Rules, Named anti-patterns (reject in review), Owner decisions (2026-11-25), Personality, Review checklist (before calling a screen done), The golden rules, Tools for agents

### Community 41 - "convex/stock.ts"
Cohesion: 0.16
Nodes (18): fromCommons(), Meta, Page, pickStock(), plain(), searchUrl(), Stock, termFor() (+10 more)

### Community 42 - "Logo — mitda"
Cohesion: 0.18
Nodes (10): Anatomy, Decided, Editing the logo, Files, Logo — mitda, Parked (backup), Rejected, Rules for the hand (owner feedback) (+2 more)

### Community 43 - "Transit — "Wie komm ich heim?""
Cohesion: 0.17
Nodes (12): Algorithm: "last connection home", Caching, Data, Engine: self-hosted MOTIS, Failure behaviour, First release, Keeping answers correct (freshness), Later (+4 more)

### Community 44 - "Architecture (proposal)"
Cohesion: 0.25
Nodes (8): Architecture (proposal), Auth model, Background job rules, Compliance checklist (must exist before public launch), Components, Local development, Stack, Organizer

### Community 45 - ""Überrasch mich" — Evening Builder (+ Kneipentour preset)"
Cohesion: 0.25
Nodes (8): Algorithm, Failure behaviour, Implementation (v1, 2026-11-26), Inputs, Kneipentour (not a prominent feature), Output → existing flows, Reuse, "Überrasch mich" — Evening Builder (+ Kneipentour preset)

### Community 46 - "Weather-aware Suggestions"
Cohesion: 0.25
Nodes (8): Classification per time window, Data requirement, Data source, Failure behaviour, Implementation (v1, 2026-11-26), Pipeline, Ranking effect, Weather-aware Suggestions

### Community 47 - "Sharing & Voting"
Cohesion: 0.25
Nodes (8): Deep links (mitda.de), Guest voting, Measuring, Option A — vote link, Option B — image & text, Rate limit caveat, Share sheet: two options, clear hierarchy, Sharing & Voting

### Community 48 - "build6.py"
Cohesion: 0.18
Nodes (13): board(), both(), clearance(), seg(), flat(), icon(), in_tile(), in_word() (+5 more)

### Community 49 - "ThemedText"
Cohesion: 0.09
Nodes (62): dealFor(), fitsAge(), Where tokens live, Code, Stock photos, EventRoute(), PlaceRoute(), ShareRoute() (+54 more)

### Community 50 - "convex"
Cohesion: 0.08
Nodes (27): allowedRedirectOrigins, auth, completeSignInWithApple, completeSignInWithGoogle, sendEmailMagicLink, SendEmailRef, signInWithEmailMagicLink, startSignInWithApple (+19 more)

### Community 51 - "admin/place.tsx"
Cohesion: 0.19
Nodes (15): LatLng, Segmented(), Create(), Submit(), CATEGORIES, Create(), Edit(), options() (+7 more)

### Community 52 - "convex/admin.ts"
Cohesion: 0.15
Nodes (21): approveAllFrom, approveRequest, auditLog, decide(), EVENT_STATUSES, hide, nameOf(), pinOf() (+13 more)

### Community 53 - "Button"
Cohesion: 0.12
Nodes (33): Full-screen brand moments (2026-11-26), react-native-reanimated, RedeemRoute(), WelcomeRoute(), BrandMark(), marks, Button(), Poster() (+25 more)

### Community 54 - "guest.ts"
Cohesion: 0.08
Nodes (33): convex, RootLayout(), unstable_settings, NudgeRoute(), ClaimGuestVotes(), SetupGate(), SIGN_IN, ResumeInvite() (+25 more)

### Community 55 - "isTrusted"
Cohesion: 0.11
Nodes (19): organizers, isTrusted(), myOrganizers, Admin screens, Assumptions to validate, Data, Flows, House organizer (+11 more)

### Community 56 - "pick.tsx"
Cohesion: 0.22
Nodes (12): Deal, ask(), HoldToConfirm(), useScreenReader(), currentOffer(), Offer, redeemCode(), redeemError() (+4 more)

### Community 57 - "Page"
Cohesion: 0.18
Nodes (13): ManageActivityRoute(), ManageSeriesListRoute(), ManageTeamRoute(), ManageActivity(), ManageSeriesList(), ManageIndex(), ManageError(), ManageLayout() (+5 more)

### Community 58 - "screens/manage/admin/queue.tsx"
Cohesion: 0.24
Nodes (15): ReasonSheet(), useWide(), PinField(), AdminQueue(), ages(), category(), Decide(), dots() (+7 more)

### Community 60 - "series.tsx"
Cohesion: 0.10
Nodes (59): Caption(), ChoiceChips(), DateTimeField(), MoneyField(), showLocal(), SwitchRow(), useLeaveGuard(), DealPreview() (+51 more)

### Community 61 - "users.ts"
Cohesion: 0.13
Nodes (17): app, followedPlaces(), followRow(), mine, removeUserFollows(), state, toggle, mutation (+9 more)

### Community 62 - "Product Marketing Context — mitda"
Cohesion: 0.12
Nodes (17): Age & alcohol in marketing, Brand Voice, Changelog, Competitive Landscape, Customer Language, Differentiation, Goals, Learnings (+9 more)

### Community 63 - "screens/manage/admin/content.tsx"
Cohesion: 0.12
Nodes (22): @expo/ui, AdminContentRoute(), AdminPlaceRoute(), Chip(), BadgeSpec, ReasonForm(), ReasonProps, useRun() (+14 more)

### Community 64 - "screens/manage/admin/log.tsx"
Cohesion: 0.20
Nodes (12): AdminLogRoute(), MenuPill(), when(), actionName(), AdminLog(), LogRow, logRows(), targetPath() (+4 more)

### Community 65 - "Data Model (proposal)"
Cohesion: 0.40
Nodes (5): Core entities, Data Model (proposal), Deal, Images, Visibility rules

### Community 66 - "server.d.ts"
Cohesion: 0.25
Nodes (6): ActionCtx, DatabaseReader, DatabaseWriter, Env, MutationCtx, QueryCtx

### Community 67 - "Section"
Cohesion: 0.13
Nodes (29): ManageClaimRoute(), ManagePlaceRoute(), Field(), FormScreen(), ListRow(), Section(), DetailState(), ManageClaim() (+21 more)

### Community 69 - "build.py"
Cohesion: 0.25
Nodes (5): save(), svg(), word(), wordmark(), ymax()

### Community 70 - "formatEuro"
Cohesion: 0.21
Nodes (9): Form kit (`@/components/form`), Page kit (`./page`), Routes (`src/app/manage/**` = thin files, screens live here), Screen pattern, Strings and errors, Toast (`./toast`), Venue dashboard screens ("Mein Laden"), formatEuro() (+1 more)

### Community 71 - "card.tsx"
Cohesion: 0.24
Nodes (9): euro(), ready, render, require, time, DM_SANS_600, UNBOUNDED_800, satori@^0.63.2 (+1 more)

### Community 72 - "build2.py"
Cohesion: 0.29
Nodes (7): face(), lockup(), m_path(), save(), stickers(), svg(), wordmark_units()

### Community 73 - "build3.py"
Cohesion: 0.29
Nodes (5): card(), save(), svg(), symbol(), word()

### Community 74 - "plan-tray.ts"
Cohesion: 0.27
Nodes (7): clearPlan(), listeners, PLAN_MAX, PLAN_MIN, toggle(), togglePlan(), tray

### Community 76 - "Age & alcohol"
Cohesion: 0.50
Nodes (4): Age & alcohol, Data, Open, Rules

### Community 77 - "lib/manage.ts"
Cohesion: 0.22
Nodes (16): updatePlace, createPlace, cleanImageUrl(), cents(), checkCoords(), checkDeal(), checkEvent(), checkPriceLevel() (+8 more)

### Community 78 - "surprise/index.tsx"
Cohesion: 0.23
Nodes (13): shuffle, CardBack(), Dealt(), Deck(), DECK_BLOCK, Phase, BUDGETS, GROUP (+5 more)

### Community 81 - "Brand — mitda"
Cohesion: 0.25
Nodes (8): Brand — mitda, Colour, Name & line, Open, Personality, Reference look: web voting page, The brand in the app (2026-11-26), Type

### Community 82 - "screens/manage/admin/organizers.tsx"
Cohesion: 0.23
Nodes (9): AdminOrganizerRoute(), AdminOrganizers(), buttons, Detail(), padded, Trust, TRUST, DetailTitle() (+1 more)

### Community 84 - "ManageEvents"
Cohesion: 0.31
Nodes (8): ManageEventsRoute(), ManageEvents(), matches(), addDays(), cityDate(), TierProblem, tierProblems(), weekStartOf()

### Community 85 - "ManageSeries"
Cohesion: 0.28
Nodes (7): ManageSeriesRoute(), ManageSeriesNewRoute(), dayName(), ManageSeries(), nthKey(), NTHS, ruleText()

### Community 87 - "ManageDeal"
Cohesion: 0.60
Nodes (3): ManageDealRoute(), ManageDealNewRoute(), ManageDeal()

### Community 88 - "ManageEvent"
Cohesion: 0.60
Nodes (3): ManageEventRoute(), ManageEventNewRoute(), ManageEvent()

### Community 89 - "alcohol.ts"
Cohesion: 0.50
Nodes (3): BEER_WINE, guessAgeMin(), SPIRITS

## Knowledge Gaps
- **2 isolated node(s):** `{ signOut, refreshSession, isAuthenticated }`, `expo/tsconfig.base`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 569 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **13 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `convex` connect `convex` to `useBrand`, `dependencies`, `expo-router`, `convex/team.ts`, `access.ts`, `content/events.tsx`, `lists.ts`, `redemptions.ts`, `feed.ts`, `convex/manage.ts`, `convex/series.ts`, `screens/manage/admin/organizers.tsx`, `adminContent.ts`, `form.tsx`, `rounds.ts`, `ThemedText`, `convex/notify.ts`, `convex/drop.ts`, `package.json`, `convex/stock.ts`, `ThemedText`, `admin/place.tsx`, `convex/admin.ts`, `Button`, `guest.ts`, `pick.tsx`, `Page`, `screens/manage/admin/queue.tsx`, `series.tsx`, `users.ts`, `screens/manage/admin/content.tsx`, `screens/manage/admin/log.tsx`, `server.d.ts`, `Section`, `card.tsx`, `lib/manage.ts`, `surprise/index.tsx`, `screens/manage/admin/organizers.tsx`?**
  _High betweenness centrality (0.230) - this node is a cross-community bridge._
- **What connects `{ signOut, refreshSession, isAuthenticated }`, `expo/tsconfig.base` to the rest of the system?**
  _2 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `lib/surprise.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.12121212121212122 - nodes in this community are weakly interconnected._
- **Why does `Brand — mitda` connect `Brand — mitda` to `System Integration`, `Button`?**
  _High betweenness centrality (0.163) - this node is a cross-community bridge._
- **Should `useBrand` be split into smaller, more focused modules?**
  _Cohesion score 0.05888376856118792 - nodes in this community are weakly interconnected._
- **Why does `Full-screen brand moments (2026-11-26)` connect `Button` to `Brand — mitda`?**
  _High betweenness centrality (0.160) - this node is a cross-community bridge._
- **Should `expo` be split into smaller, more focused modules?**
  _Cohesion score 0.05405405405405406 - nodes in this community are weakly interconnected._