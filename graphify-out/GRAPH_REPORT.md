# Graph Report - chems  (2026-11-30)

## Corpus Check
- 919 files · ~849,553 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: (none) 5, .podspec 2, .example 1)

## Summary
- 6452 nodes · 27720 edges · 198 communities (170 shown, 28 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 839 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `0658edbf`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- inbox/cards.tsx
- requireAdmin
- PRODUCT.md
- expo
- backend
- Product Brief — "Chems" (working title)
- index.ios.ts
- convex
- finds.ts
- tsconfig.json
- build5.py
- descriptions.ts
- Welcome to your Expo app 👋
- mirror.ts
- content/event.tsx
- convex/visits.ts
- TipAnchorModule.kt
- CLAUDE.md
- admin/index.tsx
- shell.tsx
- SITE.md
- Auth & Accounts
- convex/alerts.ts
- SKILL.md
- convex/links.ts
- react
- build4.py
- plans.ts
- dependencies
- convex/series.ts
- live.tsx
- lib/surprise.ts
- Section
- app-links.ts
- Brand — mitda
- convex/admin.ts
- status.ts
- reader-check.mjs
- useHours
- build7.py
- redemptions.ts
- event-map.web.tsx
- Logo — mitda
- Transit — "Wie komm ich heim?"
- Architecture (proposal)
- TipAnchorView
- Weather-aware Suggestions
- HeimwegLiveModule.kt
- build6.py
- CITY_TZ
- picks-filter.ts
- with
- with
- ref_node_assert
- follows.ts
- Button
- @expo/ui
- TipAnchorView
- convex/threads.ts
- { signOut, refreshSession, isAuthenticated }
- useStackScreenOptions
- app-store.web.ts
- Product Marketing Context — mitda
- schema.ts
- finder.ts
- app/_layout.tsx
- adminContent.ts
- load-test.mjs
- Page
- Age & alcohol
- VenueStack
- design-check.mjs
- build2.py
- build3.py
- Context
- t
- de.ts
- cut_saxony.py
- admin/search.tsx
- Testing on real devices (no developer accounts)
- reader.ts
- HeimwegNotifier.kt
- use-home.ts
- manage/index.ts
- lib/attest.ts
- timetable
- pageMeta
- homeReminders.ts
- TipAnchorModule.swift
- Appear
- heimweg.android.ts
- use-heimweg.ts
- Legal texts
- Descriptions
- convex/rounds.ts
- +middleware.ts
- board.tsx
- map-style.ts
- lib/walks.ts
- p/[id].tsx
- .mcp.json
- ux-drive.mjs
- build.py
- run.sh
- feed/index.tsx
- ics.ts
- convex/card.tsx
- convex
- Launch checklist — mitda
- lib/links.ts
- AdminStack
- AdminProgram
- theme.ts
- use-near.ts
- convex/facts.ts
- liveActivityKit
- manage/redemptions.tsx
- town.ts
- convex/hype.ts
- Sharing & Voting
- guest.ts
- extract.ts
- time.ts
- env
- rank.ts
- round-live.android.ts
- api-check.mjs
- api-diff.test.mjs
- use-visit-hint.ts
- Error reports (GlitchTip)
- merge.ts
- nudge.ts
- findStats.ts
- Social
- ref_node_fs
- use-legs.ts
- version-check.mjs
- social/index.ts
- The public site: start page, about, venues
- lib/awareness.ts
- Hype: social proof without numbers
- System Integration
- Android and web: design and UX audit, what is still open (2026-11-29)
- haptics-android.ts
- AdminDrop
- lib/journey.ts
- round-live-sync.tsx
- palette.test.ts
- photo-fit.ts
- noindex
- AdminOrganizers
- step.tsx
- updates
- components/hours.tsx
- auth.ts
- fold
- i18n/links.ts
- error-reports.ts
- pull.test.ts
- scripts
- web-server.mjs
- mine.tsx
- Releases and older app builds
- lib/program.ts
- server.d.ts
- surprise/index.tsx
- Rework v3: a venue always knows where it stands (decided with the owner on 2026-11-29)
- i18n/near.ts
- components/motion.tsx
- Venue & Admin Dashboard ("Mein Place")
- AGENTS.md
- icon-glyphs.web.ts
- SourceForm
- formatEuro
- MAIL.md
- facts/event.tsx
- knip.json
- Design System — Index & Rules
- glyphs
- Search and link previews
- manage/facts.ts
- Presse & Posts — articles and Instagram/TikTok posts
- UI consistency: what is still open (2026-11-26)
- frame.ts
- guide.ts
- ThemedText
- shell.ts
- manage/team.ts
- HOUR
- manage/threads.ts
- tonight.ts
- i18n/tips.ts

## God Nodes (most connected - your core abstractions)
1. `t` - 839 edges
2. `ThemedText()` - 336 edges
3. `Button()` - 272 edges
4. `convex` - 224 edges
5. `react` - 213 edges
6. `expo-router` - 204 edges
7. `Section()` - 197 edges
8. `react-native` - 196 edges
9. `Appear()` - 186 edges
10. `space` - 168 edges

## Surprising Connections (you probably didn't know these)
- `Programme` --references--> `checkProgram()`  [INFERRED]
  docs/tech/DATA_MODEL.md → convex/lib/manage.ts
- `Category colours (owner, 2026-11-27)` --references--> `categoryColor()`  [INFERRED]
  docs/design/BRAND.md → src/constants/theme.ts
- `Low` --references--> `useStackScreenOptions()`  [INFERRED]
  docs/audit/2026-11-29-code-audit.md → src/constants/theme.ts
- `Sheet` --references--> `confirm()`  [INFERRED]
  docs/design/COMPONENTS.md → src/utils/confirm.ts
- `Feedback: one rule per outcome` --references--> `useRun()`  [INFERRED]
  docs/design/COMPONENTS.md → src/hooks/use-run.ts

## Import Cycles
- 2-file cycle: `convex/admin.ts -> convex/manage.ts -> convex/admin.ts`
- 2-file cycle: `src/screens/manage/facts/place.tsx -> src/screens/manage/place.tsx -> src/screens/manage/facts/place.tsx`
- 2-file cycle: `src/screens/manage/admin/panes.tsx -> src/screens/manage/admin/search/frame.tsx -> src/screens/manage/admin/panes.tsx`
- 2-file cycle: `convex/crew.ts -> convex/visits.ts -> convex/crew.ts`
- 3-file cycle: `src/screens/manage/admin/panes.tsx -> src/screens/manage/admin/search/frame.tsx -> src/screens/manage/admin/search/results.tsx -> src/screens/manage/admin/panes.tsx`
- 3-file cycle: `src/screens/manage/facts/controls.tsx -> src/screens/manage/place.tsx -> src/screens/manage/facts/place.tsx -> src/screens/manage/facts/controls.tsx`
- 3-file cycle: `convex/admin.ts -> convex/manage.ts -> convex/finds.ts -> convex/admin.ts`

## Communities (198 total, 28 thin omitted)

### Community 0 - "inbox/cards.tsx"
Cohesion: 0.07
Nodes (96): Rework v4: tiles, four destinations, one page per thing (decided with the owner on 2026-11-30), DiscardSheet(), ReasonSheet(), useRowAction(), ages(), Awareness(), c(), CloseRound() (+88 more)

### Community 1 - "requireAdmin"
Cohesion: 0.07
Nodes (70): approveAllFrom, approvedEdit(), approveRequest, decide(), hide, hideItem(), moveThread(), rankEvent (+62 more)

### Community 3 - "expo"
Cohesion: 0.04
Nodes (45): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, blockedPermissions, intentFilters, package (+37 more)

### Community 4 - "backend"
Cohesion: 0.08
Nodes (23): condition, environment, healthcheck, image, ports, stop_grace_period, stop_signal, volumes (+15 more)

### Community 5 - "Product Brief — "Chems" (working title)"
Cohesion: 0.09
Nodes (23): 10. Weak spots & risks, 11. Metrics & gates (no monetisation before gates), 12. Monetisation (after gates), 13. Growth, 14. Open decisions (owner), 15. Research notes (2026-11-25), 1. One-liner, 2. Competitive landscape (+15 more)

### Community 6 - "index.ios.ts"
Cohesion: 0.08
Nodes (43): DROP_TTL_MS, FeedRange, expo-widgets@~58.0.30, expo-widgets, widgetPaint, savedCity(), cityName(), CardLayout (+35 more)

### Community 7 - "convex"
Cohesion: 0.04
Nodes (129): assignTowns(), CHEMNITZ_TOWNS, list, reassignTowns, seedChemnitzTowns, townName(), townNames, townsOf() (+121 more)

### Community 8 - "finds.ts"
Cohesion: 0.04
Nodes (86): allPlaces(), placesByCity(), ingest, ingestSpots, setDetail, setWebsite, ask(), askDetail() (+78 more)

### Community 9 - "tsconfig.json"
Cohesion: 0.20
Nodes (9): expo/tsconfig.base, compilerOptions, allowImportingTsExtensions, paths, strict, extends, include, @/assets/* (+1 more)

### Community 10 - "build5.py"
Cohesion: 0.12
Nodes (22): add(), ang(), cap(), finger(), hand(), left_n(), lerp(), mark() (+14 more)

### Community 11 - "descriptions.ts"
Cohesion: 0.16
Nodes (19): draft, lang, load(), store, table, Table, text, translate (+11 more)

### Community 12 - "Welcome to your Expo app 👋"
Cohesion: 0.29
Nodes (6): Get a fresh project, Get started, Join the community, Learn more, Other setup steps, Welcome to your Expo app 👋

### Community 13 - "mirror.ts"
Cohesion: 0.07
Nodes (40): Crop, imageType(), MAX_IMAGE_BYTES, MAX_ZOOM, own(), storageUrl(), WithImage, fromCommons() (+32 more)

### Community 14 - "content/event.tsx"
Cohesion: 0.06
Nodes (87): ManageDealRoute(), ManageDealNewRoute(), ManageEventRoute(), ManageEventNewRoute(), ManageSeriesRoute(), ManageSeriesListRoute(), ManageSeriesNewRoute(), ChoiceChips() (+79 more)

### Community 15 - "convex/visits.ts"
Cohesion: 0.07
Nodes (59): noteMates(), endOf(), askable(), asks(), AWAY_M, awayWindow(), byEvidence(), COLLECT_HOURS (+51 more)

### Community 16 - "TipAnchorModule.kt"
Cohesion: 0.07
Nodes (3): RichTooltip(), TipAnchorModule, TipSpecRecord

### Community 17 - "CLAUDE.md"
Cohesion: 0.29
Nodes (6): Backend changes, Design, graphify, Ownership, Product, Versioning

### Community 18 - "admin/index.tsx"
Cohesion: 0.09
Nodes (45): AdminInboxRoute(), Ask, Composed, drop(), dropKey(), Entry, findEntries(), FindEntry (+37 more)

### Community 19 - "shell.tsx"
Cohesion: 0.04
Nodes (135): Screens, Before launch, Pages, expo-image, expo-linking, Result, WaitlistRoute(), QrCode() (+127 more)

### Community 20 - "SITE.md"
Cohesion: 0.25
Nodes (6): Liquid Glass rules, Material 3 Expressive rules (Android), Navigation structure, Platform targets, Platforms — iOS, Android, Web, Web rules

### Community 21 - "Auth & Accounts"
Cohesion: 0.18
Nodes (11): Account deletion, Auth & Accounts, Backend requirement, Buttons per platform, Deployment env vars (`npx convex env set …`), Email limits, Flows, Nudge (+3 more)

### Community 22 - "convex/alerts.ts"
Cohesion: 0.11
Nodes (32): activations(), check, cleanup, perPlace(), placeName(), Activation, Alert, atLimit() (+24 more)

### Community 24 - "convex/links.ts"
Cohesion: 0.25
Nodes (16): About, aboutOf(), add, adminList, cardOf(), deleteLink(), editable(), editorOf() (+8 more)

### Community 25 - "react"
Cohesion: 0.06
Nodes (96): pickStep(), Reason, Motion vocabulary, Pick counts, react, IconButton(), LinkCardData, MapControl() (+88 more)

### Community 26 - "build4.py"
Cohesion: 0.12
Nodes (28): bounds(), curve(), D(), from_d(), grow(), line(), roundoff(), shrink() (+20 more)

### Community 27 - "plans.ts"
Cohesion: 0.04
Nodes (98): byToken(), cleanup, coordsOf(), create, get, Item, itemOf(), mine (+90 more)

### Community 28 - "dependencies"
Cohesion: 0.02
Nodes (112): IMAGE_TYPES, { defineConfig }, expoConfig, exclude, android, dependencies, convex@^1.51.0, @convex-dev/auth@^2.1.0 (+104 more)

### Community 29 - "convex/series.ts"
Cohesion: 0.11
Nodes (44): audience(), eventChanged(), flush, isPublic(), stateOf(), marksUnseen(), needsReview(), changeOf() (+36 more)

### Community 30 - "live.tsx"
Cohesion: 0.07
Nodes (60): MEET_LEAD_DEFAULT, ROUND_TAGS, ROUND_TAGS_MAX, SIGNS, AppAuthReturn(), BannedRoute(), HoursThanksRoute(), Segmented() (+52 more)

### Community 31 - "lib/surprise.ts"
Cohesion: 0.06
Nodes (39): build(), buildEvening(), Evening, isPub(), Leg, legBetween(), meters(), Options (+31 more)

### Community 32 - "Section"
Cohesion: 0.05
Nodes (86): AwarenessKey, TIERS, Shared layer: gaps found during migration, ManageClaimRoute(), ManageTeamRoute(), Caption(), DateTimeField(), Field() (+78 more)

### Community 33 - "app-links.ts"
Cohesion: 0.14
Nodes (19): After the answer: the offer, Android: the plan rides through Play, App banner: the rest of the web app, Conversion: from the vote link to the app, Funnel, `/get`: the smart link, Link preview and smart banner, Store links: two env vars (+11 more)

### Community 34 - "Brand — mitda"
Cohesion: 0.18
Nodes (11): Brand — mitda, Category colours (owner, 2026-11-27), Colour, Full-screen brand moments (2026-11-26), Mail (2026-11-28), Name & line, Open, Personality (+3 more)

### Community 35 - "convex/admin.ts"
Cohesion: 0.06
Nodes (91): Get, HideKind, imageLink(), patchPlace(), placeArgs, placeText(), ReviewKind, updatePlace (+83 more)

### Community 36 - "status.ts"
Cohesion: 0.15
Nodes (15): byMove(), Filter, JOURNEY, JourneyKey, marks(), PlaceBrief, reachOf(), Reviewable (+7 more)

### Community 37 - "reader-check.mjs"
Cohesion: 0.15
Nodes (16): dir, euros(), FIELDS, fieldsOf(), fromLabel(), JOBS, local(), [model, thinkingLevel, only, asJson] (+8 more)

### Community 38 - "useHours"
Cohesion: 0.18
Nodes (24): Hours, Range, DAYS, Draft, byDate(), copyDay(), dateLabel(), datesBetween() (+16 more)

### Community 39 - "build7.py"
Cohesion: 0.15
Nodes (12): rot(), board(), fills(), glyph(), hand(), icon(), in_tile(), in_word() (+4 more)

### Community 40 - "redemptions.ts"
Cohesion: 0.07
Nodes (64): cleanup, ADULT_CATEGORIES, dealAgeMin(), activated(), checkId(), CLAIM_MS, dealCap(), DealRules (+56 more)

### Community 41 - "event-map.web.tsx"
Cohesion: 0.10
Nodes (48): expo-maps, maplibre-gl, EventMap(), AREA_ALPHA, EventMap(), EventMapProps, EventMap(), none (+40 more)

### Community 42 - "Logo — mitda"
Cohesion: 0.18
Nodes (10): Anatomy, Decided, Editing the logo, Files, Logo — mitda, Parked (backup), Rejected, Rules for the hand (owner feedback) (+2 more)

### Community 43 - "Transit — "Wie komm ich heim?""
Cohesion: 0.13
Nodes (15): Algorithm: "last connection home", Caching and ids, Data, Engine: self-hosted MOTIS, Failure behaviour, First release, Keeping answers correct (freshness), Later (+7 more)

### Community 44 - "Architecture (proposal)"
Cohesion: 0.20
Nodes (10): Organizer, Architecture (proposal), Auth model, Background job rules, Compliance checklist (must exist before public launch), Components, Local development, Location (+2 more)

### Community 46 - "Weather-aware Suggestions"
Cohesion: 0.25
Nodes (8): Classification per time window, Data requirement, Data source, Failure behaviour, Implementation (v1, 2026-11-26), Pipeline, Ranking effect, Weather-aware Suggestions

### Community 48 - "build6.py"
Cohesion: 0.19
Nodes (14): board(), both(), clearance(), seg(), flat(), icon(), in_tile(), in_word() (+6 more)

### Community 49 - "CITY_TZ"
Cohesion: 0.06
Nodes (76): fitsAge(), CITY_TZ, Geo, High, native, TipAnchor(), TipAnchorProps, TipSpec (+68 more)

### Community 50 - "picks-filter.ts"
Cohesion: 0.18
Nodes (11): isAllAges(), Categorised, Pick, PICKS, SHELF, shelfOf(), shown(), stickersOf() (+3 more)

### Community 51 - "with"
Cohesion: 0.06
Nodes (34): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+26 more)

### Community 52 - "with"
Cohesion: 0.08
Nodes (25): env, runs-on, steps, timeout-minutes, EXPO_PUBLIC_CONVEX_HTTP_URL, EXPO_PUBLIC_CONVEX_SITE_URL, EXPO_PUBLIC_CONVEX_URL, EXPO_PUBLIC_WEB_URL (+17 more)

### Community 53 - "ref_node_assert"
Cohesion: 0.06
Nodes (38): membershipOf(), requireRole(), known, T, D, MAX_DESCRIPTION, Copy, COPY (+30 more)

### Community 54 - "follows.ts"
Cohesion: 0.18
Nodes (17): followableOrganizer(), followedIds(), followRow(), mine, publicOrganizer(), removeUserFollows(), rowsOf(), state (+9 more)

### Community 55 - "Button"
Cohesion: 0.03
Nodes (193): api, Component map, expo-router, MagicLinkRoute(), AdminLayout(), unstable_settings, AdminLogRoute(), AdminRepliesRoute() (+185 more)

### Community 56 - "@expo/ui"
Cohesion: 0.22
Nodes (4): @expo/ui@~58.0.30, @expo/ui, ChipProps, SegmentedProps

### Community 58 - "convex/threads.ts"
Cohesion: 0.07
Nodes (55): accept, Attachment, attachments, fail, fetch, file, get, keep (+47 more)

### Community 60 - "useStackScreenOptions"
Cohesion: 0.08
Nodes (24): Components — one of each, Feedback: one rule per outcome, Native adoptions (iOS), Sheet, 1. Should it animate?, 2. Tokens, 3. Transitions, 4. Press & gesture feedback (+16 more)

### Community 62 - "Product Marketing Context — mitda"
Cohesion: 0.12
Nodes (17): Age & alcohol in marketing, Brand Voice, Changelog, Competitive Landscape, Customer Language, Differentiation, Goals, Learnings (+9 more)

### Community 63 - "schema.ts"
Cohesion: 0.08
Nodes (23): DataModel, Doc, Id, TableNames, homeAnswerV, hintV, awarenessFields, descriptionFields (+15 more)

### Community 64 - "finder.ts"
Cohesion: 0.09
Nodes (42): BROWSER, by(), detail, DETAIL_SCHEMA, Element, failed, htmlOf(), OSM_CATEGORY (+34 more)

### Community 65 - "app/_layout.tsx"
Cohesion: 0.06
Nodes (39): Devices, ErrorBoundary(), RootLayout(), unstable_settings, DeviceSync(), DocumentTitle(), focusRestored(), Ref (+31 more)

### Community 66 - "adminContent.ts"
Cohesion: 0.06
Nodes (68): auditLog, cityEvents(), dealOut(), EVENT_STATUSES, eventOut(), nameOf(), organizerText(), pendingChanges() (+60 more)

### Community 67 - "load-test.mjs"
Cohesion: 0.12
Nodes (23): all, argv, CITY, errors, fail(), flag(), guest(), ipOf() (+15 more)

### Community 68 - "Page"
Cohesion: 0.09
Nodes (30): JoinMessagesRoute(), ManageMessagesRoute(), ManageGuideRoute(), ManagePlaceRoute(), ManagePlaceTabRoute(), ManageEventsRoute(), ManageHomeRoute(), Cards() (+22 more)

### Community 69 - "Age & alcohol"
Cohesion: 0.40
Nodes (5): Age & alcohol, Code, Data, Open, Rules

### Community 70 - "VenueStack"
Cohesion: 0.14
Nodes (14): unstable_settings, VenueLayoutRoute(), unstable_settings, VenueMessagesLayout(), unstable_settings, VenuePlaceLayout(), unstable_settings, VenueProgramLayout() (+6 more)

### Community 71 - "design-check.mjs"
Cohesion: 0.09
Nodes (34): allowedOn(), BANNED_IMPORTS, BANNED_MODULES, baseOf(), CANVAS_LABELS, cards(), catalogue(), check() (+26 more)

### Community 72 - "build2.py"
Cohesion: 0.29
Nodes (7): face(), lockup(), m_path(), save(), stickers(), svg(), wordmark_units()

### Community 73 - "build3.py"
Cohesion: 0.29
Nodes (5): card(), save(), svg(), symbol(), word()

### Community 75 - "t"
Cohesion: 0.04
Nodes (100): generateMetadata(), generateMetadata(), BlockedRoute(), generateMetadata(), generateMetadata(), generateMetadata(), ErrorBoundary(), generateMetadata() (+92 more)

### Community 76 - "de.ts"
Cohesion: 0.09
Nodes (28): de, en, de, en, de, en, de, en (+20 more)

### Community 77 - "cut_saxony.py"
Cohesion: 0.26
Nodes (8): cut(), stop_times(), fields(), inside(), rows(), write(), CutSaxony, table()

### Community 78 - "admin/search.tsx"
Cohesion: 0.21
Nodes (12): AdminSearch(), FrameSearch(), typing(), groupHits(), Hit, hitBadge(), hitPath(), Kind (+4 more)

### Community 79 - "Testing on real devices (no developer accounts)"
Cohesion: 0.29
Nodes (6): Android: GitHub Actions, Android: local build on Windows, Checking the standalone (Release) app without a phone, Daily loop (both platforms), iOS: GitHub Actions + Feather, Testing on real devices (no developer accounts)

### Community 80 - "reader.ts"
Cohesion: 0.15
Nodes (12): EVENT_CATEGORIES, Fact, Read, BUSY_WAITS, MAX_MARKUP, Model, PAGE_NOTE, PageRead (+4 more)

### Community 82 - "use-home.ts"
Cohesion: 0.23
Nodes (8): answers, device, UNKNOWN, askOnce(), deviceValue(), HomeStop, savedHome(), saveHome()

### Community 83 - "manage/index.ts"
Cohesion: 0.06
Nodes (22): de, en, de, en, de, en, de, en (+14 more)

### Community 84 - "lib/attest.ts"
Cohesion: 0.22
Nodes (14): b64url(), decodePlay(), googleToken(), verify, AAGUID_DEV, AAGUID_PROD, cbor(), checkPlayVerdict() (+6 more)

### Community 85 - "timetable"
Cohesion: 0.12
Nodes (16): sn, geocoding, osm, osr_footpath, reverse_geocoding, url, path, rt (+8 more)

### Community 86 - "pageMeta"
Cohesion: 0.12
Nodes (26): generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata() (+18 more)

### Community 87 - "homeReminders.ts"
Cohesion: 0.04
Nodes (100): attachLiveActivity, check, create, drop, expire, forgetActivity, get, latLng (+92 more)

### Community 88 - "TipAnchorModule.swift"
Cohesion: 0.10
Nodes (9): ActivityKit, ExpoModulesCore, HeimwegLiveModule, AnchorTip, TipAnchorModule, TipSpecRecord, SwiftUI, TipKit (+1 more)

### Community 89 - "Appear"
Cohesion: 0.07
Nodes (77): isTonight(), expo-clipboard, AvatarStack(), pictureFor(), pictures, Names, Appear(), useToast() (+69 more)

### Community 90 - "heimweg.android.ts"
Cohesion: 0.09
Nodes (45): 6. Dead code and dependencies, Visibility rules, Shortcuts and open points, Where it lives (grouping), Baked, BAKED_PLACEHOLDER, HeimwegLayout(), HeimwegProps (+37 more)

### Community 91 - "use-heimweg.ts"
Cohesion: 0.32
Nodes (12): canRemind(), connectionOf(), load(), Ref, saveRef(), useHeimweg(), activeHeimweg(), endHeimweg() (+4 more)

### Community 92 - "Legal texts"
Cohesion: 0.40
Nodes (5): Decisions (owner, 2026-11-26), Legal texts, Open before launch, Reports, What the texts cover, and why

### Community 93 - "Descriptions"
Cohesion: 0.22
Nodes (11): copiedFrom(), words(), ownWords(), Data, Decisions (owner, 2026-11-30), Descriptions, Imports, Review in the inbox (+3 more)

### Community 94 - "convex/rounds.ts"
Cohesion: 0.06
Nodes (103): acceptInvite, again, byCrewToken(), crewOf(), eventLine(), invite, inviteLink, joinOut (+95 more)

### Community 95 - "+middleware.ts"
Cohesion: 0.23
Nodes (12): middleware(), MOVED, sitemap(), unstable_settings, indexLive, day(), robotsTxt(), sitemapXml() (+4 more)

### Community 96 - "board.tsx"
Cohesion: 0.21
Nodes (13): 4. Client performance (React Native and web), Low, Medium, Board(), flaps(), Row(), boardList(), countLine() (+5 more)

### Community 97 - "map-style.ts"
Cohesion: 0.13
Nodes (18): BOLD, buildMapStyle(), byRank(), CASING, cls, fill(), ITALIC, Palette (+10 more)

### Community 98 - "lib/walks.ts"
Cohesion: 0.19
Nodes (13): MAX_MANY, MAX_WALK_S, Near, NEAR_M, nearby(), oneToManyUrl(), Spot, a (+5 more)

### Community 99 - "p/[id].tsx"
Cohesion: 0.16
Nodes (23): Metadata, EventRoute(), generateMetadata(), generateMetadata(), PlaceRoute(), EventDetail(), launched, quick() (+15 more)

### Community 101 - "ux-drive.mjs"
Cohesion: 0.08
Nodes (21): AI personas (UX), Load (backend), Simulated users: AI personas and load, connect(), launchChrome(), lock, [path = 'hallo', out = 'shot.png', ...rest], profile (+13 more)

### Community 102 - "build.py"
Cohesion: 0.25
Nodes (5): save(), svg(), word(), wordmark(), ymax()

### Community 103 - "run.sh"
Cohesion: 0.83
Nodes (3): serve(), run.sh script, update()

### Community 104 - "feed/index.tsx"
Cohesion: 0.07
Nodes (47): EVENING_H, nightOffset(), Region, dayOf(), dayOptions(), emit(), FACT_FLAGS, Filters (+39 more)

### Community 105 - "ics.ts"
Cohesion: 0.24
Nodes (10): RFC-5545, addToCalendar(), addToCalendar(), CalendarEntry, icsFor(), notesFor(), entry, stamp (+2 more)

### Community 106 - "convex/card.tsx"
Cohesion: 0.18
Nodes (14): day, og, PAGES, photo(), Poster(), ready, render, require (+6 more)

### Community 108 - "convex"
Cohesion: 0.02
Nodes (165): Hit, b64url(), bearer(), liveActivity, post(), challenge, consume, enabled() (+157 more)

### Community 109 - "Launch checklist — mitda"
Cohesion: 0.17
Nodes (12): 0. Order, 1. What to buy, 2. Free accounts and registrations, 3. Legal, 4. Production server, 5. App and repo changes for production, 6. Store listings, 7. Content (+4 more)

### Community 110 - "lib/links.ts"
Cohesion: 0.18
Nodes (19): OVERPASS, overpass(), fetchableUrl(), cleanLink(), decodeEntities(), ENTITIES, handleOf(), hostOf() (+11 more)

### Community 111 - "AdminStack"
Cohesion: 0.18
Nodes (6): unstable_settings, unstable_settings, unstable_settings, unstable_settings, unstable_settings, AdminStack()

### Community 112 - "AdminProgram"
Cohesion: 0.25
Nodes (8): AdminEventRoute(), AdminProgramRoute(), VIEWS, AdminEvent(), AdminProgram(), p(), pathOf(), viewOf()

### Community 113 - "theme.ts"
Cohesion: 0.03
Nodes (150): expo-symbols, expo-web-browser, react-native, react-native-gesture-handler, react-native-worklets, cardSurface, Teaser, useLargeText() (+142 more)

### Community 114 - "use-near.ts"
Cohesion: 0.14
Nodes (24): Client UI and hooks, Big sites, enable(), initial, read(), refresh(), State, state (+16 more)

### Community 116 - "convex/facts.ts"
Cohesion: 0.07
Nodes (46): event, eventFields(), patchPlace, place, placeFields(), sideOf(), unknownFact(), nightAge() (+38 more)

### Community 117 - "liveActivityKit"
Cohesion: 0.23
Nodes (8): HeimwegLive, HeimwegLiveNative, expo@~58.1.0, expo, liveActivityKit(), getFactory(), register(), start()

### Community 118 - "manage/redemptions.tsx"
Cohesion: 0.09
Nodes (33): AgeRoute(), ManageRedemptionsRoute(), Pop(), roll(), ROLL, RollingNumber(), StatTile(), StatTiles() (+25 more)

### Community 119 - "town.ts"
Cohesion: 0.36
Nodes (8): core(), localityOf(), metersApart, metersToRegion(), nearestRegion(), Point, towns, townOf()

### Community 120 - "convex/hype.ts"
Cohesion: 0.10
Nodes (29): crewsOf(), recompute, tonight(), Entry, FLOOR, HALF_LIFE, HYPE, Hype (+21 more)

### Community 121 - "Sharing & Voting"
Cohesion: 0.25
Nodes (8): Deep links (mitda.de), Guest voting, Measuring, Option A — vote link, Option B — image & text, Share sheet: two options, clear hierarchy, Sharing & Voting, Voting (v3, 2026-11-27)

### Community 122 - "guest.ts"
Cohesion: 0.15
Nodes (14): device, Birth, birthYears(), parseBirth(), serializeBirth(), appStore, ageCardDismissed(), dismissAgeCard() (+6 more)

### Community 123 - "extract.ts"
Cohesion: 0.16
Nodes (30): abs(), attr(), backed(), cents(), clean(), dataEvents(), decode(), Detail (+22 more)

### Community 124 - "time.ts"
Cohesion: 0.04
Nodes (86): coverageOf(), offer, build(), tick, today, again(), AHEAD, Candidate (+78 more)

### Community 125 - "env"
Cohesion: 0.05
Nodes (36): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+28 more)

### Community 126 - "rank.ts"
Cohesion: 0.11
Nodes (21): Proof, LESS, PICK_MIN, pickRail(), rank(), Rankable, Ranked, seenKey() (+13 more)

### Community 127 - "round-live.android.ts"
Cohesion: 0.07
Nodes (55): LIVE_NAME, liveEndsAt(), liveWindow(), parseRoundPush(), roundLivePayload(), RoundLiveState, safe(), state (+47 more)

### Community 128 - "api-check.mjs"
Cohesion: 0.20
Nodes (6): baseline, baselinePath, { breaking, info }, current, entries, root

### Community 129 - "api-diff.test.mjs"
Cohesion: 0.22
Nodes (9): accepts(), diffApi(), diffArgs(), same(), args(), check(), fn(), num (+1 more)

### Community 130 - "use-visit-hint.ts"
Cohesion: 0.42
Nodes (7): wasNear(), TonightHint(), noted, quarter(), useNearHint(), useTonightHint(), useVisitHint()

### Community 131 - "Error reports (GlitchTip)"
Cohesion: 0.40
Nodes (5): Error reports (GlitchTip), Not covered, Setting it up, Source maps (open), What a report holds, and what never does

### Community 132 - "merge.ts"
Cohesion: 0.57
Nodes (7): isClaimable(), gaps(), mergeEvents(), mergePlaces(), moveFinds(), moveInLists(), moveInPlans()

### Community 133 - "nudge.ts"
Cohesion: 0.32
Nodes (6): NudgeRoute(), Nudge(), saveNudgeState(), canNudge(), dismissed(), NudgeState

### Community 134 - "findStats.ts"
Cohesion: 0.21
Nodes (13): countFind(), creatorOf(), edited(), isFix(), name(), noteEdit(), Said, same() (+5 more)

### Community 135 - "Social"
Cohesion: 0.15
Nodes (13): Changes to events, Code, Crew, Data, Friend signals, Listen, Look, Offene Runde (+5 more)

### Community 136 - "ref_node_fs"
Cohesion: 0.20
Nodes (4): canvas(), inner(), require, require

### Community 137 - "use-legs.ts"
Cohesion: 0.24
Nodes (10): answers, Ask, carried(), keyOf(), LegAsk, LegOptions, minute(), ok() (+2 more)

### Community 138 - "version-check.mjs"
Cohesion: 0.26
Nodes (9): isExpoServer(), mine, servers, git(), isSemver(), main(), SHIPS, ships() (+1 more)

### Community 139 - "social/index.ts"
Cohesion: 0.17
Nodes (8): de, en, de, en, de, en, de, en

### Community 140 - "The public site: start page, about, venues"
Cohesion: 0.07
Nodes (28): Brand colors (hook-only: `useBrand()`), Brand display font, Brand layer: where "playful" lives, Color, Elevation, Foundations — Tokens & Brand Layer, Icons, Pairings: which colour on which (+20 more)

### Community 141 - "lib/awareness.ts"
Cohesion: 0.47
Nodes (4): AWARENESS, decided(), List, some()

### Community 142 - "Hype: social proof without numbers"
Cohesion: 0.12
Nodes (16): Admin, Deals, Deliberately not built, Heute was los, How "hyped" is decided, Hype: social proof without numbers, Live signals, Not built (+8 more)

### Community 143 - "System Integration"
Cohesion: 0.22
Nodes (9): Build mode, Home-screen widgets, MVP: baseline, MVP: Live Activities (iOS) / Live Updates (Android), Permissions etiquette, Post-MVP (documented, not built), Quick actions (built 2026-11-27), System Integration (+1 more)

### Community 144 - "Android and web: design and UX audit, what is still open (2026-11-29)"
Cohesion: 0.33
Nodes (5): Android and web: design and UX audit, what is still open (2026-11-29), Known and not fixed, Not checked on a device yet (Android), Not covered by the audit at all, Owner decisions

### Community 145 - "haptics-android.ts"
Cohesion: 0.47
Nodes (4): AndroidHaptic, androidHaptic(), table, droid()

### Community 146 - "AdminDrop"
Cohesion: 0.60
Nodes (3): AdminDropRoute(), AdminDropsRoute(), AdminDrop()

### Community 147 - "lib/journey.ts"
Cohesion: 0.11
Nodes (19): profileDone(), stageOf(), STAGES, base, full, Venue, Admin area v3: inbox, venues, conversations, As built (2026-11-29) (+11 more)

### Community 148 - "round-live-sync.tsx"
Cohesion: 0.17
Nodes (21): endRoundLive(), handleRoundPush(), onRoundActivityToken(), roundLiveSaved(), roundLiveShown(), roundLiveSupported(), startRoundLive(), queue (+13 more)

### Community 149 - "palette.test.ts"
Cohesion: 0.15
Nodes (17): FONT_CSS, FONTS, has(), Root(), SITE_LD, brandPalette, canvas, pairings (+9 more)

### Community 150 - "photo-fit.ts"
Cohesion: 0.17
Nodes (15): Imagery, Widgets, Awareness signals, Core entities, Data Model (proposal), Deal, Images, Opening hours (+7 more)

### Community 151 - "noindex"
Cohesion: 0.10
Nodes (19): EveningRoute(), generateMetadata(), CrewJoinRoute(), generateMetadata(), generateMetadata(), InviteRoute(), generateMetadata(), ListRoute() (+11 more)

### Community 152 - "AdminOrganizers"
Cohesion: 0.60
Nodes (3): AdminOrganizerRoute(), AdminOrganizersRoute(), AdminOrganizers()

### Community 153 - "step.tsx"
Cohesion: 0.20
Nodes (15): Gap, GAP_TOTAL, Profile, nextStep(), gapsOf(), Place, StepAction, stepDetail() (+7 more)

### Community 154 - "updates"
Cohesion: 0.18
Nodes (10): patterns, expo, interval, updates, directory, groups, open-pull-requests-limit, package-ecosystem (+2 more)

### Community 155 - "components/hours.tsx"
Cohesion: 0.16
Nodes (20): Clock, clock, formatRanges(), HoursState, isUnset(), bar, weekGroups(), hoursLabel() (+12 more)

### Community 156 - "auth.ts"
Cohesion: 0.08
Nodes (25): allowedRedirectOrigins, appleKeysFetchedAt, appleNative, auth, Bindable, completeSignInWithApple, completeSignInWithGoogle, NativeCtx (+17 more)

### Community 157 - "fold"
Cohesion: 0.17
Nodes (12): importOsm, websiteFacts(), DAYS, nameMatches(), norm(), parseOpeningHours(), range(), RULE (+4 more)

### Community 159 - "error-reports.ts"
Cohesion: 0.13
Nodes (12): config, { getSentryExpoConfig }, waiting, @sentry/react-native@~8.28.1, @sentry/react-native, errorOptions, early, hold() (+4 more)

### Community 160 - "pull.test.ts"
Cohesion: 0.70
Nodes (3): EAGER_PULLS, EAGER_WINDOW_MS, pull()

### Community 161 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, android, api:check, api:save, deploy:backend, design:check, design:test, ios (+6 more)

### Community 163 - "web-server.mjs"
Cohesion: 0.13
Nodes (16): RFC-9110, cacheControl(), COMPRESSIBLE, etagOf(), notModified(), pickEncoding(), brotli, client (+8 more)

### Community 165 - "mine.tsx"
Cohesion: 0.24
Nodes (15): segment, SettingsScreen(), CrewVisibleSwitch(), setHapticsEnabled(), Appearance, applyAppearance(), hapticsOn(), Language (+7 more)

### Community 166 - "Releases and older app builds"
Cohesion: 0.33
Nodes (6): 1. The rule: compatible backend, deployed first, 2. Minimum version: the update screen, 3. EAS Update: JS fixes without the store, 4. Version numbers (semver), 5. The API check, Releases and older app builds

### Community 167 - "lib/program.ts"
Cohesion: 0.29
Nodes (6): groupProgram(), isLive(), ProgramDay, Slot, slotEnd(), slots

### Community 168 - "server.d.ts"
Cohesion: 0.25
Nodes (6): ActionCtx, DatabaseReader, DatabaseWriter, Env, MutationCtx, QueryCtx

### Community 169 - "surprise/index.tsx"
Cohesion: 0.07
Nodes (54): BrandMark(), marks, ClaimGuestVotes(), SaveShareRow(), WebHomeMark(), pop, shuffle, useWayHome() (+46 more)

### Community 170 - "Rework v3: a venue always knows where it stands (decided with the owner on 2026-11-29)"
Cohesion: 0.25
Nodes (8): A request that waits (2026-11-29), Deal form, Join, Known limits (v3), Opening hours editor, Pictures, Profile gaps, Rework v3: a venue always knows where it stands (decided with the owner on 2026-11-29)

### Community 173 - "components/motion.tsx"
Cohesion: 0.04
Nodes (113): What people use, Voting v4 (2026-11-27), expo-glass-effect, react-native-reanimated, react-native-safe-area-context, AddToCalendar(), Entry, useAddToCalendar() (+105 more)

### Community 174 - "Venue & Admin Dashboard ("Mein Place")"
Cohesion: 0.10
Nodes (20): organizers, isTrusted(), myOrganizers, Assumptions to validate, Awareness signals, Data, Flows, House organizer (+12 more)

### Community 178 - "AGENTS.md"
Cohesion: 0.29
Nodes (6): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules, Link

### Community 181 - "SourceForm"
Cohesion: 0.13
Nodes (23): Routes and who owns what (the parallel build of 2026-11-30), AdminSourceRoute(), AdminPlaceRoute(), DropPane(), AdminPlace(), PlacePane(), AdminSource(), AdminSources() (+15 more)

### Community 182 - "formatEuro"
Cohesion: 0.31
Nodes (6): Routes (`src/app/manage/**` = thin files, screens live here), Screen pattern, Strings and errors, Venue dashboard screens ("Mein Place"), formatEuro(), parseEuro()

### Community 183 - "MAIL.md"
Cohesion: 0.40
Nodes (4): Mail, One shape, The logo, The mails

### Community 184 - "facts/event.tsx"
Cohesion: 0.04
Nodes (80): EVENT_FACTS, EventFact, PLACE_FACTS, PlaceFact, Admin screens, Programm (event form), EventPreview(), Excerpt() (+72 more)

### Community 185 - "knip.json"
Cohesion: 0.50
Nodes (3): entry, project, $schema

### Community 186 - "Design System — Index & Rules"
Cohesion: 0.20
Nodes (10): Design System — Index & Rules, Named anti-patterns (reject in review), Owner decisions (2026-11-25), Owner decisions (2026-11-26), Owner decisions (2026-11-27), Personality, Review checklist (before calling a screen done), The check (+2 more)

### Community 188 - "Search and link previews"
Cohesion: 0.25
Nodes (7): Preview pictures, Search and link previews, Shortcuts and open points, Sitemap and robots, Structured data, What is indexed, JsonLd()

### Community 190 - "Presse & Posts — articles and Instagram/TikTok posts"
Cohesion: 0.40
Nodes (5): Not built, Presse & Posts — articles and Instagram/TikTok posts, Risks, What people see, Who adds links

### Community 191 - "UI consistency: what is still open (2026-11-26)"
Cohesion: 0.33
Nodes (6): Layering, Look or behaviour that changed as a side effect (decide: keep or restore), Needs a look on a real device (iOS 26, an older iOS, Android, web; light and dark), Spec still ahead of the code, Tokens still missing, UI consistency: what is still open (2026-11-26)

### Community 195 - "ThemedText"
Cohesion: 0.06
Nodes (116): dealFor(), Building blocks, Motion vocabulary, Usage cards: which component, when, TabsLayout(), unstable_settings, AboutText(), Alt (+108 more)

### Community 199 - "HOUR"
Cohesion: 0.10
Nodes (38): bump(), count, last30Days(), picks, report, FIELD_NAMES, Lane, SOON_MS (+30 more)

## Knowledge Gaps
- **13 isolated node(s):** `RFC-5545`, `RFC-5322`, `pendingConfirm`, `RFC-9110`, `glyphs` (+8 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1706 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **28 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `convex` connect `convex` to `inbox/cards.tsx`, `requireAdmin`, `use-visit-hint.ts`, `merge.ts`, `index.ios.ts`, `convex`, `finds.ts`, `use-legs.ts`, `descriptions.ts`, `lib/awareness.ts`, `mirror.ts`, `convex/visits.ts`, `Hype: social proof without numbers`, `content/event.tsx`, `admin/index.tsx`, `shell.tsx`, `round-live-sync.tsx`, `convex/links.ts`, `react`, `step.tsx`, `plans.ts`, `auth.ts`, `convex/series.ts`, `dependencies`, `live.tsx`, `Section`, `convex/admin.ts`, `mine.tsx`, `server.d.ts`, `redemptions.ts`, `surprise/index.tsx`, `event-map.web.tsx`, `components/motion.tsx`, `CITY_TZ`, `ref_node_assert`, `follows.ts`, `Button`, `facts/event.tsx`, `convex/threads.ts`, `schema.ts`, `finder.ts`, `app/_layout.tsx`, `adminContent.ts`, `load-test.mjs`, `ThemedText`, `Page`, `HOUR`, `t`, `use-home.ts`, `lib/attest.ts`, `homeReminders.ts`, `Appear`, `use-heimweg.ts`, `convex/rounds.ts`, `feed/index.tsx`, `convex/card.tsx`, `theme.ts`, `convex/facts.ts`, `manage/redemptions.tsx`, `convex/hype.ts`, `time.ts`?**
  _High betweenness centrality (0.156) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `Button()` (e.g. with `Usage cards: which component, when` and `Component map`) actually correct?**
  _`Button()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `RFC-5545`, `RFC-5322`, `pendingConfirm` to the rest of the system?**
  _13 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `inbox/cards.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06868686868686869 - nodes in this community are weakly interconnected._
- **Why does `t` connect `t` to `inbox/cards.tsx`, `nudge.ts`, `index.ios.ts`, `content/event.tsx`, `AdminDrop`, `shell.tsx`, `admin/index.tsx`, `round-live-sync.tsx`, `noindex`, `AdminOrganizers`, `react`, `step.tsx`, `components/hours.tsx`, `plans.ts`, `live.tsx`, `Section`, `status.ts`, `mine.tsx`, `useHours`, `event-map.web.tsx`, `surprise/index.tsx`, `components/motion.tsx`, `CITY_TZ`, `SourceForm`, `Button`, `facts/event.tsx`, `useStackScreenOptions`, `app/_layout.tsx`, `ThemedText`, `Page`, `VenueStack`, `admin/search.tsx`, `pageMeta`, `Appear`, `heimweg.android.ts`, `use-heimweg.ts`, `board.tsx`, `p/[id].tsx`, `feed/index.tsx`, `AdminProgram`, `theme.ts`, `use-near.ts`, `manage/redemptions.tsx`, `time.ts`, `round-live.android.ts`?**
  _High betweenness centrality (0.132) - this node is a cross-community bridge._
- **Should `requireAdmin` be split into smaller, more focused modules?**
  _Cohesion score 0.07355242566510173 - nodes in this community are weakly interconnected._
- **Why does `Components — one of each` connect `useStackScreenOptions` to `shell.tsx`, `ThemedText`, `SITE.md`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._