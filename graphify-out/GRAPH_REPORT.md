# Graph Report - chems  (2026-11-28)

## Corpus Check
- 642 files · ~478,043 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 10 file(s) not represented in the graph (top: (none) 5, .podspec 2, .example 1)

## Summary
- 4379 nodes · 17936 edges · 180 communities (159 shown, 21 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 422 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `b2794b05`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- screens/manage/admin/content.tsx
- admin/place.tsx
- PRODUCT.md
- expo
- backend
- Product Brief — "Chems" (working title)
- hero.tsx
- utils/tips.ts
- Button
- tsconfig.json
- build5.py
- i18n/index.ts
- Welcome to your Expo app 👋
- convex/admin.ts
- web-server.mjs
- convex/visits.ts
- TipAnchorModule.kt
- CLAUDE.md
- package.json
- convex
- Auth & Accounts
- convex/alerts.ts
- SKILL.md
- lib/links.ts
- site-shot.mjs
- build4.py
- event-card.tsx
- brand-assets.mjs
- convex/lists.ts
- t
- lib/surprise.ts
- theme.ts
- feed/index.tsx
- use-share-plan.ts
- convex/series.ts
- useRun
- server.js
- lib/program.ts
- build7.py
- structured-data.ts
- utils/near.ts
- Logo — mitda
- Transit — "Wie komm ich heim?"
- Architecture (proposal)
- TipAnchorView
- Weather-aware Suggestions
- HeimwegLiveModule.kt
- build6.py
- legal/index.tsx
- mine.tsx
- with
- with
- event-map.web.tsx
- convex/hype.ts
- site/motion.tsx
- lib/notify.ts
- TipAnchorView
- Venue & Admin Dashboard ("Mein Place")
- { signOut, refreshSession, isAuthenticated }
- series.tsx
- app-store.web.ts
- Product Marketing Context — mitda
- server.d.ts
- The public site: start page, about, venues
- event/index.tsx
- redemptions.ts
- list/index.tsx
- authUserId
- nudge/index.tsx
- lib/again.ts
- ics.ts
- build2.py
- build3.py
- Context
- Age & alcohol
- ThemedText
- cut_saxony.py
- Foundations — Tokens & Brand Layer
- Testing on real devices (no developer accounts)
- Brand — mitda
- HeimwegNotifier.kt
- Hype: social proof without numbers
- manage/index.ts
- en.ts
- timetable
- ref_node_assert
- osmHours.ts
- devDependencies
- Data Model (proposal)
- convex/visits.ts
- use-heimweg.ts
- Legal texts
- filters.ts
- surprise/index.tsx
- board.tsx
- ref_node_fs
- image.tsx
- attestNode.ts
- Motion & Haptics
- .mcp.json
- access.ts
- heimweg-core.test.ts
- run.sh
- heimweg.android.ts
- AGENTS.md
- Social
- Releases and older app builds
- Launch checklist — mitda
- picks.tsx
- pageMeta
- UI consistency: what is still open (2026-11-26)
- pull.test.ts
- ThemedText
- rank.ts
- convex/card.tsx
- convex/links.ts
- Design System — Index & Rules
- app-links.ts
- Platforms — iOS, Android, Web
- use-legs.ts
- Venue dashboard screens ("Mein Place")
- setup/index.tsx
- heimweg-core.ts
- heimweg.ios.ts
- town.ts
- tip-anchor/index.ts
- api-diff.test.mjs
- site/motion.tsx
- Ranking: what gets to whom
- api.js
- de.ts
- Mail
- convex/stock.ts
- guest.ts
- scripts
- use-tonight.ts
- social/index.ts
- convex/drop.ts
- Section
- utils/seo.ts
- System Integration
- +middleware.ts
- i18n/calendar.ts
- i18n/hours.ts
- v/[token].tsx
- i18n/links.ts
- convex/funnel.ts
- use-near.ts
- lib/report.ts
- tonight.ts
- components/hours.tsx
- updates
- lib/hours.ts
- sign.ts
- reminder.ts
- api-check.mjs
- lib/live.ts
- build.py
- way-home.test.ts
- utils/funnel.ts
- Sharing & Voting
- Visits: "Wie war's?"
- Search and link previews
- lib/requests.ts
- content/events.tsx
- use-visit-hint.ts
- Presse & Posts — articles and Instagram/TikTok posts
- dataModel.d.ts
- lib/search.ts
- FollowSheet
- formatEuro
- authReturn.test.ts
- fixed.ts
- (tabs)/_layout.tsx
- i18n/less.ts
- i18n/site.ts
- i18n/tips.ts

## God Nodes (most connected - your core abstractions)
1. `t` - 510 edges
2. `ThemedText()` - 256 edges
3. `Button()` - 190 edges
4. `convex` - 166 edges
5. `react` - 160 edges
6. `expo-router` - 146 edges
7. `react-native` - 144 edges
8. `Section()` - 142 edges
9. `Appear()` - 137 edges
10. `space` - 126 edges

## Surprising Connections (you probably didn't know these)
- `Crew` --references--> `crewOf()`  [INFERRED]
  docs/tech/SOCIAL.md → convex/crew.ts
- `Deals` --references--> `dealTeaser()`  [INFERRED]
  docs/tech/HYPE.md → convex/lib/deals.ts
- `Decisions (owner, 2026-11-26)` --references--> `deviceKey()`  [INFERRED]
  docs/tech/LEGAL.md → convex/lib/device.ts
- `Open before launch` --references--> `deviceKey()`  [INFERRED]
  docs/tech/LEGAL.md → convex/lib/device.ts
- `Where it shows` --references--> `proofOf()`  [INFERRED]
  docs/tech/HYPE.md → convex/lib/hype.ts

## Import Cycles
- None detected.

## Communities (180 total, 21 thin omitted)

### Community 0 - "screens/manage/admin/content.tsx"
Cohesion: 0.06
Nodes (80): AdminDropRoute(), AdminLogRoute(), AdminOrganizerRoute(), ManageTeamRoute(), Chip(), BadgeSpec, pageBottom, DealPreview() (+72 more)

### Community 1 - "admin/place.tsx"
Cohesion: 0.09
Nodes (30): AWARENESS, AwarenessKey, Admin screens, ManagePlaceRoute(), Dropdown(), MenuPill(), LatLng, de (+22 more)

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
Cohesion: 0.15
Nodes (18): siteHero, aspect, fit, Hero(), hm(), Lines(), paused, ProofCard() (+10 more)

### Community 7 - "utils/tips.ts"
Cohesion: 0.19
Nodes (21): native, TipAnchor(), TipAnchorProps, TipSpec, TipSpot(), WelcomeCard(), bump(), claim() (+13 more)

### Community 8 - "Button"
Cohesion: 0.10
Nodes (60): isTonight(), DEFAULT_EVENT_MS, After the answer: the offer, Voting v4 (2026-11-27), MagicLinkRoute(), ShareRoute(), AddToCalendar(), Entry (+52 more)

### Community 9 - "tsconfig.json"
Cohesion: 0.20
Nodes (9): expo/tsconfig.base, compilerOptions, allowImportingTsExtensions, paths, strict, extends, include, @/assets/* (+1 more)

### Community 10 - "build5.py"
Cohesion: 0.12
Nodes (22): add(), ang(), cap(), finger(), hand(), left_n(), lerp(), mark() (+14 more)

### Community 11 - "i18n/index.ts"
Cohesion: 0.06
Nodes (83): api, expo-router, ManageActivityRoute(), ManageHomeRoute(), ManageRedemptionsRoute(), Card(), dateOpts, ListRow() (+75 more)

### Community 12 - "Welcome to your Expo app 👋"
Cohesion: 0.29
Nodes (6): Get a fresh project, Get started, Join the community, Learn more, Other setup steps, Welcome to your Expo app 👋

### Community 13 - "convex/admin.ts"
Cohesion: 0.04
Nodes (148): allPlaces(), approveAllFrom, approveRequest, auditLog, decide(), EVENT_STATUSES, hide, nameOf() (+140 more)

### Community 14 - "web-server.mjs"
Cohesion: 0.22
Nodes (6): client, { createRequestHandler }, dist, expo, port, TYPES

### Community 15 - "convex/visits.ts"
Cohesion: 0.14
Nodes (24): byEvidence(), dedupe(), forWinner(), HINTS, MAX_CARDS, NEAR_M, nightBounds(), pick() (+16 more)

### Community 16 - "TipAnchorModule.kt"
Cohesion: 0.07
Nodes (3): RichTooltip(), TipAnchorModule, TipSpecRecord

### Community 17 - "CLAUDE.md"
Cohesion: 0.29
Nodes (6): Backend changes, Design, graphify, Ownership, Product, Versioning

### Community 18 - "package.json"
Cohesion: 0.04
Nodes (75): dependencies, convex@^1.51.0, @expo/app-integrity@^58.0.2, expo-calendar@~58.0.8, expo-clipboard@~58.0.4, expo-dev-client@~58.0.22, expo-device@~58.0.5, expo-font@~58.0.12 (+67 more)

### Community 19 - "convex"
Cohesion: 0.03
Nodes (129): b64url(), bearer(), liveActivity, post(), challenge, consume, enabled(), record (+121 more)

### Community 21 - "Auth & Accounts"
Cohesion: 0.18
Nodes (11): Account deletion, Auth & Accounts, Backend requirement, Buttons per platform, Deployment env vars (`npx convex env set …`), Email limits, Flows, Nudge (+3 more)

### Community 22 - "convex/alerts.ts"
Cohesion: 0.11
Nodes (33): activations(), check, cleanup, perPlace(), placeName(), self, Activation, Alert (+25 more)

### Community 24 - "lib/links.ts"
Cohesion: 0.25
Nodes (13): decodeEntities(), ENTITIES, handleOf(), hostOf(), MAX_LINKS, MAX_PAGE_BYTES, MAX_TITLE, metaTags() (+5 more)

### Community 25 - "site-shot.mjs"
Cohesion: 0.18
Nodes (5): lock, [path = 'hallo', out = 'shot.png', ...rest], proc, profile, [w, h, y, wait]

### Community 26 - "build4.py"
Cohesion: 0.12
Nodes (28): bounds(), curve(), D(), from_d(), grow(), line(), roundoff(), shrink() (+20 more)

### Community 27 - "event-card.tsx"
Cohesion: 0.21
Nodes (31): Building blocks, DealSticker(), Distance(), useCity(), useNearText(), busyLabel(), phaseLabel(), useDealState() (+23 more)

### Community 28 - "brand-assets.mjs"
Cohesion: 0.22
Nodes (4): canvas(), inner(), require, require

### Community 29 - "convex/lists.ts"
Cohesion: 0.06
Nodes (73): followableOrganizer(), followedIds(), followRow(), mine, publicOrganizer(), removeUserFollows(), rowsOf(), state (+65 more)

### Community 30 - "t"
Cohesion: 0.05
Nodes (55): Components — one of each, Feedback: one rule per outcome, Native adoptions (iOS), Sheet, Component map, BlockedRoute(), ErrorBoundary(), ErrorBoundary() (+47 more)

### Community 31 - "lib/surprise.ts"
Cohesion: 0.06
Nodes (37): build(), buildEvening(), Evening, Leg, legBetween(), meters(), Options, Placed (+29 more)

### Community 32 - "theme.ts"
Cohesion: 0.04
Nodes (131): Reason, expo-glass-effect, expo-symbols, @expo/ui, react, react-native, react-native-reanimated, react-native-safe-area-context (+123 more)

### Community 33 - "feed/index.tsx"
Cohesion: 0.06
Nodes (61): leading(), Motion vocabulary, expo-web-browser, cardSurface, DetailScroll, LinkCardData, Platform, platformIcon (+53 more)

### Community 34 - "use-share-plan.ts"
Cohesion: 0.27
Nodes (8): byKind(), listeners, places, PLAN_MAX, planKinds(), toggle(), togglePlan(), tray

### Community 35 - "convex/series.ts"
Cohesion: 0.14
Nodes (36): eventChanged(), needsReview(), addDays(), fromDay(), isDate(), isTime(), localDate(), nthWeekday() (+28 more)

### Community 36 - "useRun"
Cohesion: 0.11
Nodes (27): Shared layer: gaps found during migration, 5. Haptics, BannedRoute(), HoursThanksRoute(), ReportRoute(), SaveRoute(), ask(), HoldToConfirm() (+19 more)

### Community 37 - "server.js"
Cohesion: 0.05
Nodes (95): offer, townName(), byToken(), cleanup, coordsOf(), get, Item, itemOf() (+87 more)

### Community 38 - "lib/program.ts"
Cohesion: 0.29
Nodes (6): groupProgram(), isLive(), ProgramDay, Slot, slotEnd(), slots

### Community 39 - "build7.py"
Cohesion: 0.15
Nodes (12): rot(), board(), fills(), glyph(), hand(), icon(), in_tile(), in_word() (+4 more)

### Community 40 - "structured-data.ts"
Cohesion: 0.22
Nodes (12): address(), euro(), eventLd(), EventLike, geo(), placeLd(), PlaceLike, priceText() (+4 more)

### Community 41 - "utils/near.ts"
Cohesion: 0.33
Nodes (10): Big sites, useRoute(), byNearest(), entranceFor(), metersBetween(), metersTo(), onSite(), rad() (+2 more)

### Community 42 - "Logo — mitda"
Cohesion: 0.18
Nodes (10): Anatomy, Decided, Editing the logo, Files, Logo — mitda, Parked (backup), Rejected, Rules for the hand (owner feedback) (+2 more)

### Community 43 - "Transit — "Wie komm ich heim?""
Cohesion: 0.13
Nodes (15): Algorithm: "last connection home", Caching and ids, Data, Engine: self-hosted MOTIS, Failure behaviour, First release, Keeping answers correct (freshness), Later (+7 more)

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

### Community 50 - "mine.tsx"
Cohesion: 0.17
Nodes (18): expo-linking@~58.0.17, expo-linking, FollowingScreen(), SavedScreen(), segment, SettingsScreen(), CrewVisibleSwitch(), setHapticsEnabled() (+10 more)

### Community 51 - "with"
Cohesion: 0.06
Nodes (32): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+24 more)

### Community 52 - "with"
Cohesion: 0.08
Nodes (25): env, runs-on, steps, timeout-minutes, EXPO_PUBLIC_CONVEX_HTTP_URL, EXPO_PUBLIC_CONVEX_SITE_URL, EXPO_PUBLIC_CONVEX_URL, EXPO_PUBLIC_WEB_URL (+17 more)

### Community 53 - "event-map.web.tsx"
Cohesion: 0.15
Nodes (32): expo-maps, maplibre-gl, EventMap(), AREA_ALPHA, EventMap(), EventMapProps, EventMap(), PinPicker() (+24 more)

### Community 54 - "convex/hype.ts"
Cohesion: 0.13
Nodes (20): recompute, seen, tonight(), Entry, FLOOR, HALF_LIFE, HYPE, Hype (+12 more)

### Community 55 - "site/motion.tsx"
Cohesion: 0.08
Nodes (28): expo-image, OnSoft, brandBody, categoryColors, CategoryFamily, siteCity, sitePhone, siteType (+20 more)

### Community 56 - "lib/notify.ts"
Cohesion: 0.08
Nodes (33): audience(), flush, isPublic(), stateOf(), Change, changeOf(), DEBOUNCE_MS, Known (+25 more)

### Community 58 - "Venue & Admin Dashboard ("Mein Place")"
Cohesion: 0.14
Nodes (14): Assumptions to validate, Awareness signals, Data, Flows, House organizer, Known limits (v2), New code, Not in v1 (and why) (+6 more)

### Community 60 - "series.tsx"
Cohesion: 0.07
Nodes (86): ManageDealRoute(), ManageDealNewRoute(), ManageEventRoute(), ManageEventNewRoute(), ManageSeriesRoute(), ManageSeriesNewRoute(), Caption(), ChoiceChips() (+78 more)

### Community 62 - "Product Marketing Context — mitda"
Cohesion: 0.12
Nodes (17): Age & alcohol in marketing, Brand Voice, Changelog, Competitive Landscape, Customer Language, Differentiation, Goals, Learnings (+9 more)

### Community 63 - "server.d.ts"
Cohesion: 0.25
Nodes (6): ActionCtx, DatabaseReader, DatabaseWriter, Env, MutationCtx, QueryCtx

### Community 64 - "The public site: start page, about, venues"
Cohesion: 0.17
Nodes (12): Before launch, Counting, Layout and tokens, Motion, Poster by the clock, Proof without numbers we don't have, Rules for the copy, The public site: start page, about, venues (+4 more)

### Community 65 - "event/index.tsx"
Cohesion: 0.08
Nodes (63): dealFor(), useAddToCalendar(), AwarenessList(), SectionHeader(), DecisionLine(), DetailEyebrow(), DetailFooter(), DetailPage() (+55 more)

### Community 66 - "redemptions.ts"
Cohesion: 0.09
Nodes (41): overview, activated(), addDays(), checkId(), CLAIM_MS, dealCap(), DealRules, Fix (+33 more)

### Community 67 - "list/index.tsx"
Cohesion: 0.12
Nodes (31): slide, Page(), PageTitle(), Skeleton(), StatusLine(), SwipeAction(), type, useGate() (+23 more)

### Community 68 - "authUserId"
Cohesion: 0.11
Nodes (43): crewOf(), list, notifyPlan, remove, signals, votesOf(), create, authUserId() (+35 more)

### Community 69 - "nudge/index.tsx"
Cohesion: 0.31
Nodes (9): NudgeRoute(), Nudge(), nudgeState(), saveNudgeState(), canNudge(), dismissed(), NUDGE_TRIGGERS, NudgeState (+1 more)

### Community 70 - "lib/again.ts"
Cohesion: 0.16
Nodes (19): again(), AHEAD, Candidate, Liked, LikedPlace, MAX, night(), Option (+11 more)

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

### Community 76 - "ThemedText"
Cohesion: 0.17
Nodes (38): Screens, Pages, Result, WaitlistRoute(), onPoster, About(), Features(), TileCard() (+30 more)

### Community 77 - "cut_saxony.py"
Cohesion: 0.26
Nodes (8): cut(), stop_times(), fields(), inside(), rows(), write(), CutSaxony, table()

### Community 78 - "Foundations — Tokens & Brand Layer"
Cohesion: 0.12
Nodes (17): Brand colors (hook-only: `useBrand()`), Brand display font, Brand layer: where "playful" lives, Color, Elevation, Foundations — Tokens & Brand Layer, Icons, Imagery (+9 more)

### Community 79 - "Testing on real devices (no developer accounts)"
Cohesion: 0.33
Nodes (5): Android: local build on Windows, Checking the standalone (Release) app without a phone, Daily loop (both platforms), iOS: GitHub Actions + Feather, Testing on real devices (no developer accounts)

### Community 80 - "Brand — mitda"
Cohesion: 0.20
Nodes (10): Brand — mitda, Category colours (owner, 2026-11-27), Colour, Mail (2026-11-28), Name & line, Open, Personality, Reference look: web voting page (+2 more)

### Community 82 - "Hype: social proof without numbers"
Cohesion: 0.17
Nodes (12): Admin, Deals, Deliberately not built, Heute was los, How "hyped" is decided, Hype: social proof without numbers, Live signals, Not built (+4 more)

### Community 83 - "manage/index.ts"
Cohesion: 0.08
Nodes (16): de, en, de, en, de, en, de, en (+8 more)

### Community 84 - "en.ts"
Cohesion: 0.16
Nodes (11): en, en, de, en, de, en, de, en (+3 more)

### Community 85 - "timetable"
Cohesion: 0.12
Nodes (16): sn, geocoding, osm, osr_footpath, reverse_geocoding, url, path, rt (+8 more)

### Community 86 - "ref_node_assert"
Cohesion: 0.09
Nodes (12): known, T, D, NotifyKind, KINDS, manager, owner, when() (+4 more)

### Community 87 - "osmHours.ts"
Cohesion: 0.31
Nodes (8): importOsm, DAYS, metres(), nameMatches(), norm(), parseOpeningHours(), range(), RULE

### Community 88 - "devDependencies"
Cohesion: 0.15
Nodes (13): { defineConfig }, expoConfig, devDependencies, eslint@^9.0.0, eslint-config-expo@~58.0.4, @types/node@^26.6.10, @types/react@~19.3.0, typescript@~6.0.3 (+5 more)

### Community 89 - "Data Model (proposal)"
Cohesion: 0.20
Nodes (10): Core entities, Data Model (proposal), Deal, Opening hours, Programme, Regions, Visibility rules, Shortcuts and open points (+2 more)

### Community 90 - "convex/visits.ts"
Cohesion: 0.17
Nodes (22): tryHit(), nightOf(), askable(), COLLECT_HOURS, duringEvent(), eventEnd(), Hint, isYesterday() (+14 more)

### Community 91 - "use-heimweg.ts"
Cohesion: 0.13
Nodes (22): expo-constants@~58.0.16, expo-notifications@~58.1.10, expo-constants, expo-notifications, canRemind(), connectionOf(), load(), Ref (+14 more)

### Community 92 - "Legal texts"
Cohesion: 0.40
Nodes (5): Decisions (owner, 2026-11-26), Legal texts, Open before launch, Reports, What the texts cover, and why

### Community 93 - "filters.ts"
Cohesion: 0.08
Nodes (49): FeedRange, Region, DayBar(), reasonText(), chips, FilterSheet(), Group(), dateLabel() (+41 more)

### Community 94 - "surprise/index.tsx"
Cohesion: 0.08
Nodes (40): Mode, AppAuthReturn(), ThemedView(), UpdateScreen(), pop, shuffle, useWayHome(), useHomeHint() (+32 more)

### Community 95 - "board.tsx"
Cohesion: 0.20
Nodes (17): siteBoard, FeedItem, Board(), flaps(), head, line, quiet, Row() (+9 more)

### Community 96 - "ref_node_fs"
Cohesion: 0.22
Nodes (5): MAP, out, seen, dir, PATHS

### Community 97 - "image.tsx"
Cohesion: 0.40
Nodes (4): IMAGE_TYPES, MAX_IMAGE_BYTES, pickImage(), storageId()

### Community 98 - "attestNode.ts"
Cohesion: 0.27
Nodes (11): verify, AAGUID_DEV, AAGUID_PROD, cbor(), checkPlayVerdict(), NONCE_EXT, PlayVerdict, sha256() (+3 more)

### Community 99 - "Motion & Haptics"
Cohesion: 0.17
Nodes (12): 1. Should it animate?, 2. Tokens, 3. Transitions, 4. Press & gesture feedback, 6. Reduced motion & accessibility, 7. Performance rules, Delight moments, Motion & Haptics (+4 more)

### Community 101 - "access.ts"
Cohesion: 0.11
Nodes (30): add, drop(), MAX, mine, NONE, put(), remove, what (+22 more)

### Community 102 - "heimweg-core.test.ts"
Cohesion: 0.32
Nodes (6): AndroidSpec, ATTRS, hm(), opts(), STATE, t()

### Community 103 - "run.sh"
Cohesion: 0.83
Nodes (3): serve(), run.sh script, update()

### Community 104 - "heimweg.android.ts"
Cohesion: 0.24
Nodes (9): activeHeimweg(), endHeimweg(), post(), startHeimweg(), updateHeimweg(), androidSpec(), isOver(), clearSaved() (+1 more)

### Community 105 - "AGENTS.md"
Cohesion: 0.29
Nodes (6): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules, Link

### Community 106 - "Social"
Cohesion: 0.15
Nodes (13): Changes to events, Code, Crew, Data, Friend signals, Listen, Look, Offene Runde (+5 more)

### Community 108 - "Releases and older app builds"
Cohesion: 0.33
Nodes (6): 1. The rule: compatible backend, deployed first, 2. Minimum version: the update screen, 3. EAS Update: JS fixes without the store, 4. Version numbers (semver), 5. The API check, Releases and older app builds

### Community 109 - "Launch checklist — mitda"
Cohesion: 0.17
Nodes (12): 0. Order, 1. What to buy, 2. Free accounts and registrations, 3. Legal, 4. Production server, 5. App and repo changes for production, 6. Store listings, 7. Content (+4 more)

### Community 110 - "picks.tsx"
Cohesion: 0.11
Nodes (23): sitePicks, bobs, cluster, ADULT, Categorised, Pick, PICKS, SHELF (+15 more)

### Community 111 - "pageMeta"
Cohesion: 0.23
Nodes (13): generateMetadata(), EventRoute(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), PlaceRoute() (+5 more)

### Community 112 - "UI consistency: what is still open (2026-11-26)"
Cohesion: 0.33
Nodes (6): Layering, Look or behaviour that changed as a side effect (decide: keep or restore), Needs a look on a real device (iOS 26, an older iOS, Android, web; light and dark), Spec still ahead of the code, Tokens still missing, UI consistency: what is still open (2026-11-26)

### Community 113 - "pull.test.ts"
Cohesion: 0.70
Nodes (3): EAGER_PULLS, EAGER_WINDOW_MS, pull()

### Community 114 - "ThemedText"
Cohesion: 0.13
Nodes (34): Icon(), Media(), Sticker(), More(), StubTile(), Panel(), ThemedText(), InterestMarquee() (+26 more)

### Community 116 - "rank.ts"
Cohesion: 0.14
Nodes (17): Proof, hypeWeight(), LESS, PICK_MIN, pickRail(), rank(), Rankable, Ranked (+9 more)

### Community 117 - "convex/card.tsx"
Cohesion: 0.20
Nodes (13): Blobs(), day, euro(), og, PAGES, photo(), Poster(), ready (+5 more)

### Community 118 - "convex/links.ts"
Cohesion: 0.07
Nodes (46): fetchableUrl(), IMAGE_TYPES, imageType(), MAX_IMAGE_BYTES, own(), storageUrl(), WithImage, cleanLink() (+38 more)

### Community 119 - "Design System — Index & Rules"
Cohesion: 0.22
Nodes (9): Design System — Index & Rules, Named anti-patterns (reject in review), Owner decisions (2026-11-25), Owner decisions (2026-11-26), Owner decisions (2026-11-27), Personality, Review checklist (before calling a screen done), The golden rules (+1 more)

### Community 120 - "app-links.ts"
Cohesion: 0.17
Nodes (20): Android: the plan rides through Play, App banner: the rest of the web app, Conversion: from the vote link to the app, Funnel, `/get`: the smart link, Link preview and smart banner, Store links: two env vars, The bridge is the account (+12 more)

### Community 121 - "Platforms — iOS, Android, Web"
Cohesion: 0.33
Nodes (6): Liquid Glass rules, Material 3 Expressive rules (Android), Navigation structure, Platform targets, Platforms — iOS, Android, Web, Web rules

### Community 122 - "use-legs.ts"
Cohesion: 0.27
Nodes (10): answers, carried(), fresh(), keyOf(), LegAsk, ok(), pending, spots() (+2 more)

### Community 123 - "Venue dashboard screens ("Mein Place")"
Cohesion: 0.40
Nodes (4): Form kit (`@/components/form`), Routes (`src/app/manage/**` = thin files, screens live here), Screen pattern, Venue dashboard screens ("Mein Place")

### Community 124 - "setup/index.tsx"
Cohesion: 0.06
Nodes (64): Full-screen brand moments (2026-11-26), Motion vocabulary, AgeRoute(), WelcomeRoute(), BrandMark(), marks, IconButton(), Pop() (+56 more)

### Community 125 - "heimweg-core.ts"
Cohesion: 0.19
Nodes (13): END_AFTER_MS, HeimwegAttributes, LABEL_KEYS, LIVE_TINT, NotificationSpec, parseHeimwegPush(), parseSaved(), parseState() (+5 more)

### Community 126 - "heimweg.ios.ts"
Cohesion: 0.14
Nodes (25): expo-widgets@~58.0.30, expo-widgets, Baked, BAKED_PLACEHOLDER, HeimwegLayout(), HeimwegProps, HeimwegState, Labels (+17 more)

### Community 127 - "town.ts"
Cohesion: 0.13
Nodes (22): core(), localityOf(), metersApart(), metersToRegion(), nearestRegion(), Point, rad(), towns (+14 more)

### Community 128 - "tip-anchor/index.ts"
Cohesion: 0.22
Nodes (7): config, { getDefaultConfig }, waiting, HeimwegLive, HeimwegLiveNative, expo@~58.1.0, expo

### Community 129 - "api-diff.test.mjs"
Cohesion: 0.22
Nodes (9): accepts(), diffApi(), diffArgs(), same(), args(), check(), fn(), num (+1 more)

### Community 130 - "site/motion.tsx"
Cohesion: 0.12
Nodes (25): categoryIcons, brandBodyBold, brandSurface, site, siteMotion, sitePhase, sitePoster, siteShell (+17 more)

### Community 131 - "Ranking: what gets to whom"
Cohesion: 0.33
Nodes (6): Admin, Measuring it, Not built yet, Principle, Ranking: what gets to whom, Where it runs

### Community 132 - "api.js"
Cohesion: 0.13
Nodes (19): Devices, expo-application@~58.1.2, expo-application, convex, RootLayout(), unstable_settings, ClaimGuestVotes(), DeviceSync() (+11 more)

### Community 133 - "de.ts"
Cohesion: 0.18
Nodes (9): de, de, en, de, en, de, en, de (+1 more)

### Community 134 - "Mail"
Cohesion: 0.40
Nodes (4): Mail, One shape, The logo, The mails

### Community 135 - "convex/stock.ts"
Cohesion: 0.10
Nodes (27): assignTowns(), CHEMNITZ_TOWNS, list, reassignTowns, seedChemnitzTowns, townsOf(), ensureHouse(), fromCommons() (+19 more)

### Community 136 - "guest.ts"
Cohesion: 0.10
Nodes (24): expo-secure-store@~58.0.3, expo-sqlite@~58.0.18, expo-secure-store, expo-sqlite, answers, device, fresh(), listeners (+16 more)

### Community 137 - "scripts"
Cohesion: 0.20
Nodes (10): scripts, android, api:check, api:save, deploy:backend, ios, lint, postinstall (+2 more)

### Community 138 - "use-tonight.ts"
Cohesion: 0.27
Nodes (11): clock(), pad(), DealBox(), Busy, dealState(), Window, dealTerms(), Offer (+3 more)

### Community 139 - "social/index.ts"
Cohesion: 0.17
Nodes (8): de, en, de, en, de, en, de, en

### Community 140 - "convex/drop.ts"
Cohesion: 0.14
Nodes (24): adminGet, adminList, candidates, cityBySlug(), current, itemValidator, nextSlot, publish() (+16 more)

### Community 141 - "Section"
Cohesion: 0.09
Nodes (36): AdminContentRoute(), AdminLinksRoute(), AdminPlaceRoute(), ManageSeriesListRoute(), reviewBadge(), Section(), LinkCard(), openLink() (+28 more)

### Community 142 - "utils/seo.ts"
Cohesion: 0.18
Nodes (9): generateMetadata(), InviteRoute(), generateMetadata(), ListRoute(), ConfirmSheet(), clearConfirm(), pendingConfirm, HTTP (+1 more)

### Community 143 - "System Integration"
Cohesion: 0.25
Nodes (8): Build mode, MVP: baseline, MVP: home-screen widgets, MVP: Live Activities (iOS) / Live Updates (Android), Permissions etiquette, Post-MVP (documented, not built), Quick actions (built 2026-11-27), System Integration

### Community 144 - "+middleware.ts"
Cohesion: 0.23
Nodes (12): middleware(), MOVED, sitemap(), unstable_settings, day(), robotsTxt(), sitemapXml(), STATIC_PATHS (+4 more)

### Community 147 - "v/[token].tsx"
Cohesion: 0.20
Nodes (13): EveningRoute(), generateMetadata(), generateMetadata(), plannerOf(), VoteRoute(), eveningTitle(), shareImageAndText(), iosAppId() (+5 more)

### Community 149 - "convex/funnel.ts"
Cohesion: 0.24
Nodes (11): count, dayOf(), last30Days(), picks, report, internalQuery, PICK_KINDS, PICK_STEPS (+3 more)

### Community 150 - "use-near.ts"
Cohesion: 0.17
Nodes (19): expo-location@~58.0.23, expo-location, MapRoute(), LocateButton(), NearHint(), PlacesHeader(), Floating(), useCities() (+11 more)

### Community 151 - "lib/report.ts"
Cohesion: 0.22
Nodes (12): checkReport(), EMAIL_MAX, isEmail(), NO_HOURS, NOT_HELD, NOTE_MAX, ONLY, Reason (+4 more)

### Community 153 - "components/hours.tsx"
Cohesion: 0.30
Nodes (11): Range, weekGroups(), hoursLabel(), HoursPlace, HoursSection(), span(), time(), useLookUp() (+3 more)

### Community 154 - "updates"
Cohesion: 0.18
Nodes (10): patterns, expo, interval, updates, directory, groups, open-pull-requests-limit, package-ecosystem (+2 more)

### Community 155 - "lib/hours.ts"
Cohesion: 0.18
Nodes (20): Clock, covers(), formatExceptions(), formatRanges(), HoursState, hoursState(), minuteOf(), minutes() (+12 more)

### Community 156 - "sign.ts"
Cohesion: 0.29
Nodes (10): daySign(), hmac(), liveCode(), SIGN_COLORS, SignColor, TICK_MS, tickSlot(), WORDS (+2 more)

### Community 157 - "reminder.ts"
Cohesion: 0.05
Nodes (85): attachLiveActivity, check, create, drop, expire, forgetActivity, get, latLng (+77 more)

### Community 158 - "api-check.mjs"
Cohesion: 0.18
Nodes (6): baseline, baselinePath, { breaking, info }, current, entries, root

### Community 159 - "lib/live.ts"
Cohesion: 0.31
Nodes (9): ALMOST_GONE_MAX, ALMOST_GONE_SHARE, almostGone(), CLOSING_SOON_MIN, commitments(), dealLeft(), eventPhase(), STARTING_SOON (+1 more)

### Community 160 - "build.py"
Cohesion: 0.25
Nodes (5): save(), svg(), word(), wordmark(), ymax()

### Community 161 - "way-home.test.ts"
Cohesion: 0.27
Nodes (7): leave(), HomeCheck, homeCheck(), LEAVE_BUFFER_MS, MIN_EVENING_MS, last, NOW

### Community 162 - "utils/funnel.ts"
Cohesion: 0.36
Nodes (7): pickStep(), Pick counts, FunnelStep, shown, SITE, trackPickOpen(), trackPicksShown()

### Community 163 - "Sharing & Voting"
Cohesion: 0.25
Nodes (8): Deep links (mitda.de), Guest voting, Measuring, Option A — vote link, Option B — image & text, Share sheet: two options, clear hierarchy, Sharing & Voting, Voting (v3, 2026-11-27)

### Community 164 - "Visits: "Wie war's?""
Cohesion: 0.25
Nodes (8): Data, Hints, Nochmal?, Open, Privacy, The question, Visits: "Wie war's?", What an answer does

### Community 165 - "Search and link previews"
Cohesion: 0.29
Nodes (7): Metadata, Preview pictures, Search and link previews, Shortcuts and open points, Sitemap and robots, Structured data, What is indexed

### Community 166 - "lib/requests.ts"
Cohesion: 0.47
Nodes (3): Listed, plain(), sameName()

### Community 167 - "content/events.tsx"
Cohesion: 0.27
Nodes (9): ManageEventsRoute(), ManageEvents(), matches(), ProgramSkeleton(), addDays(), cityDate(), TierProblem, tierProblems() (+1 more)

### Community 168 - "use-visit-hint.ts"
Cohesion: 0.47
Nodes (5): wasNear(), noted, useNearHint(), useVisitHint(), Site

### Community 169 - "Presse & Posts — articles and Instagram/TikTok posts"
Cohesion: 0.33
Nodes (6): How the preview is read (no key), Not built, Presse & Posts — articles and Instagram/TikTok posts, Risks, What people see, Who adds links

### Community 170 - "dataModel.d.ts"
Cohesion: 0.40
Nodes (4): DataModel, Doc, Id, TableNames

### Community 171 - "lib/search.ts"
Cohesion: 0.60
Nodes (3): fold(), matches(), MIN_QUERY

### Community 172 - "FollowSheet"
Cohesion: 0.50
Nodes (4): FollowRoute(), FollowSheet(), FollowSwitch(), useFollow()

### Community 173 - "formatEuro"
Cohesion: 0.70
Nodes (3): Strings and errors, formatEuro(), parseEuro()

### Community 175 - "fixed.ts"
Cohesion: 0.83
Nodes (3): landedOf(), rememberOpen(), seenOpen()

## Knowledge Gaps
- **10 isolated node(s):** `RFC-1918`, `RFC-5322`, `ActivityKit`, `SwiftUI`, `TipKit` (+5 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1200 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **21 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `convex` connect `convex` to `screens/manage/admin/content.tsx`, `admin/place.tsx`, `site/motion.tsx`, `api.js`, `convex/stock.ts`, `guest.ts`, `Button`, `use-tonight.ts`, `i18n/index.ts`, `convex/drop.ts`, `convex/admin.ts`, `Section`, `convex/visits.ts`, `utils/seo.ts`, `package.json`, `v/[token].tsx`, `convex/funnel.ts`, `convex/alerts.ts`, `lib/report.ts`, `reminder.ts`, `convex/lists.ts`, `theme.ts`, `feed/index.tsx`, `convex/series.ts`, `useRun`, `server.js`, `use-visit-hint.ts`, `dataModel.d.ts`, `mine.tsx`, `event-map.web.tsx`, `convex/hype.ts`, `lib/notify.ts`, `series.tsx`, `server.d.ts`, `event/index.tsx`, `redemptions.ts`, `list/index.tsx`, `authUserId`, `nudge/index.tsx`, `ThemedText`, `convex/visits.ts`, `use-heimweg.ts`, `filters.ts`, `surprise/index.tsx`, `access.ts`, `convex/card.tsx`, `convex/links.ts`, `use-legs.ts`, `setup/index.tsx`?**
  _High betweenness centrality (0.208) - this node is a cross-community bridge._
- **What connects `RFC-1918`, `RFC-5322`, `ActivityKit` to the rest of the system?**
  _10 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `screens/manage/admin/content.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06472564389697648 - nodes in this community are weakly interconnected._
- **Why does `t` connect `t` to `screens/manage/admin/content.tsx`, `admin/place.tsx`, `site/motion.tsx`, `api.js`, `hero.tsx`, `utils/tips.ts`, `Button`, `use-tonight.ts`, `i18n/index.ts`, `Section`, `utils/seo.ts`, `v/[token].tsx`, `use-near.ts`, `components/hours.tsx`, `event-card.tsx`, `lib/hours.ts`, `theme.ts`, `feed/index.tsx`, `useRun`, `server.js`, `content/events.tsx`, `FollowSheet`, `(tabs)/_layout.tsx`, `legal/index.tsx`, `mine.tsx`, `event-map.web.tsx`, `site/motion.tsx`, `series.tsx`, `event/index.tsx`, `list/index.tsx`, `nudge/index.tsx`, `ThemedText`, `ref_node_assert`, `use-heimweg.ts`, `filters.ts`, `surprise/index.tsx`, `board.tsx`, `heimweg.android.ts`, `picks.tsx`, `pageMeta`, `ThemedText`, `app-links.ts`, `setup/index.tsx`, `heimweg.ios.ts`?**
  _High betweenness centrality (0.111) - this node is a cross-community bridge._
- **Should `admin/place.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.08912655971479501 - nodes in this community are weakly interconnected._
- **Why does `expo-router` connect `i18n/index.ts` to `screens/manage/admin/content.tsx`, `admin/place.tsx`, `site/motion.tsx`, `api.js`, `hero.tsx`, `Button`, `Section`, `utils/seo.ts`, `package.json`, `v/[token].tsx`, `use-near.ts`, `components/hours.tsx`, `t`, `theme.ts`, `feed/index.tsx`, `useRun`, `content/events.tsx`, `FollowSheet`, `(tabs)/_layout.tsx`, `legal/index.tsx`, `mine.tsx`, `site/motion.tsx`, `series.tsx`, `event/index.tsx`, `list/index.tsx`, `nudge/index.tsx`, `ThemedText`, `use-heimweg.ts`, `filters.ts`, `surprise/index.tsx`, `board.tsx`, `pageMeta`, `app-links.ts`, `setup/index.tsx`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Should `expo` be split into smaller, more focused modules?**
  _Cohesion score 0.046511627906976744 - nodes in this community are weakly interconnected._