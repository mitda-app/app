# Graph Report - chems  (2026-11-30)

## Corpus Check
- 849 files · ~768,846 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 12 file(s) not represented in the graph (top: (none) 5, .podspec 2, .example 1)

## Summary
- 5871 nodes · 24995 edges · 187 communities (164 shown, 23 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 656 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `fdf36ff8`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- live.tsx
- finder.ts
- PRODUCT.md
- expo
- backend
- Product Brief — "Chems" (working title)
- feed/index.tsx
- convex
- ThemedText
- tsconfig.json
- build5.py
- dataModel.d.ts
- Welcome to your Expo app 👋
- theme.ts
- Section
- convex/visits.ts
- TipAnchorModule.kt
- CLAUDE.md
- home/index.tsx
- ThemedText
- Auth & Accounts
- convex/alerts.ts
- SKILL.md
- time.ts
- Button
- build4.py
- users.ts
- package.json
- useRun
- finds.ts
- lib/surprise.ts
- react
- convex/series.ts
- Brand — mitda
- Funde — new events and places, found automatically
- fold
- reader-check.mjs
- screens/manage/admin/replies.tsx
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
- event-card.tsx
- picks-filter.ts
- with
- with
- lib/again.ts
- convex/transit.ts
- screens/manage/admin/index.tsx
- Hype: social proof without numbers
- TipAnchorView
- lib/live.ts
- { signOut, refreshSession, isAuthenticated }
- useStackScreenOptions
- app-store.web.ts
- Product Marketing Context — mitda
- convex/manage.ts
- The public site: start page, about, venues
- guest.ts
- report-sheet.tsx
- load-test.mjs
- store
- Age & alcohol
- claim.tsx
- round-live.ios.ts
- build2.py
- build3.py
- Context
- t
- de.ts
- cut_saxony.py
- ref_node_assert
- Testing on real devices (no developer accounts)
- Foundations — Tokens & Brand Layer
- HeimwegNotifier.kt
- lib/taste.ts
- manage/index.ts
- convex/admin.ts
- timetable
- legal/index.tsx
- homeReminders.ts
- TipAnchorModule.swift
- round/page.tsx
- heimweg.android.ts
- use-heimweg.ts
- Legal texts
- Visits: "Wie war's?"
- convex/rounds.ts
- +middleware.ts
- convex/card.tsx
- board-rows.ts
- lib/walks.ts
- round-live.android.ts
- .mcp.json
- ux-drive.mjs
- lib/attest.ts
- run.sh
- Motion & Haptics
- ics.ts
- screens/manage/admin/finds.tsx
- convex
- Launch checklist — mitda
- legs.ts
- Sharing & Voting
- mine.tsx
- utils/pulse.ts
- use-near.ts
- "Überrasch mich" — Evening Builder (+ Kneipentour preset)
- liveActivityKit
- model.ts
- pageMeta
- brand-assets.mjs
- RouteError
- push.ts
- extract.ts
- filters.ts
- env
- Icon
- Social
- Search and link previews
- api-diff.test.mjs
- Conversion: from the vote link to the app
- Error reports (GlitchTip)
- ManageEvents
- plans/index.tsx
- sign-in.tsx
- Ranking: what gets to whom
- lib/links.ts
- Swap
- version-check.mjs
- social/index.ts
- status.ts
- utils/funnel.ts
- setup-gate.tsx
- System Integration
- Android and web: design and UX audit, what is still open (2026-11-29)
- round-core.ts
- way-home.test.ts
- Releases and older app builds
- round-live-sync.tsx
- use-legs.ts
- convex/stock.ts
- nudge/index.tsx
- i18n/less.ts
- content/program.ts
- updates
- components/hours.tsx
- auth.ts
- pull.test.ts
- i18n/links.ts
- error-reports.ts
- lib/journey.ts
- scripts
- api-check.mjs
- web-server.mjs
- Numbers: how many use mitda, who is online, what they do
- i18n/index.ts
- app/_layout.tsx
- error.ts
- server.d.ts
- pick-image.ts
- manage/inbox.ts
- Platforms — iOS, Android, Web
- structured-data.ts
- manage/team.ts
- UI consistency: what is still open (2026-11-26)
- i18n/report.ts
- AGENTS.md
- icon-glyphs.web.ts
- tonight.ts
- i18n/visits.ts
- MAIL.md
- program.tsx
- knip.json
- glyphs
- android
- convex/pulse.ts
- structured-data.ts

## God Nodes (most connected - your core abstractions)
1. `t` - 741 edges
2. `ThemedText()` - 305 edges
3. `Button()` - 238 edges
4. `convex` - 205 edges
5. `react` - 198 edges
6. `expo-router` - 181 edges
7. `react-native` - 179 edges
8. `Section()` - 178 edges
9. `Appear()` - 178 edges
10. `space` - 152 edges

## Surprising Connections (you probably didn't know these)
- `The beat: one row per install` --references--> `beatCounts()`  [INFERRED]
  docs/tech/NUMBERS.md → convex/lib/pulse.ts
- `Convex data access` --references--> `Input`  [INFERRED]
  docs/audit/2026-11-29-code-audit.md → convex/series.ts
- `Waitlist` --references--> `isEmail()`  [INFERRED]
  docs/tech/SITE.md → convex/lib/loginCode.ts
- `Owner decisions` --references--> `sendPush()`  [INFERRED]
  docs/audit/2026-11-29-android-web-ux-audit.md → convex/notify.ts
- `Open` --references--> `audience()`  [INFERRED]
  docs/tech/SECURITY.md → convex/changes.ts

## Import Cycles
- 2-file cycle: `convex/admin.ts -> convex/manage.ts -> convex/admin.ts`
- 2-file cycle: `src/screens/manage/admin/panes.tsx -> src/screens/manage/admin/search/bar.tsx -> src/screens/manage/admin/panes.tsx`
- 2-file cycle: `src/screens/manage/admin/panes.tsx -> src/screens/manage/admin/search/frame.tsx -> src/screens/manage/admin/panes.tsx`
- 2-file cycle: `convex/crew.ts -> convex/visits.ts -> convex/crew.ts`
- 3-file cycle: `src/screens/manage/admin/panes.tsx -> src/screens/manage/admin/search/frame.tsx -> src/screens/manage/admin/search/results.tsx -> src/screens/manage/admin/panes.tsx`
- 3-file cycle: `convex/admin.ts -> convex/manage.ts -> convex/finds.ts -> convex/admin.ts`

## Communities (187 total, 23 thin omitted)

### Community 0 - "live.tsx"
Cohesion: 0.13
Nodes (26): expo-status-bar, RedeemRoute(), ask(), HoldAsk, HoldToConfirm(), useScreenReader(), Stepper(), posterMaxScale (+18 more)

### Community 1 - "finder.ts"
Cohesion: 0.07
Nodes (50): BROWSER, detail, DETAIL_SCHEMA, Element, failed, htmlOf(), OSM_CATEGORY, overpass() (+42 more)

### Community 3 - "expo"
Cohesion: 0.04
Nodes (45): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, blockedPermissions, intentFilters, package (+37 more)

### Community 4 - "backend"
Cohesion: 0.08
Nodes (23): condition, environment, healthcheck, image, ports, stop_grace_period, stop_signal, volumes (+15 more)

### Community 5 - "Product Brief — "Chems" (working title)"
Cohesion: 0.09
Nodes (23): 10. Weak spots & risks, 11. Metrics & gates (no monetisation before gates), 12. Monetisation (after gates), 13. Growth, 14. Open decisions (owner), 15. Research notes (2026-11-25), 1. One-liner, 2. Competitive landscape (+15 more)

### Community 6 - "feed/index.tsx"
Cohesion: 0.08
Nodes (47): LESS, PICK_MIN, pickRail(), rank(), Rankable, Ranked, Reason, seenKey() (+39 more)

### Community 7 - "convex"
Cohesion: 0.04
Nodes (156): townName(), viewer, adminGet, adminList, candidates, current, itemValidator, nextSlot (+148 more)

### Community 8 - "ThemedText"
Cohesion: 0.05
Nodes (98): expo-symbols, expo-web-browser, AvatarStack(), pictureFor(), pictures, Badge(), cardSurface, CardFrame() (+90 more)

### Community 9 - "tsconfig.json"
Cohesion: 0.20
Nodes (9): expo/tsconfig.base, compilerOptions, allowImportingTsExtensions, paths, strict, extends, include, @/assets/* (+1 more)

### Community 10 - "build5.py"
Cohesion: 0.12
Nodes (22): add(), ang(), cap(), finger(), hand(), left_n(), lerp(), mark() (+14 more)

### Community 11 - "dataModel.d.ts"
Cohesion: 0.40
Nodes (4): DataModel, Doc, Id, TableNames

### Community 12 - "Welcome to your Expo app 👋"
Cohesion: 0.29
Nodes (6): Get a fresh project, Get started, Join the community, Learn more, Other setup steps, Welcome to your Expo app 👋

### Community 13 - "theme.ts"
Cohesion: 0.04
Nodes (46): react-native-gesture-handler, fade(), zoom, Zoom(), ZoomHero(), actionBarInset, androidSchemes, brandArt (+38 more)

### Community 14 - "Section"
Cohesion: 0.06
Nodes (100): ManageEventRoute(), ManageEventNewRoute(), ManageSeriesRoute(), ManageSeriesNewRoute(), Caption(), ChoiceChips(), dateOpts, DateTimeField() (+92 more)

### Community 15 - "convex/visits.ts"
Cohesion: 0.08
Nodes (58): noteMates(), pushTooYoung(), endOf(), askable(), asks(), AWAY_M, awayWindow(), byEvidence() (+50 more)

### Community 16 - "TipAnchorModule.kt"
Cohesion: 0.07
Nodes (3): RichTooltip(), TipAnchorModule, TipSpecRecord

### Community 17 - "CLAUDE.md"
Cohesion: 0.29
Nodes (6): Backend changes, Design, graphify, Ownership, Product, Versioning

### Community 18 - "home/index.tsx"
Cohesion: 0.10
Nodes (34): App banner: the rest of the web app, What people use, BannedRoute(), AddToCalendar(), Entry, useAddToCalendar(), keyFor(), snooze() (+26 more)

### Community 19 - "ThemedText"
Cohesion: 0.04
Nodes (140): Screens, Pages, expo-image, Result, WaitlistRoute(), Strip(), QrCode(), RootError() (+132 more)

### Community 21 - "Auth & Accounts"
Cohesion: 0.18
Nodes (11): Account deletion, Auth & Accounts, Backend requirement, Buttons per platform, Deployment env vars (`npx convex env set …`), Email limits, Flows, Nudge (+3 more)

### Community 22 - "convex/alerts.ts"
Cohesion: 0.11
Nodes (32): activations(), check, cleanup, perPlace(), placeName(), Activation, Alert, atLimit() (+24 more)

### Community 24 - "time.ts"
Cohesion: 0.07
Nodes (52): coverageOf(), offer, build(), tick, today, Change, whenLabel(), Day (+44 more)

### Community 25 - "Button"
Cohesion: 0.04
Nodes (126): Role, ROLES, Component map, AdminNumbersRoute(), JoinMessagesRoute(), ManageActivityRoute(), ManageGuideRoute(), ManageHomeRoute() (+118 more)

### Community 26 - "build4.py"
Cohesion: 0.11
Nodes (30): bounds(), curve(), D(), ellipse(), from_d(), grow(), line(), roundoff() (+22 more)

### Community 27 - "users.ts"
Cohesion: 0.04
Nodes (101): challenge, enabled(), record, removeUserCrew(), blocked, ipHit, register, deliver (+93 more)

### Community 28 - "package.json"
Cohesion: 0.03
Nodes (89): { defineConfig }, expoConfig, dependencies, convex@^1.51.0, expo-apple-authentication@~58.0.3, expo-calendar@~58.0.8, expo-clipboard@~58.0.4, expo-dev-client@~58.0.22 (+81 more)

### Community 29 - "useRun"
Cohesion: 0.06
Nodes (62): TIERS, Shared layer: gaps found during migration, Admin screens, Programm (event form), ManagePlaceRoute(), LatLng, PlacePreview(), useRun() (+54 more)

### Community 30 - "finds.ts"
Cohesion: 0.04
Nodes (105): allPlaces(), placesByCity(), find, audience(), eventChanged(), flush, isPublic(), stateOf() (+97 more)

### Community 31 - "lib/surprise.ts"
Cohesion: 0.08
Nodes (33): now, build(), buildEvening(), Candidate, Evening, Leg, legBetween(), meters() (+25 more)

### Community 32 - "react"
Cohesion: 0.06
Nodes (90): api, AdminContentRoute(), AdminDropRoute(), AdminLinksRoute(), AdminLogRoute(), AdminOrganizerRoute(), AdminPlaceRoute(), BadgeSpec (+82 more)

### Community 33 - "convex/series.ts"
Cohesion: 0.07
Nodes (56): marksUnseen(), needsReview(), cents(), checkDeal(), checkEvent(), checkProgram(), DEAL_RULES, DealInput (+48 more)

### Community 34 - "Brand — mitda"
Cohesion: 0.18
Nodes (11): Brand — mitda, Category colours (owner, 2026-11-27), Colour, Full-screen brand moments (2026-11-26), Mail (2026-11-28), Name & line, Open, Personality (+3 more)

### Community 35 - "Funde — new events and places, found automatically"
Cohesion: 0.13
Nodes (15): Discarding a find (`finds.discard`), Duplicates (`convex/lib/match.ts`, tested), Filling in and adding by hand (`finds.saveEvent`), Funde — new events and places, found automatically, Instagram (`convex/lib/instagram.ts`), Merging (`convex/merge.ts`), Pictures, Places (+7 more)

### Community 36 - "fold"
Cohesion: 0.16
Nodes (13): importOsm, placeMatch(), DAYS, nameMatches(), norm(), parseOpeningHours(), range(), RULE (+5 more)

### Community 37 - "reader-check.mjs"
Cohesion: 0.15
Nodes (16): dir, euros(), FIELDS, fieldsOf(), fromLabel(), JOBS, local(), [model, thinkingLevel, only, asJson] (+8 more)

### Community 38 - "screens/manage/admin/replies.tsx"
Cohesion: 0.11
Nodes (35): fill(), AdminRepliesRoute(), weekday(), AdminReplies(), Editor(), Kind, kindLabel(), KINDS (+27 more)

### Community 39 - "build7.py"
Cohesion: 0.11
Nodes (15): save(), svg(), word(), wordmark(), ymax(), board(), fills(), glyph() (+7 more)

### Community 40 - "redemptions.ts"
Cohesion: 0.05
Nodes (83): crewsOf(), recompute, tonight(), dealAgeMin(), deviceStatus(), Entry, FLOOR, HALF_LIFE (+75 more)

### Community 41 - "event-map.web.tsx"
Cohesion: 0.10
Nodes (49): maplibre-gl, EventMap(), AREA_ALPHA, EventMap(), EventMapProps, EventMap(), none, noop() (+41 more)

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

### Community 49 - "event-card.tsx"
Cohesion: 0.06
Nodes (112): ADULT_CATEGORIES, ageAt(), dealFor(), fitsAge(), CITY_TZ, Client UI and hooks, High, Building blocks (+104 more)

### Community 50 - "picks-filter.ts"
Cohesion: 0.11
Nodes (17): isAllAges(), Ask, ASKS, Event, heroProofs(), Proof, got(), Categorised (+9 more)

### Community 51 - "with"
Cohesion: 0.06
Nodes (34): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+26 more)

### Community 52 - "with"
Cohesion: 0.08
Nodes (25): env, runs-on, steps, timeout-minutes, EXPO_PUBLIC_CONVEX_HTTP_URL, EXPO_PUBLIC_CONVEX_SITE_URL, EXPO_PUBLIC_CONVEX_URL, EXPO_PUBLIC_WEB_URL (+17 more)

### Community 53 - "lib/again.ts"
Cohesion: 0.12
Nodes (24): again(), AHEAD, Candidate, Liked, LikedPlace, MAX, night(), Option (+16 more)

### Community 54 - "convex/transit.ts"
Cohesion: 0.10
Nodes (40): round3(), start, BOX, connection(), direct(), geocodeUrl(), GeoHit, inArea() (+32 more)

### Community 55 - "screens/manage/admin/index.tsx"
Cohesion: 0.08
Nodes (60): AdminInboxRoute(), openLink(), ages(), Awareness(), CardKeys, category(), CloseRound(), Facts() (+52 more)

### Community 56 - "Hype: social proof without numbers"
Cohesion: 0.12
Nodes (16): Admin, Deals, Deliberately not built, Heute was los, How "hyped" is decided, Hype: social proof without numbers, Live signals, Not built (+8 more)

### Community 58 - "lib/live.ts"
Cohesion: 0.31
Nodes (9): ALMOST_GONE_MAX, ALMOST_GONE_SHARE, almostGone(), CLOSING_SOON_MIN, commitments(), dealLeft(), eventPhase(), STARTING_SOON (+1 more)

### Community 60 - "useStackScreenOptions"
Cohesion: 0.10
Nodes (20): Components — one of each, Feedback: one rule per outcome, Native adoptions (iOS), Sheet, Design System — Index & Rules, Named anti-patterns (reject in review), Owner decisions (2026-11-25), Owner decisions (2026-11-26) (+12 more)

### Community 62 - "Product Marketing Context — mitda"
Cohesion: 0.12
Nodes (17): Age & alcohol in marketing, Brand Voice, Changelog, Competitive Landscape, Customer Language, Differentiation, Goals, Learnings (+9 more)

### Community 63 - "convex/manage.ts"
Cohesion: 0.07
Nodes (64): announce(), limitCreates(), AWARENESS, AwarenessKey, claim(), decided(), formState(), List (+56 more)

### Community 64 - "The public site: start page, about, venues"
Cohesion: 0.17
Nodes (12): Before launch, Counting, Layout and tokens, Motion, Poster by the clock, Proof without numbers we don't have, Rules for the copy, The public site: start page, about, venues (+4 more)

### Community 65 - "guest.ts"
Cohesion: 0.08
Nodes (37): TabsLayout(), unstable_settings, WebTabs(), tabBarInset, device, useSharePlan(), PlanBar(), sink (+29 more)

### Community 66 - "report-sheet.tsx"
Cohesion: 0.18
Nodes (15): checkReport(), EMAIL_MAX, NO_HOURS, NOT_HELD, NOTE_MAX, ONLY, Reason, REASONS (+7 more)

### Community 67 - "load-test.mjs"
Cohesion: 0.12
Nodes (23): all, argv, CITY, errors, fail(), flag(), guest(), ipOf() (+15 more)

### Community 68 - "store"
Cohesion: 0.22
Nodes (12): Devices, @expo/app-integrity@^58.0.2, expo-application@~58.1.2, @expo/app-integrity, expo-application, DeviceSync(), landedOf(), rememberOpen() (+4 more)

### Community 69 - "Age & alcohol"
Cohesion: 0.50
Nodes (4): Age & alcohol, Data, Open, Rules

### Community 70 - "claim.tsx"
Cohesion: 0.27
Nodes (8): ManageClaimRoute(), ManageDealRoute(), ManageDealNewRoute(), ManageClaim(), ManageDeal(), Sent(), useContact(), PageState()

### Community 71 - "round-live.ios.ts"
Cohesion: 0.13
Nodes (18): RoundLiveState, ROUND_BAKED_PLACEHOLDER, RoundBaked, RoundLayout(), RoundProps, RoundLabels, roundLabels(), hm() (+10 more)

### Community 72 - "build2.py"
Cohesion: 0.29
Nodes (7): face(), lockup(), m_path(), save(), stickers(), svg(), wordmark_units()

### Community 73 - "build3.py"
Cohesion: 0.29
Nodes (5): card(), save(), svg(), symbol(), word()

### Community 75 - "t"
Cohesion: 0.04
Nodes (71): generateMetadata(), generateMetadata(), generateMetadata(), FollowRoute(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata() (+63 more)

### Community 76 - "de.ts"
Cohesion: 0.11
Nodes (24): de, en, de, en, de, en, de, en (+16 more)

### Community 77 - "cut_saxony.py"
Cohesion: 0.26
Nodes (8): cut(), stop_times(), fields(), inside(), rows(), write(), CutSaxony, table()

### Community 78 - "ref_node_assert"
Cohesion: 0.06
Nodes (20): appReturnUrl(), known, T, D, NotifyKind, KINDS, festival, manager (+12 more)

### Community 79 - "Testing on real devices (no developer accounts)"
Cohesion: 0.29
Nodes (6): Android: GitHub Actions, Android: local build on Windows, Checking the standalone (Release) app without a phone, Daily loop (both platforms), iOS: GitHub Actions + Feather, Testing on real devices (no developer accounts)

### Community 80 - "Foundations — Tokens & Brand Layer"
Cohesion: 0.15
Nodes (13): Brand colors (hook-only: `useBrand()`), Brand display font, Brand layer: where "playful" lives, Color, Elevation, Foundations — Tokens & Brand Layer, Icons, Semantic colors (static-safe) (+5 more)

### Community 82 - "lib/taste.ts"
Cohesion: 0.43
Nodes (5): WEIGHT, TASTE_FULL, tasteOf(), TasteSignal, weight()

### Community 83 - "manage/index.ts"
Cohesion: 0.07
Nodes (20): de, en, de, en, de, en, de, en (+12 more)

### Community 84 - "convex/admin.ts"
Cohesion: 0.03
Nodes (164): approveAllFrom, approvedEdit(), approveRequest, auditLog, cityEvents(), dealOut(), decide(), EVENT_STATUSES (+156 more)

### Community 85 - "timetable"
Cohesion: 0.12
Nodes (16): sn, geocoding, osm, osr_footpath, reverse_geocoding, url, path, rt (+8 more)

### Community 86 - "legal/index.tsx"
Cohesion: 0.12
Nodes (22): generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), Block, contactHref(), CONTACTS (+14 more)

### Community 87 - "homeReminders.ts"
Cohesion: 0.12
Nodes (30): check, create, liveIos(), saved, scheduleNext(), Change, changeCopy(), changeOf() (+22 more)

### Community 88 - "TipAnchorModule.swift"
Cohesion: 0.10
Nodes (9): ActivityKit, ExpoModulesCore, HeimwegLiveModule, AnchorTip, TipAnchorModule, TipSpecRecord, SwiftUI, TipKit (+1 more)

### Community 89 - "round/page.tsx"
Cohesion: 0.15
Nodes (30): MEET_LEAD_DEFAULT, ROUND_TAGS, ROUND_TAGS_MAX, SIGNS, RoundRoute(), Chip(), CancelledLine(), Segmented() (+22 more)

### Community 90 - "heimweg.android.ts"
Cohesion: 0.08
Nodes (46): Visibility rules, Shortcuts and open points, Where it lives (grouping), accentHex, Baked, BAKED_PLACEHOLDER, HeimwegLayout(), HeimwegProps (+38 more)

### Community 91 - "use-heimweg.ts"
Cohesion: 0.19
Nodes (18): get, leaveAt(), remindAt(), toHeimwegState(), MVP: Live Activities (iOS) / Live Updates (Android), Live surface (native), canRemind(), connectionOf() (+10 more)

### Community 92 - "Legal texts"
Cohesion: 0.40
Nodes (5): Decisions (owner, 2026-11-26), Legal texts, Open before launch, Reports, What the texts cover, and why

### Community 93 - "Visits: "Wie war's?""
Cohesion: 0.25
Nodes (8): Data, Hints, Nochmal?, Open, Privacy, The question, Visits: "Wie war's?", What an answer does

### Community 94 - "convex/rounds.ts"
Cohesion: 0.05
Nodes (119): again, cleanup, crewOf(), eventLine(), joinOut, list, matesOf(), namesOf() (+111 more)

### Community 95 - "+middleware.ts"
Cohesion: 0.25
Nodes (11): middleware(), MOVED, sitemap(), unstable_settings, day(), robotsTxt(), sitemapXml(), STATIC_PATHS (+3 more)

### Community 96 - "convex/card.tsx"
Cohesion: 0.18
Nodes (14): day, og, PAGES, photo(), Poster(), ready, render, require (+6 more)

### Community 97 - "board-rows.ts"
Cohesion: 0.20
Nodes (11): EVENT_MS, 4. Client performance (React Native and web), Low, Medium, boardList(), countLine(), pageCount(), pageOf() (+3 more)

### Community 98 - "lib/walks.ts"
Cohesion: 0.19
Nodes (13): MAX_MANY, MAX_WALK_S, Near, NEAR_M, nearby(), oneToManyUrl(), Spot, a (+5 more)

### Community 99 - "round-live.android.ts"
Cohesion: 0.18
Nodes (19): parseRoundData(), parseRoundSaved(), ROUND_STORE_KEY, RoundSaved, validState(), endRoundLive(), handleRoundPush(), hasSlot() (+11 more)

### Community 101 - "ux-drive.mjs"
Cohesion: 0.08
Nodes (21): AI personas (UX), Load (backend), Simulated users: AI personas and load, connect(), launchChrome(), lock, [path = 'hallo', out = 'shot.png', ...rest], profile (+13 more)

### Community 102 - "lib/attest.ts"
Cohesion: 0.24
Nodes (11): verify, AAGUID_DEV, AAGUID_PROD, cbor(), checkPlayVerdict(), NONCE_EXT, PlayVerdict, sha256() (+3 more)

### Community 103 - "run.sh"
Cohesion: 0.83
Nodes (3): serve(), run.sh script, update()

### Community 104 - "Motion & Haptics"
Cohesion: 0.15
Nodes (13): 1. Should it animate?, 2. Tokens, 3. Transitions, 4. Press & gesture feedback, 5. Haptics, 6. Reduced motion & accessibility, 7. Performance rules, Delight moments (+5 more)

### Community 105 - "ics.ts"
Cohesion: 0.24
Nodes (8): RFC-5545, addToCalendar(), CalendarEntry, icsFor(), entry, stamp, text(), utc()

### Community 106 - "screens/manage/admin/finds.tsx"
Cohesion: 0.15
Nodes (33): AdminSourceRoute(), AdminFinds(), AdminSource(), category(), changes(), editPath(), f(), field() (+25 more)

### Community 108 - "convex"
Cohesion: 0.02
Nodes (199): Hit, b64url(), bearer(), liveActivity, post(), consume, b64url(), decodePlay() (+191 more)

### Community 109 - "Launch checklist — mitda"
Cohesion: 0.17
Nodes (12): 0. Order, 1. What to buy, 2. Free accounts and registrations, 3. Legal, 4. Production server, 5. App and repo changes for production, 6. Store listings, 7. Content (+4 more)

### Community 110 - "legs.ts"
Cohesion: 0.24
Nodes (9): LegAnswer, Mode, arrival(), Ok, ok(), Options, smartMode(), none (+1 more)

### Community 111 - "Sharing & Voting"
Cohesion: 0.25
Nodes (8): Deep links (mitda.de), Guest voting, Measuring, Option A — vote link, Option B — image & text, Share sheet: two options, clear hierarchy, Sharing & Voting, Voting (v3, 2026-11-27)

### Community 112 - "mine.tsx"
Cohesion: 0.28
Nodes (13): segment, SettingsScreen(), setHapticsEnabled(), Appearance, applyAppearance(), hapticsOn(), Language, pick() (+5 more)

### Community 113 - "utils/pulse.ts"
Cohesion: 0.23
Nodes (9): expo-constants@~58.0.16, expo-constants, Pulse(), savedCity(), cityName(), CONVEX_HTTP, WEB_ORIGIN, pulse() (+1 more)

### Community 114 - "use-near.ts"
Cohesion: 0.11
Nodes (31): core(), localityOf(), metersToRegion(), nearestRegion(), Point, towns, townOf(), Geo (+23 more)

### Community 116 - ""Überrasch mich" — Evening Builder (+ Kneipentour preset)"
Cohesion: 0.22
Nodes (9): isPub(), Algorithm, Failure behaviour, Implementation (v1, 2026-11-26), Inputs, Kneipentour (not a prominent feature), Output → existing flows, Reuse (+1 more)

### Community 117 - "liveActivityKit"
Cohesion: 0.19
Nodes (10): HeimwegLive, HeimwegLiveNative, expo@~58.1.0, expo-widgets@~58.0.30, expo, expo-widgets, liveActivityKit(), getFactory() (+2 more)

### Community 118 - "model.ts"
Cohesion: 0.31
Nodes (8): About, ABOUT_KINDS, aboutPath(), byDay(), mergeMessages(), one(), parseAbout(), noon

### Community 119 - "pageMeta"
Cohesion: 0.19
Nodes (17): generateMetadata(), EventRoute(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), PlaceRoute() (+9 more)

### Community 120 - "brand-assets.mjs"
Cohesion: 0.20
Nodes (4): canvas(), inner(), require, require

### Community 121 - "RouteError"
Cohesion: 0.12
Nodes (17): ErrorBoundary(), generateMetadata(), ErrorBoundary(), ErrorBoundary(), generateMetadata(), ErrorBoundary(), FeedRoute(), generateMetadata() (+9 more)

### Community 122 - "push.ts"
Cohesion: 0.22
Nodes (13): expo-notifications@~58.1.10, expo-notifications, sign(), FollowSwitch(), useFollow(), devicePushToken(), ensureChannels(), expoToken() (+5 more)

### Community 123 - "extract.ts"
Cohesion: 0.16
Nodes (32): abs(), attr(), backed(), cents(), clean(), dataEvents(), decode(), detailFacts() (+24 more)

### Community 124 - "filters.ts"
Cohesion: 0.07
Nodes (49): EVENING_H, FeedRange, metersApart, generateMetadata(), MapRoute(), Region, FilterSheet(), emit() (+41 more)

### Community 125 - "env"
Cohesion: 0.05
Nodes (36): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+28 more)

### Community 126 - "Icon"
Cohesion: 0.06
Nodes (58): @expo/ui, react-native-worklets, CardAction, ChipProps, DayStrip(), DayStrip(), DayStripProps, IconButton() (+50 more)

### Community 127 - "Social"
Cohesion: 0.15
Nodes (13): Changes to events, Code, Crew, Data, Friend signals, Listen, Look, Offene Runde (+5 more)

### Community 128 - "Search and link previews"
Cohesion: 0.33
Nodes (6): Preview pictures, Search and link previews, Shortcuts and open points, Sitemap and robots, Structured data, What is indexed

### Community 129 - "api-diff.test.mjs"
Cohesion: 0.22
Nodes (9): accepts(), diffApi(), diffArgs(), same(), args(), check(), fn(), num (+1 more)

### Community 130 - "Conversion: from the vote link to the app"
Cohesion: 0.29
Nodes (7): After the answer: the offer, Conversion: from the vote link to the app, Funnel, `/get`: the smart link, Link preview and smart banner, Store links: two env vars, The bridge is the account

### Community 131 - "Error reports (GlitchTip)"
Cohesion: 0.40
Nodes (5): Error reports (GlitchTip), Not covered, Setting it up, Source maps (open), What a report holds, and what never does

### Community 132 - "ManageEvents"
Cohesion: 0.40
Nodes (5): ManageEventsRoute(), EventRow(), ManageEvents(), matches(), ProgramSkeleton()

### Community 133 - "plans/index.tsx"
Cohesion: 0.05
Nodes (96): isTonight(), Motion vocabulary, Motion vocabulary, Voting v4 (2026-11-27), Card(), Pop(), Spotlight(), pageBottom (+88 more)

### Community 134 - "sign-in.tsx"
Cohesion: 0.06
Nodes (71): AgeRoute(), generateMetadata(), HoursThanksRoute(), BrandMark(), marks, categoryIcons, sprung(), Poster() (+63 more)

### Community 135 - "Ranking: what gets to whom"
Cohesion: 0.29
Nodes (7): Admin, Measuring it, Not built yet, Principle, Ranking: what gets to whom, What the user sees (Entdecken), Where it runs

### Community 136 - "lib/links.ts"
Cohesion: 0.12
Nodes (26): OVERPASS, fetchableUrl(), imageType(), cleanLink(), decodeEntities(), ENTITIES, handleOf(), hostOf() (+18 more)

### Community 137 - "Swap"
Cohesion: 0.08
Nodes (51): DetailMissing(), LegalNote(), marks, underline, Swap(), PageTitle(), SaveShareRow(), useGoBack() (+43 more)

### Community 138 - "version-check.mjs"
Cohesion: 0.26
Nodes (9): isExpoServer(), mine, servers, git(), isSemver(), main(), SHIPS, ships() (+1 more)

### Community 139 - "social/index.ts"
Cohesion: 0.17
Nodes (8): de, en, de, en, de, en, de, en

### Community 140 - "status.ts"
Cohesion: 0.53
Nodes (4): groups(), reachOf(), stuckFor(), statusLine()

### Community 141 - "utils/funnel.ts"
Cohesion: 0.48
Nodes (5): PICK_KINDS, PICK_STEPS, PickKind, pickReport(), pickStep()

### Community 142 - "setup-gate.tsx"
Cohesion: 0.17
Nodes (10): app, @convex-dev/auth@^2.1.0, @convex-dev/auth, BlockedRoute(), generateMetadata(), generateMetadata(), SetupRoute(), SetupGate() (+2 more)

### Community 143 - "System Integration"
Cohesion: 0.25
Nodes (8): Build mode, MVP: baseline, MVP: home-screen widgets, Permissions etiquette, Post-MVP (documented, not built), Quick actions (built 2026-11-27), System Integration, Share

### Community 144 - "Android and web: design and UX audit, what is still open (2026-11-29)"
Cohesion: 0.40
Nodes (4): Android and web: design and UX audit, what is still open (2026-11-29), Not checked on a device yet (Android), Not covered by the audit at all, Owner decisions

### Community 145 - "round-core.ts"
Cohesion: 0.22
Nodes (14): LIVE_NAME, liveEndsAt(), liveWindow(), parseRoundPush(), roundLivePayload(), safe(), state, hereLine() (+6 more)

### Community 146 - "way-home.test.ts"
Cohesion: 0.25
Nodes (8): Connection, HomeAnswer, leave(), HomeCheck, homeCheck(), LEAVE_BUFFER_MS, last, NOW

### Community 147 - "Releases and older app builds"
Cohesion: 0.40
Nodes (5): 1. The rule: compatible backend, deployed first, 3. EAS Update: JS fixes without the store, 4. Version numbers (semver), 5. The API check, Releases and older app builds

### Community 148 - "round-live-sync.tsx"
Cohesion: 0.35
Nodes (11): endRoundLive(), handleRoundPush(), onRoundActivityToken(), roundLiveSaved(), roundLiveShown(), roundLiveSupported(), startRoundLive(), queue (+3 more)

### Community 149 - "use-legs.ts"
Cohesion: 0.12
Nodes (19): LatLng, answers, device, UNKNOWN, answers, Ask, carried(), keyOf() (+11 more)

### Community 150 - "convex/stock.ts"
Cohesion: 0.11
Nodes (24): fromCommons(), Meta, Page, pickStock(), plain(), searchUrl(), Stock, termFor() (+16 more)

### Community 151 - "nudge/index.tsx"
Cohesion: 0.23
Nodes (8): generateMetadata(), NudgeRoute(), generateMetadata(), WelcomeRoute(), canNudge(), dismissed(), NUDGE_TRIGGERS, NudgeState

### Community 153 - "content/program.ts"
Cohesion: 0.53
Nodes (4): addDays(), TierProblem, tierProblems(), weekStartOf()

### Community 154 - "updates"
Cohesion: 0.18
Nodes (10): patterns, expo, interval, updates, directory, groups, open-pull-requests-limit, package-ecosystem (+2 more)

### Community 155 - "components/hours.tsx"
Cohesion: 0.13
Nodes (29): Clock, clock, covers(), formatRanges(), Hours, HoursState, hoursState(), isUnset() (+21 more)

### Community 156 - "auth.ts"
Cohesion: 0.08
Nodes (25): allowedRedirectOrigins, appleKeysFetchedAt, appleNative, auth, Bindable, completeSignInWithApple, completeSignInWithGoogle, NativeCtx (+17 more)

### Community 157 - "pull.test.ts"
Cohesion: 0.70
Nodes (3): EAGER_PULLS, EAGER_WINDOW_MS, pull()

### Community 159 - "error-reports.ts"
Cohesion: 0.13
Nodes (12): config, { getSentryExpoConfig }, waiting, @sentry/react-native@~8.28.1, @sentry/react-native, errorOptions, early, hold() (+4 more)

### Community 160 - "lib/journey.ts"
Cohesion: 0.05
Nodes (45): profileDone(), Stage, stageOf(), STAGES, base, full, Venue, Gap (+37 more)

### Community 161 - "scripts"
Cohesion: 0.17
Nodes (12): scripts, android, api:check, api:save, deploy:backend, ios, kill:expo, lint (+4 more)

### Community 162 - "api-check.mjs"
Cohesion: 0.20
Nodes (6): baseline, baselinePath, { breaking, info }, current, entries, root

### Community 163 - "web-server.mjs"
Cohesion: 0.13
Nodes (16): RFC-9110, cacheControl(), COMPRESSIBLE, etagOf(), notModified(), pickEncoding(), brotli, client (+8 more)

### Community 164 - "Numbers: how many use mitda, who is online, what they do"
Cohesion: 0.40
Nodes (5): Limits, known, Numbers: how many use mitda, who is online, what they do, The beat: one row per install, The page, What people make

### Community 165 - "i18n/index.ts"
Cohesion: 0.06
Nodes (92): UseStep, Known and not fixed, Roles, expo-glass-effect, expo-linking, expo-router, react, react-native (+84 more)

### Community 166 - "app/_layout.tsx"
Cohesion: 0.08
Nodes (29): Android: the plan rides through Play, 2. Minimum version: the update screen, expo-quick-actions@^6.0.2, expo-secure-store@~58.0.3, expo-system-ui@~58.0.7, expo-quick-actions, expo-secure-store, expo-system-ui (+21 more)

### Community 168 - "server.d.ts"
Cohesion: 0.25
Nodes (6): ActionCtx, DatabaseReader, DatabaseWriter, Env, MutationCtx, QueryCtx

### Community 169 - "pick-image.ts"
Cohesion: 0.33
Nodes (6): expo-file-system@~58.0.15, expo-image-picker@~58.0.10, expo-file-system, expo-image-picker, pickImage(), storageId()

### Community 172 - "Platforms — iOS, Android, Web"
Cohesion: 0.33
Nodes (6): Liquid Glass rules, Material 3 Expressive rules (Android), Navigation structure, Platform targets, Platforms — iOS, Android, Web, Web rules

### Community 173 - "structured-data.ts"
Cohesion: 0.13
Nodes (18): EveningRoute(), generateMetadata(), generateMetadata(), InviteRoute(), generateMetadata(), ListRoute(), ShareRoute(), generateMetadata() (+10 more)

### Community 175 - "UI consistency: what is still open (2026-11-26)"
Cohesion: 0.33
Nodes (6): Layering, Look or behaviour that changed as a side effect (decide: keep or restore), Needs a look on a real device (iOS 26, an older iOS, Android, web; light and dark), Spec still ahead of the code, Tokens still missing, UI consistency: what is still open (2026-11-26)

### Community 178 - "AGENTS.md"
Cohesion: 0.29
Nodes (6): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules, Link

### Community 183 - "MAIL.md"
Cohesion: 0.40
Nodes (4): Mail, One shape, The logo, The mails

### Community 184 - "program.tsx"
Cohesion: 0.33
Nodes (4): groupProgram(), isLive(), slotEnd(), slots

### Community 185 - "knip.json"
Cohesion: 0.50
Nodes (3): entry, project, $schema

### Community 191 - "android"
Cohesion: 0.50
Nodes (4): exclude, android, expo, autolinking

### Community 192 - "convex/pulse.ts"
Cohesion: 0.19
Nodes (21): bump(), count, ACTION_KEYS, ActionKey, BACK_DAYS, beatCounts(), dayOf(), history() (+13 more)

### Community 195 - "structured-data.ts"
Cohesion: 0.15
Nodes (18): Metadata, FONT_CSS, FONTS, has(), Root(), SITE_LD, address(), clip() (+10 more)

## Knowledge Gaps
- **13 isolated node(s):** `pendingConfirm`, `RFC-5545`, `RFC-5322`, `RFC-3834`, `RFC-9110` (+8 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1534 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **23 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `convex` connect `convex` to `live.tsx`, `finder.ts`, `plans/index.tsx`, `sign-in.tsx`, `convex`, `ThemedText`, `Swap`, `feed/index.tsx`, `dataModel.d.ts`, `setup-gate.tsx`, `convex/visits.ts`, `Section`, `home/index.tsx`, `ThemedText`, `round-live-sync.tsx`, `use-legs.ts`, `time.ts`, `Button`, `users.ts`, `auth.ts`, `package.json`, `finds.ts`, `useRun`, `react`, `convex/series.ts`, `i18n/index.ts`, `app/_layout.tsx`, `screens/manage/admin/replies.tsx`, `server.d.ts`, `redemptions.ts`, `event-map.web.tsx`, `structured-data.ts`, `event-card.tsx`, `convex/transit.ts`, `screens/manage/admin/index.tsx`, `Hype: social proof without numbers`, `convex/manage.ts`, `convex/pulse.ts`, `guest.ts`, `report-sheet.tsx`, `load-test.mjs`, `store`, `claim.tsx`, `t`, `convex/admin.ts`, `homeReminders.ts`, `round/page.tsx`, `use-heimweg.ts`, `convex/rounds.ts`, `convex/card.tsx`, `screens/manage/admin/finds.tsx`, `mine.tsx`, `utils/pulse.ts`, `push.ts`, `filters.ts`?**
  _High betweenness centrality (0.153) - this node is a cross-community bridge._
- **What connects `pendingConfirm`, `RFC-5545`, `RFC-5322` to the rest of the system?**
  _13 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `live.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.12834224598930483 - nodes in this community are weakly interconnected._
- **Why does `t` connect `t` to `live.tsx`, `ManageEvents`, `plans/index.tsx`, `sign-in.tsx`, `feed/index.tsx`, `ThemedText`, `Swap`, `status.ts`, `setup-gate.tsx`, `Section`, `home/index.tsx`, `ThemedText`, `nudge/index.tsx`, `Button`, `components/hours.tsx`, `useRun`, `react`, `i18n/index.ts`, `app/_layout.tsx`, `screens/manage/admin/replies.tsx`, `event-map.web.tsx`, `structured-data.ts`, `event-card.tsx`, `screens/manage/admin/index.tsx`, `useStackScreenOptions`, `guest.ts`, `report-sheet.tsx`, `claim.tsx`, `round-live.ios.ts`, `legal/index.tsx`, `round/page.tsx`, `heimweg.android.ts`, `use-heimweg.ts`, `round-live.android.ts`, `screens/manage/admin/finds.tsx`, `mine.tsx`, `use-near.ts`, `pageMeta`, `RouteError`, `push.ts`, `filters.ts`, `Icon`?**
  _High betweenness centrality (0.125) - this node is a cross-community bridge._
- **Should `finder.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.0707070707070707 - nodes in this community are weakly interconnected._
- **Why does `Components — one of each` connect `useStackScreenOptions` to `event-card.tsx`, `ThemedText`, `SITE.md`, `plans/index.tsx`?**
  _High betweenness centrality (0.024) - this node is a cross-community bridge._
- **Should `expo` be split into smaller, more focused modules?**
  _Cohesion score 0.043478260869565216 - nodes in this community are weakly interconnected._