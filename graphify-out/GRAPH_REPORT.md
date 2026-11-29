# Graph Report - chems  (2026-11-29)

## Corpus Check
- 814 files · ~606,336 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: (none) 5, .podspec 2, .example 1)

## Summary
- 5682 nodes · 24162 edges · 181 communities (157 shown, 24 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 623 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `fad4b434`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Section
- t
- PRODUCT.md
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
- convex/visits.ts
- TipAnchorModule.kt
- CLAUDE.md
- ListRow
- shell.tsx
- SITE.md
- Auth & Accounts
- convex/alerts.ts
- SKILL.md
- convex/requests.ts
- use-legs.ts
- build4.py
- board.tsx
- share/index.tsx
- convex
- finds.ts
- lib/surprise.ts
- expo-router
- convex/surprise.ts
- Brand — mitda
- plans/index.tsx
- ThemedText
- feed.ts
- screens/manage/admin/index.tsx
- build7.py
- convex/hype.ts
- categoryColor
- Logo — mitda
- Transit — "Wie komm ich heim?"
- Architecture (proposal)
- TipAnchorView
- Weather-aware Suggestions
- HeimwegLiveModule.kt
- build6.py
- legal/index.tsx
- Appear
- with
- with
- Social
- event-card.tsx
- Hype: social proof without numbers
- feed/index.tsx
- TipAnchorView
- access.ts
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
- round/page.tsx
- convex/drop.ts
- ics.ts
- build2.py
- build3.py
- Context
- Section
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
- Venue & Admin Dashboard ("Mein Place")
- mine.tsx
- TipAnchorModule.swift
- Motion & Haptics
- heimweg.android.ts
- use-heimweg.ts
- Legal texts
- round-live-sync.tsx
- convex/rounds.ts
- devDependencies
- form.tsx
- lib/again.ts
- convex/card.tsx
- convex/live.ts
- .mcp.json
- ux-drive.mjs
- components/hours.tsx
- run.sh
- useGoBack
- app-links.ts
- lib/stock.ts
- Releases and older app builds
- Launch checklist — mitda
- utils/seo.ts
- Data Model (proposal)
- Sticker
- +html.tsx
- utils/near.ts
- (feed)/index.tsx
- homeReminders.ts
- convex/manage.ts
- Android and web: design and UX audit, what is still open (2026-11-29)
- brand-assets.mjs
- theme.ts
- manage/messages.tsx
- Presse & Posts — articles and Instagram/TikTok posts
- filters.ts
- env
- Touchable
- convex_generated_server_queryctx
- lib/attest.ts
- api-diff.test.mjs
- sign-in.tsx
- Error reports (GlitchTip)
- Search and link previews
- lib/journey.ts
- pull.test.ts
- UI consistency: what is still open (2026-11-26)
- lib/report.ts
- scripts
- version-check.mjs
- social/index.ts
- use-visit-hint.ts
- Platforms — iOS, Android, Web
- auth.ts
- System Integration
- legs.ts
- round-live.ios.ts
- euroText
- content/events.tsx
- MAIL.md
- app/_layout.tsx
- Story
- inbound.ts
- lib/program.ts
- Design System — Index & Rules
- updates
- manage/hours.tsx
- way-home.test.ts
- convex/transit.ts
- i18n/evening.ts
- error-reports.ts
- guide.ts
- sign.ts
- error.ts
- web-server.mjs
- manage/threads.ts
- HOUR
- adminContent.ts
- server.d.ts
- convex/links.ts
- android
- Ranking: what gets to whom
- i18n/links.ts
- Age & alcohol
- AGENTS.md
- icon-glyphs.web.ts
- i18n/report.ts
- tonight.ts
- knip.json
- glyphs
- i18n/less.ts
- @maplibre/maplibre-react-native

## God Nodes (most connected - your core abstractions)
1. `t` - 720 edges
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

## Communities (181 total, 24 thin omitted)

### Community 0 - "Section"
Cohesion: 0.06
Nodes (80): fill(), AdminContentRoute(), AdminDropRoute(), AdminLogRoute(), AdminOrganizerRoute(), AdminPlaceRoute(), AdminRepliesRoute(), Chip() (+72 more)

### Community 1 - "t"
Cohesion: 0.03
Nodes (101): 4. Client performance (React Native and web), Low, Medium, expo-localization@~58.0.5, i18n-js@^4.5.4, expo-localization, i18n-js, AgeRoute() (+93 more)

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
Cohesion: 0.08
Nodes (77): AdminSourceRoute(), Button(), openLink(), pageContent, LatLng, SheetHost(), ReasonForm(), ReasonProps (+69 more)

### Community 7 - "adminContent.ts"
Cohesion: 0.05
Nodes (100): approveAllFrom, approvedEdit(), approveRequest, cityEvents(), decide(), Get, hide, hideItem() (+92 more)

### Community 8 - "convex/crew.ts"
Cohesion: 0.19
Nodes (27): again, cleanup, crewOf(), eventLine(), joinOut, list, matesOf(), namesOf() (+19 more)

### Community 9 - "tsconfig.json"
Cohesion: 0.20
Nodes (9): expo/tsconfig.base, compilerOptions, allowImportingTsExtensions, paths, strict, extends, include, @/assets/* (+1 more)

### Community 10 - "build5.py"
Cohesion: 0.12
Nodes (22): add(), ang(), cap(), finger(), hand(), left_n(), lerp(), mark() (+14 more)

### Community 11 - "reminder.ts"
Cohesion: 0.18
Nodes (24): check, liveIos(), Change, changeCopy(), changeOf(), connection, Copy, decide() (+16 more)

### Community 12 - "Welcome to your Expo app 👋"
Cohesion: 0.29
Nodes (6): Get a fresh project, Get started, Join the community, Learn more, Other setup steps, Welcome to your Expo app 👋

### Community 13 - "picks-filter.ts"
Cohesion: 0.11
Nodes (17): isAllAges(), Ask, ASKS, Event, heroProofs(), Proof, got(), Categorised (+9 more)

### Community 14 - "form.tsx"
Cohesion: 0.06
Nodes (73): Admin screens, Programm (event form), ManageDealRoute(), ManageDealNewRoute(), ManageSeriesRoute(), ManageSeriesListRoute(), ManageSeriesNewRoute(), ChoiceChips() (+65 more)

### Community 15 - "convex/visits.ts"
Cohesion: 0.09
Nodes (49): noteMates(), openMates(), addDays(), askable(), asks(), AWAY_M, byEvidence(), COLLECT_HOURS (+41 more)

### Community 16 - "TipAnchorModule.kt"
Cohesion: 0.07
Nodes (3): RichTooltip(), TipAnchorModule, TipSpecRecord

### Community 17 - "CLAUDE.md"
Cohesion: 0.29
Nodes (6): Backend changes, Design, graphify, Ownership, Product, Versioning

### Community 18 - "ListRow"
Cohesion: 0.08
Nodes (58): profileDone(), Stage, AdminNumbersRoute(), ManageGuideRoute(), ManageHomeRoute(), ManageRedemptionsRoute(), ListRow(), weekday() (+50 more)

### Community 19 - "shell.tsx"
Cohesion: 0.07
Nodes (95): Screens, Before launch, Pages, Waitlist, Result, WaitlistRoute(), keyFor(), snooze() (+87 more)

### Community 20 - "SITE.md"
Cohesion: 0.30
Nodes (4): Components — one of each, Feedback: one rule per outcome, Native adoptions (iOS), Sheet

### Community 21 - "Auth & Accounts"
Cohesion: 0.17
Nodes (12): Account deletion, Auth & Accounts, Backend requirement, Bans, Buttons per platform, Deployment env vars (`npx convex env set …`), Email limits, Flows (+4 more)

### Community 22 - "convex/alerts.ts"
Cohesion: 0.11
Nodes (32): activations(), check, cleanup, perPlace(), placeName(), Activation, Alert, atLimit() (+24 more)

### Community 24 - "convex/requests.ts"
Cohesion: 0.08
Nodes (49): imageLink(), placeText(), updatePlace, createPlace, add, drop(), MAX, NONE (+41 more)

### Community 25 - "use-legs.ts"
Cohesion: 0.17
Nodes (14): LatLng, Mode, answers, Ask, carried(), keyOf(), LegAsk, LegOptions (+6 more)

### Community 26 - "build4.py"
Cohesion: 0.11
Nodes (30): bounds(), curve(), D(), ellipse(), from_d(), grow(), line(), roundoff() (+22 more)

### Community 27 - "board.tsx"
Cohesion: 0.21
Nodes (15): siteBoard, Board(), flaps(), head, line, quiet, Row(), boardList() (+7 more)

### Community 28 - "share/index.tsx"
Cohesion: 0.03
Nodes (84): dependencies, convex@^1.51.0, expo-apple-authentication@~58.0.3, expo-calendar@~58.0.8, expo-clipboard@~58.0.4, expo-constants@~58.0.16, expo-dev-client@~58.0.22, expo-file-system@~58.0.15 (+76 more)

### Community 29 - "convex"
Cohesion: 0.05
Nodes (66): Hit, b64url(), bearer(), liveActivity, post(), b64url(), decodePlay(), googleToken() (+58 more)

### Community 30 - "finds.ts"
Cohesion: 0.03
Nodes (124): allPlaces(), BROWSER, Element, failed, gemini(), ingest, ingestSpots, OSM_CATEGORY (+116 more)

### Community 31 - "lib/surprise.ts"
Cohesion: 0.06
Nodes (41): build(), buildEvening(), Evening, isPub(), Leg, legBetween(), meters(), Options (+33 more)

### Community 32 - "expo-router"
Cohesion: 0.09
Nodes (25): api, expo-router, ManageClaimRoute(), JoinMessagesRoute(), ManageEventRoute(), ManageEventNewRoute(), ManageMessagesRoute(), ManageTeamRoute() (+17 more)

### Community 33 - "convex/surprise.ts"
Cohesion: 0.10
Nodes (34): followedIds(), dealUntil(), nightClock(), SavedStop, now, covers(), hypeLevel(), Candidate (+26 more)

### Community 34 - "Brand — mitda"
Cohesion: 0.18
Nodes (11): Brand — mitda, Category colours (owner, 2026-11-27), Colour, Full-screen brand moments (2026-11-26), Mail (2026-11-28), Name & line, Open, Personality (+3 more)

### Community 35 - "plans/index.tsx"
Cohesion: 0.04
Nodes (140): isTonight(), CITY_TZ, Shared layer: gaps found during migration, Voting v4 (2026-11-27), react-native-safe-area-context, Card(), never(), skeletonOut (+132 more)

### Community 36 - "ThemedText"
Cohesion: 0.05
Nodes (78): groupProgram(), 5. Haptics, AvatarStack(), pictureFor(), pictures, Names, againFmt, Deal (+70 more)

### Community 37 - "feed.ts"
Cohesion: 0.16
Nodes (33): townName(), get, activeDeals(), eventCard(), eventRow(), inTown(), list, myFollows() (+25 more)

### Community 38 - "screens/manage/admin/index.tsx"
Cohesion: 0.15
Nodes (26): AdminInboxRoute(), CardKeys, Entry, dueIn(), KeyAction, keyAction(), KEYS, List (+18 more)

### Community 39 - "build7.py"
Cohesion: 0.11
Nodes (15): save(), svg(), word(), wordmark(), ymax(), board(), fills(), glyph() (+7 more)

### Community 40 - "convex/hype.ts"
Cohesion: 0.06
Nodes (47): candidates, eventsIn(), crewsOf(), recompute, tonight(), Entry, FLOOR, HALF_LIFE (+39 more)

### Community 41 - "categoryColor"
Cohesion: 0.10
Nodes (49): expo-maps, maplibre-gl, EventMap(), AREA_ALPHA, EventMap(), EventMapProps, EventMap(), none (+41 more)

### Community 42 - "Logo — mitda"
Cohesion: 0.18
Nodes (10): Anatomy, Decided, Editing the logo, Files, Logo — mitda, Parked (backup), Rejected, Rules for the hand (owner feedback) (+2 more)

### Community 43 - "Transit — "Wie komm ich heim?""
Cohesion: 0.14
Nodes (14): Algorithm: "last connection home", Caching and ids, Data, Engine: self-hosted MOTIS, First release, Keeping answers correct (freshness), Later, Live surface (native) (+6 more)

### Community 44 - "Architecture (proposal)"
Cohesion: 0.20
Nodes (10): Organizer, Architecture (proposal), Auth model, Background job rules, Compliance checklist (must exist before public launch), Components, Local development, Location (+2 more)

### Community 46 - "Weather-aware Suggestions"
Cohesion: 0.25
Nodes (8): Classification per time window, Data requirement, Data source, Failure behaviour, Implementation (v1, 2026-11-26), Pipeline, Ranking effect, Weather-aware Suggestions

### Community 48 - "build6.py"
Cohesion: 0.19
Nodes (14): board(), both(), clearance(), seg(), flat(), icon(), in_tile(), in_word() (+6 more)

### Community 49 - "legal/index.tsx"
Cohesion: 0.11
Nodes (22): AppAuthReturn(), MagicLinkRoute(), generateMetadata(), ThemedView(), UpdateScreen(), Block, contactHref(), CONTACTS (+14 more)

### Community 50 - "Appear"
Cohesion: 0.09
Nodes (34): ManageActivityRoute(), Appear(), KINDS, ManageActivity(), Notice, OTHER, Row(), when() (+26 more)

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
Cohesion: 0.04
Nodes (144): ADULT_CATEGORIES, ageAt(), dealFor(), fitsAge(), Client UI and hooks, Geo, High, Code (+136 more)

### Community 55 - "Hype: social proof without numbers"
Cohesion: 0.14
Nodes (14): Rankable, Admin, Deals, Deliberately not built, Heute was los, How "hyped" is decided, Hype: social proof without numbers, Live signals (+6 more)

### Community 56 - "feed/index.tsx"
Cohesion: 0.04
Nodes (100): LESS, PICK_MIN, pickRail(), rank(), Ranked, Reason, seenKey(), Viewer (+92 more)

### Community 58 - "access.ts"
Cohesion: 0.12
Nodes (30): HOUSE_NAME, isTrusted(), Leveled, membershipOf(), requireRole(), Role, roleCovers(), ROLES (+22 more)

### Community 60 - "social.ts"
Cohesion: 0.11
Nodes (26): publish(), publishDue, checkMeet(), checkRound(), checkTags(), DEFAULT_LIST, hasItem(), isSay() (+18 more)

### Community 62 - "Product Marketing Context — mitda"
Cohesion: 0.12
Nodes (17): Age & alcohol in marketing, Brand Voice, Changelog, Competitive Landscape, Customer Language, Differentiation, Goals, Learnings (+9 more)

### Community 63 - "convex/series.ts"
Cohesion: 0.08
Nodes (55): audience(), eventChanged(), flush, isPublic(), stateOf(), isClaimable(), marksUnseen(), needsReview() (+47 more)

### Community 64 - "The public site: start page, about, venues"
Cohesion: 0.20
Nodes (10): Counting, Layout and tokens, Motion, Poster by the clock, Proof without numbers we don't have, Rules for the copy, The public site: start page, about, venues, The start page, top to bottom (+2 more)

### Community 65 - "api-check.mjs"
Cohesion: 0.20
Nodes (6): baseline, baselinePath, { breaking, info }, current, entries, root

### Community 66 - "redemptions.ts"
Cohesion: 0.10
Nodes (49): dealAgeMin(), deviceStatus(), activated(), checkId(), CLAIM_MS, dealCap(), DealRules, Fix (+41 more)

### Community 67 - "load-test.mjs"
Cohesion: 0.12
Nodes (23): all, argv, CITY, errors, fail(), flag(), guest(), ipOf() (+15 more)

### Community 68 - "plans.ts"
Cohesion: 0.09
Nodes (58): viewer, byToken(), cleanup, coordsOf(), create, get, Item, itemOf() (+50 more)

### Community 69 - "round/page.tsx"
Cohesion: 0.18
Nodes (22): MEET_LEAD_DEFAULT, SIGNS, RoundRoute(), useRoundAction(), RoundEditSheet(), titles, What, Content() (+14 more)

### Community 70 - "convex/drop.ts"
Cohesion: 0.15
Nodes (21): adminGet, adminList, current, itemValidator, nextSlot, save, cityBySlug(), requireCity() (+13 more)

### Community 71 - "ics.ts"
Cohesion: 0.24
Nodes (8): RFC-5545, addToCalendar(), CalendarEntry, icsFor(), entry, stamp, text(), utc()

### Community 72 - "build2.py"
Cohesion: 0.29
Nodes (7): face(), lockup(), m_path(), save(), stickers(), svg(), wordmark_units()

### Community 73 - "build3.py"
Cohesion: 0.29
Nodes (5): card(), save(), svg(), symbol(), word()

### Community 75 - "Section"
Cohesion: 0.08
Nodes (67): TIERS, Where tokens live, Component map, AdminLinksRoute(), ManagePlaceRoute(), Caption(), DateTimeField(), Field() (+59 more)

### Community 76 - "de.ts"
Cohesion: 0.11
Nodes (23): de, en, de, en, de, en, de, en (+15 more)

### Community 77 - "cut_saxony.py"
Cohesion: 0.26
Nodes (8): cut(), stop_times(), fields(), inside(), rows(), write(), CutSaxony, table()

### Community 78 - "ref_node_assert"
Cohesion: 0.05
Nodes (28): appReturnUrl(), known, T, D, WEIGHT, base, full, NotifyKind (+20 more)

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
Cohesion: 0.12
Nodes (15): HeimwegLive, HeimwegLiveNative, native, TipAnchorProps, TipSpec, expo@~58.1.0, expo-widgets@~58.0.30, expo (+7 more)

### Community 85 - "timetable"
Cohesion: 0.12
Nodes (16): sn, geocoding, osm, osr_footpath, reverse_geocoding, url, path, rt (+8 more)

### Community 86 - "Venue & Admin Dashboard ("Mein Place")"
Cohesion: 0.12
Nodes (16): Assumptions to validate, Awareness signals, Data, Flows, House organizer, Known limits (v2), New code, Not in v1 (and why) (+8 more)

### Community 87 - "mine.tsx"
Cohesion: 0.24
Nodes (15): segment, SettingsScreen(), CrewVisibleSwitch(), setHapticsEnabled(), Appearance, applyAppearance(), hapticsOn(), Language (+7 more)

### Community 88 - "TipAnchorModule.swift"
Cohesion: 0.10
Nodes (9): ActivityKit, ExpoModulesCore, HeimwegLiveModule, AnchorTip, TipAnchorModule, TipSpecRecord, SwiftUI, TipKit (+1 more)

### Community 89 - "Motion & Haptics"
Cohesion: 0.17
Nodes (12): 1. Should it animate?, 2. Tokens, 3. Transitions, 4. Press & gesture feedback, 6. Reduced motion & accessibility, 7. Performance rules, Delight moments, Motion & Haptics (+4 more)

### Community 90 - "heimweg.android.ts"
Cohesion: 0.09
Nodes (45): Visibility rules, Shortcuts and open points, Where it lives (grouping), Baked, BAKED_PLACEHOLDER, HeimwegLayout(), HeimwegProps, activeHeimweg() (+37 more)

### Community 91 - "use-heimweg.ts"
Cohesion: 0.32
Nodes (12): canRemind(), connectionOf(), load(), Ref, saveRef(), useHeimweg(), activeHeimweg(), endHeimweg() (+4 more)

### Community 92 - "Legal texts"
Cohesion: 0.40
Nodes (5): Decisions (owner, 2026-11-26), Legal texts, Open before launch, Reports, What the texts cover, and why

### Community 93 - "round-live-sync.tsx"
Cohesion: 0.19
Nodes (20): endRoundLive(), handleRoundPush(), onRoundActivityToken(), roundLiveSaved(), roundLiveShown(), roundLiveSupported(), startRoundLive(), queue (+12 more)

### Community 94 - "convex/rounds.ts"
Cohesion: 0.20
Nodes (24): sayOpen(), adminClose, answer, cleanup, endLive(), forgetLive, leave, live (+16 more)

### Community 95 - "devDependencies"
Cohesion: 0.13
Nodes (15): { defineConfig }, expoConfig, devDependencies, esbuild@^0.27.0, eslint@^9.0.0, eslint-config-expo@~58.0.4, @types/node@^26.6.10, @types/react@~19.3.0 (+7 more)

### Community 96 - "form.tsx"
Cohesion: 0.14
Nodes (15): dateOpts, Mode, pad, showFmts, showLocal(), switchLabel(), timeOpts, MaxWideWidth (+7 more)

### Community 97 - "lib/again.ts"
Cohesion: 0.09
Nodes (31): offer, again(), AHEAD, Candidate, Liked, LikedPlace, MAX, night() (+23 more)

### Community 98 - "convex/card.tsx"
Cohesion: 0.19
Nodes (12): day, og, PAGES, photo(), Poster(), ready, render, require (+4 more)

### Community 99 - "convex/live.ts"
Cohesion: 0.31
Nodes (14): ageOf(), isAdult(), meetAtOf(), rounds, blocked(), crewIds(), crewSees(), forEvent (+6 more)

### Community 101 - "ux-drive.mjs"
Cohesion: 0.08
Nodes (21): AI personas (UX), Load (backend), Simulated users: AI personas and load, connect(), launchChrome(), lock, [path = 'hallo', out = 'shot.png', ...rest], profile (+13 more)

### Community 102 - "components/hours.tsx"
Cohesion: 0.15
Nodes (25): Clock, clock, formatRanges(), Hours, HoursState, hoursState(), isUnset(), minuteOf() (+17 more)

### Community 103 - "run.sh"
Cohesion: 0.83
Nodes (3): serve(), run.sh script, update()

### Community 104 - "useGoBack"
Cohesion: 0.09
Nodes (36): BannedRoute(), BlockedRoute(), generateMetadata(), HoursThanksRoute(), generateMetadata(), generateMetadata(), SetupRoute(), useHeldOpen() (+28 more)

### Community 105 - "app-links.ts"
Cohesion: 0.12
Nodes (20): PICK_KINDS, PICK_STEPS, PickKind, pickReport(), pickStep(), FUNNEL_STEPS, After the answer: the offer, Android: the plan rides through Play (+12 more)

### Community 106 - "lib/stock.ts"
Cohesion: 0.16
Nodes (20): fromCommons(), Meta, Page, pickStock(), plain(), searchUrl(), Stock, termFor() (+12 more)

### Community 108 - "Releases and older app builds"
Cohesion: 0.33
Nodes (6): 1. The rule: compatible backend, deployed first, 2. Minimum version: the update screen, 3. EAS Update: JS fixes without the store, 4. Version numbers (semver), 5. The API check, Releases and older app builds

### Community 109 - "Launch checklist — mitda"
Cohesion: 0.17
Nodes (12): 0. Order, 1. What to buy, 2. Free accounts and registrations, 3. Legal, 4. Production server, 5. App and repo changes for production, 6. Store listings, 7. Content (+4 more)

### Community 110 - "utils/seo.ts"
Cohesion: 0.06
Nodes (58): Metadata, expo-server@~58.1.0, expo-server, EveningRoute(), generateMetadata(), generateMetadata(), EventRoute(), generateMetadata() (+50 more)

### Community 111 - "Data Model (proposal)"
Cohesion: 0.29
Nodes (7): Awareness signals, Core entities, Data Model (proposal), Deal, Opening hours, Programme, Regions

### Community 112 - "Sticker"
Cohesion: 0.33
Nodes (6): labelOf(), markOf(), Sticker(), StickerRoom(), Stickers(), Throw()

### Community 113 - "+html.tsx"
Cohesion: 0.20
Nodes (9): @expo-google-fonts/dm-sans@^0.4.2, @expo-google-fonts/unbounded@^0.4.1, @expo-google-fonts/dm-sans, @expo-google-fonts/unbounded, FONT_CSS, FONTS, has(), Root() (+1 more)

### Community 114 - "utils/near.ts"
Cohesion: 0.15
Nodes (21): core(), localityOf(), metersApart, metersToRegion(), nearestRegion(), Point, towns, townOf() (+13 more)

### Community 116 - "(feed)/index.tsx"
Cohesion: 0.31
Nodes (7): 6. Dead code and dependencies, ErrorBoundary(), FeedRoute(), generateMetadata(), markSeen(), seenBefore(), startRedirect()

### Community 117 - "homeReminders.ts"
Cohesion: 0.13
Nodes (20): attachLiveActivity, create, drop, expire, forgetActivity, get, latLng, load (+12 more)

### Community 118 - "convex/manage.ts"
Cohesion: 0.06
Nodes (72): announce(), DataModel, Doc, Id, TableNames, limitCreates(), AWARENESS, AwarenessKey (+64 more)

### Community 119 - "Android and web: design and UX audit, what is still open (2026-11-29)"
Cohesion: 0.40
Nodes (4): Android and web: design and UX audit, what is still open (2026-11-29), Not checked on a device yet (Android), Not covered by the audit at all, Owner decisions

### Community 120 - "brand-assets.mjs"
Cohesion: 0.16
Nodes (6): @resvg/resvg-wasm@^2.6.2, @resvg/resvg-wasm, canvas(), inner(), require, require

### Community 121 - "theme.ts"
Cohesion: 0.03
Nodes (184): expo-image, react, react-native, react-native-gesture-handler, react-native-reanimated, listeners, restStore, cardSurface (+176 more)

### Community 122 - "manage/messages.tsx"
Cohesion: 0.18
Nodes (15): atOn(), daysAhead(), fmt(), wallClock(), About, ABOUT_KINDS, aboutPath(), byDay() (+7 more)

### Community 123 - "Presse & Posts — articles and Instagram/TikTok posts"
Cohesion: 0.33
Nodes (6): How the preview is read (no key), Not built, Presse & Posts — articles and Instagram/TikTok posts, Risks, What people see, Who adds links

### Community 124 - "filters.ts"
Cohesion: 0.07
Nodes (43): EVENING_H, FeedRange, nightDay(), nightOffset(), Region, chips, FilterSheet(), Group() (+35 more)

### Community 125 - "env"
Cohesion: 0.05
Nodes (36): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+28 more)

### Community 126 - "Touchable"
Cohesion: 0.07
Nodes (48): react-native-worklets@0.13.0, @expo/ui, react-native-worklets, Badge(), CardAction, ChipProps, DayStrip(), DayStrip() (+40 more)

### Community 127 - "convex_generated_server_queryctx"
Cohesion: 0.18
Nodes (14): lookup(), MAX_MANY, MAX_WALK_S, Near, NEAR_M, nearby(), oneToManyUrl(), Spot (+6 more)

### Community 128 - "lib/attest.ts"
Cohesion: 0.27
Nodes (11): verify, AAGUID_DEV, AAGUID_PROD, cbor(), checkPlayVerdict(), NONCE_EXT, PlayVerdict, sha256() (+3 more)

### Community 129 - "api-diff.test.mjs"
Cohesion: 0.22
Nodes (9): accepts(), diffApi(), diffArgs(), same(), args(), check(), fn(), num (+1 more)

### Community 130 - "sign-in.tsx"
Cohesion: 0.05
Nodes (86): @convex-dev/auth@^2.1.0, @convex-dev/auth, AddToCalendar(), Entry, useAddToCalendar(), BrandMark(), marks, LegalNote() (+78 more)

### Community 131 - "Error reports (GlitchTip)"
Cohesion: 0.40
Nodes (5): Error reports (GlitchTip), Not covered, Setting it up, Source maps (open), What a report holds, and what never does

### Community 132 - "Search and link previews"
Cohesion: 0.33
Nodes (6): Preview pictures, Search and link previews, Shortcuts and open points, Sitemap and robots, Structured data, What is indexed

### Community 133 - "lib/journey.ts"
Cohesion: 0.10
Nodes (22): stageOf(), Admin area v3: inbox, venues, conversations, As built (2026-11-29), Code map, Conversations, Data, Digest, Inbox (+14 more)

### Community 134 - "pull.test.ts"
Cohesion: 0.70
Nodes (3): EAGER_PULLS, EAGER_WINDOW_MS, pull()

### Community 135 - "UI consistency: what is still open (2026-11-26)"
Cohesion: 0.33
Nodes (6): Layering, Look or behaviour that changed as a side effect (decide: keep or restore), Needs a look on a real device (iOS 26, an older iOS, Android, web; light and dark), Spec still ahead of the code, Tokens still missing, UI consistency: what is still open (2026-11-26)

### Community 136 - "lib/report.ts"
Cohesion: 0.19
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
Nodes (9): awayWindow(), wasAway(), wasNear(), TonightHint(), noted, quarter(), useNearHint(), useTonightHint() (+1 more)

### Community 141 - "Platforms — iOS, Android, Web"
Cohesion: 0.33
Nodes (6): Liquid Glass rules, Material 3 Expressive rules (Android), Navigation structure, Platform targets, Platforms — iOS, Android, Web, Web rules

### Community 142 - "auth.ts"
Cohesion: 0.08
Nodes (25): allowedRedirectOrigins, appleKeysFetchedAt, appleNative, auth, Bindable, completeSignInWithApple, completeSignInWithGoogle, NativeCtx (+17 more)

### Community 143 - "System Integration"
Cohesion: 0.22
Nodes (9): Build mode, MVP: baseline, MVP: home-screen widgets, MVP: Live Activities (iOS) / Live Updates (Android), Permissions etiquette, Post-MVP (documented, not built), Quick actions (built 2026-11-27), System Integration (+1 more)

### Community 144 - "legs.ts"
Cohesion: 0.27
Nodes (8): LegAnswer, arrival(), Ok, ok(), Options, smartMode(), none, unknown

### Community 145 - "round-live.ios.ts"
Cohesion: 0.07
Nodes (53): LIVE_NAME, liveEndsAt(), liveWindow(), parseRoundPush(), roundLivePayload(), RoundLiveState, safe(), state (+45 more)

### Community 147 - "content/events.tsx"
Cohesion: 0.17
Nodes (16): ManageEventsRoute(), reviewBadge(), dateFmt, EventRow(), Filter, longDayFmt, ManageEvents(), matches() (+8 more)

### Community 148 - "MAIL.md"
Cohesion: 0.40
Nodes (4): Mail, One shape, The logo, The mails

### Community 149 - "app/_layout.tsx"
Cohesion: 0.07
Nodes (35): Devices, @expo/app-integrity@^58.0.2, expo-application@~58.1.2, expo-quick-actions@^6.0.2, expo-system-ui@~58.0.7, @expo/app-integrity, expo-application, expo-quick-actions (+27 more)

### Community 150 - "Story"
Cohesion: 0.67
Nodes (4): at(), d(), StepText(), Story()

### Community 151 - "inbound.ts"
Cohesion: 0.04
Nodes (77): components, httpAction, cors, fail(), http, ipOf(), png(), postRoute() (+69 more)

### Community 152 - "lib/program.ts"
Cohesion: 0.31
Nodes (5): isLive(), ProgramDay, Slot, slotEnd(), slots

### Community 153 - "Design System — Index & Rules"
Cohesion: 0.22
Nodes (9): Design System — Index & Rules, Named anti-patterns (reject in review), Owner decisions (2026-11-25), Owner decisions (2026-11-26), Owner decisions (2026-11-27), Personality, Review checklist (before calling a screen done), The golden rules (+1 more)

### Community 154 - "updates"
Cohesion: 0.18
Nodes (10): patterns, expo, interval, updates, directory, groups, open-pull-requests-limit, package-ecosystem (+2 more)

### Community 155 - "manage/hours.tsx"
Cohesion: 0.20
Nodes (22): DAYS, Draft, byDate(), copyDay(), dateLabel(), datesBetween(), defaultRanges(), Exceptions (+14 more)

### Community 156 - "way-home.test.ts"
Cohesion: 0.23
Nodes (9): Connection, HomeAnswer, SwipeAway(), leave(), HomeCheck, homeCheck(), LEAVE_BUFFER_MS, last (+1 more)

### Community 157 - "convex/transit.ts"
Cohesion: 0.11
Nodes (40): BOX, connection(), direct(), geocodeUrl(), GeoHit, inArea(), Itinerary, Leg (+32 more)

### Community 159 - "error-reports.ts"
Cohesion: 0.13
Nodes (12): config, { getSentryExpoConfig }, waiting, @sentry/react-native@~8.28.1, @sentry/react-native, errorOptions, early, hold() (+4 more)

### Community 161 - "sign.ts"
Cohesion: 0.23
Nodes (13): daySign(), hmac(), liveCode(), SIGN_COLORS, SignColor, TICK_MS, tickSlot(), WORDS (+5 more)

### Community 163 - "web-server.mjs"
Cohesion: 0.13
Nodes (16): RFC-9110, cacheControl(), COMPRESSIBLE, etagOf(), notModified(), pickEncoding(), brotli, client (+8 more)

### Community 165 - "HOUR"
Cohesion: 0.05
Nodes (86): challenge, consume, enabled(), record, removeUserCrew(), blocked, ipHit, register (+78 more)

### Community 166 - "adminContent.ts"
Cohesion: 0.05
Nodes (86): auditLog, dealOut(), EVENT_STATUSES, eventOut(), nameOf(), pendingChanges(), pendingQueue(), placeChangeOut() (+78 more)

### Community 168 - "server.d.ts"
Cohesion: 0.25
Nodes (6): ActionCtx, DatabaseReader, DatabaseWriter, Env, MutationCtx, QueryCtx

### Community 170 - "convex/links.ts"
Cohesion: 0.06
Nodes (63): page(), picture, fetchChecked(), fetchableUrl(), IMAGE_TYPES, imageFor(), imageType(), MAX_IMAGE_BYTES (+55 more)

### Community 171 - "android"
Cohesion: 0.50
Nodes (4): exclude, android, expo, autolinking

### Community 173 - "Ranking: what gets to whom"
Cohesion: 0.29
Nodes (7): Admin, Measuring it, Not built yet, Principle, Ranking: what gets to whom, What the user sees (Entdecken), Where it runs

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
- **13 isolated node(s):** `RFC-1918`, `RFC-5322`, `RFC-3834`, `ActivityKit`, `SwiftUI` (+8 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1480 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **24 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `convex` connect `convex` to `Section`, `t`, `sign-in.tsx`, `Button`, `adminContent.ts`, `convex/crew.ts`, `lib/report.ts`, `reminder.ts`, `use-visit-hint.ts`, `auth.ts`, `convex/visits.ts`, `form.tsx`, `ListRow`, `shell.tsx`, `content/events.tsx`, `app/_layout.tsx`, `inbound.ts`, `convex/requests.ts`, `use-legs.ts`, `share/index.tsx`, `convex/transit.ts`, `finds.ts`, `expo-router`, `convex/surprise.ts`, `plans/index.tsx`, `ThemedText`, `HOUR`, `adminContent.ts`, `feed.ts`, `server.d.ts`, `convex/hype.ts`, `convex/links.ts`, `categoryColor`, `screens/manage/admin/index.tsx`, `Appear`, `event-card.tsx`, `feed/index.tsx`, `access.ts`, `social.ts`, `convex/series.ts`, `redemptions.ts`, `load-test.mjs`, `plans.ts`, `round/page.tsx`, `convex/drop.ts`, `Section`, `mine.tsx`, `use-heimweg.ts`, `round-live-sync.tsx`, `convex/rounds.ts`, `convex/card.tsx`, `convex/live.ts`, `useGoBack`, `lib/stock.ts`, `utils/seo.ts`, `homeReminders.ts`, `convex/manage.ts`, `theme.ts`?**
  _High betweenness centrality (0.136) - this node is a cross-community bridge._
- **What connects `RFC-1918`, `RFC-5322`, `RFC-3834` to the rest of the system?**
  _13 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Section` be split into smaller, more focused modules?**
  _Cohesion score 0.06025641025641026 - nodes in this community are weakly interconnected._
- **Why does `t` connect `t` to `Section`, `sign-in.tsx`, `Button`, `form.tsx`, `round-live.ios.ts`, `ListRow`, `shell.tsx`, `content/events.tsx`, `app/_layout.tsx`, `manage/hours.tsx`, `share/index.tsx`, `board.tsx`, `expo-router`, `plans/index.tsx`, `ThemedText`, `screens/manage/admin/index.tsx`, `categoryColor`, `legal/index.tsx`, `Appear`, `event-card.tsx`, `feed/index.tsx`, `round/page.tsx`, `Section`, `mine.tsx`, `heimweg.android.ts`, `use-heimweg.ts`, `round-live-sync.tsx`, `form.tsx`, `components/hours.tsx`, `useGoBack`, `utils/seo.ts`, `Sticker`, `(feed)/index.tsx`, `theme.ts`, `manage/messages.tsx`, `filters.ts`, `Touchable`?**
  _High betweenness centrality (0.086) - this node is a cross-community bridge._
- **Should `t` be split into smaller, more focused modules?**
  _Cohesion score 0.032634761755812744 - nodes in this community are weakly interconnected._
- **Why does `expo-router` connect `expo-router` to `Section`, `t`, `sign-in.tsx`, `Button`, `form.tsx`, `ListRow`, `content/events.tsx`, `shell.tsx`, `app/_layout.tsx`, `board.tsx`, `share/index.tsx`, `plans/index.tsx`, `ThemedText`, `screens/manage/admin/index.tsx`, `legal/index.tsx`, `Appear`, `event-card.tsx`, `feed/index.tsx`, `round/page.tsx`, `Section`, `mine.tsx`, `round-live-sync.tsx`, `form.tsx`, `components/hours.tsx`, `useGoBack`, `utils/seo.ts`, `+html.tsx`, `(feed)/index.tsx`, `theme.ts`, `Touchable`?**
  _High betweenness centrality (0.019) - this node is a cross-community bridge._
- **Should `expo` be split into smaller, more focused modules?**
  _Cohesion score 0.043478260869565216 - nodes in this community are weakly interconnected._