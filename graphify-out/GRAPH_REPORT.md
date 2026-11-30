# Graph Report - chems  (2026-11-30)

## Corpus Check
- 816 files · ~623,561 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: (none) 5, .podspec 2, .example 1)

## Summary
- 5747 nodes · 24542 edges · 186 communities (170 shown, 16 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 637 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `059c17b3`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Icon
- screens/round/edit.tsx
- expo
- backend
- Product Brief — "Chems" (working title)
- live.tsx
- wallClock
- theme.ts
- tsconfig.json
- build5.py
- homeReminders.ts
- Welcome to your Expo app 👋
- convex/admin.ts
- event.tsx
- convex/visits.ts
- TipAnchorModule.kt
- CLAUDE.md
- screens/manage/admin/index.tsx
- shell.tsx
- Auth & Accounts
- convex/alerts.ts
- SKILL.md
- appMeta
- model.ts
- build4.py
- convex
- package.json
- feed.ts
- finds.ts
- lib/surprise.ts
- panes.tsx
- screens/manage/admin/finds.tsx
- Brand — mitda
- Section
- use-city.ts
- manage/team.tsx
- t
- build7.py
- convex/lists.ts
- categoryColor
- Logo — mitda
- Transit — "Wie komm ich heim?"
- Architecture (proposal)
- TipAnchorView
- Weather-aware Suggestions
- HeimwegLiveModule.kt
- build6.py
- plans/cards.tsx
- picks.tsx
- with
- with
- RouteError
- event-card.tsx
- setup-gate.tsx
- Hype: social proof without numbers
- TipAnchorView
- v/[token].tsx
- { signOut, refreshSession, isAuthenticated }
- content/events.tsx
- app-store.web.ts
- Product Marketing Context — mitda
- convex/manage.ts
- The public site: start page, about, venues
- venue-form.tsx
- redemptions.ts
- load-test.mjs
- plans.ts
- api.js
- nudge/index.tsx
- legal/index.tsx
- build2.py
- build3.py
- Context
- ThemedText
- de.ts
- cut_saxony.py
- time.ts
- Testing on real devices (no developer accounts)
- Android and web: design and UX audit, what is still open (2026-11-29)
- HeimwegNotifier.kt
- add-to-calendar.tsx
- manage/index.ts
- ref_node_assert
- timetable
- devDependencies
- convex/transit.ts
- TipAnchorModule.swift
- place/index.tsx
- heimweg.android.ts
- use-heimweg.ts
- Legal texts
- Foundations — Tokens & Brand Layer
- convex/rounds.ts
- +middleware.ts
- convex/card.tsx
- view.tsx
- use-tonight.ts
- structured-data.ts
- .mcp.json
- ux-drive.mjs
- Admin area v3: inbox, venues, conversations
- run.sh
- board.tsx
- ics.ts
- ListRow
- appleToken.test.ts
- Launch checklist — mitda
- lib/report.ts
- round-live.android.ts
- i18n/index.ts
- follows.ts
- place-sheet.tsx
- homeReminders.ts
- liveActivityKit
- +html.tsx
- api-check.mjs
- brand-assets.mjs
- legal/index.tsx
- lib/attest.ts
- extract.ts
- filters.ts
- env
- react
- convex_generated_server_queryctx
- Conversion: from the vote link to the app
- api-diff.test.mjs
- convex/hype.ts
- Error reports (GlitchTip)
- caller
- @expo/ui
- rank.ts
- Ranking: what gets to whom
- convex/links.ts
- scripts
- version-check.mjs
- social/index.ts
- picks.ts
- useStackScreenOptions
- requireUser
- System Integration
- surprise/index.tsx
- round-core.ts
- lib/hours.ts
- Sharing & Voting
- round-live-sync.tsx
- guest.ts
- convex/stock.ts
- Code audit — 2026-11-29
- home/index.tsx
- screens/manage/admin/replies.tsx
- updates
- manage/hours.tsx
- app-store.ts
- Presse & Posts — articles and Instagram/TikTok posts
- error-reports.ts
- pick-image.ts
- Venue & Admin Dashboard ("Mein Place")
- MAIL.md
- web-server.mjs
- Releases and older app builds
- components/motion.tsx
- app/_layout.tsx
- convex/drop.ts
- server.d.ts
- way-home.test.ts
- convex/admin.ts
- Motion & Haptics
- Platforms — iOS, Android, Web
- Search and link previews
- haptics-android.ts
- Age & alcohol
- AGENTS.md
- icon-glyphs.web.ts
- useCity
- program.tsx
- knip.json
- site/get.tsx
- glyphs
- pull.test.ts
- android
- UI consistency: what is still open (2026-11-26)
- Technical Documentation — Index

## God Nodes (most connected - your core abstractions)
1. `t` - 738 edges
2. `ThemedText()` - 301 edges
3. `Button()` - 238 edges
4. `convex` - 202 edges
5. `react` - 197 edges
6. `expo-router` - 181 edges
7. `react-native` - 178 edges
8. `Section()` - 178 edges
9. `Appear()` - 177 edges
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

## Communities (186 total, 16 thin omitted)

### Community 0 - "Icon"
Cohesion: 0.06
Nodes (69): expo-web-browser, BrandMark(), marks, IconButton(), Icon(), categoryIcons, Poster(), PosterCard() (+61 more)

### Community 1 - "screens/round/edit.tsx"
Cohesion: 0.11
Nodes (33): MEET_LEAD_DEFAULT, ROUND_TAGS, ROUND_TAGS_MAX, SIGNS, generateMetadata(), generateMetadata(), Chip(), Segmented() (+25 more)

### Community 3 - "expo"
Cohesion: 0.04
Nodes (45): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, blockedPermissions, intentFilters, package (+37 more)

### Community 4 - "backend"
Cohesion: 0.08
Nodes (23): condition, environment, healthcheck, image, ports, stop_grace_period, stop_signal, volumes (+15 more)

### Community 5 - "Product Brief — "Chems" (working title)"
Cohesion: 0.09
Nodes (23): 10. Weak spots & risks, 11. Metrics & gates (no monetisation before gates), 12. Monetisation (after gates), 13. Growth, 14. Open decisions (owner), 15. Research notes (2026-11-25), 1. One-liner, 2. Competitive landscape (+15 more)

### Community 6 - "live.tsx"
Cohesion: 0.10
Nodes (31): MAX_GROUP, 5. Haptics, againFmt, Deal, DealTicket(), DealTiers(), Tier, ask() (+23 more)

### Community 7 - "wallClock"
Cohesion: 0.08
Nodes (43): activeDeals(), list, myFollows(), places, dealUntil(), nightClock(), SavedStop, atOn() (+35 more)

### Community 8 - "theme.ts"
Cohesion: 0.04
Nodes (49): expo-status-bar, expo-symbols, react-native-gesture-handler, DetailScroll, focusRestored(), ProofSticker(), Sticker(), MenuPill() (+41 more)

### Community 9 - "tsconfig.json"
Cohesion: 0.20
Nodes (9): expo/tsconfig.base, compilerOptions, allowImportingTsExtensions, paths, strict, extends, include, @/assets/* (+1 more)

### Community 10 - "build5.py"
Cohesion: 0.12
Nodes (22): add(), ang(), cap(), finger(), hand(), left_n(), lerp(), mark() (+14 more)

### Community 11 - "homeReminders.ts"
Cohesion: 0.14
Nodes (24): check, liveIos(), Change, changeCopy(), changeOf(), connection, Copy, decide() (+16 more)

### Community 12 - "Welcome to your Expo app 👋"
Cohesion: 0.29
Nodes (6): Get a fresh project, Get started, Join the community, Learn more, Other setup steps, Welcome to your Expo app 👋

### Community 13 - "convex/admin.ts"
Cohesion: 0.06
Nodes (70): moveThread(), accept, attach, Attachment, attachments, fail, fetch, file (+62 more)

### Community 14 - "event.tsx"
Cohesion: 0.05
Nodes (111): ManageDealRoute(), ManageDealNewRoute(), ManageEventRoute(), ManageEventNewRoute(), ManageSeriesRoute(), ManageSeriesNewRoute(), Caption(), ChoiceChips() (+103 more)

### Community 15 - "convex/visits.ts"
Cohesion: 0.09
Nodes (51): noteMates(), checkProgram(), endOf(), isToken(), askable(), asks(), AWAY_M, awayWindow() (+43 more)

### Community 16 - "TipAnchorModule.kt"
Cohesion: 0.07
Nodes (3): RichTooltip(), TipAnchorModule, TipSpecRecord

### Community 17 - "CLAUDE.md"
Cohesion: 0.29
Nodes (6): Backend changes, Design, graphify, Ownership, Product, Versioning

### Community 18 - "screens/manage/admin/index.tsx"
Cohesion: 0.12
Nodes (32): AdminInboxRoute(), CardKeys, drop(), dropKey(), Entry, EntryOf, Inbox, ReviewKind (+24 more)

### Community 19 - "shell.tsx"
Cohesion: 0.05
Nodes (108): Screens, Before launch, Pages, generateMetadata(), Result, WaitlistRoute(), RootError(), brandBody (+100 more)

### Community 21 - "Auth & Accounts"
Cohesion: 0.17
Nodes (12): Account deletion, Auth & Accounts, Backend requirement, Bans, Buttons per platform, Deployment env vars (`npx convex env set …`), Email limits, Flows (+4 more)

### Community 22 - "convex/alerts.ts"
Cohesion: 0.11
Nodes (32): activations(), check, cleanup, perPlace(), placeName(), Activation, Alert, atLimit() (+24 more)

### Community 24 - "appMeta"
Cohesion: 0.06
Nodes (33): AgeRoute(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata() (+25 more)

### Community 25 - "model.ts"
Cohesion: 0.29
Nodes (9): About, ABOUT_KINDS, aboutPath(), byDay(), dayName(), mergeMessages(), one(), parseAbout() (+1 more)

### Community 26 - "build4.py"
Cohesion: 0.11
Nodes (30): bounds(), curve(), D(), ellipse(), from_d(), grow(), line(), roundoff() (+22 more)

### Community 27 - "convex"
Cohesion: 0.02
Nodes (182): challenge, consume, enabled(), record, b64url(), decodePlay(), googleToken(), allowedRedirectOrigins (+174 more)

### Community 28 - "package.json"
Cohesion: 0.04
Nodes (72): dependencies, convex@^1.51.0, expo-apple-authentication@~58.0.3, expo-application@~58.1.2, expo-calendar@~58.0.8, expo-clipboard@~58.0.4, expo-constants@~58.0.16, expo-dev-client@~58.0.22 (+64 more)

### Community 29 - "feed.ts"
Cohesion: 0.15
Nodes (32): townName(), get, eventRow(), inTown(), placeRow(), siteOf(), townFilter, townsFilter (+24 more)

### Community 30 - "finds.ts"
Cohesion: 0.03
Nodes (111): allPlaces(), placesByCity(), requestOut(), assignTowns(), CHEMNITZ_TOWNS, list, reassignTowns, seedChemnitzTowns (+103 more)

### Community 31 - "lib/surprise.ts"
Cohesion: 0.06
Nodes (42): build(), buildEvening(), Candidate, Evening, isPub(), Leg, legBetween(), meters() (+34 more)

### Community 32 - "panes.tsx"
Cohesion: 0.06
Nodes (76): Component map, AdminContentRoute(), AdminDropRoute(), AdminLogRoute(), AdminOrganizerRoute(), AdminPlaceRoute(), BadgeSpec, MenuPill() (+68 more)

### Community 33 - "screens/manage/admin/finds.tsx"
Cohesion: 0.18
Nodes (28): AdminSourceRoute(), AdminFinds(), AdminSource(), category(), changes(), editPath(), f(), field() (+20 more)

### Community 34 - "Brand — mitda"
Cohesion: 0.18
Nodes (11): Brand — mitda, Category colours (owner, 2026-11-27), Colour, Full-screen brand moments (2026-11-26), Mail (2026-11-28), Name & line, Open, Personality (+3 more)

### Community 35 - "Section"
Cohesion: 0.12
Nodes (28): Admin screens, Programm (event form), generateMetadata(), Section(), Appear(), ReportSheet(), EditInterests(), Ask (+20 more)

### Community 36 - "use-city.ts"
Cohesion: 0.15
Nodes (21): LocateButton(), NearHint(), PlacesHeader(), Region, slug, useCities(), enable(), initial (+13 more)

### Community 37 - "manage/team.tsx"
Cohesion: 0.19
Nodes (15): AdminLinksRoute(), ManageTeamRoute(), openLink(), sourceText(), AdminLinks(), AdminLink, EditorLink, LinkRow() (+7 more)

### Community 38 - "t"
Cohesion: 0.07
Nodes (77): generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), Button(), DealPreview(), SheetHost(), UpdateScreen() (+69 more)

### Community 39 - "build7.py"
Cohesion: 0.11
Nodes (15): save(), svg(), word(), wordmark(), ymax(), board(), fills(), glyph() (+7 more)

### Community 40 - "convex/lists.ts"
Cohesion: 0.14
Nodes (24): followedIds(), WEIGHT, ItemRef, checkListTitle(), hasItem(), same(), toggleItem(), TASTE_FULL (+16 more)

### Community 41 - "categoryColor"
Cohesion: 0.11
Nodes (45): expo-maps, maplibre-gl, EventMap(), AREA_ALPHA, EventMapProps, EventMap(), none, noop() (+37 more)

### Community 42 - "Logo — mitda"
Cohesion: 0.18
Nodes (10): Anatomy, Decided, Editing the logo, Files, Logo — mitda, Parked (backup), Rejected, Rules for the hand (owner feedback) (+2 more)

### Community 43 - "Transit — "Wie komm ich heim?""
Cohesion: 0.15
Nodes (13): Algorithm: "last connection home", Caching and ids, Data, Engine: self-hosted MOTIS, First release, Keeping answers correct (freshness), Later, Live surface (native) (+5 more)

### Community 44 - "Architecture (proposal)"
Cohesion: 0.20
Nodes (10): Organizer, Architecture (proposal), Auth model, Background job rules, Compliance checklist (must exist before public launch), Components, Local development, Location (+2 more)

### Community 46 - "Weather-aware Suggestions"
Cohesion: 0.25
Nodes (8): Classification per time window, Data requirement, Data source, Failure behaviour, Implementation (v1, 2026-11-26), Pipeline, Ranking effect, Weather-aware Suggestions

### Community 48 - "build6.py"
Cohesion: 0.19
Nodes (14): board(), both(), clearance(), seg(), flat(), icon(), in_tile(), in_word() (+6 more)

### Community 49 - "plans/cards.tsx"
Cohesion: 0.07
Nodes (63): isTonight(), Building blocks, Voting (v3, 2026-11-27), Voting v4 (2026-11-27), ShareRoute(), AddToCalendar(), Entry, useAddToCalendar() (+55 more)

### Community 50 - "picks.tsx"
Cohesion: 0.08
Nodes (29): isAllAges(), FeedItem, Ask, ASKS, Event, heroProofs(), Proof, got() (+21 more)

### Community 51 - "with"
Cohesion: 0.06
Nodes (34): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+26 more)

### Community 52 - "with"
Cohesion: 0.08
Nodes (25): env, runs-on, steps, timeout-minutes, EXPO_PUBLIC_CONVEX_HTTP_URL, EXPO_PUBLIC_CONVEX_SITE_URL, EXPO_PUBLIC_CONVEX_URL, EXPO_PUBLIC_WEB_URL (+17 more)

### Community 53 - "RouteError"
Cohesion: 0.10
Nodes (16): expo-router, ErrorBoundary(), ManageActivityRoute(), ManageRedemptionsRoute(), ErrorBoundary(), RedeemRoute(), ErrorBoundary(), ErrorBoundary() (+8 more)

### Community 54 - "event-card.tsx"
Cohesion: 0.09
Nodes (65): fitsAge(), 5. Duplication: one canonical helper per purpose, Client UI and hooks, Geo, High, i18n, TipAnchor(), CardFrame() (+57 more)

### Community 55 - "setup-gate.tsx"
Cohesion: 0.19
Nodes (13): Devices, @expo/app-integrity@^58.0.2, @expo/app-integrity, BlockedRoute(), generateMetadata(), generateMetadata(), SetupRoute(), DeviceSync() (+5 more)

### Community 56 - "Hype: social proof without numbers"
Cohesion: 0.17
Nodes (12): Admin, Deals, Deliberately not built, Heute was los, How "hyped" is decided, Hype: social proof without numbers, Live signals, Not built (+4 more)

### Community 58 - "v/[token].tsx"
Cohesion: 0.33
Nodes (9): EveningRoute(), generateMetadata(), generateMetadata(), plannerOf(), VoteRoute(), eveningTitle(), iosAppId(), cardUrl() (+1 more)

### Community 60 - "content/events.tsx"
Cohesion: 0.18
Nodes (14): ManageEventsRoute(), dateFmt, Filter, FILTERS, longDayFmt, ManageEvents(), matches(), ProgramSkeleton() (+6 more)

### Community 62 - "Product Marketing Context — mitda"
Cohesion: 0.12
Nodes (17): Age & alcohol in marketing, Brand Voice, Changelog, Competitive Landscape, Customer Language, Differentiation, Goals, Learnings (+9 more)

### Community 63 - "convex/manage.ts"
Cohesion: 0.05
Nodes (109): approvedEdit(), imageLink(), placeText(), updatePlace, createPlace, eventChanged(), eventFromFact(), saveEvent (+101 more)

### Community 64 - "The public site: start page, about, venues"
Cohesion: 0.20
Nodes (10): Counting, Layout and tokens, Motion, Poster by the clock, Proof without numbers we don't have, Rules for the copy, The public site: start page, about, venues, The start page, top to bottom (+2 more)

### Community 65 - "venue-form.tsx"
Cohesion: 0.16
Nodes (14): sitePicks, type, DEFAULT_CITY, CHECKS, EMPTY, Field(), Form, Key (+6 more)

### Community 66 - "redemptions.ts"
Cohesion: 0.08
Nodes (61): cleanup, deviceStatus(), activated(), checkId(), CLAIM_MS, dealCap(), DealRules, Fix (+53 more)

### Community 67 - "load-test.mjs"
Cohesion: 0.12
Nodes (23): all, argv, CITY, errors, fail(), flag(), guest(), ipOf() (+15 more)

### Community 68 - "plans.ts"
Cohesion: 0.09
Nodes (54): viewer, byToken(), cleanup, coordsOf(), get, Item, itemOf(), mine (+46 more)

### Community 69 - "api.js"
Cohesion: 0.06
Nodes (62): api, TIERS, Shared layer: gaps found during migration, ManageClaimRoute(), ManagePlaceRoute(), LatLng, Picture(), PlacePreview() (+54 more)

### Community 70 - "nudge/index.tsx"
Cohesion: 0.23
Nodes (11): generateMetadata(), NudgeRoute(), generateMetadata(), WelcomeRoute(), Nudge(), saveNudgeState(), canNudge(), dismissed() (+3 more)

### Community 71 - "legal/index.tsx"
Cohesion: 0.12
Nodes (22): generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), Block, contactHref(), CONTACTS (+14 more)

### Community 72 - "build2.py"
Cohesion: 0.29
Nodes (7): face(), lockup(), m_path(), save(), stickers(), svg(), wordmark_units()

### Community 73 - "build3.py"
Cohesion: 0.29
Nodes (5): card(), save(), svg(), symbol(), word()

### Community 75 - "ThemedText"
Cohesion: 0.09
Nodes (46): AdminNumbersRoute(), Badge(), DealLine(), Media(), StatTile(), StatTiles(), StubTile(), ThemedText() (+38 more)

### Community 76 - "de.ts"
Cohesion: 0.08
Nodes (32): de, en, de, en, de, en, de, en (+24 more)

### Community 77 - "cut_saxony.py"
Cohesion: 0.26
Nodes (8): cut(), stop_times(), fields(), inside(), rows(), write(), CutSaxony, table()

### Community 78 - "time.ts"
Cohesion: 0.09
Nodes (33): b64url(), bearer(), liveActivity, post(), audience(), flush, isPublic(), stateOf() (+25 more)

### Community 79 - "Testing on real devices (no developer accounts)"
Cohesion: 0.29
Nodes (6): Android: GitHub Actions, Android: local build on Windows, Checking the standalone (Release) app without a phone, Daily loop (both platforms), iOS: GitHub Actions + Feather, Testing on real devices (no developer accounts)

### Community 80 - "Android and web: design and UX audit, what is still open (2026-11-29)"
Cohesion: 0.40
Nodes (4): Android and web: design and UX audit, what is still open (2026-11-29), Not checked on a device yet (Android), Not covered by the audit at all, Owner decisions

### Community 82 - "add-to-calendar.tsx"
Cohesion: 0.15
Nodes (17): wasAway(), wasNear(), Data, Hints, Nochmal?, Open, Privacy, The question (+9 more)

### Community 83 - "manage/index.ts"
Cohesion: 0.05
Nodes (26): de, en, de, en, de, en, de, en (+18 more)

### Community 84 - "ref_node_assert"
Cohesion: 0.07
Nodes (16): appReturnUrl(), known, T, D, base, full, NotifyKind, KINDS (+8 more)

### Community 85 - "timetable"
Cohesion: 0.12
Nodes (16): sn, geocoding, osm, osr_footpath, reverse_geocoding, url, path, rt (+8 more)

### Community 86 - "devDependencies"
Cohesion: 0.13
Nodes (15): { defineConfig }, expoConfig, devDependencies, esbuild@^0.27.0, eslint@^9.0.0, eslint-config-expo@~58.0.4, @types/node@^26.6.10, @types/react@~19.3.0 (+7 more)

### Community 87 - "convex/transit.ts"
Cohesion: 0.11
Nodes (41): tryHits(), BOX, connection(), direct(), geocodeUrl(), GeoHit, inArea(), Itinerary (+33 more)

### Community 88 - "TipAnchorModule.swift"
Cohesion: 0.10
Nodes (9): ActivityKit, ExpoModulesCore, HeimwegLiveModule, AnchorTip, TipAnchorModule, TipSpecRecord, SwiftUI, TipKit (+1 more)

### Community 89 - "place/index.tsx"
Cohesion: 0.07
Nodes (67): ADULT_CATEGORIES, ageAt(), dealFor(), CITY_TZ, Code, Big sites, AwarenessList(), DealBox() (+59 more)

### Community 90 - "heimweg.android.ts"
Cohesion: 0.08
Nodes (46): 6. Dead code and dependencies, accentHex, de, en, Baked, BAKED_PLACEHOLDER, HeimwegLayout(), HeimwegProps (+38 more)

### Community 91 - "use-heimweg.ts"
Cohesion: 0.28
Nodes (13): get, toHeimwegState(), canRemind(), connectionOf(), load(), Ref, saveRef(), useHeimweg() (+5 more)

### Community 92 - "Legal texts"
Cohesion: 0.40
Nodes (5): Decisions (owner, 2026-11-26), Legal texts, Open before launch, Reports, What the texts cover, and why

### Community 93 - "Foundations — Tokens & Brand Layer"
Cohesion: 0.17
Nodes (12): Brand colors (hook-only: `useBrand()`), Brand display font, Brand layer: where "playful" lives, Color, Elevation, Foundations — Tokens & Brand Layer, Icons, Imagery (+4 more)

### Community 94 - "convex/rounds.ts"
Cohesion: 0.08
Nodes (80): again, crewOf(), eventLine(), joinOut, list, matesOf(), namesOf(), notifyPlan (+72 more)

### Community 95 - "+middleware.ts"
Cohesion: 0.23
Nodes (12): middleware(), MOVED, sitemap(), unstable_settings, indexLive, day(), robotsTxt(), sitemapXml() (+4 more)

### Community 96 - "convex/card.tsx"
Cohesion: 0.18
Nodes (14): day, og, PAGES, photo(), Poster(), ready, render, require (+6 more)

### Community 97 - "view.tsx"
Cohesion: 0.20
Nodes (13): OnSoft, i18n, AboutLink(), Bubble(), dayFmt, FileLink(), KIND_ICON, Msg (+5 more)

### Community 98 - "use-tonight.ts"
Cohesion: 0.31
Nodes (9): ALMOST_GONE_MAX, ALMOST_GONE_SHARE, almostGone(), CLOSING_SOON_MIN, commitments(), dealLeft(), eventPhase(), STARTING_SOON (+1 more)

### Community 99 - "structured-data.ts"
Cohesion: 0.22
Nodes (13): Metadata, WEB_ORIGIN, address(), clip(), eventLd(), EventLike, geo(), placeLd() (+5 more)

### Community 101 - "ux-drive.mjs"
Cohesion: 0.08
Nodes (21): AI personas (UX), Load (backend), Simulated users: AI personas and load, connect(), launchChrome(), lock, [path = 'hallo', out = 'shot.png', ...rest], profile (+13 more)

### Community 102 - "Admin area v3: inbox, venues, conversations"
Cohesion: 0.09
Nodes (23): stageOf(), Admin area v3: inbox, venues, conversations, As built (2026-11-29), Code map, Conversations, Data, Digest, Inbox (+15 more)

### Community 103 - "run.sh"
Cohesion: 0.83
Nodes (3): serve(), run.sh script, update()

### Community 104 - "board.tsx"
Cohesion: 0.20
Nodes (16): feedWindow(), siteBoard, Board(), flaps(), head, line, quiet, Row() (+8 more)

### Community 105 - "ics.ts"
Cohesion: 0.29
Nodes (8): RFC-5545, addToCalendar(), CalendarEntry, icsFor(), entry, stamp, text(), utc()

### Community 106 - "ListRow"
Cohesion: 0.08
Nodes (51): profileDone(), Stage, JoinMessagesRoute(), ManageGuideRoute(), ManageHomeRoute(), ManageMessagesRoute(), ManageSeriesListRoute(), ListRow() (+43 more)

### Community 108 - "appleToken.test.ts"
Cohesion: 0.21
Nodes (9): signInWithAppleNative, AppleClaims, json(), alg, b64url(), good, now, setup() (+1 more)

### Community 109 - "Launch checklist — mitda"
Cohesion: 0.17
Nodes (12): 0. Order, 1. What to buy, 2. Free accounts and registrations, 3. Legal, 4. Production server, 5. App and repo changes for production, 6. Store listings, 7. Content (+4 more)

### Community 110 - "lib/report.ts"
Cohesion: 0.23
Nodes (13): checkReport(), EMAIL_MAX, NO_HOURS, NOT_HELD, NOTE_MAX, ONLY, Reason, REASONS (+5 more)

### Community 111 - "round-live.android.ts"
Cohesion: 0.11
Nodes (32): ROUND_BAKED_PLACEHOLDER, RoundBaked, RoundLayout(), RoundProps, parseRoundData(), parseRoundSaved(), ROUND_STORE_KEY, RoundLabels (+24 more)

### Community 112 - "i18n/index.ts"
Cohesion: 0.05
Nodes (72): missingFor(), expo-notifications, FollowRoute(), pictureFor(), pictures, Card(), Names, rise() (+64 more)

### Community 113 - "follows.ts"
Cohesion: 0.35
Nodes (10): followableOrganizer(), followRow(), mine, publicOrganizer(), removeUserFollows(), rowsOf(), state, Target (+2 more)

### Community 114 - "place-sheet.tsx"
Cohesion: 0.22
Nodes (15): core(), localityOf(), metersApart, metersToRegion(), nearestRegion(), Point, towns, townOf() (+7 more)

### Community 116 - "homeReminders.ts"
Cohesion: 0.16
Nodes (18): attachLiveActivity, create, drop, expire, forgetActivity, latLng, load, reminderFields (+10 more)

### Community 117 - "liveActivityKit"
Cohesion: 0.14
Nodes (13): HeimwegLive, HeimwegLiveNative, native, TipAnchorProps, TipSpec, expo@~58.1.0, expo, liveActivityKit() (+5 more)

### Community 118 - "+html.tsx"
Cohesion: 0.20
Nodes (9): @expo-google-fonts/dm-sans@^0.4.2, @expo-google-fonts/unbounded@^0.4.1, @expo-google-fonts/dm-sans, @expo-google-fonts/unbounded, FONT_CSS, FONTS, has(), Root() (+1 more)

### Community 119 - "api-check.mjs"
Cohesion: 0.20
Nodes (6): baseline, baselinePath, { breaking, info }, current, entries, root

### Community 120 - "brand-assets.mjs"
Cohesion: 0.20
Nodes (4): canvas(), inner(), require, require

### Community 121 - "legal/index.tsx"
Cohesion: 0.22
Nodes (14): generateMetadata(), EventRoute(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), PlaceRoute() (+6 more)

### Community 122 - "lib/attest.ts"
Cohesion: 0.27
Nodes (11): verify, AAGUID_DEV, AAGUID_PROD, cbor(), checkPlayVerdict(), NONCE_EXT, PlayVerdict, sha256() (+3 more)

### Community 123 - "extract.ts"
Cohesion: 0.08
Nodes (61): BROWSER, BUSY_WAITS, detail, DETAIL_SCHEMA, Element, gemini(), htmlOf(), OSM_CATEGORY (+53 more)

### Community 124 - "filters.ts"
Cohesion: 0.09
Nodes (44): EVENING_H, FeedRange, nightDay(), nightOffset(), EventMap(), MapControl(), Floating(), DayBar() (+36 more)

### Community 125 - "env"
Cohesion: 0.05
Nodes (36): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+28 more)

### Community 126 - "react"
Cohesion: 0.06
Nodes (83): react, react-native, react-native-reanimated, react-native-worklets, cardSurface, CardAction, DayStrip(), DayStrip() (+75 more)

### Community 127 - "convex_generated_server_queryctx"
Cohesion: 0.18
Nodes (14): lookup(), MAX_MANY, MAX_WALK_S, Near, NEAR_M, nearby(), oneToManyUrl(), Spot (+6 more)

### Community 128 - "Conversion: from the vote link to the app"
Cohesion: 0.22
Nodes (9): After the answer: the offer, Android: the plan rides through Play, App banner: the rest of the web app, Conversion: from the vote link to the app, Funnel, `/get`: the smart link, Link preview and smart banner, Store links: two env vars (+1 more)

### Community 129 - "api-diff.test.mjs"
Cohesion: 0.22
Nodes (9): accepts(), diffApi(), diffArgs(), same(), args(), check(), fn(), num (+1 more)

### Community 130 - "convex/hype.ts"
Cohesion: 0.13
Nodes (22): eventsIn(), crewsOf(), recompute, seen, tonight(), Entry, FLOOR, HALF_LIFE (+14 more)

### Community 131 - "Error reports (GlitchTip)"
Cohesion: 0.40
Nodes (5): Error reports (GlitchTip), Not covered, Setting it up, Source maps (open), What a report holds, and what never does

### Community 132 - "caller"
Cohesion: 0.16
Nodes (16): create, caller(), clientIp(), countersOf(), ipHash(), Age pools, Attestation (App Attest / Play Integrity), Deals (+8 more)

### Community 133 - "@expo/ui"
Cohesion: 0.29
Nodes (3): @expo/ui, ChipProps, SegmentedProps

### Community 134 - "rank.ts"
Cohesion: 0.08
Nodes (35): offer, again(), AHEAD, Candidate, Liked, LikedPlace, MAX, night() (+27 more)

### Community 135 - "Ranking: what gets to whom"
Cohesion: 0.29
Nodes (7): Admin, Measuring it, Not built yet, Principle, Ranking: what gets to whom, What the user sees (Entdecken), Where it runs

### Community 136 - "convex/links.ts"
Cohesion: 0.06
Nodes (59): OVERPASS, overpass(), page(), fetchChecked(), fetchableUrl(), imageType(), MAX_IMAGE_BYTES, own() (+51 more)

### Community 137 - "scripts"
Cohesion: 0.18
Nodes (11): scripts, android, api:check, api:save, deploy:backend, ios, kill:expo, lint (+3 more)

### Community 138 - "version-check.mjs"
Cohesion: 0.26
Nodes (9): isExpoServer(), mine, servers, git(), isSemver(), main(), SHIPS, ships() (+1 more)

### Community 139 - "social/index.ts"
Cohesion: 0.17
Nodes (8): de, en, de, en, de, en, de, en

### Community 140 - "picks.ts"
Cohesion: 0.48
Nodes (5): PICK_KINDS, PICK_STEPS, PickKind, pickReport(), pickStep()

### Community 141 - "useStackScreenOptions"
Cohesion: 0.09
Nodes (23): 4. Client performance (React Native and web), Low, Medium, Components — one of each, Feedback: one rule per outcome, Native adoptions (iOS), Sheet, Design System — Index & Rules (+15 more)

### Community 142 - "requireUser"
Cohesion: 0.14
Nodes (27): add, drop(), MAX, mine, NONE, put(), remove, what (+19 more)

### Community 143 - "System Integration"
Cohesion: 0.25
Nodes (8): Build mode, MVP: baseline, MVP: home-screen widgets, MVP: Live Activities (iOS) / Live Updates (Android), Permissions etiquette, Post-MVP (documented, not built), System Integration, Share

### Community 144 - "surprise/index.tsx"
Cohesion: 0.07
Nodes (74): sameNight(), LegAnswer, Mode, MagicLinkRoute(), InviteRoute(), ListRoute(), SaveRoute(), WithAppBanner() (+66 more)

### Community 145 - "round-core.ts"
Cohesion: 0.15
Nodes (20): LIVE_NAME, liveEndsAt(), liveWindow(), parseRoundPush(), roundLivePayload(), RoundLiveState, safe(), state (+12 more)

### Community 146 - "lib/hours.ts"
Cohesion: 0.13
Nodes (29): now, Clock, clock, covers(), formatRanges(), Hours, HoursState, hoursState() (+21 more)

### Community 147 - "Sharing & Voting"
Cohesion: 0.29
Nodes (7): Deep links (mitda.de), Guest voting, Measuring, Option A — vote link, Option B — image & text, Share sheet: two options, clear hierarchy, Sharing & Voting

### Community 148 - "round-live-sync.tsx"
Cohesion: 0.19
Nodes (19): endRoundLive(), onRoundActivityToken(), roundLiveSaved(), roundLiveShown(), roundLiveSupported(), startRoundLive(), queue, RoundLiveSync() (+11 more)

### Community 149 - "guest.ts"
Cohesion: 0.06
Nodes (42): LatLng, expo-application, ClaimGuestVotes(), InstallReferrer(), ResumeInvite(), device, answers, device (+34 more)

### Community 150 - "convex/stock.ts"
Cohesion: 0.15
Nodes (21): fromCommons(), Meta, Page, pickStock(), plain(), searchUrl(), Stock, termFor() (+13 more)

### Community 151 - "Code audit — 2026-11-29"
Cohesion: 0.06
Nodes (31): 0. How to audit (repeatable), 1. Correctness bugs (fix first), 3. Backend performance (Convex), 7. Lint, theme, security and accessibility, Code audit — 2026-11-29, High, Low, Awareness signals (+23 more)

### Community 152 - "home/index.tsx"
Cohesion: 0.10
Nodes (35): leaveAt(), remindAt(), RoundRoute(), CancelledLine(), savedCity(), useWayHome(), Companion(), Leave() (+27 more)

### Community 153 - "screens/manage/admin/replies.tsx"
Cohesion: 0.14
Nodes (21): fill(), AdminRepliesRoute(), AdminReplies(), Editor(), Kind, kindLabel(), KINDS, List() (+13 more)

### Community 154 - "updates"
Cohesion: 0.18
Nodes (10): patterns, expo, interval, updates, directory, groups, open-pull-requests-limit, package-ecosystem (+2 more)

### Community 155 - "manage/hours.tsx"
Cohesion: 0.18
Nodes (20): Range, DAYS, Draft, byDate(), copyDay(), dateLabel(), datesBetween(), defaultRanges() (+12 more)

### Community 156 - "app-store.ts"
Cohesion: 0.50
Nodes (3): expo-sqlite@~58.0.18, expo-sqlite, appStore

### Community 157 - "Presse & Posts — articles and Instagram/TikTok posts"
Cohesion: 0.40
Nodes (5): Not built, Presse & Posts — articles and Instagram/TikTok posts, Risks, What people see, Who adds links

### Community 159 - "error-reports.ts"
Cohesion: 0.13
Nodes (12): config, { getSentryExpoConfig }, waiting, @sentry/react-native@~8.28.1, @sentry/react-native, errorOptions, early, hold() (+4 more)

### Community 160 - "pick-image.ts"
Cohesion: 0.29
Nodes (7): IMAGE_TYPES, expo-file-system@~58.0.15, expo-image-picker@~58.0.10, expo-file-system, expo-image-picker, pickImage(), storageId()

### Community 161 - "Venue & Admin Dashboard ("Mein Place")"
Cohesion: 0.12
Nodes (16): Assumptions to validate, Awareness signals, Data, Flows, House organizer, Known limits (v2), New code, Not in v1 (and why) (+8 more)

### Community 162 - "MAIL.md"
Cohesion: 0.40
Nodes (4): Mail, One shape, The logo, The mails

### Community 163 - "web-server.mjs"
Cohesion: 0.13
Nodes (16): RFC-9110, cacheControl(), COMPRESSIBLE, etagOf(), notModified(), pickEncoding(), brotli, client (+8 more)

### Community 164 - "Releases and older app builds"
Cohesion: 0.20
Nodes (8): 1. The rule: compatible backend, deployed first, 2. Minimum version: the update screen, 3. EAS Update: JS fixes without the store, 4. Version numbers (semver), 5. The API check, Releases and older app builds, Catch, UpdateGate()

### Community 165 - "components/motion.tsx"
Cohesion: 0.05
Nodes (96): FUNNEL_STEPS, pickRail(), Known and not fixed, Motion vocabulary, Roles, Motion vocabulary, Pick counts, expo-glass-effect (+88 more)

### Community 166 - "app/_layout.tsx"
Cohesion: 0.11
Nodes (21): Where tokens live, Quick actions (built 2026-11-27), expo-quick-actions@^6.0.2, expo-secure-store@~58.0.3, expo-system-ui@~58.0.7, expo-quick-actions, expo-secure-store, expo-system-ui (+13 more)

### Community 167 - "convex/drop.ts"
Cohesion: 0.12
Nodes (28): adminGet, adminList, candidates, current, itemValidator, nextSlot, publish(), publishDue (+20 more)

### Community 168 - "server.d.ts"
Cohesion: 0.25
Nodes (6): ActionCtx, DatabaseReader, DatabaseWriter, Env, MutationCtx, QueryCtx

### Community 169 - "way-home.test.ts"
Cohesion: 0.29
Nodes (7): Connection, leave(), HomeCheck, homeCheck(), LEAVE_BUFFER_MS, last, NOW

### Community 170 - "convex/admin.ts"
Cohesion: 0.03
Nodes (166): approveAllFrom, approveRequest, auditLog, cityEvents(), dealOut(), decide(), EVENT_STATUSES, eventOut() (+158 more)

### Community 171 - "Motion & Haptics"
Cohesion: 0.17
Nodes (12): 1. Should it animate?, 2. Tokens, 3. Transitions, 4. Press & gesture feedback, 6. Reduced motion & accessibility, 7. Performance rules, Delight moments, Motion & Haptics (+4 more)

### Community 172 - "Platforms — iOS, Android, Web"
Cohesion: 0.33
Nodes (6): Liquid Glass rules, Material 3 Expressive rules (Android), Navigation structure, Platform targets, Platforms — iOS, Android, Web, Web rules

### Community 173 - "Search and link previews"
Cohesion: 0.33
Nodes (6): Preview pictures, Search and link previews, Shortcuts and open points, Sitemap and robots, Structured data, What is indexed

### Community 175 - "haptics-android.ts"
Cohesion: 0.47
Nodes (4): AndroidHaptic, androidHaptic(), table, droid()

### Community 176 - "Age & alcohol"
Cohesion: 0.50
Nodes (4): Age & alcohol, Data, Open, Rules

### Community 178 - "AGENTS.md"
Cohesion: 0.29
Nodes (6): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules, Link

### Community 181 - "useCity"
Cohesion: 0.16
Nodes (19): AppAuthReturn(), BannedRoute(), HoursThanksRoute(), SheetModal(), Sheet(), useGoBack(), useKeyboardHeight(), glassSheet (+11 more)

### Community 184 - "program.tsx"
Cohesion: 0.24
Nodes (9): groupProgram(), isLive(), ProgramDay, Slot, slotEnd(), slots, dayFmt, dayLongFmt (+1 more)

### Community 185 - "knip.json"
Cohesion: 0.50
Nodes (3): entry, project, $schema

### Community 186 - "site/get.tsx"
Cohesion: 0.18
Nodes (19): expo-image, expo-linking, keyFor(), listeners, restStore, snooze(), Strip(), WebBanner() (+11 more)

### Community 188 - "pull.test.ts"
Cohesion: 0.70
Nodes (3): EAGER_PULLS, EAGER_WINDOW_MS, pull()

### Community 191 - "android"
Cohesion: 0.50
Nodes (4): exclude, android, expo, autolinking

### Community 192 - "UI consistency: what is still open (2026-11-26)"
Cohesion: 0.33
Nodes (6): Layering, Look or behaviour that changed as a side effect (decide: keep or restore), Needs a look on a real device (iOS 26, an older iOS, Android, web; light and dark), Spec still ahead of the code, Tokens still missing, UI consistency: what is still open (2026-11-26)

## Knowledge Gaps
- **13 isolated node(s):** `RFC-1918`, `RFC-5322`, `RFC-3834`, `ActivityKit`, `SwiftUI` (+8 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1493 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **16 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `convex` connect `convex` to `Icon`, `screens/round/edit.tsx`, `convex/hype.ts`, `live.tsx`, `wallClock`, `convex/links.ts`, `homeReminders.ts`, `convex/admin.ts`, `requireUser`, `convex/visits.ts`, `surprise/index.tsx`, `event.tsx`, `screens/manage/admin/index.tsx`, `shell.tsx`, `round-live-sync.tsx`, `guest.ts`, `convex/stock.ts`, `home/index.tsx`, `screens/manage/admin/replies.tsx`, `appMeta`, `package.json`, `feed.ts`, `finds.ts`, `panes.tsx`, `screens/manage/admin/finds.tsx`, `Section`, `use-city.ts`, `components/motion.tsx`, `t`, `convex/drop.ts`, `server.d.ts`, `convex/lists.ts`, `convex/admin.ts`, `manage/team.tsx`, `app/_layout.tsx`, `categoryColor`, `plans/cards.tsx`, `event-card.tsx`, `setup-gate.tsx`, `site/get.tsx`, `content/events.tsx`, `convex/manage.ts`, `venue-form.tsx`, `redemptions.ts`, `load-test.mjs`, `plans.ts`, `api.js`, `nudge/index.tsx`, `ThemedText`, `time.ts`, `add-to-calendar.tsx`, `convex/transit.ts`, `place/index.tsx`, `use-heimweg.ts`, `convex/rounds.ts`, `convex/card.tsx`, `view.tsx`, `ListRow`, `lib/report.ts`, `i18n/index.ts`, `follows.ts`, `homeReminders.ts`, `extract.ts`, `filters.ts`, `react`?**
  _High betweenness centrality (0.136) - this node is a cross-community bridge._
- **What connects `RFC-1918`, `RFC-5322`, `RFC-3834` to the rest of the system?**
  _13 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Icon` be split into smaller, more focused modules?**
  _Cohesion score 0.06190476190476191 - nodes in this community are weakly interconnected._
- **Why does `t` connect `t` to `Icon`, `screens/round/edit.tsx`, `live.tsx`, `wallClock`, `theme.ts`, `useStackScreenOptions`, `event.tsx`, `surprise/index.tsx`, `lib/hours.ts`, `shell.tsx`, `screens/manage/admin/index.tsx`, `guest.ts`, `round-live-sync.tsx`, `appMeta`, `home/index.tsx`, `screens/manage/admin/replies.tsx`, `manage/hours.tsx`, `panes.tsx`, `screens/manage/admin/finds.tsx`, `Section`, `use-city.ts`, `components/motion.tsx`, `app/_layout.tsx`, `manage/team.tsx`, `categoryColor`, `plans/cards.tsx`, `picks.tsx`, `useCity`, `RouteError`, `setup-gate.tsx`, `event-card.tsx`, `program.tsx`, `site/get.tsx`, `v/[token].tsx`, `content/events.tsx`, `venue-form.tsx`, `api.js`, `nudge/index.tsx`, `legal/index.tsx`, `ThemedText`, `place/index.tsx`, `heimweg.android.ts`, `view.tsx`, `board.tsx`, `ListRow`, `lib/report.ts`, `round-live.android.ts`, `i18n/index.ts`, `place-sheet.tsx`, `legal/index.tsx`, `filters.ts`, `react`?**
  _High betweenness centrality (0.078) - this node is a cross-community bridge._
- **Should `screens/round/edit.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.10796221322537113 - nodes in this community are weakly interconnected._
- **Why does `Components — one of each` connect `useStackScreenOptions` to `plans/cards.tsx`, `shell.tsx`, `SITE.md`, `components/motion.tsx`?**
  _High betweenness centrality (0.024) - this node is a cross-community bridge._
- **Should `expo` be split into smaller, more focused modules?**
  _Cohesion score 0.043478260869565216 - nodes in this community are weakly interconnected._