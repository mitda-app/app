# Graph Report - chems  (2026-11-30)

## Corpus Check
- 816 files · ~615,967 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: (none) 5, .podspec 2, .example 1)

## Summary
- 5728 nodes · 24441 edges · 180 communities (163 shown, 17 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 632 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `9f0fdafd`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Swap
- appMeta
- expo
- backend
- Product Brief — "Chems" (working title)
- social.ts
- site/index.tsx
- requireAdmin
- tsconfig.json
- build5.py
- reminder.ts
- Welcome to your Expo app 👋
- picks.tsx
- event.tsx
- convex/visits.ts
- TipAnchorModule.kt
- CLAUDE.md
- row.tsx
- shell.tsx
- COMPONENTS.md
- Auth & Accounts
- convex/alerts.ts
- SKILL.md
- ThemedText
- use-legs.ts
- build4.py
- convex/notify.ts
- dependencies
- feed.ts
- finds.ts
- lib/surprise.ts
- utils/tips.ts
- map/index.tsx
- Brand — mitda
- i18n/index.ts
- share.ts
- hero.tsx
- t
- build7.py
- convex
- categoryColor
- Logo — mitda
- Transit — "Wie komm ich heim?"
- Architecture (proposal)
- TipAnchorView
- Weather-aware Suggestions
- HeimwegLiveModule.kt
- build6.py
- authUserId
- screens.tsx
- with
- with
- convex/drop.ts
- event-card.tsx
- Hype: social proof without numbers
- plan-tray.ts
- TipAnchorView
- utils/seo.ts
- { signOut, refreshSession, isAuthenticated }
- inbound.ts
- app-store.web.ts
- Product Marketing Context — mitda
- convex/series.ts
- The public site: start page, about, venues
- api-check.mjs
- redemptions.ts
- load-test.mjs
- plans.ts
- manage/place.tsx
- use-nudge.ts
- RouteError
- build2.py
- build3.py
- Context
- round-live-sync.tsx
- de.ts
- cut_saxony.py
- time.ts
- Testing on real devices (no developer accounts)
- Foundations — Tokens & Brand Layer
- HeimwegNotifier.kt
- convex/crew.ts
- manage/index.ts
- ref_node_assert
- timetable
- devDependencies
- SettingsScreen
- TipAnchorModule.swift
- place/index.tsx
- heimweg.android.ts
- use-heimweg.ts
- Legal texts
- ageOf
- convex/rounds.ts
- +middleware.ts
- convex/card.tsx
- store
- lib/report.ts
- structured-data.ts
- .mcp.json
- ux-drive.mjs
- Code audit — 2026-11-29
- run.sh
- board.tsx
- access.ts
- Admin area v3: inbox, venues, conversations
- appleToken.test.ts
- Launch checklist — mitda
- pageMeta
- round-live.ios.ts
- plans/index.tsx
- +html.tsx
- use-near.ts
- convex/links.ts
- liveActivityKit
- guest.ts
- Data Model (proposal)
- brand-assets.mjs
- legal/index.tsx
- Sharing & Voting
- finder.ts
- filters.ts
- env
- theme.ts
- convex_generated_server_queryctx
- site/index.tsx
- api-diff.test.mjs
- use-city.ts
- Error reports (GlitchTip)
- SeriesForm
- Android and web: design and UX audit, what is still open (2026-11-29)
- rank.ts
- Platforms — iOS, Android, Web
- AdminContent
- scripts
- version-check.mjs
- social/index.ts
- utils/funnel.ts
- useStackScreenOptions
- HOUR
- System Integration
- surprise/index.tsx
- round-core.ts
- lib/hours.ts
- ManageEvent
- ManageSeries
- app/_layout.tsx
- lib/stock.ts
- Social
- Program
- updates
- manage/hours.tsx
- convex/transit.ts
- error-reports.ts
- MoneyField
- Releases and older app builds
- web-server.mjs
- convex/admin.ts
- UI consistency: what is still open (2026-11-26)
- lib/hype.ts
- server.d.ts
- convex/manage.ts
- pick-image.ts
- lib/age.ts
- Technical Documentation — Index
- AGENTS.md
- icon-glyphs.web.ts
- hits.ts
- knip.json
- site/get.tsx
- glyphs
- deal.tsx
- android
- Search and link previews
- dataModel.d.ts

## God Nodes (most connected - your core abstractions)
1. `t` - 735 edges
2. `ThemedText()` - 300 edges
3. `Button()` - 236 edges
4. `convex` - 202 edges
5. `react` - 197 edges
6. `expo-router` - 181 edges
7. `react-native` - 178 edges
8. `Appear()` - 177 edges
9. `Section()` - 176 edges
10. `space` - 152 edges

## Surprising Connections (you probably didn't know these)
- `Open` --references--> `audience()`  [INFERRED]
  docs/tech/SECURITY.md → convex/changes.ts
- `Crew` --references--> `crewOf()`  [INFERRED]
  docs/tech/SOCIAL.md → convex/crew.ts
- `Awareness signals` --references--> `eventRow()`  [INFERRED]
  docs/tech/DATA_MODEL.md → convex/feed.ts
- `Trust and review` --references--> `isTrusted()`  [INFERRED]
  docs/tech/MANAGE.md → convex/lib/access.ts
- `Deals` --references--> `dealTeaser()`  [INFERRED]
  docs/tech/HYPE.md → convex/lib/deals.ts

## Import Cycles
- 2-file cycle: `convex/admin.ts -> convex/manage.ts -> convex/admin.ts`
- 2-file cycle: `convex/crew.ts -> convex/visits.ts -> convex/crew.ts`
- 2-file cycle: `src/screens/manage/admin/panes.tsx -> src/screens/manage/admin/search/bar.tsx -> src/screens/manage/admin/panes.tsx`
- 2-file cycle: `src/screens/manage/admin/panes.tsx -> src/screens/manage/admin/search/frame.tsx -> src/screens/manage/admin/panes.tsx`
- 3-file cycle: `src/screens/manage/admin/panes.tsx -> src/screens/manage/admin/search/frame.tsx -> src/screens/manage/admin/search/results.tsx -> src/screens/manage/admin/panes.tsx`
- 3-file cycle: `convex/admin.ts -> convex/manage.ts -> convex/finds.ts -> convex/admin.ts`

## Communities (180 total, 17 thin omitted)

### Community 0 - "Swap"
Cohesion: 0.05
Nodes (113): api, Motion vocabulary, Motion vocabulary, AdminDropRoute(), AdminLinksRoute(), AdminLogRoute(), AdminNumbersRoute(), AdminOrganizerRoute() (+105 more)

### Community 1 - "appMeta"
Cohesion: 0.07
Nodes (27): generateMetadata(), BlockedRoute(), generateMetadata(), generateMetadata(), FollowRoute(), generateMetadata(), generateMetadata(), generateMetadata() (+19 more)

### Community 3 - "expo"
Cohesion: 0.04
Nodes (45): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, blockedPermissions, intentFilters, package (+37 more)

### Community 4 - "backend"
Cohesion: 0.08
Nodes (23): condition, environment, healthcheck, image, ports, stop_grace_period, stop_signal, volumes (+15 more)

### Community 5 - "Product Brief — "Chems" (working title)"
Cohesion: 0.09
Nodes (23): 10. Weak spots & risks, 11. Metrics & gates (no monetisation before gates), 12. Monetisation (after gates), 13. Growth, 14. Open decisions (owner), 15. Research notes (2026-11-25), 1. One-liner, 2. Competitive landscape (+15 more)

### Community 6 - "social.ts"
Cohesion: 0.11
Nodes (31): DEFAULT_LIST, hasItem(), Item, LIST_MAX_ITEMS, LISTS_MAX, MEET_LEAD_DEFAULT, MEET_LEADS, MEET_SPOTS (+23 more)

### Community 7 - "site/index.tsx"
Cohesion: 0.06
Nodes (36): BlobCrew(), sizeOf(), brandBodyBold, categoryColors, CategoryFamily, site, siteMotion, sitePhase (+28 more)

### Community 8 - "requireAdmin"
Cohesion: 0.06
Nodes (85): approveAllFrom, approveRequest, decide(), hide, hideItem(), moveThread(), organizerText(), rankEvent (+77 more)

### Community 9 - "tsconfig.json"
Cohesion: 0.20
Nodes (9): expo/tsconfig.base, compilerOptions, allowImportingTsExtensions, paths, strict, extends, include, @/assets/* (+1 more)

### Community 10 - "build5.py"
Cohesion: 0.12
Nodes (22): add(), ang(), cap(), finger(), hand(), left_n(), lerp(), mark() (+14 more)

### Community 11 - "reminder.ts"
Cohesion: 0.09
Nodes (47): attachLiveActivity, check, create, drop, expire, forgetActivity, get, latLng (+39 more)

### Community 12 - "Welcome to your Expo app 👋"
Cohesion: 0.29
Nodes (6): Get a fresh project, Get started, Join the community, Learn more, Other setup steps, Welcome to your Expo app 👋

### Community 13 - "picks.tsx"
Cohesion: 0.12
Nodes (21): sitePicks, stickerFloat, stickerTilt, bobs, cluster, Categorised, Pick, PICKS (+13 more)

### Community 14 - "event.tsx"
Cohesion: 0.13
Nodes (45): ChoiceChips(), FormScreen(), useLeaveGuard(), DealForm(), EventData, EventForm(), actsOf(), programArgs() (+37 more)

### Community 15 - "convex/visits.ts"
Cohesion: 0.05
Nodes (77): noteMates(), endOf(), askable(), asks(), AWAY_M, awayWindow(), byEvidence(), COLLECT_HOURS (+69 more)

### Community 16 - "TipAnchorModule.kt"
Cohesion: 0.07
Nodes (3): RichTooltip(), TipAnchorModule, TipSpecRecord

### Community 17 - "CLAUDE.md"
Cohesion: 0.29
Nodes (6): Backend changes, Design, graphify, Ownership, Product, Versioning

### Community 18 - "row.tsx"
Cohesion: 0.12
Nodes (33): AdminInboxRoute(), CardKeys, drop(), dropKey(), Entry, EntryOf, Inbox, ReviewKind (+25 more)

### Community 19 - "shell.tsx"
Cohesion: 0.15
Nodes (34): 6. Dead code and dependencies, Screens, Pages, generateMetadata(), Result, WaitlistRoute(), RootError(), onPoster (+26 more)

### Community 20 - "COMPONENTS.md"
Cohesion: 0.27
Nodes (4): Mail, One shape, The logo, The mails

### Community 21 - "Auth & Accounts"
Cohesion: 0.18
Nodes (11): Account deletion, Auth & Accounts, Backend requirement, Buttons per platform, Deployment env vars (`npx convex env set …`), Email limits, Flows, Nudge (+3 more)

### Community 22 - "convex/alerts.ts"
Cohesion: 0.11
Nodes (32): activations(), check, cleanup, perPlace(), placeName(), Activation, Alert, atLimit() (+24 more)

### Community 24 - "ThemedText"
Cohesion: 0.04
Nodes (109): Building blocks, Component map, AgeRoute(), generateMetadata(), AddToCalendar(), BrandMark(), Card(), SectionHeader() (+101 more)

### Community 25 - "use-legs.ts"
Cohesion: 0.24
Nodes (10): answers, Ask, carried(), keyOf(), LegAsk, LegOptions, minute(), ok() (+2 more)

### Community 26 - "build4.py"
Cohesion: 0.11
Nodes (30): bounds(), curve(), D(), ellipse(), from_d(), grow(), line(), roundoff() (+22 more)

### Community 27 - "convex/notify.ts"
Cohesion: 0.04
Nodes (70): b64url(), bearer(), liveActivity, post(), b64url(), decodePlay(), googleToken(), verify (+62 more)

### Community 28 - "dependencies"
Cohesion: 0.04
Nodes (72): dependencies, convex@^1.51.0, expo-apple-authentication@~58.0.3, expo-calendar@~58.0.8, expo-clipboard@~58.0.4, expo-dev-client@~58.0.22, expo-font@~58.0.12, expo-glass-effect@~58.0.6 (+64 more)

### Community 29 - "feed.ts"
Cohesion: 0.08
Nodes (58): townName(), get, activeDeals(), eventRow(), eventsIn(), inTown(), list, myFollows() (+50 more)

### Community 30 - "finds.ts"
Cohesion: 0.03
Nodes (106): allPlaces(), placesByCity(), BROWSER, DETAIL_SCHEMA, Element, failed, ingest, ingestSpots (+98 more)

### Community 31 - "lib/surprise.ts"
Cohesion: 0.06
Nodes (50): followedIds(), dealUntil(), nightClock(), SavedStop, now, hypeLevel(), build(), buildEvening() (+42 more)

### Community 32 - "utils/tips.ts"
Cohesion: 0.16
Nodes (22): High, native, TipAnchor(), TipAnchorProps, TipSpec, TipSpot(), active, bump() (+14 more)

### Community 33 - "map/index.tsx"
Cohesion: 0.16
Nodes (20): expo-location@~58.0.23, expo-location, EventMap(), MapControl(), LocateButton(), NearHint(), Floating(), enable() (+12 more)

### Community 34 - "Brand — mitda"
Cohesion: 0.18
Nodes (11): Brand — mitda, Category colours (owner, 2026-11-27), Colour, Full-screen brand moments (2026-11-26), Mail (2026-11-28), Name & line, Open, Personality (+3 more)

### Community 35 - "i18n/index.ts"
Cohesion: 0.07
Nodes (74): expo-glass-effect, expo-router, react-native-safe-area-context, AppAuthReturn(), MagicLinkRoute(), generateMetadata(), SaveRoute(), WithAppBanner() (+66 more)

### Community 36 - "share.ts"
Cohesion: 0.15
Nodes (21): 5. Duplication: one canonical helper per purpose, Client UI and hooks, Geo, i18n, DEFAULT_CITY, savedCity(), EntranceRow(), cityName() (+13 more)

### Community 37 - "hero.tsx"
Cohesion: 0.12
Nodes (20): isAllAges(), brandBody, siteCity, siteHero, CityPhoto(), aspect, fit, Hero() (+12 more)

### Community 38 - "t"
Cohesion: 0.03
Nodes (244): fill(), AdminRepliesRoute(), AdminSourceRoute(), ManageClaimRoute(), JoinMessagesRoute(), ManageActivityRoute(), ManageGuideRoute(), ManageHomeRoute() (+236 more)

### Community 39 - "build7.py"
Cohesion: 0.11
Nodes (15): save(), svg(), word(), wordmark(), ymax(), board(), fills(), glyph() (+7 more)

### Community 40 - "convex"
Cohesion: 0.05
Nodes (62): cityEvents(), find, Hit, challenge, consume, enabled(), record, assignTowns() (+54 more)

### Community 41 - "categoryColor"
Cohesion: 0.14
Nodes (35): maplibre-gl, EventMap(), EventMapProps, EventMap(), none, noop(), useFinePointer(), MapChrome() (+27 more)

### Community 42 - "Logo — mitda"
Cohesion: 0.18
Nodes (10): Anatomy, Decided, Editing the logo, Files, Logo — mitda, Parked (backup), Rejected, Rules for the hand (owner feedback) (+2 more)

### Community 43 - "Transit — "Wie komm ich heim?""
Cohesion: 0.15
Nodes (13): Algorithm: "last connection home", Caching and ids, Data, Engine: self-hosted MOTIS, Failure behaviour, First release, Keeping answers correct (freshness), Later (+5 more)

### Community 44 - "Architecture (proposal)"
Cohesion: 0.20
Nodes (10): Organizer, Architecture (proposal), Auth model, Background job rules, Compliance checklist (must exist before public launch), Components, Local development, Location (+2 more)

### Community 46 - "Weather-aware Suggestions"
Cohesion: 0.25
Nodes (8): Classification per time window, Data requirement, Data source, Failure behaviour, Implementation (v1, 2026-11-26), Pipeline, Ranking effect, Weather-aware Suggestions

### Community 48 - "build6.py"
Cohesion: 0.19
Nodes (14): board(), both(), clearance(), seg(), flat(), icon(), in_tile(), in_word() (+6 more)

### Community 49 - "authUserId"
Cohesion: 0.08
Nodes (47): viewer, followRow(), mine, publicOrganizer(), removeUserFollows(), rowsOf(), state, Target (+39 more)

### Community 50 - "screens.tsx"
Cohesion: 0.18
Nodes (17): Media(), StubTile(), FeedItem, shown(), Bubble(), FindScreen(), GoScreen(), Props (+9 more)

### Community 51 - "with"
Cohesion: 0.06
Nodes (34): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+26 more)

### Community 52 - "with"
Cohesion: 0.08
Nodes (25): env, runs-on, steps, timeout-minutes, EXPO_PUBLIC_CONVEX_HTTP_URL, EXPO_PUBLIC_CONVEX_SITE_URL, EXPO_PUBLIC_CONVEX_URL, EXPO_PUBLIC_WEB_URL (+17 more)

### Community 53 - "convex/drop.ts"
Cohesion: 0.11
Nodes (29): adminGet, adminList, candidates, current, editableDrop(), itemValidator, nextSlot, publish() (+21 more)

### Community 54 - "event-card.tsx"
Cohesion: 0.14
Nodes (45): CardFrame(), DealLine(), EventMeta(), stubLine(), stubOf(), Teaser, useLargeText(), CardAction (+37 more)

### Community 55 - "Hype: social proof without numbers"
Cohesion: 0.29
Nodes (7): Admin, How "hyped" is decided, Hype: social proof without numbers, Not built, The label, Tracking opens, Where it shows

### Community 56 - "plan-tray.ts"
Cohesion: 0.16
Nodes (16): TabsLayout(), unstable_settings, WebTabs(), addToPlan(), useAddToPlan(), byKind(), listeners, places (+8 more)

### Community 58 - "utils/seo.ts"
Cohesion: 0.12
Nodes (20): EveningRoute(), generateMetadata(), generateMetadata(), InviteRoute(), generateMetadata(), ListRoute(), RoundRoute(), generateMetadata() (+12 more)

### Community 60 - "inbound.ts"
Cohesion: 0.13
Nodes (29): accept, Attachment, attachments, fail, fetch, file, get, keep (+21 more)

### Community 62 - "Product Marketing Context — mitda"
Cohesion: 0.12
Nodes (17): Age & alcohol in marketing, Brand Voice, Changelog, Competitive Landscape, Customer Language, Differentiation, Goals, Learnings (+9 more)

### Community 63 - "convex/series.ts"
Cohesion: 0.11
Nodes (44): audience(), eventChanged(), flush, isPublic(), stateOf(), marksUnseen(), needsReview(), changeOf() (+36 more)

### Community 64 - "The public site: start page, about, venues"
Cohesion: 0.20
Nodes (10): Counting, Layout and tokens, Motion, Poster by the clock, Proof without numbers we don't have, Rules for the copy, The public site: start page, about, venues, The start page, top to bottom (+2 more)

### Community 65 - "api-check.mjs"
Cohesion: 0.20
Nodes (6): baseline, baselinePath, { breaking, info }, current, entries, root

### Community 66 - "redemptions.ts"
Cohesion: 0.06
Nodes (70): dealAgeMin(), deviceStatus(), ALMOST_GONE_MAX, ALMOST_GONE_SHARE, almostGone(), CLOSING_SOON_MIN, commitments(), dealLeft() (+62 more)

### Community 67 - "load-test.mjs"
Cohesion: 0.12
Nodes (23): all, argv, CITY, errors, fail(), flag(), guest(), ipOf() (+15 more)

### Community 68 - "plans.ts"
Cohesion: 0.08
Nodes (62): byToken(), cleanup, coordsOf(), create, get, Item, itemOf(), mine (+54 more)

### Community 69 - "manage/place.tsx"
Cohesion: 0.10
Nodes (25): ManagePlaceRoute(), de, Strings, AwarenessSection(), label(), OPTIONS, ImageState, PageState() (+17 more)

### Community 70 - "use-nudge.ts"
Cohesion: 0.21
Nodes (10): generateMetadata(), NudgeRoute(), generateMetadata(), WelcomeRoute(), Nudge(), saveNudgeState(), canNudge(), dismissed() (+2 more)

### Community 71 - "RouteError"
Cohesion: 0.10
Nodes (20): ErrorBoundary(), generateMetadata(), ErrorBoundary(), RedeemRoute(), ErrorBoundary(), generateMetadata(), ErrorBoundary(), FeedRoute() (+12 more)

### Community 72 - "build2.py"
Cohesion: 0.29
Nodes (7): face(), lockup(), m_path(), save(), stickers(), svg(), wordmark_units()

### Community 73 - "build3.py"
Cohesion: 0.29
Nodes (5): card(), save(), svg(), symbol(), word()

### Community 75 - "round-live-sync.tsx"
Cohesion: 0.15
Nodes (24): expo-constants@~58.0.16, expo-constants, endRoundLive(), onRoundActivityToken(), roundLiveSaved(), roundLiveShown(), roundLiveSupported(), startRoundLive() (+16 more)

### Community 76 - "de.ts"
Cohesion: 0.08
Nodes (33): de, en, de, en, de, en, de, en (+25 more)

### Community 77 - "cut_saxony.py"
Cohesion: 0.26
Nodes (8): cut(), stop_times(), fields(), inside(), rows(), write(), CutSaxony, table()

### Community 78 - "time.ts"
Cohesion: 0.07
Nodes (50): tonight(), Change, DEBOUNCE_MS, Known, whenLabel(), dealValidAt(), atOn(), CITY_TZ (+42 more)

### Community 79 - "Testing on real devices (no developer accounts)"
Cohesion: 0.29
Nodes (6): Android: GitHub Actions, Android: local build on Windows, Checking the standalone (Release) app without a phone, Daily loop (both platforms), iOS: GitHub Actions + Feather, Testing on real devices (no developer accounts)

### Community 80 - "Foundations — Tokens & Brand Layer"
Cohesion: 0.13
Nodes (15): Brand colors (hook-only: `useBrand()`), Brand display font, Brand layer: where "playful" lives, Color, Elevation, Foundations — Tokens & Brand Layer, Icons, Imagery (+7 more)

### Community 82 - "convex/crew.ts"
Cohesion: 0.20
Nodes (25): again, cleanup, crewOf(), eventLine(), joinOut, list, matesOf(), namesOf() (+17 more)

### Community 83 - "manage/index.ts"
Cohesion: 0.05
Nodes (26): de, en, de, en, de, en, de, en (+18 more)

### Community 84 - "ref_node_assert"
Cohesion: 0.06
Nodes (25): known, T, D, manager, owner, Connection, SwipeAway(), leave() (+17 more)

### Community 85 - "timetable"
Cohesion: 0.12
Nodes (16): sn, geocoding, osm, osr_footpath, reverse_geocoding, url, path, rt (+8 more)

### Community 86 - "devDependencies"
Cohesion: 0.13
Nodes (15): { defineConfig }, expoConfig, devDependencies, esbuild@^0.27.0, eslint@^9.0.0, eslint-config-expo@~58.0.4, @types/node@^26.6.10, @types/react@~19.3.0 (+7 more)

### Community 87 - "SettingsScreen"
Cohesion: 0.26
Nodes (12): SettingsScreen(), setHapticsEnabled(), Appearance, applyAppearance(), hapticsOn(), Language, pick(), saveAppearance() (+4 more)

### Community 88 - "TipAnchorModule.swift"
Cohesion: 0.10
Nodes (9): ActivityKit, ExpoModulesCore, HeimwegLiveModule, AnchorTip, TipAnchorModule, TipSpecRecord, SwiftUI, TipKit (+1 more)

### Community 89 - "place/index.tsx"
Cohesion: 0.14
Nodes (41): AwarenessList(), CrewSignal(), ActionBar(), CancelledLine(), DecisionLine(), DetailEyebrow(), DetailFooter(), DetailPage() (+33 more)

### Community 90 - "heimweg.android.ts"
Cohesion: 0.08
Nodes (45): expo-notifications@~58.1.10, expo-notifications, accentHex, Baked, BAKED_PLACEHOLDER, HeimwegLayout(), HeimwegProps, activeHeimweg() (+37 more)

### Community 91 - "use-heimweg.ts"
Cohesion: 0.32
Nodes (12): canRemind(), connectionOf(), load(), Ref, saveRef(), useHeimweg(), activeHeimweg(), endHeimweg() (+4 more)

### Community 92 - "Legal texts"
Cohesion: 0.40
Nodes (5): Decisions (owner, 2026-11-26), Legal texts, Open before launch, Reports, What the texts cover, and why

### Community 93 - "ageOf"
Cohesion: 0.28
Nodes (16): ageOf(), checkRound(), isAdult(), pushTooYoung(), blocked(), crewIds(), crewSees(), forEvent (+8 more)

### Community 94 - "convex/rounds.ts"
Cohesion: 0.17
Nodes (29): pushTo(), checkMeet(), checkTags(), isSay(), oneOf(), sayOpen(), adminClose, answer (+21 more)

### Community 95 - "+middleware.ts"
Cohesion: 0.32
Nodes (9): middleware(), MOVED, sitemap(), unstable_settings, day(), robotsTxt(), sitemapXml(), STATIC_PATHS (+1 more)

### Community 96 - "convex/card.tsx"
Cohesion: 0.16
Nodes (15): day, og, PAGES, photo(), Poster(), ready, render, require (+7 more)

### Community 97 - "store"
Cohesion: 0.22
Nodes (12): Devices, @expo/app-integrity@^58.0.2, expo-application@~58.1.2, @expo/app-integrity, expo-application, DeviceSync(), landedOf(), rememberOpen() (+4 more)

### Community 98 - "lib/report.ts"
Cohesion: 0.19
Nodes (11): EMAIL_MAX, NO_HOURS, NOT_HELD, NOTE_MAX, ONLY, Reason, REASONS, reasonsFor() (+3 more)

### Community 99 - "structured-data.ts"
Cohesion: 0.28
Nodes (11): address(), eventLd(), EventLike, geo(), placeLd(), PlaceLike, siteLd(), siteUrl() (+3 more)

### Community 101 - "ux-drive.mjs"
Cohesion: 0.08
Nodes (21): AI personas (UX), Load (backend), Simulated users: AI personas and load, connect(), launchChrome(), lock, [path = 'hallo', out = 'shot.png', ...rest], profile (+13 more)

### Community 102 - "Code audit — 2026-11-29"
Cohesion: 0.18
Nodes (10): 0. How to audit (repeatable), 1. Correctness bugs (fix first), 3. Backend performance (Convex), 4. Client performance (React Native and web), 7. Lint, theme, security and accessibility, Code audit — 2026-11-29, High, Low (+2 more)

### Community 103 - "run.sh"
Cohesion: 0.83
Nodes (3): serve(), run.sh script, update()

### Community 104 - "board.tsx"
Cohesion: 0.21
Nodes (16): siteBoard, Board(), flaps(), head, line, quiet, Row(), boardList() (+8 more)

### Community 105 - "access.ts"
Cohesion: 0.13
Nodes (26): organizers, setTrust, countApproval(), demote(), HOUSE_NAME, isClaimable(), isTrusted(), Leveled (+18 more)

### Community 106 - "Admin area v3: inbox, venues, conversations"
Cohesion: 0.18
Nodes (11): Admin area v3: inbox, venues, conversations, As built (2026-11-29), Conversations, Data, Digest, Inbox, Known limits, Rework of 2026-11-30 (owner: "edit everything natively, fewer jumps") (+3 more)

### Community 108 - "appleToken.test.ts"
Cohesion: 0.21
Nodes (9): signInWithAppleNative, AppleClaims, json(), alg, b64url(), good, now, setup() (+1 more)

### Community 109 - "Launch checklist — mitda"
Cohesion: 0.17
Nodes (12): 0. Order, 1. What to buy, 2. Free accounts and registrations, 3. Legal, 4. Production server, 5. App and repo changes for production, 6. Store listings, 7. Content (+4 more)

### Community 110 - "pageMeta"
Cohesion: 0.20
Nodes (16): Metadata, generateMetadata(), EventRoute(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata() (+8 more)

### Community 111 - "round-live.ios.ts"
Cohesion: 0.11
Nodes (30): ROUND_BAKED_PLACEHOLDER, RoundBaked, RoundLayout(), RoundProps, parseRoundData(), ROUND_STORE_KEY, RoundLabels, roundLabels() (+22 more)

### Community 112 - "plans/index.tsx"
Cohesion: 0.04
Nodes (101): Voting v4 (2026-11-27), expo-linking, ShareRoute(), AvatarStack(), Names, againFmt, Deal, DealBox() (+93 more)

### Community 113 - "+html.tsx"
Cohesion: 0.20
Nodes (9): @expo-google-fonts/dm-sans@^0.4.2, @expo-google-fonts/unbounded@^0.4.1, @expo-google-fonts/dm-sans, @expo-google-fonts/unbounded, FONT_CSS, FONTS, has(), Root() (+1 more)

### Community 114 - "use-near.ts"
Cohesion: 0.15
Nodes (21): core(), localityOf(), metersApart, metersToRegion(), nearestRegion(), Point, towns, townOf() (+13 more)

### Community 116 - "convex/links.ts"
Cohesion: 0.06
Nodes (62): fetchChecked(), fetchableUrl(), IMAGE_TYPES, imageType(), MAX_IMAGE_BYTES, WithImage, cleanLink(), decodeEntities() (+54 more)

### Community 117 - "liveActivityKit"
Cohesion: 0.16
Nodes (12): HeimwegLive, HeimwegLiveNative, expo@~58.1.0, expo-widgets@~58.0.30, expo, expo-widgets, liveActivityKit(), firstToken() (+4 more)

### Community 118 - "guest.ts"
Cohesion: 0.08
Nodes (26): expo-secure-store@~58.0.3, expo-sqlite@~58.0.18, expo-secure-store, expo-sqlite, device, answers, device, UNKNOWN (+18 more)

### Community 119 - "Data Model (proposal)"
Cohesion: 0.18
Nodes (11): Awareness signals, Core entities, Data Model (proposal), Deal, Opening hours, Programme, Regions, Visibility rules (+3 more)

### Community 120 - "brand-assets.mjs"
Cohesion: 0.20
Nodes (4): canvas(), inner(), require, require

### Community 121 - "legal/index.tsx"
Cohesion: 0.12
Nodes (22): generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), Block, contactHref(), CONTACTS (+14 more)

### Community 122 - "Sharing & Voting"
Cohesion: 0.25
Nodes (8): Deep links (mitda.de), Guest voting, Measuring, Option A — vote link, Option B — image & text, Share sheet: two options, clear hierarchy, Sharing & Voting, Voting (v3, 2026-11-27)

### Community 123 - "finder.ts"
Cohesion: 0.05
Nodes (71): detail, gemini(), htmlOf(), overpass(), read, sha(), abs(), attr() (+63 more)

### Community 124 - "filters.ts"
Cohesion: 0.07
Nodes (53): EVENING_H, FeedRange, generateMetadata(), chips, FilterSheet(), Group(), dayOf(), dayOptions() (+45 more)

### Community 125 - "env"
Cohesion: 0.05
Nodes (36): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+28 more)

### Community 126 - "theme.ts"
Cohesion: 0.03
Nodes (195): expo-image, @expo/ui, react, react-native, react-native-reanimated, react-native-worklets, listeners, restStore (+187 more)

### Community 127 - "convex_generated_server_queryctx"
Cohesion: 0.15
Nodes (18): lookup(), MAX_MANY, MAX_WALK_S, Near, NEAR_M, nearby(), oneToManyUrl(), Spot (+10 more)

### Community 128 - "site/index.tsx"
Cohesion: 0.14
Nodes (28): Before launch, Waitlist, brandSurface, siteShell, Features(), TileCard(), Start(), JoinBar() (+20 more)

### Community 129 - "api-diff.test.mjs"
Cohesion: 0.22
Nodes (9): accepts(), diffApi(), diffArgs(), same(), args(), check(), fn(), num (+1 more)

### Community 130 - "use-city.ts"
Cohesion: 0.14
Nodes (18): expo-maps, generateMetadata(), AREA_ALPHA, hasListings(), Region, setCity(), slug, RegionSheet() (+10 more)

### Community 131 - "Error reports (GlitchTip)"
Cohesion: 0.33
Nodes (5): Error reports (GlitchTip), Not covered, Setting it up, Source maps (open), What a report holds, and what never does

### Community 132 - "SeriesForm"
Cohesion: 0.23
Nodes (13): localIso(), endOfDay(), isoWeekday(), nextSlotStart(), nextWeekSameTime(), shiftSlots(), Slot, slotFits() (+5 more)

### Community 133 - "Android and web: design and UX audit, what is still open (2026-11-29)"
Cohesion: 0.33
Nodes (5): Android and web: design and UX audit, what is still open (2026-11-29), Known and not fixed, Not checked on a device yet (Android), Not covered by the audit at all, Owner decisions

### Community 134 - "rank.ts"
Cohesion: 0.06
Nodes (49): offer, again(), AHEAD, Candidate, Liked, LikedPlace, MAX, night() (+41 more)

### Community 135 - "Platforms — iOS, Android, Web"
Cohesion: 0.33
Nodes (6): Liquid Glass rules, Material 3 Expressive rules (Android), Navigation structure, Platform targets, Platforms — iOS, Android, Web, Web rules

### Community 136 - "AdminContent"
Cohesion: 0.60
Nodes (3): AdminContentRoute(), AdminPlaceRoute(), AdminContent()

### Community 137 - "scripts"
Cohesion: 0.18
Nodes (11): scripts, android, api:check, api:save, deploy:backend, ios, kill:expo, lint (+3 more)

### Community 138 - "version-check.mjs"
Cohesion: 0.26
Nodes (9): isExpoServer(), mine, servers, git(), isSemver(), main(), SHIPS, ships() (+1 more)

### Community 139 - "social/index.ts"
Cohesion: 0.17
Nodes (8): de, en, de, en, de, en, de, en

### Community 140 - "utils/funnel.ts"
Cohesion: 0.24
Nodes (11): PICK_KINDS, PICK_STEPS, PickKind, pickReport(), pickStep(), FUNNEL_STEPS, Pick counts, FunnelStep (+3 more)

### Community 141 - "useStackScreenOptions"
Cohesion: 0.06
Nodes (32): Components — one of each, Feedback: one rule per outcome, Native adoptions (iOS), Sheet, 1. Should it animate?, 2. Tokens, 3. Transitions, 4. Press & gesture feedback (+24 more)

### Community 142 - "HOUR"
Cohesion: 0.03
Nodes (119): app, removeUserCrew(), blocked, ipHit, register, deliver, dropCode, redeemCode (+111 more)

### Community 143 - "System Integration"
Cohesion: 0.25
Nodes (8): Build mode, MVP: baseline, MVP: home-screen widgets, Permissions etiquette, Post-MVP (documented, not built), Quick actions (built 2026-11-27), System Integration, Share

### Community 144 - "surprise/index.tsx"
Cohesion: 0.05
Nodes (78): 5. Haptics, BannedRoute(), HoursThanksRoute(), generateMetadata(), generateMetadata(), ask(), HoldToConfirm(), useScreenReader() (+70 more)

### Community 145 - "round-core.ts"
Cohesion: 0.13
Nodes (23): LIVE_NAME, liveEndsAt(), liveWindow(), parseRoundPush(), roundLivePayload(), RoundLiveState, safe(), state (+15 more)

### Community 146 - "lib/hours.ts"
Cohesion: 0.15
Nodes (25): Clock, clock, covers(), formatRanges(), HoursState, hoursState(), isUnset(), minuteOf() (+17 more)

### Community 147 - "ManageEvent"
Cohesion: 0.60
Nodes (3): ManageEventRoute(), ManageEventNewRoute(), ManageEvent()

### Community 148 - "ManageSeries"
Cohesion: 0.60
Nodes (3): ManageSeriesRoute(), ManageSeriesNewRoute(), ManageSeries()

### Community 149 - "app/_layout.tsx"
Cohesion: 0.10
Nodes (23): Where tokens live, 2. Minimum version: the update screen, ErrorBoundary(), RootLayout(), unstable_settings, ClaimGuestVotes(), DocumentTitle(), focusRestored() (+15 more)

### Community 150 - "lib/stock.ts"
Cohesion: 0.15
Nodes (21): fromCommons(), Meta, Page, pickStock(), plain(), searchUrl(), Stock, termFor() (+13 more)

### Community 151 - "Social"
Cohesion: 0.14
Nodes (14): Changes to events, Code, Crew, Data, Folgen, Friend signals, Listen, Look (+6 more)

### Community 152 - "Program"
Cohesion: 0.29
Nodes (6): groupProgram(), isLive(), ProgramDay, Slot, slotEnd(), slots

### Community 154 - "updates"
Cohesion: 0.18
Nodes (10): patterns, expo, interval, updates, directory, groups, open-pull-requests-limit, package-ecosystem (+2 more)

### Community 155 - "manage/hours.tsx"
Cohesion: 0.20
Nodes (16): Hours, byDate(), copyDay(), dateLabel(), datesBetween(), defaultRanges(), Exceptions, fromHours() (+8 more)

### Community 157 - "convex/transit.ts"
Cohesion: 0.08
Nodes (51): round3(), start, BOX, connection(), direct(), geocodeUrl(), GeoHit, inArea() (+43 more)

### Community 159 - "error-reports.ts"
Cohesion: 0.13
Nodes (12): config, { getSentryExpoConfig }, waiting, @sentry/react-native@~8.28.1, @sentry/react-native, errorOptions, early, hold() (+4 more)

### Community 160 - "MoneyField"
Cohesion: 0.29
Nodes (8): MoneyField(), Form kit (`@/components/form`), Routes (`src/app/manage/**` = thin files, screens live here), Screen pattern, Strings and errors, Venue dashboard screens ("Mein Place"), formatEuro(), parseEuro()

### Community 161 - "Releases and older app builds"
Cohesion: 0.40
Nodes (5): 1. The rule: compatible backend, deployed first, 3. EAS Update: JS fixes without the store, 4. Version numbers (semver), 5. The API check, Releases and older app builds

### Community 163 - "web-server.mjs"
Cohesion: 0.13
Nodes (16): RFC-9110, cacheControl(), COMPRESSIBLE, etagOf(), notModified(), pickEncoding(), brotli, client (+8 more)

### Community 164 - "convex/admin.ts"
Cohesion: 0.05
Nodes (86): auditLog, dealOut(), EVENT_STATUSES, eventOut(), Get, HideKind, nameOf(), pendingChanges() (+78 more)

### Community 166 - "UI consistency: what is still open (2026-11-26)"
Cohesion: 0.29
Nodes (7): Layering, Look or behaviour that changed as a side effect (decide: keep or restore), Needs a look on a real device (iOS 26, an older iOS, Android, web; light and dark), Shared layer: gaps found during migration, Spec still ahead of the code, Tokens still missing, UI consistency: what is still open (2026-11-26)

### Community 167 - "lib/hype.ts"
Cohesion: 0.09
Nodes (23): crewsOf(), recompute, Entry, FLOOR, HALF_LIFE, HYPE, Hype, HypeOverride (+15 more)

### Community 168 - "server.d.ts"
Cohesion: 0.25
Nodes (6): ActionCtx, DatabaseReader, DatabaseWriter, Env, MutationCtx, QueryCtx

### Community 170 - "convex/manage.ts"
Cohesion: 0.07
Nodes (69): approvedEdit(), imageLink(), placeText(), updatePlace, createPlace, townIdFor(), announce(), limitCreates() (+61 more)

### Community 171 - "pick-image.ts"
Cohesion: 0.33
Nodes (6): expo-file-system@~58.0.15, expo-image-picker@~58.0.10, expo-file-system, expo-image-picker, pickImage(), storageId()

### Community 176 - "lib/age.ts"
Cohesion: 0.29
Nodes (9): ADULT_CATEGORIES, ageAt(), dealFor(), fitsAge(), Age & alcohol, Code, Data, Open (+1 more)

### Community 178 - "AGENTS.md"
Cohesion: 0.29
Nodes (6): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules, Link

### Community 180 - "hits.ts"
Cohesion: 0.31
Nodes (6): groupHits(), Hit, hitBadge(), Kind, KIND_ICON, KINDS

### Community 185 - "knip.json"
Cohesion: 0.50
Nodes (3): entry, project, $schema

### Community 186 - "site/get.tsx"
Cohesion: 0.12
Nodes (31): After the answer: the offer, Android: the plan rides through Play, App banner: the rest of the web app, Conversion: from the vote link to the app, Funnel, `/get`: the smart link, Link preview and smart banner, Store links: two env vars (+23 more)

### Community 189 - "deal.tsx"
Cohesion: 0.09
Nodes (24): ManageDealRoute(), ManageDealNewRoute(), BEER_WINE, guessAgeMin(), SPIRITS, Alcohol, ALCOHOL, bySize() (+16 more)

### Community 191 - "android"
Cohesion: 0.50
Nodes (4): exclude, android, expo, autolinking

### Community 196 - "Search and link previews"
Cohesion: 0.33
Nodes (6): Preview pictures, Search and link previews, Shortcuts and open points, Sitemap and robots, Structured data, What is indexed

### Community 198 - "dataModel.d.ts"
Cohesion: 0.40
Nodes (4): DataModel, Doc, Id, TableNames

## Knowledge Gaps
- **13 isolated node(s):** `RFC-1918`, `RFC-5322`, `RFC-3834`, `ActivityKit`, `SwiftUI` (+8 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1489 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **17 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `convex` connect `convex` to `Swap`, `appMeta`, `use-city.ts`, `site/index.tsx`, `rank.ts`, `social.ts`, `requireAdmin`, `reminder.ts`, `HOUR`, `convex/visits.ts`, `surprise/index.tsx`, `event.tsx`, `row.tsx`, `shell.tsx`, `app/_layout.tsx`, `lib/stock.ts`, `ThemedText`, `use-legs.ts`, `convex/notify.ts`, `dependencies`, `feed.ts`, `finds.ts`, `lib/surprise.ts`, `convex/transit.ts`, `i18n/index.ts`, `convex/admin.ts`, `t`, `server.d.ts`, `convex/manage.ts`, `authUserId`, `convex/drop.ts`, `event-card.tsx`, `utils/seo.ts`, `inbound.ts`, `deal.tsx`, `convex/series.ts`, `redemptions.ts`, `load-test.mjs`, `plans.ts`, `manage/place.tsx`, `dataModel.d.ts`, `round-live-sync.tsx`, `time.ts`, `convex/crew.ts`, `place/index.tsx`, `use-heimweg.ts`, `convex/rounds.ts`, `convex/card.tsx`, `store`, `lib/report.ts`, `access.ts`, `plans/index.tsx`, `convex/links.ts`, `guest.ts`, `filters.ts`, `theme.ts`, `convex_generated_server_queryctx`?**
  _High betweenness centrality (0.124) - this node is a cross-community bridge._
- **What connects `RFC-1918`, `RFC-5322`, `RFC-3834` to the rest of the system?**
  _13 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Swap` be split into smaller, more focused modules?**
  _Cohesion score 0.04604934571970832 - nodes in this community are weakly interconnected._
- **Why does `t` connect `t` to `Swap`, `appMeta`, `use-city.ts`, `site/index.tsx`, `social.ts`, `site/index.tsx`, `AdminContent`, `useStackScreenOptions`, `event.tsx`, `convex/visits.ts`, `surprise/index.tsx`, `picks.tsx`, `lib/hours.ts`, `shell.tsx`, `row.tsx`, `app/_layout.tsx`, `ManageEvent`, `ManageSeries`, `ThemedText`, `MoneyField`, `map/index.tsx`, `utils/tips.ts`, `i18n/index.ts`, `share.ts`, `hero.tsx`, `categoryColor`, `screens.tsx`, `event-card.tsx`, `plan-tray.ts`, `site/get.tsx`, `utils/seo.ts`, `deal.tsx`, `manage/place.tsx`, `use-nudge.ts`, `RouteError`, `round-live-sync.tsx`, `time.ts`, `SettingsScreen`, `place/index.tsx`, `heimweg.android.ts`, `use-heimweg.ts`, `board.tsx`, `pageMeta`, `round-live.ios.ts`, `plans/index.tsx`, `legal/index.tsx`, `filters.ts`, `theme.ts`?**
  _High betweenness centrality (0.087) - this node is a cross-community bridge._
- **Should `appMeta` be split into smaller, more focused modules?**
  _Cohesion score 0.06871035940803383 - nodes in this community are weakly interconnected._
- **Why does `Components — one of each` connect `useStackScreenOptions` to `ThemedText`, `Swap`, `shell.tsx`, `COMPONENTS.md`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._
- **Should `expo` be split into smaller, more focused modules?**
  _Cohesion score 0.043478260869565216 - nodes in this community are weakly interconnected._