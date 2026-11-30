# Graph Report - chems  (2026-11-30)

## Corpus Check
- 814 files · ~611,864 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: (none) 5, .podspec 2, .example 1)

## Summary
- 5705 nodes · 24264 edges · 196 communities (170 shown, 26 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 628 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `e24de588`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- t
- appMeta
- expo
- backend
- Product Brief — "Chems" (working title)
- status.ts
- convex/threads.ts
- adminContent.ts
- tsconfig.json
- build5.py
- reminder.ts
- Welcome to your Expo app 👋
- picks-filter.ts
- series.tsx
- convex/visits.ts
- TipAnchorModule.kt
- CLAUDE.md
- deal.tsx
- shell.tsx
- Auth & Accounts
- convex/alerts.ts
- SKILL.md
- Button
- use-legs.ts
- build4.py
- inbound.ts
- share/index.tsx
- convex
- finds.ts
- lib/surprise.ts
- requireAdmin
- map/index.tsx
- Brand — mitda
- feed/index.tsx
- reports.ts
- hero.tsx
- inbox/cards.tsx
- build7.py
- HOUR
- categoryColor
- Logo — mitda
- Transit — "Wie komm ich heim?"
- Architecture (proposal)
- TipAnchorView
- Weather-aware Suggestions
- HeimwegLiveModule.kt
- build6.py
- rank.ts
- manage/place.tsx
- with
- with
- use-city.ts
- event-card.tsx
- Hype: social proof without numbers
- pull.test.ts
- TipAnchorView
- homeReminders.ts
- { signOut, refreshSession, isAuthenticated }
- adminSearch.ts
- app-store.web.ts
- Product Marketing Context — mitda
- convex/series.ts
- The public site: start page, about, venues
- api-check.mjs
- redemptions.ts
- load-test.mjs
- plans.ts
- i18n/index.ts
- use-nudge.ts
- ics.ts
- build2.py
- build3.py
- Context
- access.ts
- de.ts
- cut_saxony.py
- time.ts
- Testing on real devices (no developer accounts)
- Foundations — Tokens & Brand Layer
- HeimwegNotifier.kt
- Sharing & Voting
- manage/index.ts
- ref_node_assert
- timetable
- lib/manage.ts
- mine.tsx
- TipAnchorModule.swift
- place/index.tsx
- heimweg.android.ts
- use-heimweg.ts
- Legal texts
- round-live-sync.tsx
- convex/rounds.ts
- +middleware.ts
- convex/card.tsx
- store
- event.tsx
- site/motion.tsx
- .mcp.json
- ux-drive.mjs
- finder.ts
- run.sh
- board.tsx
- access.ts
- lib/links.ts
- auth.ts
- Launch checklist — mitda
- utils/seo.ts
- round-live.ios.ts
- crew/index.tsx
- +html.tsx
- use-near.ts
- mirror.ts
- liveActivityKit
- guest.ts
- attestNode.ts
- brand-assets.mjs
- legal/index.tsx
- model.ts
- finder.ts
- filters.ts
- env
- theme.ts
- convex_generated_server_queryctx
- convex/links.ts
- api-diff.test.mjs
- setup/index.tsx
- Error reports (GlitchTip)
- SeriesForm
- Venue & Admin Dashboard ("Mein Place")
- Ranking: what gets to whom
- @expo/ui
- site-shot.mjs
- scripts
- version-check.mjs
- social/index.ts
- convex/funnel.ts
- Motion & Haptics
- api.d.ts
- System Integration
- surprise/index.tsx
- round-core.ts
- components/hours.tsx
- haptics-android.ts
- MAIL.md
- app/_layout.tsx
- convex/stock.ts
- Social
- Program
- useStackScreenOptions
- updates
- manage/hours.tsx
- way-home.test.ts
- convex/transit.ts
- convex/requests.ts
- error-reports.ts
- Done
- Releases and older app builds
- error.ts
- web-server.mjs
- Admin area v3: inbox, venues, conversations
- build.py
- UI consistency: what is still open (2026-11-26)
- Platforms — iOS, Android, Web
- server.d.ts
- manage/inbox.ts
- convex/manage.ts
- pick-image.ts
- manage/team.ts
- use-visit-hint.ts
- i18n/links.ts
- i18n/visits.ts
- Age & alcohol
- Technical Documentation — Index
- AGENTS.md
- icon-glyphs.web.ts
- hits.ts
- i18n/report.ts
- tonight.ts
- Presse & Posts — articles and Instagram/TikTok posts
- Visits: "Wie war's?"
- knip.json
- site/get.tsx
- glyphs
- i18n/less.ts
- content/program.ts
- Sticker
- android
- appleToken.test.ts
- @convex-dev/auth

## God Nodes (most connected - your core abstractions)
1. `t` - 726 edges
2. `ThemedText()` - 298 edges
3. `Button()` - 233 edges
4. `convex` - 200 edges
5. `react` - 196 edges
6. `expo-router` - 180 edges
7. `react-native` - 177 edges
8. `Appear()` - 174 edges
9. `Section()` - 173 edges
10. `space` - 151 edges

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
- 2-file cycle: `convex/crew.ts -> convex/visits.ts -> convex/crew.ts`
- 2-file cycle: `src/screens/manage/admin/panes.tsx -> src/screens/manage/admin/search/bar.tsx -> src/screens/manage/admin/panes.tsx`
- 2-file cycle: `src/screens/manage/admin/panes.tsx -> src/screens/manage/admin/search/frame.tsx -> src/screens/manage/admin/panes.tsx`
- 3-file cycle: `src/screens/manage/admin/panes.tsx -> src/screens/manage/admin/search/frame.tsx -> src/screens/manage/admin/search/results.tsx -> src/screens/manage/admin/panes.tsx`

## Communities (196 total, 26 thin omitted)

### Community 0 - "t"
Cohesion: 0.03
Nodes (252): Motion vocabulary, Motion vocabulary, expo-router, AdminContentRoute(), AdminDropRoute(), AdminLinksRoute(), AdminLogRoute(), AdminNumbersRoute() (+244 more)

### Community 1 - "appMeta"
Cohesion: 0.04
Nodes (51): AgeRoute(), generateMetadata(), BlockedRoute(), generateMetadata(), generateMetadata(), ErrorBoundary(), generateMetadata(), generateMetadata() (+43 more)

### Community 3 - "expo"
Cohesion: 0.04
Nodes (45): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, blockedPermissions, intentFilters, package (+37 more)

### Community 4 - "backend"
Cohesion: 0.08
Nodes (23): condition, environment, healthcheck, image, ports, stop_grace_period, stop_signal, volumes (+15 more)

### Community 5 - "Product Brief — "Chems" (working title)"
Cohesion: 0.09
Nodes (23): 10. Weak spots & risks, 11. Metrics & gates (no monetisation before gates), 12. Monetisation (after gates), 13. Growth, 14. Open decisions (owner), 15. Research notes (2026-11-25), 1. One-liner, 2. Competitive landscape (+15 more)

### Community 6 - "status.ts"
Cohesion: 0.70
Nodes (3): groups(), reachOf(), stuckFor()

### Community 7 - "convex/threads.ts"
Cohesion: 0.14
Nodes (27): components, gateManager(), About, about, adminGet, adminList, adminRead, byOrganizer() (+19 more)

### Community 8 - "adminContent.ts"
Cohesion: 0.05
Nodes (85): auditLog, dealOut(), eventOut(), nameOf(), organizerText(), pendingChanges(), pendingQueue(), placeChangeOut() (+77 more)

### Community 9 - "tsconfig.json"
Cohesion: 0.20
Nodes (9): expo/tsconfig.base, compilerOptions, allowImportingTsExtensions, paths, strict, extends, include, @/assets/* (+1 more)

### Community 10 - "build5.py"
Cohesion: 0.12
Nodes (22): add(), ang(), cap(), finger(), hand(), left_n(), lerp(), mark() (+14 more)

### Community 11 - "reminder.ts"
Cohesion: 0.15
Nodes (24): Change, changeCopy(), changeOf(), connection, Copy, decide(), dueAtStart(), goneCopy() (+16 more)

### Community 12 - "Welcome to your Expo app 👋"
Cohesion: 0.29
Nodes (6): Get a fresh project, Get started, Join the community, Learn more, Other setup steps, Welcome to your Expo app 👋

### Community 13 - "picks-filter.ts"
Cohesion: 0.18
Nodes (10): Categorised, Pick, PICKS, SHELF, shelfOf(), shown(), stickersOf(), week (+2 more)

### Community 14 - "series.tsx"
Cohesion: 0.12
Nodes (24): ManageSeriesRoute(), ManageSeriesNewRoute(), ChoiceChips(), FREQS, hours, ManageSeries(), nthKey(), NTHS (+16 more)

### Community 15 - "convex/visits.ts"
Cohesion: 0.08
Nodes (55): cleanup, noteMates(), addDays(), endOf(), nightOf(), askable(), asks(), AWAY_M (+47 more)

### Community 16 - "TipAnchorModule.kt"
Cohesion: 0.07
Nodes (3): RichTooltip(), TipAnchorModule, TipSpecRecord

### Community 17 - "CLAUDE.md"
Cohesion: 0.29
Nodes (6): Backend changes, Design, graphify, Ownership, Product, Versioning

### Community 18 - "deal.tsx"
Cohesion: 0.10
Nodes (27): ManageDealRoute(), ManageDealNewRoute(), BEER_WINE, guessAgeMin(), SPIRITS, Alcohol, ALCOHOL, bySize() (+19 more)

### Community 19 - "shell.tsx"
Cohesion: 0.10
Nodes (70): Screens, Pages, generateMetadata(), Result, WaitlistRoute(), RootError(), BlobCrew(), sizeOf() (+62 more)

### Community 21 - "Auth & Accounts"
Cohesion: 0.17
Nodes (12): Account deletion, Auth & Accounts, Backend requirement, Bans, Buttons per platform, Deployment env vars (`npx convex env set …`), Email limits, Flows (+4 more)

### Community 22 - "convex/alerts.ts"
Cohesion: 0.11
Nodes (32): activations(), check, cleanup, perPlace(), placeName(), Activation, Alert, atLimit() (+24 more)

### Community 24 - "Button"
Cohesion: 0.05
Nodes (113): Building blocks, Voting v4 (2026-11-27), expo-glass-effect, expo-image, react-native-reanimated, react-native-safe-area-context, AddToCalendar(), Entry (+105 more)

### Community 25 - "use-legs.ts"
Cohesion: 0.13
Nodes (19): LegAnswer, answers, Ask, carried(), keyOf(), LegAsk, LegOptions, minute() (+11 more)

### Community 26 - "build4.py"
Cohesion: 0.12
Nodes (28): bounds(), curve(), D(), from_d(), grow(), line(), roundoff(), shrink() (+20 more)

### Community 27 - "inbound.ts"
Cohesion: 0.12
Nodes (30): accept, Attachment, attachments, fail, fetch, file, get, keep (+22 more)

### Community 28 - "share/index.tsx"
Cohesion: 0.03
Nodes (86): { defineConfig }, expoConfig, dependencies, convex@^1.51.0, expo-apple-authentication@~58.0.3, expo-calendar@~58.0.8, expo-clipboard@~58.0.4, expo-constants@~58.0.16 (+78 more)

### Community 29 - "convex"
Cohesion: 0.05
Nodes (108): assignTowns(), CHEMNITZ_TOWNS, list, reassignTowns, seedChemnitzTowns, townName(), townNames, townsOf() (+100 more)

### Community 30 - "finds.ts"
Cohesion: 0.04
Nodes (83): allPlaces(), ingest, ingestSpots, ask(), askDetail(), autoLog, clearRejected, complete() (+75 more)

### Community 31 - "lib/surprise.ts"
Cohesion: 0.06
Nodes (41): build(), buildEvening(), Candidate, Evening, isPub(), Leg, legBetween(), meters() (+33 more)

### Community 32 - "requireAdmin"
Cohesion: 0.08
Nodes (66): approveAllFrom, approveRequest, decide(), EVENT_STATUSES, Get, hide, hideItem(), HideKind (+58 more)

### Community 33 - "map/index.tsx"
Cohesion: 0.22
Nodes (20): EventMap(), MapControl(), LocateButton(), NearHint(), Floating(), useNear(), DayBar(), filterLabels() (+12 more)

### Community 34 - "Brand — mitda"
Cohesion: 0.18
Nodes (11): Brand — mitda, Category colours (owner, 2026-11-27), Colour, Full-screen brand moments (2026-11-26), Mail (2026-11-28), Name & line, Open, Personality (+3 more)

### Community 35 - "feed/index.tsx"
Cohesion: 0.09
Nodes (64): isTonight(), SectionHeader(), Spotlight(), PlacesHeader(), pageContent, PosterCard(), DetailState(), Illustration() (+56 more)

### Community 36 - "reports.ts"
Cohesion: 0.14
Nodes (23): checkReport(), EMAIL_MAX, NO_HOURS, NOT_HELD, NOTE_MAX, ONLY, Reason, REASONS (+15 more)

### Community 37 - "hero.tsx"
Cohesion: 0.12
Nodes (20): brandBody, siteCity, siteHero, aspect, fit, Hero(), hm(), Lines() (+12 more)

### Community 38 - "inbox/cards.tsx"
Cohesion: 0.06
Nodes (88): AdminInboxRoute(), AdminSourceRoute(), DiscardSheet(), ReasonSheet(), useRowAction(), AdminFinds(), AdminSource(), category() (+80 more)

### Community 39 - "build7.py"
Cohesion: 0.15
Nodes (12): rot(), board(), fills(), glyph(), hand(), icon(), in_tile(), in_word() (+4 more)

### Community 40 - "HOUR"
Cohesion: 0.08
Nodes (35): crewsOf(), recompute, tonight(), Entry, FLOOR, HALF_LIFE, HYPE, Hype (+27 more)

### Community 41 - "categoryColor"
Cohesion: 0.11
Nodes (46): maplibre-gl, EventMap(), AREA_ALPHA, EventMapProps, EventMap(), none, noop(), useFinePointer() (+38 more)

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

### Community 49 - "rank.ts"
Cohesion: 0.08
Nodes (38): offer, again(), AHEAD, Candidate, Liked, LikedPlace, MAX, night() (+30 more)

### Community 50 - "manage/place.tsx"
Cohesion: 0.13
Nodes (22): AWARENESS, AwarenessKey, ManagePlaceRoute(), FormScreen(), AwarenessSection(), label(), OPTIONS, gapHint() (+14 more)

### Community 51 - "with"
Cohesion: 0.06
Nodes (34): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+26 more)

### Community 52 - "with"
Cohesion: 0.08
Nodes (25): env, runs-on, steps, timeout-minutes, EXPO_PUBLIC_CONVEX_HTTP_URL, EXPO_PUBLIC_CONVEX_SITE_URL, EXPO_PUBLIC_CONVEX_URL, EXPO_PUBLIC_WEB_URL (+17 more)

### Community 53 - "use-city.ts"
Cohesion: 0.36
Nodes (8): core(), localityOf(), metersApart, metersToRegion(), nearestRegion(), Point, towns, townOf()

### Community 54 - "event-card.tsx"
Cohesion: 0.06
Nodes (91): dealFor(), fitsAge(), Client UI and hooks, Geo, High, Code, native, TipAnchor() (+83 more)

### Community 55 - "Hype: social proof without numbers"
Cohesion: 0.12
Nodes (17): Admin, Deals, Deliberately not built, Heute was los, How "hyped" is decided, Hype: social proof without numbers, Live signals, Not built (+9 more)

### Community 56 - "pull.test.ts"
Cohesion: 0.70
Nodes (3): EAGER_PULLS, EAGER_WINDOW_MS, pull()

### Community 58 - "homeReminders.ts"
Cohesion: 0.11
Nodes (27): attachLiveActivity, check, create, drop, expire, forgetActivity, get, latLng (+19 more)

### Community 60 - "adminSearch.ts"
Cohesion: 0.18
Nodes (11): cityEvents(), requestOut(), find, Hit, Listed, plain(), sameName(), fold() (+3 more)

### Community 62 - "Product Marketing Context — mitda"
Cohesion: 0.12
Nodes (17): Age & alcohol in marketing, Brand Voice, Changelog, Competitive Landscape, Customer Language, Differentiation, Goals, Learnings (+9 more)

### Community 63 - "convex/series.ts"
Cohesion: 0.08
Nodes (48): audience(), eventChanged(), flush, isPublic(), stateOf(), changeOf(), DEBOUNCE_MS, Known (+40 more)

### Community 64 - "The public site: start page, about, venues"
Cohesion: 0.13
Nodes (17): Before launch, Counting, Layout and tokens, Motion, Poster by the clock, Proof without numbers we don't have, Rules for the copy, The public site: start page, about, venues (+9 more)

### Community 65 - "api-check.mjs"
Cohesion: 0.18
Nodes (6): baseline, baselinePath, { breaking, info }, current, entries, root

### Community 66 - "redemptions.ts"
Cohesion: 0.08
Nodes (61): dealAgeMin(), deviceStatus(), activated(), checkId(), CLAIM_MS, dealCap(), DealRules, Fix (+53 more)

### Community 67 - "load-test.mjs"
Cohesion: 0.12
Nodes (23): all, argv, CITY, errors, fail(), flag(), guest(), ipOf() (+15 more)

### Community 68 - "plans.ts"
Cohesion: 0.11
Nodes (50): byToken(), cleanup, coordsOf(), create, get, Item, itemOf(), mine (+42 more)

### Community 69 - "i18n/index.ts"
Cohesion: 0.05
Nodes (73): api, convex, expo-linking, react, AppAuthReturn(), MagicLinkRoute(), LinkCard(), openLink() (+65 more)

### Community 70 - "use-nudge.ts"
Cohesion: 0.18
Nodes (12): generateMetadata(), NudgeRoute(), generateMetadata(), WelcomeRoute(), Nudge(), nudgeState(), saveNudgeState(), canNudge() (+4 more)

### Community 71 - "ics.ts"
Cohesion: 0.29
Nodes (8): RFC-5545, addToCalendar(), CalendarEntry, icsFor(), entry, stamp, text(), utc()

### Community 72 - "build2.py"
Cohesion: 0.29
Nodes (7): face(), lockup(), m_path(), save(), stickers(), svg(), wordmark_units()

### Community 73 - "build3.py"
Cohesion: 0.29
Nodes (5): card(), save(), svg(), symbol(), word()

### Community 75 - "access.ts"
Cohesion: 0.14
Nodes (24): membershipOf(), requireRole(), roleCovers(), INVITE_TTL, isLastOwner(), acceptInvite, createInvite, invite (+16 more)

### Community 76 - "de.ts"
Cohesion: 0.10
Nodes (25): de, en, de, en, de, en, de, en (+17 more)

### Community 77 - "cut_saxony.py"
Cohesion: 0.26
Nodes (8): cut(), stop_times(), fields(), inside(), rows(), write(), CutSaxony, table()

### Community 78 - "time.ts"
Cohesion: 0.07
Nodes (48): coverageOf(), Change, whenLabel(), checkDrop(), DROP_TTL_MS, DropInput, DropItem, MAX_ITEMS (+40 more)

### Community 79 - "Testing on real devices (no developer accounts)"
Cohesion: 0.29
Nodes (6): Android: GitHub Actions, Android: local build on Windows, Checking the standalone (Release) app without a phone, Daily loop (both platforms), iOS: GitHub Actions + Feather, Testing on real devices (no developer accounts)

### Community 80 - "Foundations — Tokens & Brand Layer"
Cohesion: 0.18
Nodes (11): Brand display font, Brand layer: where "playful" lives, Elevation, Foundations — Tokens & Brand Layer, Icons, Imagery, Roles, Shape (+3 more)

### Community 82 - "Sharing & Voting"
Cohesion: 0.25
Nodes (8): Deep links (mitda.de), Guest voting, Measuring, Option A — vote link, Option B — image & text, Share sheet: two options, clear hierarchy, Sharing & Voting, Voting (v3, 2026-11-27)

### Community 83 - "manage/index.ts"
Cohesion: 0.07
Nodes (20): de, en, de, en, de, en, de, en (+12 more)

### Community 84 - "ref_node_assert"
Cohesion: 0.10
Nodes (8): appReturnUrl(), known, T, D, week, manager, owner, setup()

### Community 85 - "timetable"
Cohesion: 0.12
Nodes (16): sn, geocoding, osm, osr_footpath, reverse_geocoding, url, path, rt (+8 more)

### Community 86 - "lib/manage.ts"
Cohesion: 0.14
Nodes (27): imageLink(), placeText(), updatePlace, createPlace, townIdFor(), cents(), checkCoords(), checkDeal() (+19 more)

### Community 87 - "mine.tsx"
Cohesion: 0.26
Nodes (12): SettingsScreen(), setHapticsEnabled(), Appearance, applyAppearance(), hapticsOn(), Language, pick(), saveAppearance() (+4 more)

### Community 88 - "TipAnchorModule.swift"
Cohesion: 0.10
Nodes (9): ActivityKit, ExpoModulesCore, HeimwegLiveModule, AnchorTip, TipAnchorModule, TipSpecRecord, SwiftUI, TipKit (+1 more)

### Community 89 - "place/index.tsx"
Cohesion: 0.09
Nodes (62): AwarenessList(), ActionBar(), CancelledLine(), DecisionLine(), DetailEyebrow(), DetailFooter(), DetailMissing(), DetailPage() (+54 more)

### Community 90 - "heimweg.android.ts"
Cohesion: 0.08
Nodes (46): 6. Dead code and dependencies, Visibility rules, Shortcuts and open points, Where it lives (grouping), Baked, BAKED_PLACEHOLDER, HeimwegLayout(), HeimwegProps (+38 more)

### Community 91 - "use-heimweg.ts"
Cohesion: 0.30
Nodes (13): canRemind(), connectionOf(), load(), Ref, saveRef(), useHeimweg(), activeHeimweg(), endHeimweg() (+5 more)

### Community 92 - "Legal texts"
Cohesion: 0.40
Nodes (5): Decisions (owner, 2026-11-26), Legal texts, Open before launch, Reports, What the texts cover, and why

### Community 93 - "round-live-sync.tsx"
Cohesion: 0.28
Nodes (14): endRoundLive(), handleRoundPush(), onRoundActivityToken(), roundLiveSaved(), roundLiveShown(), roundLiveSupported(), startRoundLive(), queue (+6 more)

### Community 94 - "convex/rounds.ts"
Cohesion: 0.05
Nodes (116): again, crewOf(), eventLine(), joinOut, list, matesOf(), namesOf(), notifyPlan (+108 more)

### Community 95 - "+middleware.ts"
Cohesion: 0.23
Nodes (12): expo-server, middleware(), MOVED, sitemap(), unstable_settings, day(), robotsTxt(), sitemapXml() (+4 more)

### Community 96 - "convex/card.tsx"
Cohesion: 0.18
Nodes (14): day, og, PAGES, photo(), Poster(), ready, render, require (+6 more)

### Community 97 - "store"
Cohesion: 0.18
Nodes (14): Devices, @expo/app-integrity@^58.0.2, expo-application@~58.1.2, @expo/app-integrity, expo-application, DeviceSync(), SetupGate(), SIGN_IN (+6 more)

### Community 98 - "event.tsx"
Cohesion: 0.16
Nodes (24): ManageEventRoute(), ManageEventNewRoute(), DateTimeField(), showLocal(), switchLabel(), SwitchRow(), useLeaveGuard(), EventData (+16 more)

### Community 99 - "site/motion.tsx"
Cohesion: 0.11
Nodes (19): brandSurface, siteMotion, sitePhase, sitePhone, sitePoster, depths, phaseArgs, setPhase() (+11 more)

### Community 101 - "ux-drive.mjs"
Cohesion: 0.13
Nodes (13): AI personas (UX), Load (backend), Simulated users: AI personas and load, arg, dir, evaluate(), look(), [session, cmd, ...rest] (+5 more)

### Community 102 - "finder.ts"
Cohesion: 0.11
Nodes (22): BROWSER, detail, DETAIL_SCHEMA, Element, failed, gemini(), htmlOf(), OSM_CATEGORY (+14 more)

### Community 103 - "run.sh"
Cohesion: 0.83
Nodes (3): serve(), run.sh script, update()

### Community 104 - "board.tsx"
Cohesion: 0.20
Nodes (16): siteBoard, siteType, Board(), flaps(), head, line, quiet, Row() (+8 more)

### Community 105 - "access.ts"
Cohesion: 0.13
Nodes (25): organizers, claimable(), countApproval(), demote(), HOUSE_NAME, isClaimable(), isTrusted(), Leveled (+17 more)

### Community 106 - "lib/links.ts"
Cohesion: 0.20
Nodes (17): cleanLink(), decodeEntities(), ENTITIES, handleOf(), hostOf(), MAX_LINKS, MAX_PAGE_BYTES, MAX_TITLE (+9 more)

### Community 108 - "auth.ts"
Cohesion: 0.10
Nodes (20): allowedRedirectOrigins, appleKeysFetchedAt, appleNative, auth, Bindable, completeSignInWithApple, completeSignInWithGoogle, NativeCtx (+12 more)

### Community 109 - "Launch checklist — mitda"
Cohesion: 0.17
Nodes (12): 0. Order, 1. What to buy, 2. Free accounts and registrations, 3. Legal, 4. Production server, 5. App and repo changes for production, 6. Store listings, 7. Content (+4 more)

### Community 110 - "utils/seo.ts"
Cohesion: 0.06
Nodes (56): Metadata, Preview pictures, Search and link previews, Shortcuts and open points, Sitemap and robots, Structured data, What is indexed, EveningRoute() (+48 more)

### Community 111 - "round-live.ios.ts"
Cohesion: 0.11
Nodes (31): accentHex, ROUND_BAKED_PLACEHOLDER, RoundBaked, RoundLayout(), RoundProps, parseRoundData(), ROUND_STORE_KEY, RoundLabels (+23 more)

### Community 112 - "crew/index.tsx"
Cohesion: 0.06
Nodes (67): Component map, expo-notifications, FollowRoute(), generateMetadata(), AvatarStack(), pictureFor(), pictures, CrewSignal() (+59 more)

### Community 113 - "+html.tsx"
Cohesion: 0.20
Nodes (9): @expo-google-fonts/dm-sans@^0.4.2, @expo-google-fonts/unbounded@^0.4.1, @expo-google-fonts/dm-sans, @expo-google-fonts/unbounded, FONT_CSS, FONTS, has(), Root() (+1 more)

### Community 114 - "use-near.ts"
Cohesion: 0.14
Nodes (23): Big sites, useHomeStop(), enable(), initial, read(), refresh(), State, state (+15 more)

### Community 116 - "mirror.ts"
Cohesion: 0.16
Nodes (17): page(), fetchChecked(), fetchableUrl(), imageType(), backfill, copy(), Item, mirror() (+9 more)

### Community 117 - "liveActivityKit"
Cohesion: 0.19
Nodes (10): HeimwegLive, HeimwegLiveNative, expo@~58.1.0, expo, liveActivityKit(), firstToken(), done(), getFactory() (+2 more)

### Community 118 - "guest.ts"
Cohesion: 0.08
Nodes (28): LatLng, expo-secure-store@~58.0.3, expo-sqlite@~58.0.18, expo-secure-store, expo-sqlite, device, answers, device (+20 more)

### Community 119 - "attestNode.ts"
Cohesion: 0.20
Nodes (15): b64url(), decodePlay(), googleToken(), verify, action, AAGUID_DEV, AAGUID_PROD, cbor() (+7 more)

### Community 120 - "brand-assets.mjs"
Cohesion: 0.20
Nodes (4): canvas(), inner(), require, require

### Community 121 - "legal/index.tsx"
Cohesion: 0.15
Nodes (17): generateMetadata(), Block, contactHref(), CONTACTS, CREDITS, CreditsScreen(), IMPRINT, ImprintScreen() (+9 more)

### Community 122 - "model.ts"
Cohesion: 0.19
Nodes (12): JoinMessagesRoute(), ManageMessagesRoute(), ManageMessages(), About, ABOUT_KINDS, aboutPath(), byDay(), mergeMessages() (+4 more)

### Community 123 - "finder.ts"
Cohesion: 0.14
Nodes (31): abs(), attr(), backed(), cents(), clean(), decode(), detailFacts(), EN_MONTHS (+23 more)

### Community 124 - "filters.ts"
Cohesion: 0.06
Nodes (46): EVENING_H, FeedRange, generateMetadata(), Region, setCity(), FilterSheet(), Group(), dayOf() (+38 more)

### Community 125 - "env"
Cohesion: 0.05
Nodes (36): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+28 more)

### Community 126 - "theme.ts"
Cohesion: 0.03
Nodes (181): expo-web-browser, react-native, react-native-gesture-handler, react-native-worklets, Badge(), cardSurface, CardFrame(), DealLine() (+173 more)

### Community 127 - "convex_generated_server_queryctx"
Cohesion: 0.19
Nodes (13): MAX_MANY, MAX_WALK_S, Near, NEAR_M, nearby(), oneToManyUrl(), Spot, a (+5 more)

### Community 128 - "convex/links.ts"
Cohesion: 0.22
Nodes (17): About, aboutOf(), adminList, cardOf(), deleteLink(), deleteLinksOf(), editable(), editorOf() (+9 more)

### Community 129 - "api-diff.test.mjs"
Cohesion: 0.22
Nodes (9): accepts(), diffApi(), diffArgs(), same(), args(), check(), fn(), num (+1 more)

### Community 130 - "setup/index.tsx"
Cohesion: 0.07
Nodes (52): HoursThanksRoute(), BrandMark(), marks, Poster(), SheetModal(), Sheet(), useGoBack(), useKeyboardHeight() (+44 more)

### Community 131 - "Error reports (GlitchTip)"
Cohesion: 0.33
Nodes (5): Error reports (GlitchTip), Not covered, Setting it up, Source maps (open), What a report holds, and what never does

### Community 132 - "SeriesForm"
Cohesion: 0.23
Nodes (15): localIso(), SeriesForm(), endOfDay(), fromHHMM(), fromYmd(), isoWeekday(), nextSlotStart(), nextWeekSameTime() (+7 more)

### Community 133 - "Venue & Admin Dashboard ("Mein Place")"
Cohesion: 0.08
Nodes (25): A request that waits (2026-11-29), Admin screens, Assumptions to validate, Awareness signals, Data, Deal form, House organizer, Join (+17 more)

### Community 134 - "Ranking: what gets to whom"
Cohesion: 0.29
Nodes (7): Admin, Measuring it, Not built yet, Principle, Ranking: what gets to whom, What the user sees (Entdecken), Where it runs

### Community 135 - "@expo/ui"
Cohesion: 0.12
Nodes (10): Brand colors (hook-only: `useBrand()`), Color, Semantic colors (static-safe), @expo/ui@~58.0.30, @expo/ui, ChipProps, MenuPill(), MenuPillProps (+2 more)

### Community 136 - "site-shot.mjs"
Cohesion: 0.17
Nodes (8): connect(), launchChrome(), lock, [path = 'hallo', out = 'shot.png', ...rest], profile, [w, h, y, wait, scale], dir, PATHS

### Community 137 - "scripts"
Cohesion: 0.18
Nodes (11): scripts, android, api:check, api:save, deploy:backend, ios, kill:expo, lint (+3 more)

### Community 138 - "version-check.mjs"
Cohesion: 0.26
Nodes (9): isExpoServer(), mine, servers, git(), isSemver(), main(), SHIPS, ships() (+1 more)

### Community 139 - "social/index.ts"
Cohesion: 0.17
Nodes (8): de, en, de, en, de, en, de, en

### Community 140 - "convex/funnel.ts"
Cohesion: 0.24
Nodes (11): count, dayOf(), last30Days(), picks, report, internalQuery, PICK_KINDS, PICK_STEPS (+3 more)

### Community 141 - "Motion & Haptics"
Cohesion: 0.15
Nodes (13): 1. Should it animate?, 2. Tokens, 3. Transitions, 4. Press & gesture feedback, 5. Haptics, 6. Reduced motion & accessibility, 7. Performance rules, Delight moments (+5 more)

### Community 142 - "api.d.ts"
Cohesion: 0.04
Nodes (93): b64url(), bearer(), liveActivity, post(), check, crons, nextSlot, deliver (+85 more)

### Community 143 - "System Integration"
Cohesion: 0.25
Nodes (8): Build mode, MVP: baseline, MVP: home-screen widgets, Permissions etiquette, Post-MVP (documented, not built), Quick actions (built 2026-11-27), System Integration, Share

### Community 144 - "surprise/index.tsx"
Cohesion: 0.10
Nodes (36): SaveShareRow(), WebHomeMark(), duration, pop, shadow, shuffle, Evening, EveningPage() (+28 more)

### Community 145 - "round-core.ts"
Cohesion: 0.14
Nodes (22): LIVE_NAME, liveEndsAt(), liveWindow(), parseRoundPush(), roundLivePayload(), RoundLiveState, safe(), state (+14 more)

### Community 146 - "components/hours.tsx"
Cohesion: 0.13
Nodes (26): Clock, clock, formatRanges(), HoursState, hoursState(), isUnset(), minuteOf(), openFor() (+18 more)

### Community 147 - "haptics-android.ts"
Cohesion: 0.47
Nodes (4): AndroidHaptic, androidHaptic(), table, droid()

### Community 148 - "MAIL.md"
Cohesion: 0.40
Nodes (4): Mail, One shape, The logo, The mails

### Community 149 - "app/_layout.tsx"
Cohesion: 0.09
Nodes (27): expo-quick-actions@^6.0.2, expo-status-bar@~58.0.5, expo-system-ui@~58.0.7, expo-quick-actions, expo-status-bar, expo-system-ui, ErrorBoundary(), RootLayout() (+19 more)

### Community 150 - "convex/stock.ts"
Cohesion: 0.05
Nodes (49): DataModel, Doc, Id, TableNames, homeAnswerV, fromCommons(), Meta, Page (+41 more)

### Community 151 - "Social"
Cohesion: 0.15
Nodes (13): Changes to events, Code, Crew, Data, Friend signals, Listen, Look, Offene Runde (+5 more)

### Community 152 - "Program"
Cohesion: 0.29
Nodes (6): groupProgram(), isLive(), ProgramDay, Slot, slotEnd(), slots

### Community 153 - "useStackScreenOptions"
Cohesion: 0.09
Nodes (23): 4. Client performance (React Native and web), Low, Medium, Components — one of each, Feedback: one rule per outcome, Native adoptions (iOS), Sheet, Design System — Index & Rules (+15 more)

### Community 154 - "updates"
Cohesion: 0.18
Nodes (10): patterns, expo, interval, updates, directory, groups, open-pull-requests-limit, package-ecosystem (+2 more)

### Community 155 - "manage/hours.tsx"
Cohesion: 0.18
Nodes (24): Hours, Range, DAYS, Draft, byDate(), copyDay(), dateLabel(), datesBetween() (+16 more)

### Community 156 - "way-home.test.ts"
Cohesion: 0.23
Nodes (9): Connection, HomeAnswer, SwipeAway(), leave(), HomeCheck, homeCheck(), LEAVE_BUFFER_MS, last (+1 more)

### Community 157 - "convex/transit.ts"
Cohesion: 0.08
Nodes (46): MIN, BOX, connection(), direct(), geocodeUrl(), GeoHit, inArea(), Itinerary (+38 more)

### Community 158 - "convex/requests.ts"
Cohesion: 0.05
Nodes (62): challenge, consume, enabled(), record, removeUserCrew(), blocked, ipHit, register (+54 more)

### Community 159 - "error-reports.ts"
Cohesion: 0.13
Nodes (12): config, { getSentryExpoConfig }, waiting, @sentry/react-native@~8.28.1, @sentry/react-native, errorOptions, early, hold() (+4 more)

### Community 160 - "Done"
Cohesion: 0.23
Nodes (10): MoneyField(), Done(), savedText(), Feedback, Routes (`src/app/manage/**` = thin files, screens live here), Screen pattern, Strings and errors, Venue dashboard screens ("Mein Place") (+2 more)

### Community 161 - "Releases and older app builds"
Cohesion: 0.20
Nodes (8): 1. The rule: compatible backend, deployed first, 2. Minimum version: the update screen, 3. EAS Update: JS fixes without the store, 4. Version numbers (semver), 5. The API check, Releases and older app builds, Catch, UpdateGate()

### Community 163 - "web-server.mjs"
Cohesion: 0.13
Nodes (16): RFC-9110, cacheControl(), COMPRESSIBLE, etagOf(), notModified(), pickEncoding(), brotli, client (+8 more)

### Community 164 - "Admin area v3: inbox, venues, conversations"
Cohesion: 0.20
Nodes (10): Admin area v3: inbox, venues, conversations, As built (2026-11-29), Conversations, Data, Digest, Inbox, Known limits, Setup after deploy (+2 more)

### Community 165 - "build.py"
Cohesion: 0.25
Nodes (5): save(), svg(), word(), wordmark(), ymax()

### Community 166 - "UI consistency: what is still open (2026-11-26)"
Cohesion: 0.29
Nodes (7): Layering, Look or behaviour that changed as a side effect (decide: keep or restore), Needs a look on a real device (iOS 26, an older iOS, Android, web; light and dark), Shared layer: gaps found during migration, Spec still ahead of the code, Tokens still missing, UI consistency: what is still open (2026-11-26)

### Community 167 - "Platforms — iOS, Android, Web"
Cohesion: 0.33
Nodes (6): Liquid Glass rules, Material 3 Expressive rules (Android), Navigation structure, Platform targets, Platforms — iOS, Android, Web, Web rules

### Community 168 - "server.d.ts"
Cohesion: 0.25
Nodes (6): ActionCtx, DatabaseReader, DatabaseWriter, Env, MutationCtx, QueryCtx

### Community 170 - "convex/manage.ts"
Cohesion: 0.11
Nodes (51): approvedEdit(), announce(), limitCreates(), marksUnseen(), needsReview(), formState(), cleanImageUrl(), changedFields() (+43 more)

### Community 171 - "pick-image.ts"
Cohesion: 0.25
Nodes (8): IMAGE_TYPES, MAX_IMAGE_BYTES, expo-file-system@~58.0.15, expo-image-picker@~58.0.10, expo-file-system, expo-image-picker, pickImage(), storageId()

### Community 173 - "use-visit-hint.ts"
Cohesion: 0.42
Nodes (7): wasNear(), TonightHint(), noted, quarter(), useNearHint(), useTonightHint(), useVisitHint()

### Community 176 - "Age & alcohol"
Cohesion: 0.50
Nodes (4): Age & alcohol, Data, Open, Rules

### Community 178 - "AGENTS.md"
Cohesion: 0.29
Nodes (6): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules, Link

### Community 180 - "hits.ts"
Cohesion: 0.31
Nodes (6): groupHits(), Hit, hitBadge(), Kind, KIND_ICON, KINDS

### Community 183 - "Presse & Posts — articles and Instagram/TikTok posts"
Cohesion: 0.33
Nodes (6): How the preview is read (no key), Not built, Presse & Posts — articles and Instagram/TikTok posts, Risks, What people see, Who adds links

### Community 184 - "Visits: "Wie war's?""
Cohesion: 0.29
Nodes (7): Hints, Nochmal?, Open, Privacy, The question, Visits: "Wie war's?", What an answer does

### Community 185 - "knip.json"
Cohesion: 0.50
Nodes (3): entry, project, $schema

### Community 186 - "site/get.tsx"
Cohesion: 0.06
Nodes (52): pickStep(), After the answer: the offer, Android: the plan rides through Play, App banner: the rest of the web app, Conversion: from the vote link to the app, Funnel, `/get`: the smart link, Link preview and smart banner (+44 more)

### Community 189 - "content/program.ts"
Cohesion: 0.53
Nodes (4): addDays(), TierProblem, tierProblems(), weekStartOf()

### Community 190 - "Sticker"
Cohesion: 0.33
Nodes (6): labelOf(), markOf(), Sticker(), StickerRoom(), Stickers(), Throw()

### Community 191 - "android"
Cohesion: 0.50
Nodes (4): exclude, android, expo, autolinking

### Community 192 - "appleToken.test.ts"
Cohesion: 0.40
Nodes (5): alg, b64url(), good, now, setup()

### Community 193 - "@convex-dev/auth"
Cohesion: 0.40
Nodes (3): app, @convex-dev/auth@^2.1.0, @convex-dev/auth

## Knowledge Gaps
- **13 isolated node(s):** `RFC-1918`, `RFC-5322`, `RFC-3834`, `ActivityKit`, `SwiftUI` (+8 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1484 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **26 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `convex` connect `i18n/index.ts` to `convex/links.ts`, `t`, `setup/index.tsx`, `convex/threads.ts`, `adminContent.ts`, `reminder.ts`, `convex/funnel.ts`, `api.d.ts`, `convex/visits.ts`, `surprise/index.tsx`, `series.tsx`, `deal.tsx`, `shell.tsx`, `app/_layout.tsx`, `convex/stock.ts`, `Button`, `use-legs.ts`, `inbound.ts`, `share/index.tsx`, `convex`, `finds.ts`, `convex/requests.ts`, `requireAdmin`, `convex/transit.ts`, `map/index.tsx`, `feed/index.tsx`, `reports.ts`, `inbox/cards.tsx`, `server.d.ts`, `HOUR`, `convex/manage.ts`, `categoryColor`, `use-visit-hint.ts`, `rank.ts`, `manage/place.tsx`, `event-card.tsx`, `Hype: social proof without numbers`, `homeReminders.ts`, `site/get.tsx`, `adminSearch.ts`, `convex/series.ts`, `@convex-dev/auth`, `redemptions.ts`, `load-test.mjs`, `plans.ts`, `access.ts`, `time.ts`, `lib/manage.ts`, `place/index.tsx`, `use-heimweg.ts`, `round-live-sync.tsx`, `convex/rounds.ts`, `convex/card.tsx`, `store`, `event.tsx`, `finder.ts`, `access.ts`, `auth.ts`, `utils/seo.ts`, `crew/index.tsx`, `mirror.ts`, `guest.ts`, `attestNode.ts`, `theme.ts`?**
  _High betweenness centrality (0.131) - this node is a cross-community bridge._
- **What connects `RFC-1918`, `RFC-5322`, `RFC-3834` to the rest of the system?**
  _13 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `t` be split into smaller, more focused modules?**
  _Cohesion score 0.029567519858781994 - nodes in this community are weakly interconnected._
- **Why does `t` connect `t` to `appMeta`, `setup/index.tsx`, `SeriesForm`, `series.tsx`, `surprise/index.tsx`, `components/hours.tsx`, `shell.tsx`, `deal.tsx`, `app/_layout.tsx`, `Button`, `useStackScreenOptions`, `manage/hours.tsx`, `Done`, `map/index.tsx`, `feed/index.tsx`, `hero.tsx`, `inbox/cards.tsx`, `categoryColor`, `manage/place.tsx`, `event-card.tsx`, `site/get.tsx`, `Sticker`, `The public site: start page, about, venues`, `i18n/index.ts`, `use-nudge.ts`, `time.ts`, `mine.tsx`, `place/index.tsx`, `heimweg.android.ts`, `use-heimweg.ts`, `event.tsx`, `board.tsx`, `utils/seo.ts`, `round-live.ios.ts`, `crew/index.tsx`, `use-near.ts`, `legal/index.tsx`, `model.ts`, `filters.ts`, `theme.ts`?**
  _High betweenness centrality (0.104) - this node is a cross-community bridge._
- **Should `appMeta` be split into smaller, more focused modules?**
  _Cohesion score 0.039627039627039624 - nodes in this community are weakly interconnected._
- **Why does `Brand — mitda` connect `Brand — mitda` to `SITE.md`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **Should `expo` be split into smaller, more focused modules?**
  _Cohesion score 0.043478260869565216 - nodes in this community are weakly interconnected._