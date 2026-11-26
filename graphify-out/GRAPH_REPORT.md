# Graph Report - chems  (2026-11-26)

## Corpus Check
- 383 files · ~261,461 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 4 file(s) not represented in the graph (top: (none) 2, .example 1, .css 1)

## Summary
- 2409 nodes · 9415 edges · 110 communities (101 shown, 9 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 152 edges (avg confidence: 0.92)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `14a02838`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- lib/surprise.ts
- react
- PRODUCT.md
- expo
- backend
- Product Brief — "Chems" (working title)
- devDependencies
- dependencies
- theme.ts
- tsconfig.json
- build5.py
- v/[token].tsx
- Welcome to your Expo app 👋
- AGENTS.md
- api.js
- scripts
- System Integration
- CLAUDE.md
- surprise/index.tsx
- plan-bar.tsx
- Platforms — iOS, Android, Web
- Auth & Accounts
- convex/rounds.ts
- SKILL.md
- feed.ts
- convex/manage.ts
- build4.py
- redemptions.ts
- Section
- t
- adminContent.ts
- react
- mirror.ts
- ref_node_assert
- filters.ts
- manage/index.ts
- Button
- plans/index.tsx
- expo-router
- build7.py
- package.json
- screens/manage/admin/content.tsx
- Logo — mitda
- Transit — "Wie komm ich heim?"
- Architecture (proposal)
- "Überrasch mich" — Evening Builder (+ Kneipentour preset)
- Weather-aware Suggestions
- Sharing & Voting
- build6.py
- ThemedText
- event-card.tsx
- with
- haptics.ts
- list/index.tsx
- lib/hype.ts
- convex/series.ts
- Social
- Ranking: what gets to whom
- Venue & Admin Dashboard ("Mein Laden")
- { signOut, refreshSession, isAuthenticated }
- series.tsx
- wallClock
- Product Marketing Context — mitda
- brand-assets.mjs
- convex/card.tsx
- content/events.tsx
- server.d.ts
- Section
- access.ts
- lib/transit.ts
- ThemedText
- Design System — Index & Rules
- build2.py
- build3.py
- feed/index.tsx
- admin/place.tsx
- Age & alcohol
- cut_saxony.py
- dataModel.d.ts
- Testing on real devices (no developer accounts)
- nudge/index.tsx
- Brand — mitda
- Hype: social proof without numbers
- de.ts
- Message
- timetable
- mine.tsx
- lib/stock.ts
- alcohol.ts
- HoldToConfirm
- pull.test.ts
- termFor
- Legal texts
- filter-sheet.tsx
- Foundations — Tokens & Brand Layer
- deal-box.tsx
- Button
- legal.tsx
- Sheet
- use-feed.ts
- Components — one of each
- Platforms — iOS, Android, Web
- Venue dashboard screens ("Mein Laden")
- run.sh
- expo-font@~58.0.12
- @expo-google-fonts/dm-sans
- expo-secure-store
- expo-splash-screen@~58.0.14
- react-native-gesture-handler@~3.3.0
- react-native-screens@~4.30.1

## God Nodes (most connected - your core abstractions)
1. `t` - 315 edges
2. `ThemedText()` - 153 edges
3. `Button()` - 123 edges
4. `convex` - 109 edges
5. `expo-router` - 108 edges
6. `Section()` - 97 edges
7. `react` - 96 edges
8. `react-native` - 94 edges
9. `ListRow()` - 75 edges
10. `Message()` - 74 edges

## Surprising Connections (you probably didn't know these)
- `Crew` --references--> `crewOf()`  [INFERRED]
  docs/tech/SOCIAL.md → convex/crew.ts
- `Code` --references--> `pushTo()`  [INFERRED]
  docs/tech/SOCIAL.md → convex/lib/notify.ts
- `Data` --references--> `removeUser()`  [INFERRED]
  docs/tech/SOCIAL.md → convex/users.ts
- `Visibility rules` --references--> `proofOf()`  [INFERRED]
  docs/tech/DATA_MODEL.md → convex/lib/hype.ts
- `Where it shows` --references--> `proofOf()`  [INFERRED]
  docs/tech/HYPE.md → convex/lib/hype.ts

## Import Cycles
- None detected.

## Communities (110 total, 9 thin omitted)

### Community 0 - "lib/surprise.ts"
Cohesion: 0.11
Nodes (20): buildEvenings(), Candidate, Evening, Options, Placed, placeStopType(), random(), Relax (+12 more)

### Community 1 - "react"
Cohesion: 0.15
Nodes (24): expo-maps, maplibre-gl, react, EventMap(), camera, EventMap(), EventMapProps, EventMap() (+16 more)

### Community 3 - "expo"
Cohesion: 0.05
Nodes (36): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, intentFilters, package, predictiveBackGestureEnabled (+28 more)

### Community 4 - "backend"
Cohesion: 0.08
Nodes (23): condition, environment, healthcheck, image, ports, stop_grace_period, stop_signal, volumes (+15 more)

### Community 5 - "Product Brief — "Chems" (working title)"
Cohesion: 0.09
Nodes (23): 10. Weak spots & risks, 11. Metrics & gates (no monetisation before gates), 12. Monetisation (after gates), 13. Growth, 14. Open decisions (owner), 15. Research notes (2026-11-25), 1. One-liner, 2. Competitive landscape (+15 more)

### Community 6 - "devDependencies"
Cohesion: 0.15
Nodes (13): { defineConfig }, expoConfig, devDependencies, eslint@^9.0.0, eslint-config-expo@~58.0.4, @types/node@^26.6.10, @types/react@~19.3.0, typescript@~6.0.3 (+5 more)

### Community 7 - "dependencies"
Cohesion: 0.07
Nodes (29): dependencies, convex@^1.51.0, @convex-dev/auth@^2.1.0, expo@~58.0.26, expo-clipboard@~58.0.4, expo-glass-effect@~58.0.5, expo-haptics@~58.0.8, expo-linking@~58.0.17 (+21 more)

### Community 8 - "theme.ts"
Cohesion: 0.12
Nodes (37): react-native, Frame, HoldAsk, Finish, marks, Start, Tone, TouchableProps (+29 more)

### Community 9 - "tsconfig.json"
Cohesion: 0.20
Nodes (9): expo/tsconfig.base, compilerOptions, allowImportingTsExtensions, paths, strict, extends, include, @/assets/* (+1 more)

### Community 10 - "build5.py"
Cohesion: 0.12
Nodes (22): add(), ang(), cap(), finger(), hand(), left_n(), lerp(), mark() (+14 more)

### Community 11 - "v/[token].tsx"
Cohesion: 0.24
Nodes (8): generateMetadata(), VoteRoute(), shareImageAndText(), appAuthReturnUrl, cardUrl(), postVote(), SITE, VoteError

### Community 12 - "Welcome to your Expo app 👋"
Cohesion: 0.29
Nodes (6): Get a fresh project, Get started, Join the community, Learn more, Other setup steps, Welcome to your Expo app 👋

### Community 13 - "AGENTS.md"
Cohesion: 0.33
Nodes (5): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules

### Community 14 - "api.js"
Cohesion: 0.10
Nodes (29): api, expo-notifications, convex, RootLayout(), unstable_settings, ClaimGuestVotes(), SetupGate(), SIGN_IN (+21 more)

### Community 15 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, android, ios, lint, postinstall, start, web

### Community 16 - "System Integration"
Cohesion: 0.29
Nodes (7): Build mode, MVP: baseline, MVP: home-screen widgets, MVP: Live Activities (iOS) / Live Updates (Android), Permissions etiquette, Post-MVP (documented, not built), System Integration

### Community 17 - "CLAUDE.md"
Cohesion: 0.40
Nodes (4): Design, graphify, Ownership, Product

### Community 18 - "surprise/index.tsx"
Cohesion: 0.10
Nodes (28): expo-glass-effect, react-native-reanimated, react-native-safe-area-context, titleIn, TitleInset, titleOut, Shown, ToastApi (+20 more)

### Community 19 - "plan-bar.tsx"
Cohesion: 0.32
Nodes (5): listeners, PLAN_MAX, PLAN_MIN, toggle(), tray

### Community 20 - "Platforms — iOS, Android, Web"
Cohesion: 0.23
Nodes (6): Layering, Look or behaviour that changed as a side effect (decide: keep or restore), Needs a look on a real device (iOS 26, an older iOS, Android, web; light and dark), Spec still ahead of the code, Tokens still missing, UI consistency: what is still open (2026-11-26)

### Community 21 - "Auth & Accounts"
Cohesion: 0.20
Nodes (10): Account deletion, Auth & Accounts, Backend requirement, Buttons per platform, Deployment env vars (`npx convex env set …`), Flows, Nudge, Open (+2 more)

### Community 22 - "convex/rounds.ts"
Cohesion: 0.05
Nodes (80): deleteUser, crewOf(), list, notifyPlan, remove, signals, votesOf(), followedPlaces() (+72 more)

### Community 24 - "feed.ts"
Cohesion: 0.08
Nodes (67): crons, deliver, send, get, eventRow(), list, myFollows(), placeRow() (+59 more)

### Community 25 - "convex/manage.ts"
Cohesion: 0.10
Nodes (59): updatePlace, createPlace, announce(), audit(), needsReview(), cleanImageUrl(), IMAGE_TYPES, cents() (+51 more)

### Community 26 - "build4.py"
Cohesion: 0.11
Nodes (30): bounds(), curve(), D(), ellipse(), from_d(), grow(), line(), roundoff() (+22 more)

### Community 27 - "redemptions.ts"
Cohesion: 0.14
Nodes (25): publish(), publishDue, ageAt(), dealAgeMin(), checkId(), DealRules, MAX_GROUP, pickTier() (+17 more)

### Community 28 - "Section"
Cohesion: 0.49
Nodes (6): ManageClaimRoute(), Section(), ManageClaim(), ManageJoin(), Sent(), useContact()

### Community 29 - "t"
Cohesion: 0.11
Nodes (24): generateMetadata(), InviteRoute(), ManageActivityRoute(), TabsLayout(), t, EditInterests(), EditName(), EditSheet() (+16 more)

### Community 30 - "adminContent.ts"
Cohesion: 0.06
Nodes (70): allPlaces(), approveAllFrom, approveRequest, auditLog, decide(), EVENT_STATUSES, hide, nameOf() (+62 more)

### Community 31 - "react"
Cohesion: 0.19
Nodes (11): Block, IMPRINT, ImprintScreen(), LegalPage(), OPERATOR, PARTNERS, PartnersScreen(), PRIVACY (+3 more)

### Community 32 - "mirror.ts"
Cohesion: 0.14
Nodes (18): fetchableUrl(), imageType(), MAX_IMAGE_BYTES, backfill, copy(), Item, mirror(), page (+10 more)

### Community 33 - "ref_node_assert"
Cohesion: 0.06
Nodes (27): allowedRedirectOrigins, auth, completeSignInWithApple, completeSignInWithGoogle, sendEmailMagicLink, SendEmailRef, signInWithEmailMagicLink, startSignInWithApple (+19 more)

### Community 34 - "filters.ts"
Cohesion: 0.12
Nodes (17): FeedRange, dateLine, dayOptions(), emit(), Filters, FLAGS, heroTitle(), KindFilter (+9 more)

### Community 35 - "manage/index.ts"
Cohesion: 0.10
Nodes (14): de, en, de, en, de, en, de, en (+6 more)

### Community 36 - "Button"
Cohesion: 0.10
Nodes (40): Full-screen brand moments (2026-11-26), expo-status-bar, WelcomeRoute(), BrandMark(), marks, categoryIcons, Poster(), PosterCard() (+32 more)

### Community 37 - "plans/index.tsx"
Cohesion: 0.11
Nodes (39): isOver(), isTonight(), leading(), minutesUntil(), nextUp(), PlanState, planState(), NOW (+31 more)

### Community 38 - "expo-router"
Cohesion: 0.08
Nodes (33): expo-router, AppAuthReturn(), ErrorBoundary(), ErrorBoundary(), RedeemRoute(), ErrorBoundary(), AccountTabLayout(), ErrorBoundary() (+25 more)

### Community 39 - "build7.py"
Cohesion: 0.11
Nodes (15): save(), svg(), word(), wordmark(), ymax(), board(), fills(), glyph() (+7 more)

### Community 40 - "package.json"
Cohesion: 0.08
Nodes (24): expo-constants@~58.0.16, expo-dev-client@~58.0.21, expo-device@~58.0.5, @expo-google-fonts/unbounded@^0.4.1, expo-image@~58.0.18, expo-localization@~58.0.5, i18n-js@^4.5.4, @maplibre/maplibre-react-native@^11.5.1 (+16 more)

### Community 41 - "screens/manage/admin/content.tsx"
Cohesion: 0.13
Nodes (20): AdminContentRoute(), AdminPlaceRoute(), Chip(), reviewBadge(), ReasonForm(), SheetHost(), AdminContent(), dots() (+12 more)

### Community 42 - "Logo — mitda"
Cohesion: 0.18
Nodes (10): Anatomy, Decided, Editing the logo, Files, Logo — mitda, Parked (backup), Rejected, Rules for the hand (owner feedback) (+2 more)

### Community 43 - "Transit — "Wie komm ich heim?""
Cohesion: 0.15
Nodes (13): Algorithm: "last connection home", Caching and ids, Data, Engine: self-hosted MOTIS, Failure behaviour, First release, Keeping answers correct (freshness), Later (+5 more)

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
Cohesion: 0.19
Nodes (14): board(), both(), clearance(), seg(), flat(), icon(), in_tile(), in_word() (+6 more)

### Community 49 - "ThemedText"
Cohesion: 0.16
Nodes (29): dealFor(), Stock photos, expo-web-browser, EventRoute(), PlaceRoute(), DealBox(), ReportLink(), Credit (+21 more)

### Community 50 - "event-card.tsx"
Cohesion: 0.25
Nodes (26): fitsAge(), Building blocks, leadCard, parallax, timelineRow, addToPlan(), EventCard(), eventHref() (+18 more)

### Community 51 - "with"
Cohesion: 0.11
Nodes (17): runs-on, steps, timeout-minutes, jobs, build, name, on, name (+9 more)

### Community 52 - "haptics.ts"
Cohesion: 0.09
Nodes (22): @expo/ui@~58.0.29, @expo/ui, ChipProps, DayStripProps, IconButton(), ROLL, RollingNumber(), SegmentedProps (+14 more)

### Community 53 - "list/index.tsx"
Cohesion: 0.17
Nodes (13): generateMetadata(), ListRoute(), SaveRoute(), DayStrip(), ProviderButton(), AnimatedPressable, Touchable(), errorText() (+5 more)

### Community 54 - "lib/hype.ts"
Cohesion: 0.08
Nodes (30): recompute, seen, Entry, FLOOR, HALF_LIFE, HYPE, Hype, HypeOverride (+22 more)

### Community 55 - "convex/series.ts"
Cohesion: 0.14
Nodes (35): addDays(), fromDay(), isDate(), isTime(), localDate(), nthWeekday(), occurrences(), Rule (+27 more)

### Community 56 - "Social"
Cohesion: 0.14
Nodes (14): Code, Crew, Data, Folgen, Friend signals, Listen, Look, Offene Runde (+6 more)

### Community 57 - "Ranking: what gets to whom"
Cohesion: 0.33
Nodes (6): Admin, Not built yet, Principle, Ranking: what gets to whom, What the user sees (Entdecken), Where it runs

### Community 58 - "Venue & Admin Dashboard ("Mein Laden")"
Cohesion: 0.12
Nodes (16): Admin screens, Assumptions to validate, Data, Flows, House organizer, Known limits (v2), New code, Not in v1 (and why) (+8 more)

### Community 60 - "series.tsx"
Cohesion: 0.07
Nodes (78): ManageDealRoute(), ManageDealNewRoute(), ManageEventRoute(), ManageEventNewRoute(), ManageSeriesRoute(), ManageSeriesNewRoute(), Caption(), ChoiceChips() (+70 more)

### Community 61 - "wallClock"
Cohesion: 0.12
Nodes (23): overview, ensureHouse(), checkDrop(), DropInput, DropItem, MAX_ITEMS, nextSlot(), code() (+15 more)

### Community 62 - "Product Marketing Context — mitda"
Cohesion: 0.12
Nodes (17): Age & alcohol in marketing, Brand Voice, Changelog, Competitive Landscape, Customer Language, Differentiation, Goals, Learnings (+9 more)

### Community 63 - "brand-assets.mjs"
Cohesion: 0.10
Nodes (11): @resvg/resvg-wasm@^2.6.2, @resvg/resvg-wasm, canvas(), inner(), require, require, MAP, out (+3 more)

### Community 64 - "convex/card.tsx"
Cohesion: 0.24
Nodes (9): euro(), ready, render, require, time, DM_SANS_600, UNBOUNDED_800, satori@^0.63.2 (+1 more)

### Community 65 - "content/events.tsx"
Cohesion: 0.20
Nodes (14): ManageEventsRoute(), dateFmt, Filter, FILTERS, longDayFmt, ManageEvents(), matches(), Row (+6 more)

### Community 66 - "server.d.ts"
Cohesion: 0.25
Nodes (6): ActionCtx, DatabaseReader, DatabaseWriter, Env, MutationCtx, QueryCtx

### Community 67 - "Section"
Cohesion: 0.12
Nodes (41): ManageHomeRoute(), ManageRedemptionsRoute(), ManageSeriesListRoute(), ListRow(), ScreenTitle(), StaggerIn(), i18n, EventRow() (+33 more)

### Community 68 - "access.ts"
Cohesion: 0.11
Nodes (29): app, claimable(), HOUSE_NAME, isClaimable(), RANK, requireRole(), Role, roleCovers() (+21 more)

### Community 69 - "lib/transit.ts"
Cohesion: 0.15
Nodes (19): action, BOX, Connection, connection(), HomeAnswer, inArea(), Itinerary, LatLng (+11 more)

### Community 70 - "ThemedText"
Cohesion: 0.22
Nodes (19): Badge(), Icon(), LegalNote(), DealPreview(), EventPreview(), Picture(), PlacePreview(), EmailSignIn() (+11 more)

### Community 71 - "Design System — Index & Rules"
Cohesion: 0.25
Nodes (8): Design System — Index & Rules, Named anti-patterns (reject in review), Owner decisions (2026-11-25), Owner decisions (2026-11-26), Personality, Review checklist (before calling a screen done), The golden rules, Tools for agents

### Community 72 - "build2.py"
Cohesion: 0.29
Nodes (7): face(), lockup(), m_path(), save(), stickers(), svg(), wordmark_units()

### Community 73 - "build3.py"
Cohesion: 0.29
Nodes (5): card(), save(), svg(), symbol(), word()

### Community 74 - "feed/index.tsx"
Cohesion: 0.21
Nodes (14): FeedRoute(), DropTeaser(), useDrop(), FeedSkeleton(), reasonText(), timeGroup(), ABOVE, Feed() (+6 more)

### Community 75 - "admin/place.tsx"
Cohesion: 0.09
Nodes (45): TIERS, Shared layer: gaps found during migration, ManagePlaceRoute(), ManageTeamRoute(), MenuPill(), LatLng, Segmented(), StatusLine() (+37 more)

### Community 76 - "Age & alcohol"
Cohesion: 0.40
Nodes (5): Age & alcohol, Code, Data, Open, Rules

### Community 77 - "cut_saxony.py"
Cohesion: 0.26
Nodes (8): cut(), stop_times(), fields(), inside(), rows(), write(), CutSaxony, table()

### Community 78 - "dataModel.d.ts"
Cohesion: 0.40
Nodes (4): DataModel, Doc, Id, TableNames

### Community 79 - "Testing on real devices (no developer accounts)"
Cohesion: 0.40
Nodes (4): Android: local build on Windows, Daily loop (both platforms), iOS: GitHub Actions + Feather, Testing on real devices (no developer accounts)

### Community 80 - "nudge/index.tsx"
Cohesion: 0.30
Nodes (10): NudgeRoute(), useNudge(), Nudge(), nudgeState(), saveNudgeState(), canNudge(), dismissed(), NUDGE_TRIGGERS (+2 more)

### Community 81 - "Brand — mitda"
Cohesion: 0.25
Nodes (8): Brand — mitda, Colour, Name & line, Open, Personality, Reference look: web voting page, The brand in the app (2026-11-26), Type

### Community 82 - "Hype: social proof without numbers"
Cohesion: 0.29
Nodes (7): Admin, How "hyped" is decided, Hype: social proof without numbers, Not built, The label, Tracking opens, Where it shows

### Community 83 - "de.ts"
Cohesion: 0.15
Nodes (11): de, Strings, en, de, en, de, en, de (+3 more)

### Community 84 - "Message"
Cohesion: 0.06
Nodes (60): Component map, MagicLinkRoute(), AdminDropRoute(), AdminLogRoute(), AdminOrganizerRoute(), BadgeSpec, pageBottom, Message() (+52 more)

### Community 85 - "timetable"
Cohesion: 0.12
Nodes (16): sn, geocoding, osm, osr_footpath, reverse_geocoding, url, path, rt (+8 more)

### Community 86 - "mine.tsx"
Cohesion: 0.20
Nodes (16): FollowingScreen(), SavedScreen(), segment, SettingsScreen(), CrewVisibleSwitch(), setHapticsEnabled(), Appearance, applyAppearance() (+8 more)

### Community 87 - "lib/stock.ts"
Cohesion: 0.16
Nodes (18): fromCommons(), Meta, Page, pickStock(), plain(), searchUrl(), Stock, termFor() (+10 more)

### Community 88 - "alcohol.ts"
Cohesion: 0.50
Nodes (3): BEER_WINE, guessAgeMin(), SPIRITS

### Community 89 - "HoldToConfirm"
Cohesion: 0.12
Nodes (16): 1. Should it animate?, 2. Tokens, 3. Transitions, 4. Press & gesture feedback, 5. Haptics, 6. Reduced motion & accessibility, 7. Performance rules, Delight moments (+8 more)

### Community 90 - "pull.test.ts"
Cohesion: 0.70
Nodes (3): EAGER_PULLS, EAGER_WINDOW_MS, pull()

### Community 91 - "termFor"
Cohesion: 0.50
Nodes (4): Core entities, Data Model (proposal), Deal, Visibility rules

### Community 92 - "Legal texts"
Cohesion: 0.50
Nodes (4): Decisions (owner, 2026-11-26), Legal texts, Open before launch, What the texts cover, and why

### Community 93 - "filter-sheet.tsx"
Cohesion: 0.22
Nodes (13): chips, FilterSheet(), Group(), FACT_FLAGS, filterLabels(), Flag, KINDS, resetFilters() (+5 more)

### Community 94 - "Foundations — Tokens & Brand Layer"
Cohesion: 0.14
Nodes (14): Brand colors (hook-only: `useBrand()`), Brand display font, Brand layer: where "playful" lives, Color, Elevation, Foundations — Tokens & Brand Layer, Icons, Imagery (+6 more)

### Community 95 - "deal-box.tsx"
Cohesion: 0.27
Nodes (10): Card(), Deal, currentOffer(), Offer, redeemCode(), redeemError(), setOffer(), startsInMin() (+2 more)

### Community 96 - "Button"
Cohesion: 0.14
Nodes (31): Button(), SectionHeader(), Appear(), Pop(), Drop(), EventCardSkeleton(), ReasonSheet(), Editor() (+23 more)

### Community 97 - "legal.tsx"
Cohesion: 0.26
Nodes (10): Where tokens live, expo-linking, ShareRoute(), marks, underline, ShareSheet(), copyLink(), openInMaps() (+2 more)

### Community 98 - "Sheet"
Cohesion: 0.35
Nodes (7): Sheet(), useCloseSheet(), useGate(), DeleteAccount(), key(), useRoundAction(), NewRoundSheet()

### Community 99 - "use-feed.ts"
Cohesion: 0.31
Nodes (8): useKept(), getFilters(), getWhen(), subscribe(), useFilters(), useWhen(), RAIL_MAX, useFeed()

### Community 100 - "Components — one of each"
Cohesion: 0.33
Nodes (6): Components — one of each, Feedback: one rule per outcome, Motion vocabulary, Native adoptions (iOS), Screens, Sheet

### Community 101 - "Platforms — iOS, Android, Web"
Cohesion: 0.33
Nodes (6): Liquid Glass rules, Material 3 Expressive rules (Android), Navigation structure, Platform targets, Platforms — iOS, Android, Web, Web rules

### Community 102 - "Venue dashboard screens ("Mein Laden")"
Cohesion: 0.40
Nodes (4): Form kit (`@/components/form`), Routes (`src/app/manage/**` = thin files, screens live here), Screen pattern, Venue dashboard screens ("Mein Laden")

### Community 103 - "run.sh"
Cohesion: 0.83
Nodes (3): serve(), run.sh script, update()

## Knowledge Gaps
- **2 isolated node(s):** `{ signOut, refreshSession, isAuthenticated }`, `expo/tsconfig.base`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 688 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `convex` connect `feed.ts` to `react`, `dependencies`, `theme.ts`, `api.js`, `surprise/index.tsx`, `convex/rounds.ts`, `convex/manage.ts`, `redemptions.ts`, `Section`, `t`, `adminContent.ts`, `mirror.ts`, `ref_node_assert`, `Button`, `plans/index.tsx`, `expo-router`, `package.json`, `screens/manage/admin/content.tsx`, `ThemedText`, `event-card.tsx`, `haptics.ts`, `lib/hype.ts`, `convex/series.ts`, `series.tsx`, `wallClock`, `convex/card.tsx`, `content/events.tsx`, `server.d.ts`, `Section`, `access.ts`, `lib/transit.ts`, `feed/index.tsx`, `admin/place.tsx`, `dataModel.d.ts`, `nudge/index.tsx`, `Message`, `mine.tsx`, `lib/stock.ts`, `deal-box.tsx`, `Button`, `Sheet`, `use-feed.ts`?**
  _High betweenness centrality (0.190) - this node is a cross-community bridge._
- **What connects `{ signOut, refreshSession, isAuthenticated }`, `expo/tsconfig.base` to the rest of the system?**
  _2 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `lib/surprise.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.11462450592885376 - nodes in this community are weakly interconnected._
- **Why does `Brand — mitda` connect `Brand — mitda` to `Platforms — iOS, Android, Web`, `Button`?**
  _High betweenness centrality (0.096) - this node is a cross-community bridge._
- **Should `react` be split into smaller, more focused modules?**
  _Cohesion score 0.14603174603174604 - nodes in this community are weakly interconnected._
- **Why does `Full-screen brand moments (2026-11-26)` connect `Button` to `Brand — mitda`?**
  _High betweenness centrality (0.096) - this node is a cross-community bridge._
- **Should `expo` be split into smaller, more focused modules?**
  _Cohesion score 0.05405405405405406 - nodes in this community are weakly interconnected._