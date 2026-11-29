# Graph Report - chems  (2026-11-29)

## Corpus Check
- 814 files · ~606,906 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: (none) 5, .podspec 2, .example 1)

## Summary
- 5683 nodes · 24169 edges · 185 communities (162 shown, 23 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 623 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `698ef5e9`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Section
- t
- expo
- backend
- Product Brief — "Chems" (working title)
- Button
- adminContent.ts
- convex/crew.ts
- tsconfig.json
- build5.py
- reminder.ts
- Welcome to your Expo app 👋
- picks-filter.ts
- form.tsx
- time.ts
- TipAnchorModule.kt
- CLAUDE.md
- ListRow
- shell.tsx
- COMPONENTS.md
- Auth & Accounts
- convex/alerts.ts
- SKILL.md
- app-links.ts
- use-legs.ts
- build4.py
- board.tsx
- share/index.tsx
- convex
- finds.ts
- lib/surprise.ts
- round-core.ts
- guest.ts
- Brand — mitda
- i18n/index.ts
- ThemedText
- screens/manage/admin/finds.tsx
- screens/manage/admin/index.tsx
- build7.py
- lib/hype.ts
- categoryColor
- Logo — mitda
- Transit — "Wie komm ich heim?"
- Architecture (proposal)
- TipAnchorView
- Weather-aware Suggestions
- HeimwegLiveModule.kt
- build6.py
- use-city.ts
- Swap
- with
- with
- Social
- event-card.tsx
- Hype: social proof without numbers
- components/motion.tsx
- TipAnchorView
- requireUser
- { signOut, refreshSession, isAuthenticated }
- social.ts
- app-store.web.ts
- Product Marketing Context — mitda
- convex/series.ts
- The public site: start page, about, venues
- api-check.mjs
- redemptions.ts
- load-test.mjs
- plans.ts
- round/index.tsx
- use-nudge.ts
- ics.ts
- build2.py
- build3.py
- Context
- useRun
- de.ts
- cut_saxony.py
- ref_node_assert
- Testing on real devices (no developer accounts)
- Foundations — Tokens & Brand Layer
- HeimwegNotifier.kt
- Sharing & Voting
- manage/index.ts
- liveActivityKit
- timetable
- venue.tsx
- mine.tsx
- TipAnchorModule.swift
- Motion & Haptics
- heimweg.android.ts
- use-heimweg.ts
- Legal texts
- round-live-sync.tsx
- convex/rounds.ts
- +middleware.ts
- use-near.ts
- lib/again.ts
- convex/card.tsx
- convex/live.ts
- .mcp.json
- ux-drive.mjs
- place/index.tsx
- run.sh
- ScreenMessage
- app-links.ts
- lib/stock.ts
- Releases and older app builds
- Launch checklist — mitda
- utils/seo.ts
- Data Model (proposal)
- Sticker
- +html.tsx
- utils/near.ts
- RouteError
- heimweg-core.ts
- store
- Android and web: design and UX audit, what is still open (2026-11-29)
- brand-assets.mjs
- theme.ts
- view.tsx
- extract.ts
- filters.ts
- env
- Touchable
- convex_generated_server_queryctx
- lib/attest.ts
- api-diff.test.mjs
- sign-in.tsx
- Error reports (GlitchTip)
- noindex
- lib/journey.ts
- map/index.tsx
- build.py
- lib/report.ts
- scripts
- version-check.mjs
- social/index.ts
- use-visit-hint.ts
- hero-proofs.ts
- auth.ts
- System Integration
- legs.ts
- round-live.ios.ts
- structured-data.ts
- content/program.ts
- MAIL.md
- app/_layout.tsx
- Story
- inbound.ts
- lib/program.ts
- useStackScreenOptions
- updates
- manage/hours.tsx
- way-home.test.ts
- convex/transit.ts
- mail.ts
- error-reports.ts
- Visits: "Wie war's?"
- sign.ts
- error.ts
- web-server.mjs
- pick-image.ts
- HOUR
- haptics-android.ts
- AdminContent
- server.d.ts
- manage/inbox.ts
- convex/manage.ts
- android
- manage/team.ts
- Ranking: what gets to whom
- i18n/links.ts
- i18n/visits.ts
- Age & alcohol
- Technical Documentation — Index
- AGENTS.md
- icon-glyphs.web.ts
- i18n/report.ts
- tonight.ts
- knip.json
- glyphs
- i18n/less.ts

## God Nodes (most connected - your core abstractions)
1. `t` - 724 edges
2. `ThemedText()` - 298 edges
3. `Button()` - 232 edges
4. `convex` - 199 edges
5. `react` - 196 edges
6. `expo-router` - 180 edges
7. `react-native` - 177 edges
8. `Appear()` - 174 edges
9. `Section()` - 173 edges
10. `space` - 151 edges

## Surprising Connections (you probably didn't know these)
- `Convex data access` --references--> `Input`  [INFERRED]
  docs/audit/2026-11-29-code-audit.md → convex/series.ts
- `6. Reduced motion & accessibility` --references--> `useStackScreenOptions()`  [INFERRED]
  docs/design/MOTION.md → src/constants/theme.ts
- `MVP: Live Activities (iOS) / Live Updates (Android)` --references--> `leaveAt()`  [INFERRED]
  docs/design/SYSTEM_INTEGRATION.md → convex/lib/reminder.ts
- `Layout and tokens` --references--> `pageMeta()`  [INFERRED]
  docs/tech/SITE.md → src/utils/seo.ts
- `4. Press & gesture feedback` --references--> `Touchable()`  [INFERRED]
  docs/design/MOTION.md → src/components/touchable.tsx

## Import Cycles
- 2-file cycle: `src/screens/manage/admin/panes.tsx -> src/screens/manage/admin/search/bar.tsx -> src/screens/manage/admin/panes.tsx`
- 2-file cycle: `src/screens/manage/admin/panes.tsx -> src/screens/manage/admin/search/frame.tsx -> src/screens/manage/admin/panes.tsx`
- 2-file cycle: `convex/crew.ts -> convex/visits.ts -> convex/crew.ts`
- 3-file cycle: `src/screens/manage/admin/panes.tsx -> src/screens/manage/admin/search/frame.tsx -> src/screens/manage/admin/search/results.tsx -> src/screens/manage/admin/panes.tsx`

## Communities (185 total, 23 thin omitted)

### Community 0 - "Section"
Cohesion: 0.06
Nodes (73): fill(), AdminDropRoute(), AdminLinksRoute(), AdminLogRoute(), AdminOrganizerRoute(), AdminRepliesRoute(), openLink(), sourceText() (+65 more)

### Community 1 - "t"
Cohesion: 0.04
Nodes (96): 5. Haptics, BannedRoute(), generateMetadata(), generateMetadata(), FollowRoute(), generateMetadata(), generateMetadata(), generateMetadata() (+88 more)

### Community 3 - "expo"
Cohesion: 0.04
Nodes (45): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, blockedPermissions, intentFilters, package (+37 more)

### Community 4 - "backend"
Cohesion: 0.08
Nodes (23): condition, environment, healthcheck, image, ports, stop_grace_period, stop_signal, volumes (+15 more)

### Community 5 - "Product Brief — "Chems" (working title)"
Cohesion: 0.09
Nodes (23): 10. Weak spots & risks, 11. Metrics & gates (no monetisation before gates), 12. Monetisation (after gates), 13. Growth, 14. Open decisions (owner), 15. Research notes (2026-11-25), 1. One-liner, 2. Competitive landscape (+15 more)

### Community 6 - "Button"
Cohesion: 0.06
Nodes (104): Component map, ManageActivityRoute(), ManageTeamRoute(), Button(), Section(), Appear(), LatLng, DealPreview() (+96 more)

### Community 7 - "adminContent.ts"
Cohesion: 0.03
Nodes (173): approveAllFrom, approvedEdit(), approveRequest, auditLog, dealOut(), decide(), EVENT_STATUSES, eventOut() (+165 more)

### Community 8 - "convex/crew.ts"
Cohesion: 0.21
Nodes (24): again, cleanup, crewOf(), eventLine(), joinOut, list, matesOf(), namesOf() (+16 more)

### Community 9 - "tsconfig.json"
Cohesion: 0.20
Nodes (9): expo/tsconfig.base, compilerOptions, allowImportingTsExtensions, paths, strict, extends, include, @/assets/* (+1 more)

### Community 10 - "build5.py"
Cohesion: 0.12
Nodes (22): add(), ang(), cap(), finger(), hand(), left_n(), lerp(), mark() (+14 more)

### Community 11 - "reminder.ts"
Cohesion: 0.09
Nodes (46): attachLiveActivity, check, create, drop, expire, forgetActivity, get, latLng (+38 more)

### Community 12 - "Welcome to your Expo app 👋"
Cohesion: 0.29
Nodes (6): Get a fresh project, Get started, Join the community, Learn more, Other setup steps, Welcome to your Expo app 👋

### Community 13 - "picks-filter.ts"
Cohesion: 0.18
Nodes (10): Categorised, Pick, PICKS, SHELF, shelfOf(), shown(), stickersOf(), week (+2 more)

### Community 14 - "form.tsx"
Cohesion: 0.05
Nodes (100): Admin screens, Programm (event form), ManageDealRoute(), ManageDealNewRoute(), ManageEventRoute(), ManageEventNewRoute(), ManageSeriesRoute(), ManageSeriesNewRoute() (+92 more)

### Community 15 - "time.ts"
Cohesion: 0.04
Nodes (105): coverageOf(), stageAtOf(), venue, venues, venueStage(), noteMates(), build(), tick (+97 more)

### Community 16 - "TipAnchorModule.kt"
Cohesion: 0.07
Nodes (3): RichTooltip(), TipAnchorModule, TipSpecRecord

### Community 17 - "CLAUDE.md"
Cohesion: 0.29
Nodes (6): Backend changes, Design, graphify, Ownership, Product, Versioning

### Community 18 - "ListRow"
Cohesion: 0.08
Nodes (59): AdminNumbersRoute(), ManageClaimRoute(), ManageEventsRoute(), ManageGuideRoute(), ManageHomeRoute(), ManageRedemptionsRoute(), ManageSeriesListRoute(), ListRow() (+51 more)

### Community 19 - "shell.tsx"
Cohesion: 0.11
Nodes (62): Screens, Pages, generateMetadata(), Result, WaitlistRoute(), RootError(), About(), Chapter() (+54 more)

### Community 20 - "COMPONENTS.md"
Cohesion: 0.15
Nodes (12): Layering, Look or behaviour that changed as a side effect (decide: keep or restore), Needs a look on a real device (iOS 26, an older iOS, Android, web; light and dark), Spec still ahead of the code, Tokens still missing, UI consistency: what is still open (2026-11-26), Liquid Glass rules, Material 3 Expressive rules (Android) (+4 more)

### Community 21 - "Auth & Accounts"
Cohesion: 0.18
Nodes (11): Account deletion, Auth & Accounts, Backend requirement, Buttons per platform, Deployment env vars (`npx convex env set …`), Email limits, Flows, Nudge (+3 more)

### Community 22 - "convex/alerts.ts"
Cohesion: 0.11
Nodes (32): activations(), check, cleanup, perPlace(), placeName(), Activation, Alert, atLimit() (+24 more)

### Community 24 - "app-links.ts"
Cohesion: 0.10
Nodes (29): After the answer: the offer, Android: the plan rides through Play, App banner: the rest of the web app, Conversion: from the vote link to the app, Funnel, `/get`: the smart link, Link preview and smart banner, Store links: two env vars (+21 more)

### Community 25 - "use-legs.ts"
Cohesion: 0.18
Nodes (13): LatLng, answers, Ask, carried(), keyOf(), LegAsk, LegOptions, minute() (+5 more)

### Community 26 - "build4.py"
Cohesion: 0.12
Nodes (28): bounds(), curve(), D(), from_d(), grow(), line(), roundoff(), shrink() (+20 more)

### Community 27 - "board.tsx"
Cohesion: 0.21
Nodes (15): siteBoard, Board(), flaps(), head, line, quiet, Row(), boardList() (+7 more)

### Community 28 - "share/index.tsx"
Cohesion: 0.03
Nodes (85): { defineConfig }, expoConfig, dependencies, convex@^1.51.0, expo-apple-authentication@~58.0.3, expo-calendar@~58.0.8, expo-clipboard@~58.0.4, expo-dev-client@~58.0.22 (+77 more)

### Community 29 - "convex"
Cohesion: 0.03
Nodes (161): cityEvents(), find, Hit, assignTowns(), CHEMNITZ_TOWNS, list, reassignTowns, seedChemnitzTowns (+153 more)

### Community 30 - "finds.ts"
Cohesion: 0.03
Nodes (104): allPlaces(), BROWSER, Element, failed, ingest, ingestSpots, OSM_CATEGORY, SCHEMA (+96 more)

### Community 31 - "lib/surprise.ts"
Cohesion: 0.06
Nodes (40): build(), buildEvening(), Evening, isPub(), Leg, legBetween(), meters(), Options (+32 more)

### Community 32 - "round-core.ts"
Cohesion: 0.14
Nodes (23): LIVE_NAME, liveEndsAt(), liveWindow(), parseRoundPush(), roundLivePayload(), RoundLiveState, safe(), state (+15 more)

### Community 33 - "guest.ts"
Cohesion: 0.10
Nodes (22): expo-secure-store@~58.0.3, expo-sqlite@~58.0.18, expo-secure-store, expo-sqlite, useLookUp(), device, Birth, birthYears() (+14 more)

### Community 34 - "Brand — mitda"
Cohesion: 0.18
Nodes (11): Brand — mitda, Category colours (owner, 2026-11-27), Colour, Full-screen brand moments (2026-11-26), Mail (2026-11-28), Name & line, Open, Personality (+3 more)

### Community 35 - "i18n/index.ts"
Cohesion: 0.05
Nodes (87): api, CITY_TZ, Voting v4 (2026-11-27), PlaceRoute(), TabsLayout(), unstable_settings, pictureFor(), pictures (+79 more)

### Community 36 - "ThemedText"
Cohesion: 0.06
Nodes (84): react-native, AvatarStack(), Badge(), againFmt, Deal, DealBox(), DealTicket(), DealTiers() (+76 more)

### Community 37 - "screens/manage/admin/finds.tsx"
Cohesion: 0.19
Nodes (24): AdminSourceRoute(), AdminFinds(), AdminSource(), category(), changes(), editPath(), f(), field() (+16 more)

### Community 38 - "screens/manage/admin/index.tsx"
Cohesion: 0.11
Nodes (35): AdminInboxRoute(), Chip(), BadgeSpec, CardKeys, drop(), dropKey(), Entry, EntryOf (+27 more)

### Community 39 - "build7.py"
Cohesion: 0.15
Nodes (12): rot(), board(), fills(), glyph(), hand(), icon(), in_tile(), in_word() (+4 more)

### Community 40 - "lib/hype.ts"
Cohesion: 0.10
Nodes (20): Entry, FLOOR, HALF_LIFE, HYPE, Hype, HypeOverride, NEW_FOR, OPEN_WEIGHT (+12 more)

### Community 41 - "categoryColor"
Cohesion: 0.13
Nodes (39): expo-maps, maplibre-gl, EventMap(), AREA_ALPHA, EventMap(), EventMapProps, EventMap(), none (+31 more)

### Community 42 - "Logo — mitda"
Cohesion: 0.18
Nodes (10): Anatomy, Decided, Editing the logo, Files, Logo — mitda, Parked (backup), Rejected, Rules for the hand (owner feedback) (+2 more)

### Community 43 - "Transit — "Wie komm ich heim?""
Cohesion: 0.17
Nodes (12): Algorithm: "last connection home", Caching and ids, Data, Engine: self-hosted MOTIS, First release, Keeping answers correct (freshness), Later, Measured 2026-11-26 (MOTIS v2.11.4, Docker, Saxony cut + Saxony OSM) (+4 more)

### Community 44 - "Architecture (proposal)"
Cohesion: 0.20
Nodes (10): Organizer, Architecture (proposal), Auth model, Background job rules, Compliance checklist (must exist before public launch), Components, Local development, Location (+2 more)

### Community 46 - "Weather-aware Suggestions"
Cohesion: 0.25
Nodes (8): Classification per time window, Data requirement, Data source, Failure behaviour, Implementation (v1, 2026-11-26), Pipeline, Ranking effect, Weather-aware Suggestions

### Community 48 - "build6.py"
Cohesion: 0.19
Nodes (14): board(), both(), clearance(), seg(), flat(), icon(), in_tile(), in_word() (+6 more)

### Community 49 - "use-city.ts"
Cohesion: 0.16
Nodes (15): DEFAULT_CITY, slug, centreOut(), FALLBACK_CENTER, FeedItem, FIT_MIN_M, fromCentre(), metresToLat() (+7 more)

### Community 50 - "Swap"
Cohesion: 0.06
Nodes (66): Card(), SectionHeader(), Swap(), SaveShareRow(), WebHomeMark(), pop, shuffle, useHomeStop() (+58 more)

### Community 51 - "with"
Cohesion: 0.06
Nodes (34): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+26 more)

### Community 52 - "with"
Cohesion: 0.08
Nodes (25): env, runs-on, steps, timeout-minutes, EXPO_PUBLIC_CONVEX_HTTP_URL, EXPO_PUBLIC_CONVEX_SITE_URL, EXPO_PUBLIC_CONVEX_URL, EXPO_PUBLIC_WEB_URL (+17 more)

### Community 53 - "Social"
Cohesion: 0.14
Nodes (14): Changes to events, Code, Crew, Data, Folgen, Friend signals, Listen, Look (+6 more)

### Community 54 - "event-card.tsx"
Cohesion: 0.06
Nodes (108): ADULT_CATEGORIES, dealFor(), fitsAge(), isTonight(), Client UI and hooks, High, Building blocks, Code (+100 more)

### Community 55 - "Hype: social proof without numbers"
Cohesion: 0.17
Nodes (12): Admin, Deals, Deliberately not built, Heute was los, How "hyped" is decided, Hype: social proof without numbers, Live signals, Not built (+4 more)

### Community 56 - "components/motion.tsx"
Cohesion: 0.05
Nodes (91): Known and not fixed, Motion vocabulary, Roles, Motion vocabulary, expo-glass-effect, expo-status-bar, react-native-reanimated, react-native-safe-area-context (+83 more)

### Community 58 - "requireUser"
Cohesion: 0.09
Nodes (36): add, drop(), MAX, NONE, put(), remove, what, membershipOf() (+28 more)

### Community 60 - "social.ts"
Cohesion: 0.12
Nodes (25): publish(), publishDue, checkMeet(), checkRound(), checkTags(), DEFAULT_LIST, hasItem(), isSay() (+17 more)

### Community 62 - "Product Marketing Context — mitda"
Cohesion: 0.12
Nodes (17): Age & alcohol in marketing, Brand Voice, Changelog, Competitive Landscape, Customer Language, Differentiation, Goals, Learnings (+9 more)

### Community 63 - "convex/series.ts"
Cohesion: 0.07
Nodes (62): audience(), eventChanged(), flush, isPublic(), stateOf(), isClaimable(), marksUnseen(), needsReview() (+54 more)

### Community 64 - "The public site: start page, about, venues"
Cohesion: 0.17
Nodes (12): Before launch, Counting, Layout and tokens, Motion, Poster by the clock, Proof without numbers we don't have, Rules for the copy, The public site: start page, about, venues (+4 more)

### Community 65 - "api-check.mjs"
Cohesion: 0.20
Nodes (6): baseline, baselinePath, { breaking, info }, current, entries, root

### Community 66 - "redemptions.ts"
Cohesion: 0.07
Nodes (65): crewsOf(), recompute, tonight(), dealAgeMin(), levels(), ALMOST_GONE_MAX, ALMOST_GONE_SHARE, almostGone() (+57 more)

### Community 67 - "load-test.mjs"
Cohesion: 0.12
Nodes (23): all, argv, CITY, errors, fail(), flag(), guest(), ipOf() (+15 more)

### Community 68 - "plans.ts"
Cohesion: 0.13
Nodes (41): byToken(), mine, remove, setMode, authUserId(), atOn(), checkName(), checkToken() (+33 more)

### Community 69 - "round/index.tsx"
Cohesion: 0.12
Nodes (27): MEET_LEAD_DEFAULT, ROUND_TAGS, ROUND_TAGS_MAX, SIGNS, Stepper(), currentOffer(), Offer, redeemCode (+19 more)

### Community 70 - "use-nudge.ts"
Cohesion: 0.21
Nodes (13): generateMetadata(), NudgeRoute(), generateMetadata(), WelcomeRoute(), useNudge(), Nudge(), nudgeState(), saveNudgeState() (+5 more)

### Community 71 - "ics.ts"
Cohesion: 0.24
Nodes (8): RFC-5545, addToCalendar(), CalendarEntry, icsFor(), entry, stamp, text(), utc()

### Community 72 - "build2.py"
Cohesion: 0.29
Nodes (7): face(), lockup(), m_path(), save(), stickers(), svg(), wordmark_units()

### Community 73 - "build3.py"
Cohesion: 0.29
Nodes (5): card(), save(), svg(), symbol(), word()

### Community 75 - "useRun"
Cohesion: 0.09
Nodes (45): TIERS, Shared layer: gaps found during migration, ManagePlaceRoute(), MenuPill(), Picture(), PlacePreview(), fade(), useRun() (+37 more)

### Community 76 - "de.ts"
Cohesion: 0.11
Nodes (24): de, en, de, en, de, en, de, en (+16 more)

### Community 77 - "cut_saxony.py"
Cohesion: 0.26
Nodes (8): cut(), stop_times(), fields(), inside(), rows(), write(), CutSaxony, table()

### Community 78 - "ref_node_assert"
Cohesion: 0.07
Nodes (16): appReturnUrl(), known, T, D, MAX_TRIES, row, NotifyKind, KINDS (+8 more)

### Community 79 - "Testing on real devices (no developer accounts)"
Cohesion: 0.29
Nodes (6): Android: GitHub Actions, Android: local build on Windows, Checking the standalone (Release) app without a phone, Daily loop (both platforms), iOS: GitHub Actions + Feather, Testing on real devices (no developer accounts)

### Community 80 - "Foundations — Tokens & Brand Layer"
Cohesion: 0.14
Nodes (14): Brand colors (hook-only: `useBrand()`), Brand display font, Brand layer: where "playful" lives, Color, Elevation, Foundations — Tokens & Brand Layer, Icons, Imagery (+6 more)

### Community 82 - "Sharing & Voting"
Cohesion: 0.25
Nodes (8): Deep links (mitda.de), Guest voting, Measuring, Option A — vote link, Option B — image & text, Share sheet: two options, clear hierarchy, Sharing & Voting, Voting (v3, 2026-11-27)

### Community 83 - "manage/index.ts"
Cohesion: 0.07
Nodes (20): de, en, de, en, de, en, de, en (+12 more)

### Community 84 - "liveActivityKit"
Cohesion: 0.14
Nodes (13): HeimwegLive, HeimwegLiveNative, native, TipAnchorProps, TipSpec, expo@~58.1.0, expo-widgets@~58.0.30, expo (+5 more)

### Community 85 - "timetable"
Cohesion: 0.12
Nodes (16): sn, geocoding, osm, osr_footpath, reverse_geocoding, url, path, rt (+8 more)

### Community 86 - "venue.tsx"
Cohesion: 0.19
Nodes (15): BlobName, groups(), reachOf(), stuckFor(), CREW, Level, LEVELS, Note() (+7 more)

### Community 87 - "mine.tsx"
Cohesion: 0.22
Nodes (15): expo-notifications@~58.1.10, expo-notifications, segment, SettingsScreen(), setHapticsEnabled(), Appearance, applyAppearance(), hapticsOn() (+7 more)

### Community 88 - "TipAnchorModule.swift"
Cohesion: 0.10
Nodes (9): ActivityKit, ExpoModulesCore, HeimwegLiveModule, AnchorTip, TipAnchorModule, TipSpecRecord, SwiftUI, TipKit (+1 more)

### Community 89 - "Motion & Haptics"
Cohesion: 0.17
Nodes (12): 1. Should it animate?, 2. Tokens, 3. Transitions, 4. Press & gesture feedback, 6. Reduced motion & accessibility, 7. Performance rules, Delight moments, Motion & Haptics (+4 more)

### Community 90 - "heimweg.android.ts"
Cohesion: 0.12
Nodes (28): accentHex, Baked, BAKED_PLACEHOLDER, HeimwegLayout(), HeimwegProps, activeHeimweg(), endHeimweg(), post() (+20 more)

### Community 91 - "use-heimweg.ts"
Cohesion: 0.26
Nodes (14): expo-constants@~58.0.16, expo-constants, canRemind(), connectionOf(), load(), Ref, saveRef(), useHeimweg() (+6 more)

### Community 92 - "Legal texts"
Cohesion: 0.40
Nodes (5): Decisions (owner, 2026-11-26), Legal texts, Open before launch, Reports, What the texts cover, and why

### Community 93 - "round-live-sync.tsx"
Cohesion: 0.19
Nodes (20): endRoundLive(), handleRoundPush(), onRoundActivityToken(), roundLiveSaved(), roundLiveShown(), roundLiveSupported(), startRoundLive(), queue (+12 more)

### Community 94 - "convex/rounds.ts"
Cohesion: 0.19
Nodes (27): pushTo(), isExpoToken(), meetAtOf(), adminClose, answer, cleanup, endLive(), forgetLive (+19 more)

### Community 95 - "+middleware.ts"
Cohesion: 0.23
Nodes (12): 6. Dead code and dependencies, middleware(), MOVED, sitemap(), unstable_settings, day(), robotsTxt(), sitemapXml() (+4 more)

### Community 96 - "use-near.ts"
Cohesion: 0.16
Nodes (13): answers, device, UNKNOWN, enable(), initial, read(), refresh(), State (+5 more)

### Community 97 - "lib/again.ts"
Cohesion: 0.07
Nodes (40): offer, again(), AHEAD, Candidate, Liked, LikedPlace, MAX, night() (+32 more)

### Community 98 - "convex/card.tsx"
Cohesion: 0.19
Nodes (12): day, og, PAGES, photo(), Poster(), ready, render, require (+4 more)

### Community 99 - "convex/live.ts"
Cohesion: 0.31
Nodes (15): ageOf(), isAdult(), rounds, blocked(), crewIds(), crewSees(), forEvent, get (+7 more)

### Community 101 - "ux-drive.mjs"
Cohesion: 0.08
Nodes (21): AI personas (UX), Load (backend), Simulated users: AI personas and load, connect(), launchChrome(), lock, [path = 'hallo', out = 'shot.png', ...rest], profile (+13 more)

### Community 102 - "place/index.tsx"
Cohesion: 0.09
Nodes (63): expo-web-browser, RoundRoute(), AwarenessList(), ActionBar(), CancelledLine(), DecisionLine(), DetailEyebrow(), DetailFooter() (+55 more)

### Community 103 - "run.sh"
Cohesion: 0.83
Nodes (3): serve(), run.sh script, update()

### Community 104 - "ScreenMessage"
Cohesion: 0.15
Nodes (12): app, @convex-dev/auth@^2.1.0, @convex-dev/auth, BlockedRoute(), generateMetadata(), generateMetadata(), NotFound(), generateMetadata() (+4 more)

### Community 105 - "app-links.ts"
Cohesion: 0.16
Nodes (15): PICK_KINDS, PICK_STEPS, PickKind, pickReport(), pickStep(), FUNNEL_STEPS, Pick counts, FunnelStep (+7 more)

### Community 106 - "lib/stock.ts"
Cohesion: 0.17
Nodes (16): fromCommons(), Meta, Page, pickStock(), plain(), searchUrl(), Stock, termFor() (+8 more)

### Community 108 - "Releases and older app builds"
Cohesion: 0.33
Nodes (6): 1. The rule: compatible backend, deployed first, 2. Minimum version: the update screen, 3. EAS Update: JS fixes without the store, 4. Version numbers (semver), 5. The API check, Releases and older app builds

### Community 109 - "Launch checklist — mitda"
Cohesion: 0.17
Nodes (12): 0. Order, 1. What to buy, 2. Free accounts and registrations, 3. Legal, 4. Production server, 5. App and repo changes for production, 6. Store listings, 7. Content (+4 more)

### Community 110 - "utils/seo.ts"
Cohesion: 0.10
Nodes (33): generateMetadata(), EventRoute(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata() (+25 more)

### Community 111 - "Data Model (proposal)"
Cohesion: 0.18
Nodes (11): Awareness signals, Core entities, Data Model (proposal), Deal, Opening hours, Programme, Regions, Visibility rules (+3 more)

### Community 112 - "Sticker"
Cohesion: 0.33
Nodes (6): labelOf(), markOf(), Sticker(), StickerRoom(), Stickers(), Throw()

### Community 113 - "+html.tsx"
Cohesion: 0.20
Nodes (9): @expo-google-fonts/dm-sans@^0.4.2, @expo-google-fonts/unbounded@^0.4.1, @expo-google-fonts/dm-sans, @expo-google-fonts/unbounded, FONT_CSS, FONTS, has(), Root() (+1 more)

### Community 114 - "utils/near.ts"
Cohesion: 0.17
Nodes (19): core(), localityOf(), metersToRegion(), nearestRegion(), Point, towns, townOf(), Geo (+11 more)

### Community 116 - "RouteError"
Cohesion: 0.11
Nodes (17): ErrorBoundary(), generateMetadata(), ErrorBoundary(), RedeemRoute(), ErrorBoundary(), generateMetadata(), ErrorBoundary(), FeedRoute() (+9 more)

### Community 117 - "heimweg-core.ts"
Cohesion: 0.19
Nodes (14): AndroidSpec, LABEL_KEYS, labels(), NotificationSpec, parseHeimwegPush(), parseSaved(), parseState(), pushData() (+6 more)

### Community 118 - "store"
Cohesion: 0.22
Nodes (12): Devices, @expo/app-integrity@^58.0.2, expo-application@~58.1.2, @expo/app-integrity, expo-application, DeviceSync(), landedOf(), rememberOpen() (+4 more)

### Community 119 - "Android and web: design and UX audit, what is still open (2026-11-29)"
Cohesion: 0.40
Nodes (4): Android and web: design and UX audit, what is still open (2026-11-29), Not checked on a device yet (Android), Not covered by the audit at all, Owner decisions

### Community 120 - "brand-assets.mjs"
Cohesion: 0.20
Nodes (4): canvas(), inner(), require, require

### Community 121 - "theme.ts"
Cohesion: 0.03
Nodes (120): expo-image, expo-linking, expo-router, react, MagicLinkRoute(), AddToCalendar(), Entry, useAddToCalendar() (+112 more)

### Community 122 - "view.tsx"
Cohesion: 0.13
Nodes (25): JoinMessagesRoute(), ManageMessagesRoute(), ManageMessages(), VenuePage, About, ABOUT_KINDS, aboutPath(), byDay() (+17 more)

### Community 123 - "extract.ts"
Cohesion: 0.05
Nodes (61): gemini(), overpass(), read, sha(), backed(), cents(), clean(), decode() (+53 more)

### Community 124 - "filters.ts"
Cohesion: 0.06
Nodes (59): EVENING_H, FeedRange, nightDay(), nightOffset(), metersApart, generateMetadata(), generateMetadata(), Region (+51 more)

### Community 125 - "env"
Cohesion: 0.05
Nodes (36): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+28 more)

### Community 126 - "Touchable"
Cohesion: 0.06
Nodes (45): @expo/ui@~58.0.30, @expo/ui, react-native-gesture-handler, react-native-worklets, ChipProps, DayStrip(), DayStrip(), DayStripProps (+37 more)

### Community 127 - "convex_generated_server_queryctx"
Cohesion: 0.19
Nodes (13): MAX_MANY, MAX_WALK_S, Near, NEAR_M, nearby(), oneToManyUrl(), Spot, a (+5 more)

### Community 128 - "lib/attest.ts"
Cohesion: 0.27
Nodes (11): verify, AAGUID_DEV, AAGUID_PROD, cbor(), checkPlayVerdict(), NONCE_EXT, PlayVerdict, sha256() (+3 more)

### Community 129 - "api-diff.test.mjs"
Cohesion: 0.22
Nodes (9): accepts(), diffApi(), diffArgs(), same(), args(), check(), fn(), num (+1 more)

### Community 130 - "sign-in.tsx"
Cohesion: 0.06
Nodes (68): ageAt(), AgeRoute(), generateMetadata(), BrandMark(), marks, LegalNote(), categoryIcons, sprung() (+60 more)

### Community 131 - "Error reports (GlitchTip)"
Cohesion: 0.33
Nodes (5): Error reports (GlitchTip), Not covered, Setting it up, Source maps (open), What a report holds, and what never does

### Community 132 - "noindex"
Cohesion: 0.10
Nodes (17): Preview pictures, Search and link previews, Shortcuts and open points, Sitemap and robots, Structured data, What is indexed, generateMetadata(), InviteRoute() (+9 more)

### Community 133 - "lib/journey.ts"
Cohesion: 0.05
Nodes (45): profileDone(), Stage, stageOf(), STAGES, base, full, Venue, Gap (+37 more)

### Community 134 - "map/index.tsx"
Cohesion: 0.30
Nodes (13): ErrorBoundary(), generateMetadata(), MapRoute(), MapControl(), LocateButton(), NearHint(), PlacesHeader(), Floating() (+5 more)

### Community 135 - "build.py"
Cohesion: 0.25
Nodes (5): save(), svg(), word(), wordmark(), ymax()

### Community 136 - "lib/report.ts"
Cohesion: 0.23
Nodes (13): checkReport(), EMAIL_MAX, NO_HOURS, NOT_HELD, NOTE_MAX, ONLY, Reason, REASONS (+5 more)

### Community 137 - "scripts"
Cohesion: 0.18
Nodes (11): scripts, android, api:check, api:save, deploy:backend, ios, kill:expo, lint (+3 more)

### Community 138 - "version-check.mjs"
Cohesion: 0.26
Nodes (9): isExpoServer(), mine, servers, git(), isSemver(), main(), SHIPS, ships() (+1 more)

### Community 139 - "social/index.ts"
Cohesion: 0.17
Nodes (8): de, en, de, en, de, en, de, en

### Community 140 - "use-visit-hint.ts"
Cohesion: 0.33
Nodes (9): wasAway(), wasNear(), TonightHint(), noted, quarter(), useNearHint(), useTonightHint(), useVisitHint() (+1 more)

### Community 141 - "hero-proofs.ts"
Cohesion: 0.27
Nodes (7): isAllAges(), Ask, ASKS, Event, heroProofs(), Proof, got()

### Community 142 - "auth.ts"
Cohesion: 0.08
Nodes (25): allowedRedirectOrigins, appleKeysFetchedAt, appleNative, auth, Bindable, completeSignInWithApple, completeSignInWithGoogle, NativeCtx (+17 more)

### Community 143 - "System Integration"
Cohesion: 0.22
Nodes (9): Build mode, MVP: baseline, MVP: home-screen widgets, MVP: Live Activities (iOS) / Live Updates (Android), Permissions etiquette, Post-MVP (documented, not built), Quick actions (built 2026-11-27), System Integration (+1 more)

### Community 144 - "legs.ts"
Cohesion: 0.25
Nodes (6): LegAnswer, Mode, Ok, Options, none, unknown

### Community 145 - "round-live.ios.ts"
Cohesion: 0.11
Nodes (29): ROUND_BAKED_PLACEHOLDER, RoundBaked, RoundLayout(), RoundProps, ROUND_STORE_KEY, RoundLabels, roundLabels(), RoundSaved (+21 more)

### Community 146 - "structured-data.ts"
Cohesion: 0.19
Nodes (17): euroText(), priceText(), Metadata, address(), clip(), eventLd(), EventLike, eventLine() (+9 more)

### Community 147 - "content/program.ts"
Cohesion: 0.53
Nodes (4): addDays(), TierProblem, tierProblems(), weekStartOf()

### Community 148 - "MAIL.md"
Cohesion: 0.40
Nodes (4): Mail, One shape, The logo, The mails

### Community 149 - "app/_layout.tsx"
Cohesion: 0.10
Nodes (22): ErrorBoundary(), RootLayout(), unstable_settings, ClaimGuestVotes(), DocumentTitle(), focusRestored(), Ref, titleOf() (+14 more)

### Community 150 - "Story"
Cohesion: 0.67
Nodes (4): at(), d(), StepText(), Story()

### Community 151 - "inbound.ts"
Cohesion: 0.12
Nodes (28): components, accept, Attachment, attachments, fail, fetch, file, get (+20 more)

### Community 152 - "lib/program.ts"
Cohesion: 0.29
Nodes (6): groupProgram(), isLive(), ProgramDay, Slot, slotEnd(), slots

### Community 153 - "useStackScreenOptions"
Cohesion: 0.08
Nodes (23): 4. Client performance (React Native and web), Low, Medium, Components — one of each, Feedback: one rule per outcome, Native adoptions (iOS), Sheet, Design System — Index & Rules (+15 more)

### Community 154 - "updates"
Cohesion: 0.18
Nodes (10): patterns, expo, interval, updates, directory, groups, open-pull-requests-limit, package-ecosystem (+2 more)

### Community 155 - "manage/hours.tsx"
Cohesion: 0.17
Nodes (25): Hours, Range, weekday(), DAYS, Draft, byDate(), copyDay(), dateLabel() (+17 more)

### Community 156 - "way-home.test.ts"
Cohesion: 0.29
Nodes (7): Connection, leave(), HomeCheck, homeCheck(), LEAVE_BUFFER_MS, last, NOW

### Community 157 - "convex/transit.ts"
Cohesion: 0.10
Nodes (38): round3(), start, BOX, connection(), direct(), geocodeUrl(), GeoHit, inArea() (+30 more)

### Community 158 - "mail.ts"
Cohesion: 0.33
Nodes (8): a(), C, esc(), Fine, LEGAL, Mail, render(), safeUrl()

### Community 159 - "error-reports.ts"
Cohesion: 0.14
Nodes (11): config, { getSentryExpoConfig }, waiting, @sentry/react-native@~8.28.1, @sentry/react-native, errorOptions, early, hold() (+3 more)

### Community 160 - "Visits: "Wie war's?""
Cohesion: 0.25
Nodes (8): Data, Hints, Nochmal?, Open, Privacy, The question, Visits: "Wie war's?", What an answer does

### Community 161 - "sign.ts"
Cohesion: 0.29
Nodes (10): daySign(), hmac(), liveCode(), SIGN_COLORS, SignColor, TICK_MS, tickSlot(), WORDS (+2 more)

### Community 163 - "web-server.mjs"
Cohesion: 0.13
Nodes (16): RFC-9110, cacheControl(), COMPRESSIBLE, etagOf(), notModified(), pickEncoding(), brotli, client (+8 more)

### Community 164 - "pick-image.ts"
Cohesion: 0.33
Nodes (6): expo-file-system@~58.0.15, expo-image-picker@~58.0.10, expo-file-system, expo-image-picker, pickImage(), storageId()

### Community 165 - "HOUR"
Cohesion: 0.03
Nodes (160): b64url(), bearer(), liveActivity, post(), challenge, consume, enabled(), record (+152 more)

### Community 166 - "haptics-android.ts"
Cohesion: 0.47
Nodes (4): AndroidHaptic, androidHaptic(), table, droid()

### Community 167 - "AdminContent"
Cohesion: 0.60
Nodes (3): AdminContentRoute(), AdminPlaceRoute(), AdminContent()

### Community 168 - "server.d.ts"
Cohesion: 0.25
Nodes (6): ActionCtx, DatabaseReader, DatabaseWriter, Env, MutationCtx, QueryCtx

### Community 170 - "convex/manage.ts"
Cohesion: 0.04
Nodes (110): imageLink(), placeText(), updatePlace, createPlace, townIdFor(), page(), picture, announce() (+102 more)

### Community 171 - "android"
Cohesion: 0.50
Nodes (4): exclude, android, expo, autolinking

### Community 173 - "Ranking: what gets to whom"
Cohesion: 0.33
Nodes (6): Admin, Measuring it, Not built yet, Principle, Ranking: what gets to whom, Where it runs

### Community 176 - "Age & alcohol"
Cohesion: 0.50
Nodes (4): Age & alcohol, Data, Open, Rules

### Community 178 - "AGENTS.md"
Cohesion: 0.29
Nodes (6): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules, Link

### Community 185 - "knip.json"
Cohesion: 0.50
Nodes (3): entry, project, $schema

## Knowledge Gaps
- **13 isolated node(s):** `pendingConfirm`, `RFC-3834`, `RFC-9110`, `RFC-5322`, `RFC-1918` (+8 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1481 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **23 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `convex` connect `convex` to `Section`, `t`, `sign-in.tsx`, `Button`, `adminContent.ts`, `convex/crew.ts`, `lib/report.ts`, `reminder.ts`, `use-visit-hint.ts`, `auth.ts`, `time.ts`, `form.tsx`, `ListRow`, `shell.tsx`, `app/_layout.tsx`, `inbound.ts`, `use-legs.ts`, `share/index.tsx`, `finds.ts`, `i18n/index.ts`, `ThemedText`, `HOUR`, `screens/manage/admin/finds.tsx`, `screens/manage/admin/index.tsx`, `server.d.ts`, `convex/manage.ts`, `use-city.ts`, `Swap`, `event-card.tsx`, `components/motion.tsx`, `requireUser`, `social.ts`, `convex/series.ts`, `redemptions.ts`, `load-test.mjs`, `plans.ts`, `round/index.tsx`, `use-nudge.ts`, `useRun`, `venue.tsx`, `mine.tsx`, `use-heimweg.ts`, `round-live-sync.tsx`, `convex/rounds.ts`, `use-near.ts`, `lib/again.ts`, `convex/card.tsx`, `place/index.tsx`, `ScreenMessage`, `app-links.ts`, `utils/seo.ts`, `store`, `theme.ts`, `view.tsx`, `filters.ts`?**
  _High betweenness centrality (0.135) - this node is a cross-community bridge._
- **What connects `pendingConfirm`, `RFC-3834`, `RFC-9110` to the rest of the system?**
  _13 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Section` be split into smaller, more focused modules?**
  _Cohesion score 0.059278350515463915 - nodes in this community are weakly interconnected._
- **Why does `t` connect `t` to `Section`, `sign-in.tsx`, `noindex`, `map/index.tsx`, `Button`, `lib/report.ts`, `form.tsx`, `round-live.ios.ts`, `ListRow`, `shell.tsx`, `app/_layout.tsx`, `app-links.ts`, `useStackScreenOptions`, `manage/hours.tsx`, `board.tsx`, `i18n/index.ts`, `ThemedText`, `screens/manage/admin/finds.tsx`, `screens/manage/admin/index.tsx`, `AdminContent`, `categoryColor`, `Swap`, `event-card.tsx`, `components/motion.tsx`, `round/index.tsx`, `use-nudge.ts`, `useRun`, `venue.tsx`, `mine.tsx`, `heimweg.android.ts`, `use-heimweg.ts`, `round-live-sync.tsx`, `use-near.ts`, `place/index.tsx`, `ScreenMessage`, `utils/seo.ts`, `Sticker`, `utils/near.ts`, `RouteError`, `theme.ts`, `view.tsx`, `filters.ts`, `Touchable`?**
  _High betweenness centrality (0.119) - this node is a cross-community bridge._
- **Should `t` be split into smaller, more focused modules?**
  _Cohesion score 0.03751991887585108 - nodes in this community are weakly interconnected._
- **Why does `Components — one of each` connect `useStackScreenOptions` to `components/motion.tsx`, `shell.tsx`, `COMPONENTS.md`, `event-card.tsx`?**
  _High betweenness centrality (0.022) - this node is a cross-community bridge._
- **Should `expo` be split into smaller, more focused modules?**
  _Cohesion score 0.043478260869565216 - nodes in this community are weakly interconnected._