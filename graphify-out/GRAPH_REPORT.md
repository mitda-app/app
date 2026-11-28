# Graph Report - chems  (2026-11-28)

## Corpus Check
- 657 files · ~488,346 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 10 file(s) not represented in the graph (top: (none) 5, .podspec 2, .example 1)

## Summary
- 4528 nodes · 18246 edges · 167 communities (146 shown, 21 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 433 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `3e81e187`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Message
- shell.tsx
- expo
- backend
- Product Brief — "Chems" (working title)
- hero.tsx
- utils/tips.ts
- Swap
- tsconfig.json
- build5.py
- ListRow
- Welcome to your Expo app 👋
- convex/manage.ts
- manage-dates.ts
- convex/visits.ts
- TipAnchorModule.kt
- CLAUDE.md
- @expo/ui
- heimweg-core.ts
- design/README.md
- Auth & Accounts
- convex/alerts.ts
- SKILL.md
- homeReminders.ts
- theme.ts
- build4.py
- convex/manage.ts
- package.json
- convex/lists.ts
- plan-tray.ts
- lib/surprise.ts
- setup/index.tsx
- town.ts
- Appear
- venue-form.tsx
- t
- feed.ts
- react
- build7.py
- feed/index.tsx
- react-native
- Logo — mitda
- Transit — "Wie komm ich heim?"
- Architecture (proposal)
- TipAnchorView
- Weather-aware Suggestions
- HeimwegLiveModule.kt
- build6.py
- legal/index.tsx
- ref_node_assert
- with
- with
- Ranking: what gets to whom
- follows.ts
- event/index.tsx
- lib/stock.ts
- TipAnchorView
- lib/search.ts
- { signOut, refreshSession, isAuthenticated }
- series.tsx
- app-store.web.ts
- Product Marketing Context — mitda
- server.d.ts
- The public site: start page, about, venues
- error-reports.ts
- redemptions.ts
- load-test.mjs
- authUserId
- lib/again.ts
- event-card.tsx
- ics.ts
- build2.py
- build3.py
- Context
- Age & alcohol
- en.ts
- cut_saxony.py
- Foundations — Tokens & Brand Layer
- Testing on real devices (no developer accounts)
- Brand — mitda
- HeimwegNotifier.kt
- Hype: social proof without numbers
- manage/index.ts
- use-legs.ts
- timetable
- lib/report.ts
- formatDay
- devDependencies
- Data Model (proposal)
- loadSaved
- use-heimweg.ts
- Legal texts
- filters.ts
- mine.tsx
- board.tsx
- site/motion.tsx
- scroll-hint.tsx
- push.ts
- i18n/less.ts
- .mcp.json
- ux-drive.mjs
- osmHours.ts
- run.sh
- heimweg.android.ts
- AGENTS.md
- Social
- Releases and older app builds
- Launch checklist — mitda
- i18n/site.ts
- lib/live.ts
- UI consistency: what is still open (2026-11-26)
- heimweg-core.test.ts
- utils/near.ts
- utils/seo.ts
- convex/card.tsx
- convex/links.ts
- Visits: "Wie war's?"
- web-server.mjs
- components/hours.tsx
- useCity
- MoneyField
- convex/series.ts
- env
- i18n/tips.ts
- town.ts
- Technical Documentation — Index
- api-diff.test.mjs
- Motion & Haptics
- Error reports (GlitchTip)
- Design System — Index & Rules
- de.ts
- scripts
- version-check.mjs
- social/index.ts
- media.tsx
- Search and link previews
- i18n/calendar.ts
- System Integration
- +middleware.ts
- guest.ts
- i18n/links.ts
- site-shot.mjs
- app/_layout.tsx
- lib/attest.ts
- tonight.ts
- program.tsx
- updates
- components/hours.tsx
- convex/transit.ts
- legs.ts
- metro.config.js
- way-home.test.ts
- Sharing & Voting
- api-check.mjs
- convex/requests.ts
- Section
- content/program.ts
- Platforms — iOS, Android, Web
- ref_convex_generated_datamodel
- Presse & Posts — articles and Instagram/TikTok posts
- alcohol.ts
- picks.tsx
- i18n/hours.ts

## God Nodes (most connected - your core abstractions)
1. `t` - 511 edges
2. `ThemedText()` - 258 edges
3. `Button()` - 191 edges
4. `convex` - 167 edges
5. `react` - 161 edges
6. `expo-router` - 147 edges
7. `react-native` - 144 edges
8. `Section()` - 142 edges
9. `Appear()` - 135 edges
10. `space` - 126 edges

## Surprising Connections (you probably didn't know these)
- `Night reminder (server)` --references--> `liveActivityPayload()`  [INFERRED]
  docs/tech/TRANSIT.md → convex/lib/reminder.ts
- `Delight moments` --references--> `Pop()`  [INFERRED]
  docs/design/MOTION.md → src/components/motion.tsx
- `What is indexed` --references--> `noindex()`  [INFERRED]
  docs/tech/SEO.md → src/utils/seo.ts
- `Layout and tokens` --references--> `pageMeta()`  [INFERRED]
  docs/tech/SITE.md → src/utils/seo.ts
- `Principle` --references--> `useNear()`  [INFERRED]
  docs/tech/RANKING.md → src/hooks/use-near.ts

## Import Cycles
- None detected.

## Communities (167 total, 21 thin omitted)

### Community 0 - "Message"
Cohesion: 0.06
Nodes (87): Component map, AdminContentRoute(), AdminDropRoute(), AdminLogRoute(), AdminOrganizerRoute(), AdminPlaceRoute(), ManageActivityRoute(), Button() (+79 more)

### Community 1 - "shell.tsx"
Cohesion: 0.10
Nodes (65): Screens, Pages, expo-linking, generateMetadata(), NotFound(), generateMetadata(), Result, WaitlistRoute() (+57 more)

### Community 3 - "expo"
Cohesion: 0.05
Nodes (42): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, intentFilters, package, predictiveBackGestureEnabled (+34 more)

### Community 4 - "backend"
Cohesion: 0.08
Nodes (23): condition, environment, healthcheck, image, ports, stop_grace_period, stop_signal, volumes (+15 more)

### Community 5 - "Product Brief — "Chems" (working title)"
Cohesion: 0.09
Nodes (23): 10. Weak spots & risks, 11. Metrics & gates (no monetisation before gates), 12. Monetisation (after gates), 13. Growth, 14. Open decisions (owner), 15. Research notes (2026-11-25), 1. One-liner, 2. Competitive landscape (+15 more)

### Community 6 - "hero.tsx"
Cohesion: 0.13
Nodes (20): siteHero, siteType, stickerTilt, aspect, fit, Hero(), hm(), Lines() (+12 more)

### Community 7 - "utils/tips.ts"
Cohesion: 0.19
Nodes (21): native, TipAnchor(), TipAnchorProps, TipSpec, TipSpot(), WelcomeCard(), bump(), claim() (+13 more)

### Community 8 - "Swap"
Cohesion: 0.11
Nodes (34): Shared layer: gaps found during migration, MagicLinkRoute(), SaveRoute(), SectionHeader(), Swap(), DetailState(), SignUpPrompt(), Skeleton() (+26 more)

### Community 9 - "tsconfig.json"
Cohesion: 0.20
Nodes (9): expo/tsconfig.base, compilerOptions, allowImportingTsExtensions, paths, strict, extends, include, @/assets/* (+1 more)

### Community 10 - "build5.py"
Cohesion: 0.12
Nodes (22): add(), ang(), cap(), finger(), hand(), left_n(), lerp(), mark() (+14 more)

### Community 11 - "ListRow"
Cohesion: 0.10
Nodes (48): TICK_MS, Motion vocabulary, ManageHomeRoute(), ManageRedemptionsRoute(), Card(), ListRow(), Pop(), RollingNumber() (+40 more)

### Community 12 - "Welcome to your Expo app 👋"
Cohesion: 0.29
Nodes (6): Get a fresh project, Get started, Join the community, Learn more, Other setup steps, Welcome to your Expo app 👋

### Community 13 - "convex/manage.ts"
Cohesion: 0.04
Nodes (109): allPlaces(), approveAllFrom, approveRequest, auditLog, decide(), EVENT_STATUSES, hide, nameOf() (+101 more)

### Community 14 - "manage-dates.ts"
Cohesion: 0.21
Nodes (14): DAY, endOfDay(), fromYmd(), HOUR, isoWeekday(), nextSlotStart(), nextWeekSameTime(), shiftSlots() (+6 more)

### Community 15 - "convex/visits.ts"
Cohesion: 0.06
Nodes (62): DataModel, Doc, Id, TableNames, ageAt(), nightOf(), homeAnswerV, askable() (+54 more)

### Community 16 - "TipAnchorModule.kt"
Cohesion: 0.07
Nodes (3): RichTooltip(), TipAnchorModule, TipSpecRecord

### Community 17 - "CLAUDE.md"
Cohesion: 0.29
Nodes (6): Backend changes, Design, graphify, Ownership, Product, Versioning

### Community 18 - "@expo/ui"
Cohesion: 0.22
Nodes (4): @expo/ui@~58.0.30, @expo/ui, ChipProps, SegmentedProps

### Community 19 - "heimweg-core.ts"
Cohesion: 0.21
Nodes (10): END_AFTER_MS, HeimwegAttributes, LABEL_KEYS, LIVE_TINT, NotificationSpec, Saved, STORE_KEY, hm() (+2 more)

### Community 20 - "design/README.md"
Cohesion: 0.27
Nodes (4): Mail, One shape, The logo, The mails

### Community 21 - "Auth & Accounts"
Cohesion: 0.18
Nodes (11): Account deletion, Auth & Accounts, Backend requirement, Buttons per platform, Deployment env vars (`npx convex env set …`), Email limits, Flows, Nudge (+3 more)

### Community 22 - "convex/alerts.ts"
Cohesion: 0.11
Nodes (33): activations(), check, cleanup, perPlace(), placeName(), self, Activation, Alert (+25 more)

### Community 24 - "homeReminders.ts"
Cohesion: 0.10
Nodes (43): attachLiveActivity, check, create, drop, expire, forgetActivity, latLng, liveIos() (+35 more)

### Community 25 - "theme.ts"
Cohesion: 0.05
Nodes (44): Components — one of each, Feedback: one rule per outcome, Native adoptions (iOS), Sheet, `/get`: the smart link, expo-image, react-native-gesture-handler, AccountTabLayout() (+36 more)

### Community 26 - "build4.py"
Cohesion: 0.11
Nodes (30): bounds(), curve(), D(), ellipse(), from_d(), grow(), line(), roundoff() (+22 more)

### Community 27 - "convex/manage.ts"
Cohesion: 0.12
Nodes (47): announce(), claim(), decided(), formState(), List, signals(), some(), publishState() (+39 more)

### Community 28 - "package.json"
Cohesion: 0.03
Nodes (83): dependencies, convex@^1.51.0, @convex-dev/auth@^2.1.0, @expo/app-integrity@^58.0.2, expo-application@~58.1.2, expo-calendar@~58.0.8, expo-clipboard@~58.0.4, expo-dev-client@~58.0.22 (+75 more)

### Community 29 - "convex/lists.ts"
Cohesion: 0.04
Nodes (111): app, crewOf(), list, notifyPlan, remove, signals, votesOf(), followableOrganizer() (+103 more)

### Community 30 - "plan-tray.ts"
Cohesion: 0.24
Nodes (9): byKind(), listeners, places, PLAN_MAX, PLAN_MIN, planKinds(), toggle(), togglePlan() (+1 more)

### Community 31 - "lib/surprise.ts"
Cohesion: 0.06
Nodes (39): build(), buildEvening(), Evening, Leg, legBetween(), meters(), Options, pick() (+31 more)

### Community 32 - "setup/index.tsx"
Cohesion: 0.07
Nodes (61): Full-screen brand moments (2026-11-26), AgeRoute(), WelcomeRoute(), BrandMark(), marks, IconButton(), Icon(), LinkCard() (+53 more)

### Community 33 - "town.ts"
Cohesion: 0.35
Nodes (9): core(), localityOf(), metersApart(), metersToRegion(), nearestRegion(), Point, rad(), towns (+1 more)

### Community 34 - "Appear"
Cohesion: 0.04
Nodes (143): api, isTonight(), Mode, Motion vocabulary, Voting v4 (2026-11-27), AddToCalendar(), Entry, AppBanner() (+135 more)

### Community 35 - "venue-form.tsx"
Cohesion: 0.28
Nodes (8): CHECKS, EMPTY, Field(), Form, Key, Pair(), SERVER, VenueForm()

### Community 36 - "t"
Cohesion: 0.05
Nodes (76): expo-router, BannedRoute(), BlockedRoute(), ErrorBoundary(), FollowRoute(), HoursThanksRoute(), ErrorBoundary(), RedeemRoute() (+68 more)

### Community 37 - "feed.ts"
Cohesion: 0.04
Nodes (125): offer, assignTowns(), CHEMNITZ_TOWNS, list, reassignTowns, seedChemnitzTowns, townName(), townsOf() (+117 more)

### Community 38 - "react"
Cohesion: 0.06
Nodes (97): react, react-native, react-native-reanimated, react-native-safe-area-context, fade, Frame, againFmt, Deal (+89 more)

### Community 39 - "build7.py"
Cohesion: 0.11
Nodes (15): save(), svg(), word(), wordmark(), ymax(), board(), fills(), glyph() (+7 more)

### Community 40 - "feed/index.tsx"
Cohesion: 0.09
Nodes (36): pickStep(), pickRail(), Pick counts, LinkCardData, useFadeThrough(), Illustration(), VisibleCenter(), TitledScreen() (+28 more)

### Community 41 - "react-native"
Cohesion: 0.15
Nodes (30): expo-maps, maplibre-gl, TabsLayout(), unstable_settings, EventMap(), AREA_ALPHA, EventMap(), EventMapProps (+22 more)

### Community 42 - "Logo — mitda"
Cohesion: 0.18
Nodes (10): Anatomy, Decided, Editing the logo, Files, Logo — mitda, Parked (backup), Rejected, Rules for the hand (owner feedback) (+2 more)

### Community 43 - "Transit — "Wie komm ich heim?""
Cohesion: 0.14
Nodes (14): Algorithm: "last connection home", Caching and ids, Data, Engine: self-hosted MOTIS, Failure behaviour, First release, Keeping answers correct (freshness), Later (+6 more)

### Community 44 - "Architecture (proposal)"
Cohesion: 0.20
Nodes (10): Architecture (proposal), Auth model, Background job rules, Compliance checklist (must exist before public launch), Components, Local development, Location, Stack (+2 more)

### Community 45 - "TipAnchorView"
Cohesion: 0.06
Nodes (11): ActivityKit, ExpoModulesCore, HeimwegLiveModule, AnchorTip, PopoverDelegate, TipAnchorModule, TipAnchorView, TipSpecRecord (+3 more)

### Community 46 - "Weather-aware Suggestions"
Cohesion: 0.25
Nodes (8): Classification per time window, Data requirement, Data source, Failure behaviour, Implementation (v1, 2026-11-26), Pipeline, Ranking effect, Weather-aware Suggestions

### Community 48 - "build6.py"
Cohesion: 0.19
Nodes (14): board(), both(), clearance(), seg(), flat(), icon(), in_tile(), in_word() (+6 more)

### Community 49 - "legal/index.tsx"
Cohesion: 0.19
Nodes (11): Block, IMPRINT, ImprintScreen(), LegalPage(), OPERATOR, PARTNERS, PartnersScreen(), PRIVACY (+3 more)

### Community 50 - "ref_node_assert"
Cohesion: 0.09
Nodes (9): appReturnUrl(), known, T, D, NotifyKind, KINDS, manager, owner (+1 more)

### Community 51 - "with"
Cohesion: 0.06
Nodes (34): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+26 more)

### Community 52 - "with"
Cohesion: 0.08
Nodes (25): env, runs-on, steps, timeout-minutes, EXPO_PUBLIC_CONVEX_HTTP_URL, EXPO_PUBLIC_CONVEX_SITE_URL, EXPO_PUBLIC_CONVEX_URL, EXPO_PUBLIC_WEB_URL (+17 more)

### Community 53 - "Ranking: what gets to whom"
Cohesion: 0.29
Nodes (7): Admin, Measuring it, Not built yet, Principle, Ranking: what gets to whom, What the user sees (Entdecken), Where it runs

### Community 54 - "follows.ts"
Cohesion: 0.10
Nodes (25): recompute, tonight(), Entry, FLOOR, HALF_LIFE, HYPE, Hype, HypeOverride (+17 more)

### Community 55 - "event/index.tsx"
Cohesion: 0.12
Nodes (45): EventRoute(), PlaceRoute(), useAddToCalendar(), AwarenessList(), ActionBar(), DecisionLine(), DetailEyebrow(), DetailFooter() (+37 more)

### Community 56 - "lib/stock.ts"
Cohesion: 0.20
Nodes (11): fromCommons(), Meta, Page, pickStock(), plain(), searchUrl(), TERMS, fill (+3 more)

### Community 58 - "lib/search.ts"
Cohesion: 0.60
Nodes (3): fold(), matches(), MIN_QUERY

### Community 60 - "series.tsx"
Cohesion: 0.06
Nodes (84): AWARENESS, AwarenessKey, ManageDealRoute(), ManageDealNewRoute(), ManageEventRoute(), ManageEventNewRoute(), ManageEventsRoute(), ManageSeriesRoute() (+76 more)

### Community 62 - "Product Marketing Context — mitda"
Cohesion: 0.12
Nodes (17): Age & alcohol in marketing, Brand Voice, Changelog, Competitive Landscape, Customer Language, Differentiation, Goals, Learnings (+9 more)

### Community 63 - "server.d.ts"
Cohesion: 0.25
Nodes (6): ActionCtx, DatabaseReader, DatabaseWriter, Env, MutationCtx, QueryCtx

### Community 64 - "The public site: start page, about, venues"
Cohesion: 0.17
Nodes (12): Before launch, Counting, Layout and tokens, Motion, Poster by the clock, Proof without numbers we don't have, Rules for the copy, The public site: start page, about, venues (+4 more)

### Community 66 - "redemptions.ts"
Cohesion: 0.08
Nodes (59): deviceStatus(), activated(), addDays(), checkId(), CLAIM_MS, dealCap(), DealRules, Fix (+51 more)

### Community 67 - "load-test.mjs"
Cohesion: 0.12
Nodes (23): all, argv, CITY, errors, fail(), flag(), guest(), ipOf() (+15 more)

### Community 68 - "authUserId"
Cohesion: 0.06
Nodes (73): create, count, dayOf(), last30Days(), picks, report, httpAction, cors (+65 more)

### Community 69 - "lib/again.ts"
Cohesion: 0.09
Nodes (34): again(), AHEAD, Candidate, Liked, LikedPlace, MAX, night(), Option (+26 more)

### Community 70 - "event-card.tsx"
Cohesion: 0.18
Nodes (38): fitsAge(), Building blocks, Badge(), hoursLabel(), KindPill(), Distance(), SwipeAction(), leadCard (+30 more)

### Community 71 - "ics.ts"
Cohesion: 0.24
Nodes (8): RFC-5545, addToCalendar(), CalendarEntry, icsFor(), entry, stamp, text(), utc()

### Community 72 - "build2.py"
Cohesion: 0.29
Nodes (7): face(), lockup(), m_path(), save(), stickers(), svg(), wordmark_units()

### Community 73 - "build3.py"
Cohesion: 0.29
Nodes (5): card(), save(), svg(), symbol(), word()

### Community 75 - "Age & alcohol"
Cohesion: 0.50
Nodes (4): Age & alcohol, Data, Open, Rules

### Community 76 - "en.ts"
Cohesion: 0.17
Nodes (10): en, de, en, en, de, en, de, en (+2 more)

### Community 77 - "cut_saxony.py"
Cohesion: 0.26
Nodes (8): cut(), stop_times(), fields(), inside(), rows(), write(), CutSaxony, table()

### Community 78 - "Foundations — Tokens & Brand Layer"
Cohesion: 0.10
Nodes (18): Brand colors (hook-only: `useBrand()`), Brand display font, Brand layer: where "playful" lives, Color, Elevation, Foundations — Tokens & Brand Layer, Icons, Imagery (+10 more)

### Community 79 - "Testing on real devices (no developer accounts)"
Cohesion: 0.29
Nodes (6): Android: GitHub Actions, Android: local build on Windows, Checking the standalone (Release) app without a phone, Daily loop (both platforms), iOS: GitHub Actions + Feather, Testing on real devices (no developer accounts)

### Community 80 - "Brand — mitda"
Cohesion: 0.20
Nodes (10): Brand — mitda, Category colours (owner, 2026-11-27), Colour, Mail (2026-11-28), Name & line, Open, Personality, Reference look: web voting page (+2 more)

### Community 82 - "Hype: social proof without numbers"
Cohesion: 0.11
Nodes (21): dealFor(), Code, Admin, Deals, Deliberately not built, Heute was los, How "hyped" is decided, Hype: social proof without numbers (+13 more)

### Community 83 - "manage/index.ts"
Cohesion: 0.08
Nodes (16): de, en, de, en, de, en, de, en (+8 more)

### Community 84 - "use-legs.ts"
Cohesion: 0.17
Nodes (14): LatLng, Mode, answers, carried(), failed(), fresh(), keyOf(), LegAsk (+6 more)

### Community 85 - "timetable"
Cohesion: 0.12
Nodes (16): sn, geocoding, osm, osr_footpath, reverse_geocoding, url, path, rt (+8 more)

### Community 86 - "lib/report.ts"
Cohesion: 0.22
Nodes (12): checkReport(), EMAIL_MAX, isEmail(), NO_HOURS, NOT_HELD, NOTE_MAX, ONLY, Reason (+4 more)

### Community 87 - "formatDay"
Cohesion: 0.67
Nodes (4): eventHref(), RailPoster(), formatDay(), formatRun()

### Community 88 - "devDependencies"
Cohesion: 0.15
Nodes (13): { defineConfig }, expoConfig, devDependencies, eslint@^9.0.0, eslint-config-expo@~58.0.4, @types/node@^26.6.10, @types/react@~19.3.0, typescript@~6.0.3 (+5 more)

### Community 89 - "Data Model (proposal)"
Cohesion: 0.20
Nodes (10): Core entities, Data Model (proposal), Deal, Opening hours, Programme, Regions, Visibility rules, Shortcuts and open points (+2 more)

### Community 90 - "loadSaved"
Cohesion: 0.14
Nodes (25): expo-widgets@~58.0.30, expo-widgets, Baked, BAKED_PLACEHOLDER, HeimwegLayout(), HeimwegProps, HeimwegState, Labels (+17 more)

### Community 91 - "use-heimweg.ts"
Cohesion: 0.20
Nodes (14): get, toHeimwegState(), canRemind(), connectionOf(), load(), Ref, saveRef(), useHeimweg() (+6 more)

### Community 92 - "Legal texts"
Cohesion: 0.40
Nodes (5): Decisions (owner, 2026-11-26), Legal texts, Open before launch, Reports, What the texts cover, and why

### Community 93 - "filters.ts"
Cohesion: 0.08
Nodes (41): FeedRange, nightOffset(), chips, FilterSheet(), Group(), CATEGORIES, dateLabel(), dateLine (+33 more)

### Community 94 - "mine.tsx"
Cohesion: 0.20
Nodes (16): FollowingScreen(), SavedScreen(), segment, SettingsScreen(), CrewVisibleSwitch(), setHapticsEnabled(), Appearance, applyAppearance() (+8 more)

### Community 95 - "board.tsx"
Cohesion: 0.23
Nodes (14): Board(), flaps(), head, line, quiet, Row(), boardList(), countLine() (+6 more)

### Community 96 - "site/motion.tsx"
Cohesion: 0.07
Nodes (37): categoryIcons, OnSoft, brandSurface, shadow, signColors, siteMotion, sitePhase, sitePhone (+29 more)

### Community 97 - "scroll-hint.tsx"
Cohesion: 0.24
Nodes (13): @react-native-masked-view/masked-view@0.3.2, @react-native-masked-view/masked-view, DayStrip(), DayStrip(), DayStripProps, Edge, EdgeMask(), Masked (+5 more)

### Community 98 - "push.ts"
Cohesion: 0.23
Nodes (11): expo-constants@~58.0.16, expo-notifications@~58.1.10, expo-constants, expo-notifications, useFollow(), devicePushToken(), expoToken(), Platform (+3 more)

### Community 101 - "ux-drive.mjs"
Cohesion: 0.13
Nodes (17): AI personas (UX), Load (backend), Simulated users: AI personas and load, arg, dir, evaluate(), look(), send() (+9 more)

### Community 102 - "osmHours.ts"
Cohesion: 0.29
Nodes (9): importOsm, Range, DAYS, metres(), nameMatches(), norm(), parseOpeningHours(), range() (+1 more)

### Community 103 - "run.sh"
Cohesion: 0.83
Nodes (3): serve(), run.sh script, update()

### Community 104 - "heimweg.android.ts"
Cohesion: 0.16
Nodes (14): HeimwegLive, HeimwegLiveNative, expo@~58.1.0, expo, activeHeimweg(), endHeimweg(), post(), startHeimweg() (+6 more)

### Community 105 - "AGENTS.md"
Cohesion: 0.29
Nodes (6): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules, Link

### Community 106 - "Social"
Cohesion: 0.15
Nodes (13): Changes to events, Code, Crew, Data, Friend signals, Listen, Look, Offene Runde (+5 more)

### Community 108 - "Releases and older app builds"
Cohesion: 0.29
Nodes (6): 1. The rule: compatible backend, deployed first, 2. Minimum version: the update screen, 3. EAS Update: JS fixes without the store, 4. Version numbers (semver), 5. The API check, Releases and older app builds

### Community 109 - "Launch checklist — mitda"
Cohesion: 0.17
Nodes (12): 0. Order, 1. What to buy, 2. Free accounts and registrations, 3. Legal, 4. Production server, 5. App and repo changes for production, 6. Store listings, 7. Content (+4 more)

### Community 111 - "lib/live.ts"
Cohesion: 0.31
Nodes (9): ALMOST_GONE_MAX, ALMOST_GONE_SHARE, almostGone(), CLOSING_SOON_MIN, commitments(), dealLeft(), eventPhase(), STARTING_SOON (+1 more)

### Community 112 - "UI consistency: what is still open (2026-11-26)"
Cohesion: 0.33
Nodes (6): Layering, Look or behaviour that changed as a side effect (decide: keep or restore), Needs a look on a real device (iOS 26, an older iOS, Android, web; light and dark), Spec still ahead of the code, Tokens still missing, UI consistency: what is still open (2026-11-26)

### Community 113 - "heimweg-core.test.ts"
Cohesion: 0.29
Nodes (8): parseHeimwegPush(), parseSaved(), parseState(), ATTRS, hm(), opts(), STATE, t()

### Community 114 - "utils/near.ts"
Cohesion: 0.14
Nodes (20): nearVenue(), Big sites, initial, listeners, read(), refresh(), State, state (+12 more)

### Community 116 - "utils/seo.ts"
Cohesion: 0.07
Nodes (46): Metadata, EveningRoute(), generateMetadata(), generateMetadata(), AppAuthReturn(), generateMetadata(), generateMetadata(), generateMetadata() (+38 more)

### Community 117 - "convex/card.tsx"
Cohesion: 0.18
Nodes (14): day, euro(), og, PAGES, photo(), Poster(), ready, render (+6 more)

### Community 118 - "convex/links.ts"
Cohesion: 0.07
Nodes (58): fetchableUrl(), IMAGE_TYPES, imageType(), MAX_IMAGE_BYTES, own(), storageUrl(), WithImage, cleanLink() (+50 more)

### Community 119 - "Visits: "Wie war's?""
Cohesion: 0.25
Nodes (8): Data, Hints, Nochmal?, Open, Privacy, The question, Visits: "Wie war's?", What an answer does

### Community 120 - "web-server.mjs"
Cohesion: 0.10
Nodes (12): canvas(), inner(), require, require, client, { createRequestHandler }, dist, expo (+4 more)

### Community 121 - "components/hours.tsx"
Cohesion: 0.22
Nodes (13): weekGroups(), HoursPlace, HoursSection(), span(), time(), useLookUp(), notifiedNoHours(), saveNotifiedNoHours() (+5 more)

### Community 122 - "useCity"
Cohesion: 0.19
Nodes (22): ErrorBoundary(), MapRoute(), LocateButton(), NearHint(), PlacesHeader(), Floating(), DEFAULT_CITY, listeners (+14 more)

### Community 123 - "MoneyField"
Cohesion: 0.33
Nodes (5): Form kit (`@/components/form`), Routes (`src/app/manage/**` = thin files, screens live here), Screen pattern, Strings and errors, Venue dashboard screens ("Mein Place")

### Community 124 - "convex/series.ts"
Cohesion: 0.10
Nodes (47): audience(), eventChanged(), flush, isPublic(), stateOf(), needsReview(), Change, changeOf() (+39 more)

### Community 125 - "env"
Cohesion: 0.05
Nodes (36): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+28 more)

### Community 127 - "town.ts"
Cohesion: 0.19
Nodes (13): MAX_MANY, MAX_WALK_S, Near, NEAR_M, nearby(), oneToManyUrl(), Spot, a (+5 more)

### Community 129 - "api-diff.test.mjs"
Cohesion: 0.22
Nodes (9): accepts(), diffApi(), diffArgs(), same(), args(), check(), fn(), num (+1 more)

### Community 130 - "Motion & Haptics"
Cohesion: 0.15
Nodes (13): 1. Should it animate?, 2. Tokens, 3. Transitions, 4. Press & gesture feedback, 5. Haptics, 6. Reduced motion & accessibility, 7. Performance rules, Delight moments (+5 more)

### Community 131 - "Error reports (GlitchTip)"
Cohesion: 0.33
Nodes (5): Error reports (GlitchTip), Not covered, Setting it up, Source maps (open), What a report holds, and what never does

### Community 132 - "Design System — Index & Rules"
Cohesion: 0.22
Nodes (9): Design System — Index & Rules, Named anti-patterns (reject in review), Owner decisions (2026-11-25), Owner decisions (2026-11-26), Owner decisions (2026-11-27), Personality, Review checklist (before calling a screen done), The golden rules (+1 more)

### Community 133 - "de.ts"
Cohesion: 0.17
Nodes (10): de, de, en, de, de, en, de, en (+2 more)

### Community 137 - "scripts"
Cohesion: 0.18
Nodes (11): scripts, android, api:check, api:save, deploy:backend, ios, kill:expo, lint (+3 more)

### Community 138 - "version-check.mjs"
Cohesion: 0.50
Nodes (6): git(), isSemver(), main(), SHIPS, ships(), versionOf()

### Community 139 - "social/index.ts"
Cohesion: 0.17
Nodes (8): de, en, de, en, de, en, de, en

### Community 140 - "media.tsx"
Cohesion: 0.21
Nodes (10): Stock photos, expo-web-browser, Credit, DealSticker(), Kind, Media(), ProofSticker(), Sticker() (+2 more)

### Community 141 - "Search and link previews"
Cohesion: 0.33
Nodes (6): Preview pictures, Search and link previews, Shortcuts and open points, Sitemap and robots, Structured data, What is indexed

### Community 143 - "System Integration"
Cohesion: 0.25
Nodes (8): Build mode, MVP: baseline, MVP: home-screen widgets, MVP: Live Activities (iOS) / Live Updates (Android), Permissions etiquette, Post-MVP (documented, not built), Quick actions (built 2026-11-27), System Integration

### Community 144 - "+middleware.ts"
Cohesion: 0.18
Nodes (14): middleware(), MOVED, sitemap(), unstable_settings, FeedRoute(), day(), robotsTxt(), sitemapXml() (+6 more)

### Community 145 - "guest.ts"
Cohesion: 0.06
Nodes (45): Devices, NudgeRoute(), DeviceSync(), SetupGate(), SIGN_IN, answers, device, fresh() (+37 more)

### Community 148 - "site-shot.mjs"
Cohesion: 0.14
Nodes (8): isExpoServer(), mine, servers, lock, [path = 'hallo', out = 'shot.png', ...rest], proc, profile, [w, h, y, wait]

### Community 149 - "app/_layout.tsx"
Cohesion: 0.10
Nodes (28): After the answer: the offer, Android: the plan rides through Play, App banner: the rest of the web app, Conversion: from the vote link to the app, Funnel, Link preview and smart banner, Store links: two env vars, The bridge is the account (+20 more)

### Community 150 - "lib/attest.ts"
Cohesion: 0.27
Nodes (11): verify, AAGUID_DEV, AAGUID_PROD, cbor(), checkPlayVerdict(), NONCE_EXT, PlayVerdict, sha256() (+3 more)

### Community 152 - "program.tsx"
Cohesion: 0.29
Nodes (6): groupProgram(), isLive(), ProgramDay, Slot, slotEnd(), slots

### Community 154 - "updates"
Cohesion: 0.18
Nodes (10): patterns, expo, interval, updates, directory, groups, open-pull-requests-limit, package-ecosystem (+2 more)

### Community 155 - "components/hours.tsx"
Cohesion: 0.17
Nodes (23): Clock, clock(), covers(), formatExceptions(), formatRanges(), Hours, HoursState, hoursState() (+15 more)

### Community 157 - "convex/transit.ts"
Cohesion: 0.11
Nodes (40): round3(), start, BOX, connection(), direct(), GeoHit, inArea(), Itinerary (+32 more)

### Community 158 - "legs.ts"
Cohesion: 0.27
Nodes (8): LegAnswer, arrival(), Ok, ok(), Options, smartMode(), none, unknown

### Community 159 - "metro.config.js"
Cohesion: 0.33
Nodes (5): config, { getSentryExpoConfig }, waiting, @sentry/react-native@~8.28.1, @sentry/react-native

### Community 161 - "way-home.test.ts"
Cohesion: 0.21
Nodes (10): Connection, HomeAnswer, SwipeAway(), leave(), HomeCheck, homeCheck(), LEAVE_BUFFER_MS, MIN_EVENING_MS (+2 more)

### Community 163 - "Sharing & Voting"
Cohesion: 0.25
Nodes (8): Deep links (mitda.de), Guest voting, Measuring, Option A — vote link, Option B — image & text, Share sheet: two options, clear hierarchy, Sharing & Voting, Voting (v3, 2026-11-27)

### Community 164 - "api-check.mjs"
Cohesion: 0.18
Nodes (6): baseline, baselinePath, { breaking, info }, current, entries, root

### Community 165 - "convex/requests.ts"
Cohesion: 0.03
Nodes (121): b64url(), bearer(), liveActivity, post(), challenge, consume, enabled(), record (+113 more)

### Community 166 - "Section"
Cohesion: 0.07
Nodes (65): AdminLinksRoute(), ManageClaimRoute(), ManagePlaceRoute(), ManageTeamRoute(), Field(), Section(), LegalNote(), openLink() (+57 more)

### Community 167 - "content/program.ts"
Cohesion: 0.48
Nodes (5): addDays(), cityDate(), TierProblem, tierProblems(), weekStartOf()

### Community 169 - "Platforms — iOS, Android, Web"
Cohesion: 0.33
Nodes (6): Liquid Glass rules, Material 3 Expressive rules (Android), Navigation structure, Platform targets, Platforms — iOS, Android, Web, Web rules

### Community 170 - "ref_convex_generated_datamodel"
Cohesion: 0.40
Nodes (4): IMAGE_TYPES, MAX_IMAGE_BYTES, pickImage(), storageId()

### Community 171 - "Presse & Posts — articles and Instagram/TikTok posts"
Cohesion: 0.33
Nodes (6): How the preview is read (no key), Not built, Presse & Posts — articles and Instagram/TikTok posts, Risks, What people see, Who adds links

### Community 172 - "alcohol.ts"
Cohesion: 0.50
Nodes (3): BEER_WINE, guessAgeMin(), SPIRITS

### Community 173 - "picks.tsx"
Cohesion: 0.07
Nodes (41): Rail(), StubTile(), categoryColors, railCard, sitePicks, stickerFloat, timelineRow, FeedItem (+33 more)

## Knowledge Gaps
- **10 isolated node(s):** `RFC-1918`, `RFC-5322`, `pendingConfirm`, `ActivityKit`, `SwiftUI` (+5 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1271 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **21 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `convex` connect `feed.ts` to `Message`, `shell.tsx`, `Swap`, `ListRow`, `convex/manage.ts`, `convex/visits.ts`, `guest.ts`, `app/_layout.tsx`, `convex/alerts.ts`, `homeReminders.ts`, `convex/manage.ts`, `package.json`, `convex/lists.ts`, `convex/transit.ts`, `setup/index.tsx`, `Appear`, `venue-form.tsx`, `t`, `convex/requests.ts`, `react`, `Section`, `feed/index.tsx`, `react-native`, `follows.ts`, `event/index.tsx`, `series.tsx`, `server.d.ts`, `redemptions.ts`, `load-test.mjs`, `authUserId`, `event-card.tsx`, `Hype: social proof without numbers`, `use-legs.ts`, `lib/report.ts`, `use-heimweg.ts`, `filters.ts`, `mine.tsx`, `push.ts`, `utils/near.ts`, `utils/seo.ts`, `convex/card.tsx`, `convex/links.ts`, `components/hours.tsx`, `useCity`, `convex/series.ts`?**
  _High betweenness centrality (0.162) - this node is a cross-community bridge._
- **What connects `RFC-1918`, `RFC-5322`, `pendingConfirm` to the rest of the system?**
  _10 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Message` be split into smaller, more focused modules?**
  _Cohesion score 0.05840071877807727 - nodes in this community are weakly interconnected._
- **Why does `t` connect `t` to `Message`, `shell.tsx`, `hero.tsx`, `utils/tips.ts`, `Swap`, `ListRow`, `media.tsx`, `+middleware.ts`, `guest.ts`, `app/_layout.tsx`, `theme.ts`, `components/hours.tsx`, `setup/index.tsx`, `Appear`, `venue-form.tsx`, `react`, `Section`, `feed/index.tsx`, `react-native`, `picks.tsx`, `legal/index.tsx`, `event/index.tsx`, `series.tsx`, `authUserId`, `event-card.tsx`, `Hype: social proof without numbers`, `formatDay`, `loadSaved`, `use-heimweg.ts`, `filters.ts`, `mine.tsx`, `board.tsx`, `site/motion.tsx`, `heimweg.android.ts`, `utils/near.ts`, `utils/seo.ts`, `components/hours.tsx`, `useCity`?**
  _High betweenness centrality (0.098) - this node is a cross-community bridge._
- **Should `shell.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.10184552289815448 - nodes in this community are weakly interconnected._
- **Why does `Brand — mitda` connect `Brand — mitda` to `setup/index.tsx`, `design/README.md`?**
  _High betweenness centrality (0.038) - this node is a cross-community bridge._
- **Should `expo` be split into smaller, more focused modules?**
  _Cohesion score 0.046511627906976744 - nodes in this community are weakly interconnected._