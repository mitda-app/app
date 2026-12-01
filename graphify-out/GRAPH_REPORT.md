# Graph Report - chems  (2026-12-01)

## Corpus Check
- 932 files · ~862,633 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: (none) 5, .podspec 2, .example 1)

## Summary
- 6547 nodes · 28246 edges · 210 communities (184 shown, 26 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 842 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `4ecfbf07`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- inbox/cards.tsx
- convex/admin.ts
- expo
- backend
- Product Brief — "Chems" (working title)
- index.ios.ts
- feed.ts
- nudge.ts
- tsconfig.json
- build5.py
- descriptions.ts
- Welcome to your Expo app 👋
- access.ts
- content/event.tsx
- convex/visits.ts
- TipAnchorModule.kt
- CLAUDE.md
- admin/index.tsx
- site/shell.tsx
- Auth & Accounts
- convex/alerts.ts
- SKILL.md
- Sharing & Voting
- filters.ts
- build4.py
- options.tsx
- dependencies
- manage/hours.tsx
- format.ts
- plans.ts
- lib/manage.ts
- facts/event.tsx
- Brand — mitda
- finds.ts
- venue-form.tsx
- reader-check.mjs
- share/index.tsx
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
- ThemedText
- picks.tsx
- with
- with
- ref_node_assert
- deal-box.tsx
- lib/surprise.ts
- Data Model (proposal)
- TipAnchorView
- convex/threads.ts
- { signOut, refreshSession, isAuthenticated }
- Motion & Haptics
- app-store.web.ts
- Product Marketing Context — mitda
- structured-data.ts
- finder.ts
- utils/seo.ts
- adminContent.ts
- load-test.mjs
- heimweg-core.ts
- screens/place/index.tsx
- expo-router
- design-check.mjs
- build2.py
- build3.py
- Context
- appMeta
- de.ts
- cut_saxony.py
- build
- Testing on real devices (no developer accounts)
- homeReminders.ts
- HeimwegNotifier.kt
- t
- manage/index.ts
- lib/attest.ts
- timetable
- pageMeta
- convex/series.ts
- TipAnchorModule.swift
- site/shell.tsx
- heimweg.android.ts
- use-heimweg.ts
- Legal texts
- Descriptions
- convex/rounds.ts
- +middleware.ts
- board.tsx
- pageMeta
- lib/walks.ts
- @convex-dev/auth
- .mcp.json
- ux-drive.mjs
- site/get.tsx
- run.sh
- convex/manage.ts
- ics.ts
- core.ts
- server.js
- Launch checklist — mitda
- lib/links.ts
- AdminStack
- facts/place.tsx
- theme.ts
- rank.ts
- convex/facts.ts
- liveActivityKit
- hero.tsx
- app/_layout.tsx
- fold
- legs.ts
- lib/again.ts
- extract.ts
- time.ts
- env
- VenueStack
- round-live.ios.ts
- facts/kit.tsx
- api-diff.test.mjs
- utils/near.ts
- Error reports (GlitchTip)
- components/hours.tsx
- pick-image.ts
- convex/card.tsx
- findStats.ts
- ref_node_fs
- reminder.ts
- version-check.mjs
- social/index.ts
- The public site: start page, about, venues
- MoneyField
- Hype: social proof without numbers
- System Integration
- Android and web: design and UX audit, what is still open (2026-11-29)
- use-feed.ts
- use-legs.ts
- convex/digest.ts
- round-live-sync.tsx
- palette.test.ts
- round-core.ts
- ThemedText
- round-live.android.ts
- town.ts
- updates
- reminder.test.ts
- auth.ts
- admin/numbers.tsx
- app/follow.tsx
- error-reports.web.ts
- ManageSeries
- scripts
- useStackScreenOptions
- web-server.mjs
- card.ios.tsx
- mine.tsx
- Releases and older app builds
- lib/program.test.ts
- server.d.ts
- guest.ts
- toHeimwegState
- feed/index.tsx
- convex/requests.ts
- RouteError
- Venue & Admin Dashboard ("Mein Place")
- setup-gate.tsx
- Search and link previews
- i18n/links.ts
- AGENTS.md
- icon-glyphs.web.ts
- way-home.test.ts
- Section
- manage/facts.ts
- MAIL.md
- lib/hype.ts
- knip.json
- Design System — Index & Rules
- glyphs
- guide.ts
- shell.ts
- deal.tsx
- UI consistency: what is still open (2026-11-26)
- frame.ts
- i18n/near.ts
- i18n/tips.ts
- Appear
- schema.ts
- queryClock
- manage/team.ts
- HOUR
- Visits: "Wie war's?"
- manage/threads.ts
- tonight.ts
- Numbers: how many use mitda, who is online, what they do
- Foundations — Tokens & Brand Layer
- Platforms — iOS, Android, Web
- Ranking: what gets to whom
- panes.tsx
- Technical Documentation — Index
- ManageEvent

## God Nodes (most connected - your core abstractions)
1. `t` - 869 edges
2. `ThemedText()` - 336 edges
3. `Button()` - 270 edges
4. `convex` - 225 edges
5. `react` - 223 edges
6. `expo-router` - 216 edges
7. `Section()` - 207 edges
8. `react-native` - 197 edges
9. `Appear()` - 173 edges
10. `space` - 168 edges

## Surprising Connections (you probably didn't know these)
- `Sheet` --references--> `confirm()`  [INFERRED]
  docs/design/COMPONENTS.md → src/utils/confirm.ts
- `Feedback: one rule per outcome` --references--> `useRun()`  [INFERRED]
  docs/design/COMPONENTS.md → src/hooks/use-run.ts
- `Brand colors (hook-only: `useBrand()`)` --references--> `DealSticker()`  [INFERRED]
  docs/design/FOUNDATIONS.md → src/components/media.tsx
- `Brand layer: where "playful" lives` --references--> `DealSticker()`  [INFERRED]
  docs/design/FOUNDATIONS.md → src/components/media.tsx
- `4. Press & gesture feedback` --references--> `Touchable()`  [INFERRED]
  docs/design/MOTION.md → src/components/touchable.tsx

## Import Cycles
- 2-file cycle: `src/screens/manage/admin/panes.tsx -> src/screens/manage/admin/search/frame.tsx -> src/screens/manage/admin/panes.tsx`
- 2-file cycle: `src/screens/manage/facts/place.tsx -> src/screens/manage/place.tsx -> src/screens/manage/facts/place.tsx`
- 2-file cycle: `convex/admin.ts -> convex/manage.ts -> convex/admin.ts`
- 2-file cycle: `convex/crew.ts -> convex/visits.ts -> convex/crew.ts`
- 3-file cycle: `convex/admin.ts -> convex/manage.ts -> convex/finds.ts -> convex/admin.ts`
- 3-file cycle: `src/screens/manage/facts/controls.tsx -> src/screens/manage/place.tsx -> src/screens/manage/facts/place.tsx -> src/screens/manage/facts/controls.tsx`
- 3-file cycle: `src/screens/manage/admin/panes.tsx -> src/screens/manage/admin/search/frame.tsx -> src/screens/manage/admin/search/results.tsx -> src/screens/manage/admin/panes.tsx`

## Communities (210 total, 26 thin omitted)

### Community 0 - "inbox/cards.tsx"
Cohesion: 0.05
Nodes (124): fill(), Button(), ask(), openLink(), SheetHost(), DiscardSheet(), ReasonSheet(), useRowAction() (+116 more)

### Community 1 - "convex/admin.ts"
Cohesion: 0.07
Nodes (81): approveAllFrom, approvedEdit(), approveRequest, cityEvents(), decide(), Get, hide, hideItem() (+73 more)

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
Cohesion: 0.13
Nodes (22): FeedRange, pictureFor(), widgetPaint, convex, hashString(), credit(), CrewSaved, CrewState (+14 more)

### Community 7 - "feed.ts"
Cohesion: 0.05
Nodes (100): Hit, assignTowns(), CHEMNITZ_TOWNS, list, reassignTowns, seedChemnitzTowns, townName(), townNames (+92 more)

### Community 8 - "nudge.ts"
Cohesion: 0.19
Nodes (11): generateMetadata(), NudgeRoute(), generateMetadata(), WelcomeRoute(), Nudge(), nudgeState(), saveNudgeState(), canNudge() (+3 more)

### Community 9 - "tsconfig.json"
Cohesion: 0.20
Nodes (9): expo/tsconfig.base, compilerOptions, allowImportingTsExtensions, paths, strict, extends, include, @/assets/* (+1 more)

### Community 10 - "build5.py"
Cohesion: 0.12
Nodes (22): add(), ang(), cap(), finger(), hand(), left_n(), lerp(), mark() (+14 more)

### Community 11 - "descriptions.ts"
Cohesion: 0.19
Nodes (13): draft, translate, cut(), DRAFT_PROMPT, DRAFT_SCHEMA, DraftFacts, draftInput(), draftText() (+5 more)

### Community 12 - "Welcome to your Expo app 👋"
Cohesion: 0.29
Nodes (6): Get a fresh project, Get started, Join the community, Learn more, Other setup steps, Welcome to your Expo app 👋

### Community 13 - "access.ts"
Cohesion: 0.07
Nodes (49): removeUserCrew(), HOUSE_NAME, isClaimable(), Leveled, membershipOf(), requireRole(), revokeAllSessions(), ItemRef (+41 more)

### Community 14 - "content/event.tsx"
Cohesion: 0.11
Nodes (50): FormScreen(), localIso(), useLeaveGuard(), DealForm(), EventData, EventForm(), Act, actsOf() (+42 more)

### Community 15 - "convex/visits.ts"
Cohesion: 0.07
Nodes (61): noteMates(), openMates(), addDays(), endOf(), askable(), asks(), AWAY_M, awayWindow() (+53 more)

### Community 16 - "TipAnchorModule.kt"
Cohesion: 0.07
Nodes (3): RichTooltip(), TipAnchorModule, TipSpecRecord

### Community 17 - "CLAUDE.md"
Cohesion: 0.29
Nodes (6): Backend changes, Design, graphify, Ownership, Product, Versioning

### Community 18 - "admin/index.tsx"
Cohesion: 0.06
Nodes (63): AdminInboxAcceptRoute(), AdminInboxRoute(), AdminInboxItemRoute(), AdminInboxThreadRoute(), KINDS, accepted(), Ask, ASKS (+55 more)

### Community 19 - "site/shell.tsx"
Cohesion: 0.16
Nodes (43): Pages, generateMetadata(), Result, WaitlistRoute(), LegalPage(), About(), Chapter(), CityPhoto() (+35 more)

### Community 21 - "Auth & Accounts"
Cohesion: 0.17
Nodes (12): Account deletion, Auth & Accounts, Backend requirement, Bans, Buttons per platform, Deployment env vars (`npx convex env set …`), Email limits, Flows (+4 more)

### Community 22 - "convex/alerts.ts"
Cohesion: 0.08
Nodes (41): activations(), check, cleanup, perPlace(), placeName(), Activation, Alert, atLimit() (+33 more)

### Community 24 - "Sharing & Voting"
Cohesion: 0.29
Nodes (7): Deep links (mitda.de), Guest voting, Measuring, Option A — vote link, Option B — image & text, Share sheet: two options, clear hierarchy, Sharing & Voting

### Community 25 - "filters.ts"
Cohesion: 0.08
Nodes (34): EVENING_H, nightOffset(), Region, dayOf(), dayOptions(), emit(), FACT_FLAGS, Filters (+26 more)

### Community 26 - "build4.py"
Cohesion: 0.11
Nodes (30): bounds(), curve(), D(), ellipse(), from_d(), grow(), line(), roundoff() (+22 more)

### Community 27 - "options.tsx"
Cohesion: 0.09
Nodes (38): Voting (v3, 2026-11-27), Voting v4 (2026-11-27), OnSoft, useMe(), useNudge(), useSharePlan(), PlanBar(), usePlanActions() (+30 more)

### Community 28 - "dependencies"
Cohesion: 0.03
Nodes (88): { defineConfig }, expoConfig, exclude, android, dependencies, convex@^1.51.0, expo-apple-authentication@~58.0.3, expo-calendar@~58.0.8 (+80 more)

### Community 29 - "manage/hours.tsx"
Cohesion: 0.20
Nodes (18): HoursControl(), byDate(), copyDay(), dateLabel(), datesBetween(), defaultRanges(), Exceptions, fromHours() (+10 more)

### Community 30 - "format.ts"
Cohesion: 0.07
Nodes (56): MEET_LEAD_DEFAULT, ROUND_TAGS, ROUND_TAGS_MAX, SIGNS, BannedRoute(), HoursThanksRoute(), ManageTeamRoute(), Chip() (+48 more)

### Community 31 - "plans.ts"
Cohesion: 0.08
Nodes (60): byToken(), cleanup, coordsOf(), create, get, Item, itemOf(), mine (+52 more)

### Community 32 - "lib/manage.ts"
Cohesion: 0.06
Nodes (45): imageLink(), patchPlace(), placeText(), validHours(), cleanCrop(), cleanImageUrl(), cents(), checkCoords() (+37 more)

### Community 33 - "facts/event.tsx"
Cohesion: 0.09
Nodes (26): FactRoute(), Caption(), DateTimeField(), showLocal(), usePlaces(), Age, AgeControl(), ages() (+18 more)

### Community 34 - "Brand — mitda"
Cohesion: 0.18
Nodes (11): Brand — mitda, Category colours (owner, 2026-11-27), Colour, Full-screen brand moments (2026-11-26), Mail (2026-11-28), Name & line, Open, Personality (+3 more)

### Community 35 - "finds.ts"
Cohesion: 0.04
Nodes (94): allPlaces(), createPlace, townIdFor(), ingest, ingestSpots, ask(), askDetail(), autoLog (+86 more)

### Community 36 - "venue-form.tsx"
Cohesion: 0.16
Nodes (16): oauth(), currentOffer(), Offer, redeemCode, redeemError(), RedeemSheet(), CHECKS, EMPTY (+8 more)

### Community 37 - "reader-check.mjs"
Cohesion: 0.15
Nodes (16): dir, euros(), FIELDS, fieldsOf(), fromLabel(), JOBS, local(), [model, thinkingLevel, only, asJson] (+8 more)

### Community 38 - "share/index.tsx"
Cohesion: 0.13
Nodes (24): atOn(), daysAhead(), expo-notifications@~58.1.10, expo-sharing@~58.0.24, expo-notifications, expo-sharing, ShareRoute(), FollowSwitch() (+16 more)

### Community 39 - "build7.py"
Cohesion: 0.11
Nodes (15): save(), svg(), word(), wordmark(), ymax(), board(), fills(), glyph() (+7 more)

### Community 40 - "redemptions.ts"
Cohesion: 0.07
Nodes (64): ADULT_CATEGORIES, dealAgeMin(), activated(), checkId(), CLAIM_MS, dealCap(), DealRules, Fix (+56 more)

### Community 41 - "event-map.web.tsx"
Cohesion: 0.06
Nodes (67): expo-maps@~58.0.11, maplibre-gl@^6.19.0, expo-maps, maplibre-gl, EventMap(), AREA_ALPHA, EventMapProps, EventMap() (+59 more)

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

### Community 49 - "ThemedText"
Cohesion: 0.06
Nodes (92): fitsAge(), isTonight(), Geo, Imagery, Widgets, expo-symbols, cardSurface, CardFrame() (+84 more)

### Community 50 - "picks.tsx"
Cohesion: 0.10
Nodes (23): categoryIcons, sitePicks, FeedItem, bobs, cluster, Categorised, Pick, PICKS (+15 more)

### Community 51 - "with"
Cohesion: 0.06
Nodes (34): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+26 more)

### Community 52 - "with"
Cohesion: 0.08
Nodes (25): env, runs-on, steps, timeout-minutes, EXPO_PUBLIC_CONVEX_HTTP_URL, EXPO_PUBLIC_CONVEX_SITE_URL, EXPO_PUBLIC_CONVEX_URL, EXPO_PUBLIC_WEB_URL (+17 more)

### Community 53 - "ref_node_assert"
Cohesion: 0.06
Nodes (25): appReturnUrl(), known, T, D, MAX_DESCRIPTION, MAX_ZOOM, NotifyKind, KINDS (+17 more)

### Community 54 - "deal-box.tsx"
Cohesion: 0.12
Nodes (28): High, TipAnchor(), againFmt, Deal, Tier, TipSpot(), dealState(), WelcomeCard() (+20 more)

### Community 55 - "lib/surprise.ts"
Cohesion: 0.10
Nodes (23): Evening, Leg, legBetween(), meters(), Options, Placed, placeStopType(), Relax (+15 more)

### Community 56 - "Data Model (proposal)"
Cohesion: 0.14
Nodes (14): Changes to events, Code, Crew, Data, Folgen, Friend signals, Listen, Look (+6 more)

### Community 58 - "convex/threads.ts"
Cohesion: 0.04
Nodes (98): pushWidget, components, httpAction, cors, fail(), http, ipOf(), png() (+90 more)

### Community 60 - "Motion & Haptics"
Cohesion: 0.15
Nodes (13): 1. Should it animate?, 2. Tokens, 3. Transitions, 4. Press & gesture feedback, 5. Haptics, 6. Reduced motion & accessibility, 7. Performance rules, Delight moments (+5 more)

### Community 62 - "Product Marketing Context — mitda"
Cohesion: 0.12
Nodes (17): Age & alcohol in marketing, Brand Voice, Changelog, Competitive Landscape, Customer Language, Differentiation, Goals, Learnings (+9 more)

### Community 63 - "structured-data.ts"
Cohesion: 0.22
Nodes (15): EventRoute(), generateMetadata(), address(), clip(), eventLd(), EventLike, eventLine(), geo() (+7 more)

### Community 64 - "finder.ts"
Cohesion: 0.09
Nodes (32): BROWSER, by(), DETAIL_SCHEMA, Element, failed, OSM_CATEGORY, OVERPASS, overpass() (+24 more)

### Community 65 - "utils/seo.ts"
Cohesion: 0.14
Nodes (18): EveningRoute(), generateMetadata(), CrewJoinRoute(), generateMetadata(), generateMetadata(), InviteRoute(), generateMetadata(), ListRoute() (+10 more)

### Community 66 - "adminContent.ts"
Cohesion: 0.06
Nodes (73): auditLog, dealOut(), EVENT_STATUSES, eventOut(), nameOf(), pendingChanges(), pendingQueue(), placeChangeOut() (+65 more)

### Community 67 - "load-test.mjs"
Cohesion: 0.12
Nodes (23): all, argv, CITY, errors, fail(), flag(), guest(), ipOf() (+15 more)

### Community 68 - "heimweg-core.ts"
Cohesion: 0.17
Nodes (17): Where it lives (grouping), AndroidSpec, androidSpec(), endsAt(), LABEL_KEYS, NotificationSpec, parseHeimwegPush(), parseSaved() (+9 more)

### Community 69 - "screens/place/index.tsx"
Cohesion: 0.09
Nodes (64): dealFor(), Client UI and hooks, Screens, expo-web-browser, AboutText(), AwarenessList(), ActionBar(), CancelledLine() (+56 more)

### Community 70 - "expo-router"
Cohesion: 0.04
Nodes (101): expo-router, JoinMessagesRoute(), ManageMessagesRoute(), ManageGuideRoute(), ManagePlaceRoute(), ManagePlaceTabRoute(), ManageEventsRoute(), ManageSeriesListRoute() (+93 more)

### Community 71 - "design-check.mjs"
Cohesion: 0.09
Nodes (34): allowedOn(), BANNED_IMPORTS, BANNED_MODULES, baseOf(), CANVAS_LABELS, cards(), catalogue(), check() (+26 more)

### Community 72 - "build2.py"
Cohesion: 0.29
Nodes (7): face(), lockup(), m_path(), save(), stickers(), svg(), wordmark_units()

### Community 73 - "build3.py"
Cohesion: 0.29
Nodes (5): card(), save(), svg(), symbol(), word()

### Community 75 - "appMeta"
Cohesion: 0.06
Nodes (30): AgeRoute(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata() (+22 more)

### Community 76 - "de.ts"
Cohesion: 0.09
Nodes (28): de, en, de, en, de, en, de, en (+20 more)

### Community 77 - "cut_saxony.py"
Cohesion: 0.26
Nodes (8): cut(), stop_times(), fields(), inside(), rows(), write(), CutSaxony, table()

### Community 78 - "build"
Cohesion: 0.13
Nodes (18): build(), buildEvening(), isPub(), pick(), quarter(), random(), build(), meetPlaces (+10 more)

### Community 79 - "Testing on real devices (no developer accounts)"
Cohesion: 0.29
Nodes (6): Android: GitHub Actions, Android: local build on Windows, Checking the standalone (Release) app without a phone, Daily loop (both platforms), iOS: GitHub Actions + Feather, Testing on real devices (no developer accounts)

### Community 80 - "homeReminders.ts"
Cohesion: 0.18
Nodes (16): attachLiveActivity, create, drop, expire, forgetActivity, latLng, load, reminderFields (+8 more)

### Community 82 - "t"
Cohesion: 0.04
Nodes (89): AdminLayout(), unstable_settings, unstable_settings, VenueLayoutRoute(), TabsLayout(), unstable_settings, IconButton(), marks (+81 more)

### Community 83 - "manage/index.ts"
Cohesion: 0.06
Nodes (22): de, en, de, en, de, en, de, en (+14 more)

### Community 84 - "lib/attest.ts"
Cohesion: 0.27
Nodes (11): verify, AAGUID_DEV, AAGUID_PROD, cbor(), checkPlayVerdict(), NONCE_EXT, PlayVerdict, sha256() (+3 more)

### Community 85 - "timetable"
Cohesion: 0.12
Nodes (16): sn, geocoding, osm, osr_footpath, reverse_geocoding, url, path, rt (+8 more)

### Community 86 - "pageMeta"
Cohesion: 0.11
Nodes (21): generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), Block, contactHref(), CONTACTS (+13 more)

### Community 87 - "convex/series.ts"
Cohesion: 0.08
Nodes (57): eventChanged(), translateLater(), event, eventFields(), patchEvent, patchPlace, place, placeFields() (+49 more)

### Community 88 - "TipAnchorModule.swift"
Cohesion: 0.10
Nodes (9): ActivityKit, ExpoModulesCore, HeimwegLiveModule, AnchorTip, TipAnchorModule, TipSpecRecord, SwiftUI, TipKit (+1 more)

### Community 89 - "site/shell.tsx"
Cohesion: 0.06
Nodes (52): RootError(), brandSurface, categoryColors, brandBodyBold, CategoryFamily, control, onPoster, shadow (+44 more)

### Community 90 - "heimweg.android.ts"
Cohesion: 0.13
Nodes (27): accentHex, Baked, BAKED_PLACEHOLDER, HeimwegLayout(), HeimwegProps, activeHeimweg(), endHeimweg(), post() (+19 more)

### Community 91 - "use-heimweg.ts"
Cohesion: 0.26
Nodes (14): expo-constants@~58.0.16, expo-constants, canRemind(), connectionOf(), load(), Ref, saveRef(), useHeimweg() (+6 more)

### Community 92 - "Legal texts"
Cohesion: 0.40
Nodes (5): Decisions (owner, 2026-11-26), Legal texts, Open before launch, Reports, What the texts cover, and why

### Community 93 - "Descriptions"
Cohesion: 0.22
Nodes (10): copiedFrom(), words(), Data, Decisions (owner, 2026-11-30), Descriptions, Imports, Review in the inbox, Translation and drafts (+2 more)

### Community 94 - "convex/rounds.ts"
Cohesion: 0.05
Nodes (116): acceptInvite, again, byCrewToken(), cleanup, crewOf(), eventLine(), invite, joinOut (+108 more)

### Community 95 - "+middleware.ts"
Cohesion: 0.28
Nodes (10): middleware(), MOVED, sitemap(), unstable_settings, indexLive, day(), robotsTxt(), sitemapXml() (+2 more)

### Community 96 - "board.tsx"
Cohesion: 0.20
Nodes (15): feedWindow(), siteBoard, Board(), flaps(), head, line, quiet, boardList() (+7 more)

### Community 97 - "pageMeta"
Cohesion: 0.24
Nodes (12): Metadata, generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), PlaceRoute(), DEFAULT_CITY_NAME (+4 more)

### Community 98 - "lib/walks.ts"
Cohesion: 0.19
Nodes (13): MAX_MANY, MAX_WALK_S, Near, NEAR_M, nearby(), oneToManyUrl(), Spot, a (+5 more)

### Community 99 - "@convex-dev/auth"
Cohesion: 0.12
Nodes (18): app, Devices, @convex-dev/auth@^2.1.0, @expo/app-integrity@^58.0.2, @convex-dev/auth, @expo/app-integrity, DeviceSync(), Pulse() (+10 more)

### Community 101 - "ux-drive.mjs"
Cohesion: 0.09
Nodes (21): AI personas (UX), Load (backend), Simulated users: AI personas and load, connect(), launchChrome(), lock, [path = 'hallo', out = 'shot.png', ...rest], profile (+13 more)

### Community 102 - "site/get.tsx"
Cohesion: 0.08
Nodes (49): UseStep, Where tokens live, After the answer: the offer, Android: the plan rides through Play, App banner: the rest of the web app, Conversion: from the vote link to the app, Funnel, `/get`: the smart link (+41 more)

### Community 103 - "run.sh"
Cohesion: 0.83
Nodes (3): serve(), run.sh script, update()

### Community 104 - "convex/manage.ts"
Cohesion: 0.09
Nodes (52): announce(), isTrusted(), limitCreates(), claim(), decided(), formState(), List, signals() (+44 more)

### Community 105 - "ics.ts"
Cohesion: 0.24
Nodes (10): RFC-5545, addToCalendar(), addToCalendar(), CalendarEntry, icsFor(), notesFor(), entry, stamp (+2 more)

### Community 106 - "core.ts"
Cohesion: 0.22
Nodes (13): card(), CREW_FRESH_MS, CrewOut, CrewPlan, crewSlots(), dedupe(), Entry, MIN (+5 more)

### Community 108 - "server.js"
Cohesion: 0.04
Nodes (91): b64url(), bearer(), liveActivity, post(), b64url(), decodePlay(), googleToken(), uploadUrl (+83 more)

### Community 109 - "Launch checklist — mitda"
Cohesion: 0.17
Nodes (12): 0. Order, 1. What to buy, 2. Free accounts and registrations, 3. Legal, 4. Production server, 5. App and repo changes for production, 6. Store listings, 7. Content (+4 more)

### Community 110 - "lib/links.ts"
Cohesion: 0.15
Nodes (19): decodeEntities(), ENTITIES, handleOf(), hostOf(), MAX_LINKS, MAX_PAGE_BYTES, MAX_TITLE, metaTags() (+11 more)

### Community 111 - "AdminStack"
Cohesion: 0.18
Nodes (6): unstable_settings, unstable_settings, unstable_settings, unstable_settings, unstable_settings, AdminStack()

### Community 112 - "facts/place.tsx"
Cohesion: 0.07
Nodes (40): AWARENESS, AwarenessKey, PLACE_FACTS, switchLabel(), SwitchRow(), AwarenessSection(), label(), OPTIONS (+32 more)

### Community 113 - "theme.ts"
Cohesion: 0.03
Nodes (212): react-native-gesture-handler@~3.3.0, react-native-worklets@0.13.0, expo-glass-effect, expo-linking, @expo/ui, react, react-native, react-native-gesture-handler (+204 more)

### Community 114 - "rank.ts"
Cohesion: 0.17
Nodes (14): hypeLevel(), hypeWeight(), LESS, PICK_MIN, rank(), Rankable, Ranked, Reason (+6 more)

### Community 116 - "convex/facts.ts"
Cohesion: 0.07
Nodes (35): canon(), cell(), EVENT_FIELDS, eventFacts(), EventRow, FactInfo, FactSaid, FactState (+27 more)

### Community 117 - "liveActivityKit"
Cohesion: 0.16
Nodes (11): HeimwegLive, HeimwegLiveNative, native, TipAnchorProps, TipSpec, expo@~58.1.0, expo, liveActivityKit() (+3 more)

### Community 118 - "hero.tsx"
Cohesion: 0.10
Nodes (23): isAllAges(), expo-image, brandBody, siteCity, siteHero, sitePhone, aspect, fit (+15 more)

### Community 119 - "app/_layout.tsx"
Cohesion: 0.11
Nodes (22): ErrorBoundary(), RootLayout(), unstable_settings, ClaimGuestVotes(), DocumentTitle(), focusRestored(), Ref, titleOf() (+14 more)

### Community 120 - "fold"
Cohesion: 0.15
Nodes (14): importOsm, placeMatch(), DAYS, nameMatches(), norm(), parseOpeningHours(), range(), RULE (+6 more)

### Community 121 - "legs.ts"
Cohesion: 0.27
Nodes (8): LegAnswer, arrival(), Ok, ok(), Options, smartMode(), none, unknown

### Community 122 - "lib/again.ts"
Cohesion: 0.12
Nodes (24): offer, again(), AHEAD, Candidate, Liked, LikedPlace, MAX, night() (+16 more)

### Community 123 - "extract.ts"
Cohesion: 0.10
Nodes (53): detail, htmlOf(), website, abs(), attr(), backed(), cents(), clean() (+45 more)

### Community 124 - "time.ts"
Cohesion: 0.05
Nodes (81): coverageOf(), audience(), flush, isPublic(), stateOf(), round3(), start, Change (+73 more)

### Community 125 - "env"
Cohesion: 0.05
Nodes (36): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+28 more)

### Community 126 - "VenueStack"
Cohesion: 0.21
Nodes (9): unstable_settings, VenueMessagesLayout(), unstable_settings, VenuePlaceLayout(), unstable_settings, VenueProgramLayout(), unstable_settings, VenueTodayLayout() (+1 more)

### Community 127 - "round-live.ios.ts"
Cohesion: 0.14
Nodes (20): ROUND_BAKED_PLACEHOLDER, RoundBaked, RoundLayout(), RoundProps, RoundLabels, roundLabels(), RoundSaved, roundLiveSaved() (+12 more)

### Community 128 - "facts/kit.tsx"
Cohesion: 0.15
Nodes (28): EVENT_FACTS, EventFact, e(), FactEditor(), Form(), Frame(), CardBase, Cell (+20 more)

### Community 129 - "api-diff.test.mjs"
Cohesion: 0.11
Nodes (15): baseline, baselinePath, { breaking, info }, current, entries, root, accepts(), diffApi() (+7 more)

### Community 130 - "utils/near.ts"
Cohesion: 0.30
Nodes (13): Big sites, byNearest(), entranceFor(), kmFmts, kmText(), metersBetween(), metersTo(), near() (+5 more)

### Community 131 - "Error reports (GlitchTip)"
Cohesion: 0.33
Nodes (5): Error reports (GlitchTip), Not covered, Setting it up, Source maps (open), What a report holds, and what never does

### Community 132 - "components/hours.tsx"
Cohesion: 0.10
Nodes (33): now, Clock, clock, covers(), formatRanges(), Hours, HoursState, hoursState() (+25 more)

### Community 133 - "pick-image.ts"
Cohesion: 0.29
Nodes (7): IMAGE_TYPES, expo-file-system@~58.0.15, expo-image-picker@~58.0.10, expo-file-system, expo-image-picker, pickImage(), storageId()

### Community 134 - "convex/card.tsx"
Cohesion: 0.18
Nodes (14): day, og, PAGES, photo(), Poster(), ready, render, require (+6 more)

### Community 135 - "findStats.ts"
Cohesion: 0.21
Nodes (13): countFind(), creatorOf(), edited(), isFix(), name(), noteEdit(), Said, same() (+5 more)

### Community 136 - "ref_node_fs"
Cohesion: 0.20
Nodes (4): canvas(), inner(), require, require

### Community 137 - "reminder.ts"
Cohesion: 0.24
Nodes (14): Change, changeCopy(), changeOf(), connection, Copy, decide(), goneCopy(), HeimwegState (+6 more)

### Community 138 - "version-check.mjs"
Cohesion: 0.26
Nodes (9): isExpoServer(), mine, servers, git(), isSemver(), main(), SHIPS, ships() (+1 more)

### Community 139 - "social/index.ts"
Cohesion: 0.17
Nodes (8): de, en, de, en, de, en, de, en

### Community 140 - "The public site: start page, about, venues"
Cohesion: 0.17
Nodes (12): Before launch, Counting, Motion, Poster by the clock, Proof without numbers we don't have, Rules for the copy, Shortcuts and open points, The public site: start page, about, venues (+4 more)

### Community 141 - "MoneyField"
Cohesion: 0.21
Nodes (10): MoneyField(), PriceControl(), gapHint(), Form kit (`@/components/form`), Routes (`src/app/manage/**` = thin files, screens live here), Screen pattern, Strings and errors, Venue dashboard screens ("Mein Place") (+2 more)

### Community 142 - "Hype: social proof without numbers"
Cohesion: 0.17
Nodes (12): Admin, Deals, Deliberately not built, Heute was los, How "hyped" is decided, Hype: social proof without numbers, Live signals, Not built (+4 more)

### Community 143 - "System Integration"
Cohesion: 0.22
Nodes (9): leaveAt(), Build mode, Home-screen widgets, MVP: Live Activities (iOS) / Live Updates (Android), Permissions etiquette, Post-MVP (documented, not built), Quick actions (built 2026-11-27), System Integration (+1 more)

### Community 144 - "Android and web: design and UX audit, what is still open (2026-11-29)"
Cohesion: 0.33
Nodes (5): Android and web: design and UX audit, what is still open (2026-11-29), Known and not fixed, Not checked on a device yet (Android), Not covered by the audit at all, Owner decisions

### Community 145 - "use-feed.ts"
Cohesion: 0.27
Nodes (11): getFilters(), getWhen(), kmIn(), originOf(), subscribe(), townIn(), townsWithin(), useFilters() (+3 more)

### Community 146 - "use-legs.ts"
Cohesion: 0.20
Nodes (11): answers, Ask, carried(), keyOf(), LegAsk, LegOptions, minute(), ok() (+3 more)

### Community 147 - "convex/digest.ts"
Cohesion: 0.07
Nodes (41): build(), tick, today, Day, daysSince(), digestLine(), Lanes, Stuck (+33 more)

### Community 148 - "round-live-sync.tsx"
Cohesion: 0.28
Nodes (14): endRoundLive(), handleRoundPush(), onRoundActivityToken(), roundLiveSaved(), roundLiveShown(), roundLiveSupported(), startRoundLive(), queue (+6 more)

### Community 149 - "palette.test.ts"
Cohesion: 0.15
Nodes (17): FONT_CSS, FONTS, has(), Root(), SITE_LD, brandPalette, canvas, pairings (+9 more)

### Community 150 - "round-core.ts"
Cohesion: 0.14
Nodes (22): LIVE_NAME, liveEndsAt(), liveWindow(), parseRoundPush(), roundLivePayload(), RoundLiveState, safe(), state (+14 more)

### Community 151 - "ThemedText"
Cohesion: 0.06
Nodes (76): AvatarStack(), Badge(), DealBox(), DealTicket(), DealTiers(), Outline(), HoldToConfirm(), useScreenReader() (+68 more)

### Community 152 - "round-live.android.ts"
Cohesion: 0.36
Nodes (9): parseRoundData(), endRoundLive(), handleRoundPush(), hasSlot(), post(), roundLiveShown(), roundLiveSupported(), startRoundLive() (+1 more)

### Community 153 - "town.ts"
Cohesion: 0.36
Nodes (8): core(), localityOf(), metersApart, metersToRegion(), nearestRegion(), Point, towns, townOf()

### Community 154 - "updates"
Cohesion: 0.18
Nodes (10): patterns, expo, interval, updates, directory, groups, open-pull-requests-limit, package-ecosystem (+2 more)

### Community 155 - "reminder.test.ts"
Cohesion: 0.31
Nodes (8): nextStep(), stepTimes(), AFTER, at(), conn(), gone, last(), HomeAnswer

### Community 156 - "auth.ts"
Cohesion: 0.08
Nodes (25): allowedRedirectOrigins, appleKeysFetchedAt, appleNative, auth, Bindable, completeSignInWithApple, completeSignInWithGoogle, NativeCtx (+17 more)

### Community 157 - "admin/numbers.tsx"
Cohesion: 0.18
Nodes (19): AdminNumbers(), Bars(), count(), Coverage(), Daily(), dayFmt, dayText(), Figures() (+11 more)

### Community 158 - "app/follow.tsx"
Cohesion: 0.67
Nodes (3): FollowRoute(), generateMetadata(), FollowSheet()

### Community 159 - "error-reports.web.ts"
Cohesion: 0.13
Nodes (12): config, { getSentryExpoConfig }, waiting, @sentry/react-native@~8.28.1, @sentry/react-native, errorOptions, early, hold() (+4 more)

### Community 160 - "ManageSeries"
Cohesion: 0.32
Nodes (6): ManageSeriesRoute(), ManageSeriesNewRoute(), ManageSeries(), nthKey(), NTHS, ruleText()

### Community 161 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, android, api:check, api:save, deploy:backend, design:check, design:test, ios (+6 more)

### Community 162 - "useStackScreenOptions"
Cohesion: 0.17
Nodes (11): 4. Client performance (React Native and web), Low, Medium, Native adoptions (iOS), AccountTabLayout(), FeedTabLayout(), MapTabLayout(), PlansTabLayout() (+3 more)

### Community 163 - "web-server.mjs"
Cohesion: 0.13
Nodes (16): RFC-9110, cacheControl(), COMPRESSIBLE, etagOf(), notModified(), pickEncoding(), brotli, client (+8 more)

### Community 164 - "card.ios.tsx"
Cohesion: 0.28
Nodes (6): expo-widgets@~58.0.30, expo-widgets, CardLayout, Paint, WidgetProps, Card

### Community 165 - "mine.tsx"
Cohesion: 0.21
Nodes (17): expo-application@~58.1.2, expo-application, segment, SettingsScreen(), CrewVisibleSwitch(), setHapticsEnabled(), Appearance, applyAppearance() (+9 more)

### Community 166 - "Releases and older app builds"
Cohesion: 0.33
Nodes (6): 1. The rule: compatible backend, deployed first, 2. Minimum version: the update screen, 3. EAS Update: JS fixes without the store, 4. Version numbers (semver), 5. The API check, Releases and older app builds

### Community 167 - "lib/program.test.ts"
Cohesion: 0.29
Nodes (6): groupProgram(), isLive(), ProgramDay, Slot, slotEnd(), slots

### Community 168 - "server.d.ts"
Cohesion: 0.25
Nodes (6): ActionCtx, DatabaseReader, DatabaseWriter, Env, MutationCtx, QueryCtx

### Community 169 - "guest.ts"
Cohesion: 0.09
Nodes (26): LatLng, expo-secure-store@~58.0.3, expo-sqlite@~58.0.18, expo-secure-store, expo-sqlite, device, answers, device (+18 more)

### Community 170 - "toHeimwegState"
Cohesion: 0.33
Nodes (6): check, get, liveIos(), liveActivityPayload(), toHeimwegState(), Night reminder (server)

### Community 171 - "feed/index.tsx"
Cohesion: 0.05
Nodes (97): EventCard, PlaceCard, pickRail(), Building blocks, Components — one of each, Feedback: one rule per outcome, Motion vocabulary, Sheet (+89 more)

### Community 172 - "convex/requests.ts"
Cohesion: 0.04
Nodes (102): challenge, consume, enabled(), record, inviteLink, blocked, ipHit, register (+94 more)

### Community 173 - "RouteError"
Cohesion: 0.10
Nodes (20): ErrorBoundary(), generateMetadata(), ErrorBoundary(), RedeemRoute(), ErrorBoundary(), generateMetadata(), ErrorBoundary(), FeedRoute() (+12 more)

### Community 174 - "Venue & Admin Dashboard ("Mein Place")"
Cohesion: 0.12
Nodes (16): A request that waits (2026-11-29), Assumptions to validate, Data, Deal form, Flows, Join, Known limits (v3), Not in v1 (and why) (+8 more)

### Community 175 - "setup-gate.tsx"
Cohesion: 0.33
Nodes (6): BlockedRoute(), generateMetadata(), generateMetadata(), SetupRoute(), SIGN_IN, useHeldOpen()

### Community 176 - "Search and link previews"
Cohesion: 0.33
Nodes (6): Preview pictures, Search and link previews, Shortcuts and open points, Sitemap and robots, Structured data, What is indexed

### Community 178 - "AGENTS.md"
Cohesion: 0.29
Nodes (6): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules, Link

### Community 180 - "way-home.test.ts"
Cohesion: 0.25
Nodes (8): Connection, SwipeAway(), leave(), HomeCheck, homeCheck(), LEAVE_BUFFER_MS, last, NOW

### Community 181 - "Section"
Cohesion: 0.04
Nodes (117): api, HypeOverride, OVERRIDES, TIERS, AdminEventRankRoute(), AdminPlaceRoute(), AdminPlaceSiteRoute(), ManageClaimRoute() (+109 more)

### Community 183 - "MAIL.md"
Cohesion: 0.40
Nodes (4): Mail, One shape, The logo, The mails

### Community 184 - "lib/hype.ts"
Cohesion: 0.08
Nodes (33): crewsOf(), recompute, tonight(), Entry, FLOOR, HALF_LIFE, HYPE, Hype (+25 more)

### Community 185 - "knip.json"
Cohesion: 0.50
Nodes (3): entry, project, $schema

### Community 186 - "Design System — Index & Rules"
Cohesion: 0.20
Nodes (10): Design System — Index & Rules, Named anti-patterns (reject in review), Owner decisions (2026-11-25), Owner decisions (2026-11-26), Owner decisions (2026-11-27), Personality, Review checklist (before calling a screen done), The check (+2 more)

### Community 190 - "deal.tsx"
Cohesion: 0.09
Nodes (23): ManageDealRoute(), ManageDealNewRoute(), BEER_WINE, guessAgeMin(), SPIRITS, Alcohol, ALCOHOL, bySize() (+15 more)

### Community 191 - "UI consistency: what is still open (2026-11-26)"
Cohesion: 0.33
Nodes (6): Layering, Look or behaviour that changed as a side effect (decide: keep or restore), Needs a look on a real device (iOS 26, an older iOS, Android, web; light and dark), Spec still ahead of the code, Tokens still missing, UI consistency: what is still open (2026-11-26)

### Community 195 - "Appear"
Cohesion: 0.07
Nodes (61): Component map, pictures, ListRow(), Appear(), skeletonOut, Skeleton(), StaggerIn(), useToast() (+53 more)

### Community 196 - "schema.ts"
Cohesion: 0.08
Nodes (24): DataModel, Doc, Id, TableNames, homeAnswerV, hintV, awarenessFields, descriptionFields (+16 more)

### Community 197 - "queryClock"
Cohesion: 0.07
Nodes (46): Shared layer: gaps found during migration, Age & alcohol, Code, Data, Open, Rules, Page(), useColumnHeader() (+38 more)

### Community 199 - "HOUR"
Cohesion: 0.12
Nodes (31): bump(), count, last30Days(), picks, report, FIELD_NAMES, Lane, SOON_MS (+23 more)

### Community 200 - "Visits: "Wie war's?""
Cohesion: 0.25
Nodes (8): Data, Hints, Nochmal?, Open, Privacy, The question, Visits: "Wie war's?", What an answer does

### Community 203 - "Numbers: how many use mitda, who is online, what they do"
Cohesion: 0.40
Nodes (5): Limits, known, Numbers: how many use mitda, who is online, what they do, The beat: one row per install, The page, What people make

### Community 205 - "Foundations — Tokens & Brand Layer"
Cohesion: 0.12
Nodes (17): Brand colors (hook-only: `useBrand()`), Brand display font, Brand layer: where "playful" lives, Color, Elevation, Foundations — Tokens & Brand Layer, Icons, Pairings: which colour on which (+9 more)

### Community 206 - "Platforms — iOS, Android, Web"
Cohesion: 0.33
Nodes (6): Liquid Glass rules, Material 3 Expressive rules (Android), Navigation structure, Platform targets, Platforms — iOS, Android, Web, Web rules

### Community 207 - "Ranking: what gets to whom"
Cohesion: 0.29
Nodes (7): Admin, Measuring it, Not built yet, Principle, Ranking: what gets to whom, What the user sees (Entdecken), Where it runs

### Community 208 - "panes.tsx"
Cohesion: 0.04
Nodes (135): Routes and who owns what (the parallel build of 2026-11-30), Two rules for every screen (owner, 2026-12-01, after using the first build), AdminDropRoute(), AdminDropsRoute(), AdminLogRoute(), AdminRepliesRoute(), AdminSourceRoute(), AdminEventRoute() (+127 more)

### Community 212 - "ManageEvent"
Cohesion: 0.60
Nodes (3): ManageEventRoute(), ManageEventNewRoute(), ManageEvent()

## Knowledge Gaps
- **13 isolated node(s):** `RFC-5545`, `RFC-1918`, `RFC-9110`, `RFC-5322`, `pendingConfirm` (+8 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1713 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **26 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `t` connect `t` to `inbox/cards.tsx`, `facts/kit.tsx`, `components/hours.tsx`, `index.ios.ts`, `nudge.ts`, `MoneyField`, `content/event.tsx`, `admin/index.tsx`, `site/shell.tsx`, `ThemedText`, `round-live.android.ts`, `filters.ts`, `options.tsx`, `admin/numbers.tsx`, `app/follow.tsx`, `format.ts`, `ManageSeries`, `facts/event.tsx`, `useStackScreenOptions`, `manage/hours.tsx`, `venue-form.tsx`, `mine.tsx`, `share/index.tsx`, `event-map.web.tsx`, `feed/index.tsx`, `RouteError`, `setup-gate.tsx`, `ThemedText`, `picks.tsx`, `Section`, `deal-box.tsx`, `deal.tsx`, `utils/seo.ts`, `Appear`, `screens/place/index.tsx`, `expo-router`, `queryClock`, `appMeta`, `panes.tsx`, `ManageEvent`, `pageMeta`, `site/shell.tsx`, `heimweg.android.ts`, `use-heimweg.ts`, `board.tsx`, `pageMeta`, `site/get.tsx`, `facts/place.tsx`, `theme.ts`, `hero.tsx`, `app/_layout.tsx`, `time.ts`, `round-live.ios.ts`?**
  _High betweenness centrality (0.134) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `Button()` (e.g. with `Usage cards: which component, when` and `Component map`) actually correct?**
  _`Button()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `RFC-5545`, `RFC-1918`, `RFC-9110` to the rest of the system?**
  _13 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `inbox/cards.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.05456823877876509 - nodes in this community are weakly interconnected._
- **Why does `convex` connect `feed.ts` to `inbox/cards.tsx`, `convex/admin.ts`, `components/hours.tsx`, `convex/card.tsx`, `index.ios.ts`, `reminder.ts`, `access.ts`, `content/event.tsx`, `convex/visits.ts`, `use-feed.ts`, `use-legs.ts`, `convex/digest.ts`, `site/shell.tsx`, `round-live-sync.tsx`, `convex/alerts.ts`, `admin/index.tsx`, `options.tsx`, `auth.ts`, `dependencies`, `admin/numbers.tsx`, `plans.ts`, `lib/manage.ts`, `facts/event.tsx`, `format.ts`, `finds.ts`, `venue-form.tsx`, `mine.tsx`, `share/index.tsx`, `server.d.ts`, `redemptions.ts`, `guest.ts`, `feed/index.tsx`, `convex/requests.ts`, `event-map.web.tsx`, `setup-gate.tsx`, `ThemedText`, `Section`, `deal-box.tsx`, `lib/hype.ts`, `convex/threads.ts`, `deal.tsx`, `finder.ts`, `utils/seo.ts`, `adminContent.ts`, `load-test.mjs`, `schema.ts`, `Appear`, `screens/place/index.tsx`, `HOUR`, `expo-router`, `homeReminders.ts`, `panes.tsx`, `t`, `convex/series.ts`, `site/shell.tsx`, `use-heimweg.ts`, `convex/rounds.ts`, `@convex-dev/auth`, `convex/manage.ts`, `server.js`, `facts/place.tsx`, `theme.ts`, `app/_layout.tsx`, `time.ts`?**
  _High betweenness centrality (0.124) - this node is a cross-community bridge._
- **Should `convex/admin.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.06611813106082869 - nodes in this community are weakly interconnected._
- **Why does `Components — one of each` connect `feed/index.tsx` to `useStackScreenOptions`, `SITE.md`, `screens/place/index.tsx`?**
  _High betweenness centrality (0.040) - this node is a cross-community bridge._