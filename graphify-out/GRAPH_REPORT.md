# Graph Report - chems  (2026-11-30)

## Corpus Check
- 814 files · ~609,861 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: (none) 5, .podspec 2, .example 1)

## Summary
- 5697 nodes · 24218 edges · 191 communities (167 shown, 24 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 626 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `18403b2f`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- panes.tsx
- appMeta
- expo
- backend
- Product Brief — "Chems" (working title)
- t
- requireAdmin
- convex/admin.ts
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
- Auth & Accounts
- convex/alerts.ts
- SKILL.md
- next-step.tsx
- use-legs.ts
- build4.py
- format.ts
- share/index.tsx
- convex
- match.ts
- lib/surprise.ts
- social.ts
- convex/crew.ts
- Brand — mitda
- plans/index.tsx
- theme.ts
- ThemedText
- screens/manage/admin/index.tsx
- build7.py
- lib/live.ts
- categoryColor
- Logo — mitda
- Transit — "Wie komm ich heim?"
- Architecture (proposal)
- TipAnchorView
- Weather-aware Suggestions
- HeimwegLiveModule.kt
- build6.py
- useGoBack
- Section
- with
- with
- utils/tips.ts
- event-card.tsx
- Hype: social proof without numbers
- feed/index.tsx
- TipAnchorView
- convex/less.ts
- { signOut, refreshSession, isAuthenticated }
- schema.ts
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
- plan-tray.ts
- de.ts
- cut_saxony.py
- time.ts
- Testing on real devices (no developer accounts)
- Foundations — Tokens & Brand Layer
- HeimwegNotifier.kt
- Sharing & Voting
- manage/index.ts
- liveActivityKit
- timetable
- lib/journey.ts
- mine.tsx
- TipAnchorModule.swift
- screens/round/edit.tsx
- heimweg.android.ts
- use-heimweg.ts
- Legal texts
- round-live-sync.tsx
- convex/rounds.ts
- +middleware.ts
- pageMeta
- lib/hours.ts
- round-live.android.ts
- components/hours.tsx
- .mcp.json
- ux-drive.mjs
- place/index.tsx
- run.sh
- setup-gate.tsx
- picks.ts
- mirror.ts
- use-visit-hint.ts
- Launch checklist — mitda
- utils/seo.ts
- round-live.ios.ts
- join.tsx
- +html.tsx
- use-near.ts
- RouteError
- venue.tsx
- guest.ts
- Android and web: design and UX audit, what is still open (2026-11-29)
- brand-assets.mjs
- devDependencies
- view.tsx
- finder.ts
- filters.ts
- env
- Touchable
- convex_generated_server_queryctx
- lib/attest.ts
- api-diff.test.mjs
- sign-in.tsx
- Error reports (GlitchTip)
- utils/seo.ts
- Venue & Admin Dashboard ("Mein Place")
- site-shot.mjs
- build.py
- use-home.ts
- scripts
- version-check.mjs
- social/index.ts
- Design System — Index & Rules
- Social
- auth.ts
- System Integration
- surprise/index.tsx
- round-core.ts
- structured-data.ts
- ref_node_assert
- MAIL.md
- app/_layout.tsx
- lib/stock.ts
- Program
- useStackScreenOptions
- updates
- manage/hours.tsx
- way-home.test.ts
- convex/transit.ts
- convex
- error-reports.ts
- again.test.ts
- Releases and older app builds
- error.ts
- web-server.mjs
- Admin area v3: inbox, venues, conversations
- Security, fraud and abuse
- UI consistency: what is still open (2026-11-26)
- Platforms — iOS, Android, Web
- server.d.ts
- manage/inbox.ts
- convex/manage.ts
- pick-image.ts
- manage/team.ts
- Rework v3: a venue always knows where it stands (decided with the owner on 2026-11-29)
- i18n/links.ts
- i18n/visits.ts
- Age & alcohol
- Technical Documentation — Index
- AGENTS.md
- icon-glyphs.web.ts
- @convex-dev/auth
- i18n/report.ts
- tonight.ts
- Presse & Posts — articles and Instagram/TikTok posts
- lib/taste.ts
- knip.json
- Conversion: from the vote link to the app
- glyphs
- i18n/less.ts
- content/program.ts
- formatEuro
- android

## God Nodes (most connected - your core abstractions)
1. `t` - 725 edges
2. `ThemedText()` - 298 edges
3. `Button()` - 233 edges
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
- `What admins hear` --references--> `tellAdmins()`  [INFERRED]
  docs/tech/FINDS.md → convex/finds.ts
- `Details: the event's own page` --references--> `askDetail()`  [INFERRED]
  docs/tech/FINDS.md → convex/finds.ts

## Import Cycles
- 2-file cycle: `convex/crew.ts -> convex/visits.ts -> convex/crew.ts`
- 2-file cycle: `src/screens/manage/admin/panes.tsx -> src/screens/manage/admin/search/bar.tsx -> src/screens/manage/admin/panes.tsx`
- 2-file cycle: `src/screens/manage/admin/panes.tsx -> src/screens/manage/admin/search/frame.tsx -> src/screens/manage/admin/panes.tsx`
- 3-file cycle: `src/screens/manage/admin/panes.tsx -> src/screens/manage/admin/search/frame.tsx -> src/screens/manage/admin/search/results.tsx -> src/screens/manage/admin/panes.tsx`

## Communities (191 total, 24 thin omitted)

### Community 0 - "panes.tsx"
Cohesion: 0.06
Nodes (77): AdminContentRoute(), AdminDropRoute(), AdminLinksRoute(), AdminLogRoute(), AdminOrganizerRoute(), AdminPlaceRoute(), Chip(), BadgeSpec (+69 more)

### Community 1 - "appMeta"
Cohesion: 0.07
Nodes (27): AgeRoute(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), FollowRoute(), generateMetadata(), generateMetadata() (+19 more)

### Community 3 - "expo"
Cohesion: 0.04
Nodes (45): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, blockedPermissions, intentFilters, package (+37 more)

### Community 4 - "backend"
Cohesion: 0.08
Nodes (23): condition, environment, healthcheck, image, ports, stop_grace_period, stop_signal, volumes (+15 more)

### Community 5 - "Product Brief — "Chems" (working title)"
Cohesion: 0.09
Nodes (23): 10. Weak spots & risks, 11. Metrics & gates (no monetisation before gates), 12. Monetisation (after gates), 13. Growth, 14. Open decisions (owner), 15. Research notes (2026-11-25), 1. One-liner, 2. Competitive landscape (+15 more)

### Community 6 - "t"
Cohesion: 0.06
Nodes (93): ManageActivityRoute(), Button(), sourceText(), CREDITS, Appear(), PageMenu(), ReportSheet(), SheetHost() (+85 more)

### Community 7 - "requireAdmin"
Cohesion: 0.06
Nodes (75): approveAllFrom, decide(), rejectRequest, accept, attach, Attachment, attachments, dismiss (+67 more)

### Community 8 - "convex/admin.ts"
Cohesion: 0.03
Nodes (179): allPlaces(), approveRequest, auditLog, cityEvents(), dealOut(), EVENT_STATUSES, eventOut(), Get (+171 more)

### Community 9 - "tsconfig.json"
Cohesion: 0.20
Nodes (9): expo/tsconfig.base, compilerOptions, allowImportingTsExtensions, paths, strict, extends, include, @/assets/* (+1 more)

### Community 10 - "build5.py"
Cohesion: 0.12
Nodes (22): add(), ang(), cap(), finger(), hand(), left_n(), lerp(), mark() (+14 more)

### Community 11 - "reminder.ts"
Cohesion: 0.09
Nodes (44): attachLiveActivity, check, create, drop, expire, forgetActivity, get, latLng (+36 more)

### Community 12 - "Welcome to your Expo app 👋"
Cohesion: 0.29
Nodes (6): Get a fresh project, Get started, Join the community, Learn more, Other setup steps, Welcome to your Expo app 👋

### Community 13 - "picks-filter.ts"
Cohesion: 0.11
Nodes (17): isAllAges(), Ask, ASKS, Event, heroProofs(), Proof, got(), Categorised (+9 more)

### Community 14 - "form.tsx"
Cohesion: 0.06
Nodes (101): AWARENESS, AwarenessKey, ManageDealRoute(), ManageDealNewRoute(), ManageEventRoute(), ManageEventNewRoute(), ManageSeriesRoute(), ManageSeriesListRoute() (+93 more)

### Community 15 - "convex/visits.ts"
Cohesion: 0.09
Nodes (49): noteMates(), askable(), asks(), AWAY_M, awayWindow(), byEvidence(), COLLECT_HOURS, dedupe() (+41 more)

### Community 16 - "TipAnchorModule.kt"
Cohesion: 0.07
Nodes (3): RichTooltip(), TipAnchorModule, TipSpecRecord

### Community 17 - "CLAUDE.md"
Cohesion: 0.29
Nodes (6): Backend changes, Design, graphify, Ownership, Product, Versioning

### Community 18 - "ListRow"
Cohesion: 0.06
Nodes (69): Role, ROLES, AdminNumbersRoute(), ManageEventsRoute(), ManageGuideRoute(), ManageHomeRoute(), ManageRedemptionsRoute(), ManageTeamRoute() (+61 more)

### Community 19 - "shell.tsx"
Cohesion: 0.04
Nodes (132): Screens, Before launch, Pages, expo-image, generateMetadata(), Result, WaitlistRoute(), categoryIcons (+124 more)

### Community 21 - "Auth & Accounts"
Cohesion: 0.17
Nodes (12): Account deletion, Auth & Accounts, Backend requirement, Bans, Buttons per platform, Deployment env vars (`npx convex env set …`), Email limits, Flows (+4 more)

### Community 22 - "convex/alerts.ts"
Cohesion: 0.11
Nodes (32): activations(), check, cleanup, perPlace(), placeName(), Activation, Alert, atLimit() (+24 more)

### Community 24 - "next-step.tsx"
Cohesion: 0.10
Nodes (41): Android: the plan rides through Play, expo-linking, MagicLinkRoute(), AddToCalendar(), Entry, useAddToCalendar(), keyFor(), listeners (+33 more)

### Community 25 - "use-legs.ts"
Cohesion: 0.14
Nodes (14): LatLng, LegAnswer, answers, Ask, carried(), keyOf(), LegAsk, LegOptions (+6 more)

### Community 26 - "build4.py"
Cohesion: 0.12
Nodes (28): bounds(), curve(), D(), from_d(), grow(), line(), roundoff(), shrink() (+20 more)

### Community 27 - "format.ts"
Cohesion: 0.10
Nodes (39): AdminSourceRoute(), openLink(), AdminFinds(), AdminSource(), category(), changes(), editPath(), f() (+31 more)

### Community 28 - "share/index.tsx"
Cohesion: 0.04
Nodes (76): dependencies, convex@^1.51.0, @expo/app-integrity@^58.0.2, expo-apple-authentication@~58.0.3, expo-calendar@~58.0.8, expo-clipboard@~58.0.4, expo-dev-client@~58.0.22, expo-font@~58.0.12 (+68 more)

### Community 29 - "convex"
Cohesion: 0.06
Nodes (87): assignTowns(), CHEMNITZ_TOWNS, list, reassignTowns, seedChemnitzTowns, townName(), townNames, townsOf() (+79 more)

### Community 30 - "match.ts"
Cohesion: 0.07
Nodes (34): action, Element, importOsm, missing, store, Fact, CLOSE_MS, EventLike (+26 more)

### Community 31 - "lib/surprise.ts"
Cohesion: 0.06
Nodes (45): now, build(), buildEvening(), Candidate, Evening, eventPriceLevel(), isPub(), Leg (+37 more)

### Community 32 - "social.ts"
Cohesion: 0.10
Nodes (36): publish(), publishDue, followableOrganizer(), followRow(), mine, publicOrganizer(), removeUserFollows(), rowsOf() (+28 more)

### Community 33 - "convex/crew.ts"
Cohesion: 0.16
Nodes (33): again, cleanup, crewOf(), eventLine(), joinOut, list, matesOf(), namesOf() (+25 more)

### Community 34 - "Brand — mitda"
Cohesion: 0.18
Nodes (11): Brand — mitda, Category colours (owner, 2026-11-27), Colour, Full-screen brand moments (2026-11-26), Mail (2026-11-28), Name & line, Open, Personality (+3 more)

### Community 35 - "plans/index.tsx"
Cohesion: 0.06
Nodes (79): isTonight(), Known and not fixed, Motion vocabulary, Roles, Motion vocabulary, Voting v4 (2026-11-27), expo-notifications, NotFound() (+71 more)

### Community 36 - "theme.ts"
Cohesion: 0.04
Nodes (74): expo-glass-effect, react-native-safe-area-context, raised, fadeOut, never(), rise(), soft, Spring (+66 more)

### Community 37 - "ThemedText"
Cohesion: 0.05
Nodes (105): Voting (v3, 2026-11-27), expo-web-browser, react-native, react-native-gesture-handler, AvatarStack(), pictureFor(), pictures, cardSurface (+97 more)

### Community 38 - "screens/manage/admin/index.tsx"
Cohesion: 0.12
Nodes (31): AdminInboxRoute(), CardKeys, drop(), dropKey(), Entry, EntryOf, Inbox, ReviewKind (+23 more)

### Community 39 - "build7.py"
Cohesion: 0.15
Nodes (12): rot(), board(), fills(), glyph(), hand(), icon(), in_tile(), in_word() (+4 more)

### Community 40 - "lib/live.ts"
Cohesion: 0.31
Nodes (9): ALMOST_GONE_MAX, ALMOST_GONE_SHARE, almostGone(), CLOSING_SOON_MIN, commitments(), dealLeft(), eventPhase(), STARTING_SOON (+1 more)

### Community 41 - "categoryColor"
Cohesion: 0.11
Nodes (48): expo-maps, maplibre-gl, EventMap(), AREA_ALPHA, EventMap(), EventMapProps, EventMap(), none (+40 more)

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

### Community 49 - "useGoBack"
Cohesion: 0.10
Nodes (32): Reason, BannedRoute(), HoursThanksRoute(), generateMetadata(), generateMetadata(), Sheet(), useGoBack(), useKeyboardHeight() (+24 more)

### Community 50 - "Section"
Cohesion: 0.05
Nodes (85): api, TIERS, Spot, Shared layer: gaps found during migration, Component map, Admin screens, ManagePlaceRoute(), AwarenessList() (+77 more)

### Community 51 - "with"
Cohesion: 0.06
Nodes (34): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+26 more)

### Community 52 - "with"
Cohesion: 0.08
Nodes (25): env, runs-on, steps, timeout-minutes, EXPO_PUBLIC_CONVEX_HTTP_URL, EXPO_PUBLIC_CONVEX_SITE_URL, EXPO_PUBLIC_CONVEX_URL, EXPO_PUBLIC_WEB_URL (+17 more)

### Community 53 - "utils/tips.ts"
Cohesion: 0.14
Nodes (23): native, TipAnchor(), TipAnchorProps, TipSpec, TipSpot(), PlanBar(), deviceValue(), active (+15 more)

### Community 54 - "event-card.tsx"
Cohesion: 0.09
Nodes (67): dealFor(), fitsAge(), 5. Duplication: one canonical helper per purpose, Client UI and hooks, Geo, High, i18n, Code (+59 more)

### Community 55 - "Hype: social proof without numbers"
Cohesion: 0.14
Nodes (14): Rankable, Admin, Deals, Deliberately not built, Heute was los, How "hyped" is decided, Hype: social proof without numbers, Live signals (+6 more)

### Community 56 - "feed/index.tsx"
Cohesion: 0.07
Nodes (43): pickRail(), rank(), Ranked, seenKey(), mikwe, score(), Viewer, Building blocks (+35 more)

### Community 58 - "convex/less.ts"
Cohesion: 0.31
Nodes (8): add, drop(), MAX, mine, NONE, put(), remove, what

### Community 60 - "schema.ts"
Cohesion: 0.09
Nodes (34): DataModel, Doc, Id, TableNames, membershipOf(), requireRole(), homeAnswerV, roleCovers() (+26 more)

### Community 62 - "Product Marketing Context — mitda"
Cohesion: 0.12
Nodes (17): Age & alcohol in marketing, Brand Voice, Changelog, Competitive Landscape, Customer Language, Differentiation, Goals, Learnings (+9 more)

### Community 63 - "convex/series.ts"
Cohesion: 0.06
Nodes (69): audience(), eventChanged(), flush, isPublic(), stateOf(), isClaimable(), marksUnseen(), needsReview() (+61 more)

### Community 64 - "The public site: start page, about, venues"
Cohesion: 0.10
Nodes (20): Awareness signals, Core entities, Data Model (proposal), Deal, Opening hours, Regions, Visibility rules, Counting (+12 more)

### Community 65 - "api-check.mjs"
Cohesion: 0.20
Nodes (6): baseline, baselinePath, { breaking, info }, current, entries, root

### Community 66 - "redemptions.ts"
Cohesion: 0.08
Nodes (60): activated(), checkId(), CLAIM_MS, dealCap(), DealRules, Fix, FIX_MAX_AGE_MS, guestLimit() (+52 more)

### Community 67 - "load-test.mjs"
Cohesion: 0.12
Nodes (23): all, argv, CITY, errors, fail(), flag(), guest(), ipOf() (+15 more)

### Community 68 - "plans.ts"
Cohesion: 0.06
Nodes (76): viewer, adminGet, byToken(), cleanup, coordsOf(), create, get, Item (+68 more)

### Community 69 - "i18n/index.ts"
Cohesion: 0.06
Nodes (65): expo-router, expo-status-bar, react, react-native-reanimated, AppAuthReturn(), RedeemRoute(), Card(), ask() (+57 more)

### Community 70 - "use-nudge.ts"
Cohesion: 0.20
Nodes (11): generateMetadata(), NudgeRoute(), generateMetadata(), WelcomeRoute(), Nudge(), saveNudgeState(), canNudge(), dismissed() (+3 more)

### Community 71 - "ics.ts"
Cohesion: 0.24
Nodes (8): RFC-5545, addToCalendar(), CalendarEntry, icsFor(), entry, stamp, text(), utc()

### Community 72 - "build2.py"
Cohesion: 0.29
Nodes (7): face(), lockup(), m_path(), save(), stickers(), svg(), wordmark_units()

### Community 73 - "build3.py"
Cohesion: 0.29
Nodes (5): card(), save(), svg(), symbol(), word()

### Community 75 - "plan-tray.ts"
Cohesion: 0.15
Nodes (17): TabsLayout(), unstable_settings, WebTabs(), useAddToPlan(), byKind(), clearPlan(), listeners, places (+9 more)

### Community 76 - "de.ts"
Cohesion: 0.10
Nodes (25): de, en, de, en, de, en, de, en (+17 more)

### Community 77 - "cut_saxony.py"
Cohesion: 0.26
Nodes (8): cut(), stop_times(), fields(), inside(), rows(), write(), CutSaxony, table()

### Community 78 - "time.ts"
Cohesion: 0.03
Nodes (101): offer, day, og, PAGES, photo(), Poster(), ready, render (+93 more)

### Community 79 - "Testing on real devices (no developer accounts)"
Cohesion: 0.29
Nodes (6): Android: GitHub Actions, Android: local build on Windows, Checking the standalone (Release) app without a phone, Daily loop (both platforms), iOS: GitHub Actions + Feather, Testing on real devices (no developer accounts)

### Community 80 - "Foundations — Tokens & Brand Layer"
Cohesion: 0.17
Nodes (12): Brand colors (hook-only: `useBrand()`), Brand display font, Brand layer: where "playful" lives, Color, Elevation, Foundations — Tokens & Brand Layer, Icons, Imagery (+4 more)

### Community 82 - "Sharing & Voting"
Cohesion: 0.29
Nodes (7): Deep links (mitda.de), Guest voting, Measuring, Option A — vote link, Option B — image & text, Share sheet: two options, clear hierarchy, Sharing & Voting

### Community 83 - "manage/index.ts"
Cohesion: 0.07
Nodes (20): de, en, de, en, de, en, de, en (+12 more)

### Community 84 - "liveActivityKit"
Cohesion: 0.16
Nodes (12): HeimwegLive, HeimwegLiveNative, expo@~58.1.0, expo-widgets@~58.0.30, expo, expo-widgets, liveActivityKit(), firstToken() (+4 more)

### Community 85 - "timetable"
Cohesion: 0.12
Nodes (16): sn, geocoding, osm, osr_footpath, reverse_geocoding, url, path, rt (+8 more)

### Community 86 - "lib/journey.ts"
Cohesion: 0.15
Nodes (15): Hours, profileDone(), Stage, stageOf(), STAGES, base, full, Venue (+7 more)

### Community 87 - "mine.tsx"
Cohesion: 0.20
Nodes (16): expo-application@~58.1.2, expo-application, generateMetadata(), segment, SettingsScreen(), setHapticsEnabled(), Appearance, applyAppearance() (+8 more)

### Community 88 - "TipAnchorModule.swift"
Cohesion: 0.10
Nodes (9): ActivityKit, ExpoModulesCore, HeimwegLiveModule, AnchorTip, TipAnchorModule, TipSpecRecord, SwiftUI, TipKit (+1 more)

### Community 89 - "screens/round/edit.tsx"
Cohesion: 0.16
Nodes (24): MEET_LEAD_DEFAULT, MEET_LEADS, ROUND_TAGS, ROUND_TAGS_MAX, SAYS, SIGNS, Group(), useRoundAction() (+16 more)

### Community 90 - "heimweg.android.ts"
Cohesion: 0.10
Nodes (40): Baked, BAKED_PLACEHOLDER, HeimwegLayout(), HeimwegProps, activeHeimweg(), endHeimweg(), post(), startHeimweg() (+32 more)

### Community 91 - "use-heimweg.ts"
Cohesion: 0.17
Nodes (20): expo-constants@~58.0.16, expo-constants, canRemind(), connectionOf(), load(), Ref, saveRef(), useHeimweg() (+12 more)

### Community 92 - "Legal texts"
Cohesion: 0.40
Nodes (5): Decisions (owner, 2026-11-26), Legal texts, Open before launch, Reports, What the texts cover, and why

### Community 93 - "round-live-sync.tsx"
Cohesion: 0.28
Nodes (14): endRoundLive(), handleRoundPush(), onRoundActivityToken(), roundLiveSaved(), roundLiveShown(), roundLiveSupported(), startRoundLive(), queue (+6 more)

### Community 94 - "convex/rounds.ts"
Cohesion: 0.13
Nodes (40): isExpoToken(), checkRound(), isSay(), meetAtOf(), ROUND_MAX_SPOTS, sayOpen(), registerPushToken, adminClose (+32 more)

### Community 95 - "+middleware.ts"
Cohesion: 0.23
Nodes (12): expo-server, middleware(), MOVED, sitemap(), unstable_settings, day(), robotsTxt(), sitemapXml() (+4 more)

### Community 96 - "pageMeta"
Cohesion: 0.19
Nodes (17): generateMetadata(), EventRoute(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), PlaceRoute() (+9 more)

### Community 97 - "lib/hours.ts"
Cohesion: 0.19
Nodes (18): Clock, clock, covers(), formatRanges(), HoursState, hoursState(), isUnset(), minuteOf() (+10 more)

### Community 98 - "round-live.android.ts"
Cohesion: 0.18
Nodes (19): parseRoundData(), parseRoundSaved(), ROUND_STORE_KEY, RoundSaved, validState(), endRoundLive(), handleRoundPush(), hasSlot() (+11 more)

### Community 99 - "components/hours.tsx"
Cohesion: 0.35
Nodes (10): HoursLookUpRow(), HoursPlace, HoursSection(), span(), time(), useLookUp(), weekday(), weekdayName() (+2 more)

### Community 101 - "ux-drive.mjs"
Cohesion: 0.13
Nodes (13): AI personas (UX), Load (backend), Simulated users: AI personas and load, arg, dir, evaluate(), look(), [session, cmd, ...rest] (+5 more)

### Community 102 - "place/index.tsx"
Cohesion: 0.08
Nodes (57): App banner: the rest of the web app, RoundRoute(), SaveRoute(), WithAppBanner(), Badge(), againFmt, Deal, DealBox() (+49 more)

### Community 103 - "run.sh"
Cohesion: 0.83
Nodes (3): serve(), run.sh script, update()

### Community 104 - "setup-gate.tsx"
Cohesion: 0.19
Nodes (12): BlockedRoute(), generateMetadata(), generateMetadata(), SetupRoute(), SIGN_IN, useHeldOpen(), CONTACT, apple() (+4 more)

### Community 105 - "picks.ts"
Cohesion: 0.39
Nodes (6): PICK_KINDS, PICK_STEPS, PickKind, pickReport(), pickStep(), FUNNEL_STEPS

### Community 106 - "mirror.ts"
Cohesion: 0.11
Nodes (27): imageType(), termFor(), backfill, copy(), Item, mirror(), page, run (+19 more)

### Community 108 - "use-visit-hint.ts"
Cohesion: 0.16
Nodes (17): wasNear(), removeUserVisits(), Code, Data, Hints, Nochmal?, Open, Privacy (+9 more)

### Community 109 - "Launch checklist — mitda"
Cohesion: 0.17
Nodes (12): 0. Order, 1. What to buy, 2. Free accounts and registrations, 3. Legal, 4. Production server, 5. App and repo changes for production, 6. Store listings, 7. Content (+4 more)

### Community 110 - "utils/seo.ts"
Cohesion: 0.12
Nodes (22): generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), Block, contactHref(), CONTACTS (+14 more)

### Community 111 - "round-live.ios.ts"
Cohesion: 0.17
Nodes (14): accentHex, ROUND_BAKED_PLACEHOLDER, RoundBaked, RoundLayout(), RoundProps, RoundLabels, roundLabels(), kit (+6 more)

### Community 112 - "join.tsx"
Cohesion: 0.21
Nodes (13): ManageClaimRoute(), AddressField(), ManageClaim(), JoinForm(), KINDS, ManageJoin(), Mine, Sent() (+5 more)

### Community 113 - "+html.tsx"
Cohesion: 0.20
Nodes (9): @expo-google-fonts/dm-sans@^0.4.2, @expo-google-fonts/unbounded@^0.4.1, @expo-google-fonts/dm-sans, @expo-google-fonts/unbounded, FONT_CSS, FONTS, has(), Root() (+1 more)

### Community 114 - "use-near.ts"
Cohesion: 0.12
Nodes (25): core(), localityOf(), metersApart, nearestRegion(), Point, towns, townOf(), Big sites (+17 more)

### Community 116 - "RouteError"
Cohesion: 0.15
Nodes (14): ErrorBoundary(), ErrorBoundary(), ErrorBoundary(), ErrorBoundary(), FeedRoute(), generateMetadata(), ErrorBoundary(), generateMetadata() (+6 more)

### Community 117 - "venue.tsx"
Cohesion: 0.20
Nodes (14): BlobName, groups(), reachOf(), stuckFor(), CREW, Level, LEVELS, Note() (+6 more)

### Community 118 - "guest.ts"
Cohesion: 0.10
Nodes (24): Devices, DeviceSync(), device, openedBefore, read(), sent, useSeen(), landedOf() (+16 more)

### Community 119 - "Android and web: design and UX audit, what is still open (2026-11-29)"
Cohesion: 0.40
Nodes (4): Android and web: design and UX audit, what is still open (2026-11-29), Not checked on a device yet (Android), Not covered by the audit at all, Owner decisions

### Community 120 - "brand-assets.mjs"
Cohesion: 0.20
Nodes (4): canvas(), inner(), require, require

### Community 121 - "devDependencies"
Cohesion: 0.13
Nodes (15): { defineConfig }, expoConfig, devDependencies, esbuild@^0.27.0, eslint@^9.0.0, eslint-config-expo@~58.0.4, @types/node@^26.6.10, @types/react@~19.3.0 (+7 more)

### Community 122 - "view.tsx"
Cohesion: 0.08
Nodes (43): fill(), AdminRepliesRoute(), JoinMessagesRoute(), ManageMessagesRoute(), AdminReplies(), Editor(), Kind, kindLabel() (+35 more)

### Community 123 - "finder.ts"
Cohesion: 0.04
Nodes (105): BROWSER, detail, DETAIL_SCHEMA, Element, failed, gemini(), htmlOf(), OSM_CATEGORY (+97 more)

### Community 124 - "filters.ts"
Cohesion: 0.06
Nodes (64): EVENING_H, FeedRange, nightOffset(), metersToRegion(), generateMetadata(), ErrorBoundary(), generateMetadata(), MapRoute() (+56 more)

### Community 125 - "env"
Cohesion: 0.05
Nodes (36): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+28 more)

### Community 126 - "Touchable"
Cohesion: 0.06
Nodes (55): @expo/ui@~58.0.30, @expo/ui, react-native-worklets, marks, CardAction, ChipProps, DayStrip(), DayStrip() (+47 more)

### Community 127 - "convex_generated_server_queryctx"
Cohesion: 0.19
Nodes (13): MAX_MANY, MAX_WALK_S, Near, NEAR_M, nearby(), oneToManyUrl(), Spot, a (+5 more)

### Community 128 - "lib/attest.ts"
Cohesion: 0.20
Nodes (14): b64url(), decodePlay(), googleToken(), verify, AAGUID_DEV, AAGUID_PROD, cbor(), checkPlayVerdict() (+6 more)

### Community 129 - "api-diff.test.mjs"
Cohesion: 0.22
Nodes (9): accepts(), diffApi(), diffArgs(), same(), args(), check(), fn(), num (+1 more)

### Community 130 - "sign-in.tsx"
Cohesion: 0.12
Nodes (31): IconButton(), Poster(), PosterCard(), BrandInput(), CodeEntry(), EmailSignIn(), Finish, LinkSignIn() (+23 more)

### Community 131 - "Error reports (GlitchTip)"
Cohesion: 0.40
Nodes (5): Error reports (GlitchTip), Not covered, Setting it up, Source maps (open), What a report holds, and what never does

### Community 132 - "utils/seo.ts"
Cohesion: 0.12
Nodes (21): EveningRoute(), generateMetadata(), generateMetadata(), InviteRoute(), generateMetadata(), ListRoute(), ShareRoute(), generateMetadata() (+13 more)

### Community 133 - "Venue & Admin Dashboard ("Mein Place")"
Cohesion: 0.13
Nodes (15): Assumptions to validate, Awareness signals, Data, House organizer, Known limits (v2), New code, Not in v1 (and why), Redemption (claim, then activate in front of staff) (+7 more)

### Community 134 - "site-shot.mjs"
Cohesion: 0.16
Nodes (8): connect(), launchChrome(), lock, [path = 'hallo', out = 'shot.png', ...rest], profile, [w, h, y, wait, scale], dir, PATHS

### Community 135 - "build.py"
Cohesion: 0.25
Nodes (5): save(), svg(), word(), wordmark(), ymax()

### Community 136 - "use-home.ts"
Cohesion: 0.21
Nodes (10): HomeAnswer, answers, device, UNKNOWN, useHomeStop(), useWayHome(), askOnce(), HomeStop (+2 more)

### Community 137 - "scripts"
Cohesion: 0.18
Nodes (11): scripts, android, api:check, api:save, deploy:backend, ios, kill:expo, lint (+3 more)

### Community 138 - "version-check.mjs"
Cohesion: 0.26
Nodes (9): isExpoServer(), mine, servers, git(), isSemver(), main(), SHIPS, ships() (+1 more)

### Community 139 - "social/index.ts"
Cohesion: 0.17
Nodes (8): de, en, de, en, de, en, de, en

### Community 140 - "Design System — Index & Rules"
Cohesion: 0.22
Nodes (9): Design System — Index & Rules, Named anti-patterns (reject in review), Owner decisions (2026-11-25), Owner decisions (2026-11-26), Owner decisions (2026-11-27), Personality, Review checklist (before calling a screen done), The golden rules (+1 more)

### Community 141 - "Social"
Cohesion: 0.15
Nodes (13): Changes to events, Code, Crew, Data, Friend signals, Listen, Look, Offene Runde (+5 more)

### Community 142 - "auth.ts"
Cohesion: 0.08
Nodes (25): allowedRedirectOrigins, appleKeysFetchedAt, appleNative, auth, Bindable, completeSignInWithApple, completeSignInWithGoogle, NativeCtx (+17 more)

### Community 143 - "System Integration"
Cohesion: 0.22
Nodes (9): Build mode, MVP: baseline, MVP: home-screen widgets, MVP: Live Activities (iOS) / Live Updates (Android), Permissions etiquette, Post-MVP (documented, not built), Quick actions (built 2026-11-27), System Integration (+1 more)

### Community 144 - "surprise/index.tsx"
Cohesion: 0.11
Nodes (38): BrandMark(), SaveShareRow(), pop, shuffle, useLegs(), Evening, EveningPage(), shareText() (+30 more)

### Community 145 - "round-core.ts"
Cohesion: 0.14
Nodes (21): LIVE_NAME, liveEndsAt(), liveWindow(), parseRoundPush(), roundLivePayload(), RoundLiveState, safe(), state (+13 more)

### Community 146 - "structured-data.ts"
Cohesion: 0.13
Nodes (20): euroText(), priceText(), Metadata, Preview pictures, Search and link previews, Shortcuts and open points, Sitemap and robots, Structured data (+12 more)

### Community 147 - "ref_node_assert"
Cohesion: 0.06
Nodes (16): appReturnUrl(), known, T, D, NotifyKind, KINDS, week, manager (+8 more)

### Community 148 - "MAIL.md"
Cohesion: 0.40
Nodes (4): Mail, One shape, The logo, The mails

### Community 149 - "app/_layout.tsx"
Cohesion: 0.14
Nodes (18): Where tokens live, ErrorBoundary(), RootLayout(), unstable_settings, DocumentTitle(), focusRestored(), Ref, titleOf() (+10 more)

### Community 150 - "lib/stock.ts"
Cohesion: 0.26
Nodes (9): fromCommons(), Meta, Page, pickStock(), plain(), searchUrl(), Stock, TERMS (+1 more)

### Community 152 - "Program"
Cohesion: 0.31
Nodes (6): groupProgram(), isLive(), ProgramDay, slotEnd(), slots, Program()

### Community 153 - "useStackScreenOptions"
Cohesion: 0.08
Nodes (27): 4. Client performance (React Native and web), Low, Medium, Components — one of each, Feedback: one rule per outcome, Native adoptions (iOS), Sheet, 1. Should it animate? (+19 more)

### Community 154 - "updates"
Cohesion: 0.18
Nodes (10): patterns, expo, interval, updates, directory, groups, open-pull-requests-limit, package-ecosystem (+2 more)

### Community 155 - "manage/hours.tsx"
Cohesion: 0.20
Nodes (22): DAYS, Draft, byDate(), copyDay(), dateLabel(), datesBetween(), defaultRanges(), Exceptions (+14 more)

### Community 156 - "way-home.test.ts"
Cohesion: 0.29
Nodes (7): Connection, leave(), HomeCheck, homeCheck(), LEAVE_BUFFER_MS, last, NOW

### Community 157 - "convex/transit.ts"
Cohesion: 0.11
Nodes (41): round3(), start, BOX, connection(), direct(), geocodeUrl(), GeoHit, inArea() (+33 more)

### Community 158 - "convex"
Cohesion: 0.02
Nodes (181): b64url(), bearer(), liveActivity, post(), challenge, consume, enabled(), record (+173 more)

### Community 159 - "error-reports.ts"
Cohesion: 0.13
Nodes (12): config, { getSentryExpoConfig }, waiting, @sentry/react-native@~8.28.1, @sentry/react-native, errorOptions, early, hold() (+4 more)

### Community 160 - "again.test.ts"
Cohesion: 0.22
Nodes (9): Candidate, Liked, at(), evenings, event(), ids(), now, quiz (+1 more)

### Community 161 - "Releases and older app builds"
Cohesion: 0.20
Nodes (8): 1. The rule: compatible backend, deployed first, 2. Minimum version: the update screen, 3. EAS Update: JS fixes without the store, 4. Version numbers (semver), 5. The API check, Releases and older app builds, Catch, UpdateGate()

### Community 163 - "web-server.mjs"
Cohesion: 0.13
Nodes (16): RFC-9110, cacheControl(), COMPRESSIBLE, etagOf(), notModified(), pickEncoding(), brotli, client (+8 more)

### Community 164 - "Admin area v3: inbox, venues, conversations"
Cohesion: 0.22
Nodes (9): Admin area v3: inbox, venues, conversations, As built (2026-11-29), Conversations, Data, Digest, Known limits, Setup after deploy, Shape (+1 more)

### Community 165 - "Security, fraud and abuse"
Cohesion: 0.22
Nodes (9): Age pools, Attestation (App Attest / Play Integrity), Bans, Deals, Fraud alerts (admins only), Open, Rate limits, Security, fraud and abuse (+1 more)

### Community 166 - "UI consistency: what is still open (2026-11-26)"
Cohesion: 0.33
Nodes (6): Layering, Look or behaviour that changed as a side effect (decide: keep or restore), Needs a look on a real device (iOS 26, an older iOS, Android, web; light and dark), Spec still ahead of the code, Tokens still missing, UI consistency: what is still open (2026-11-26)

### Community 167 - "Platforms — iOS, Android, Web"
Cohesion: 0.33
Nodes (6): Liquid Glass rules, Material 3 Expressive rules (Android), Navigation structure, Platform targets, Platforms — iOS, Android, Web, Web rules

### Community 168 - "server.d.ts"
Cohesion: 0.25
Nodes (6): ActionCtx, DatabaseReader, DatabaseWriter, Env, MutationCtx, QueryCtx

### Community 170 - "convex/manage.ts"
Cohesion: 0.10
Nodes (53): approvedEdit(), reviewItem, review, announce(), limitCreates(), claim(), decided(), formState() (+45 more)

### Community 171 - "pick-image.ts"
Cohesion: 0.29
Nodes (7): IMAGE_TYPES, expo-file-system@~58.0.15, expo-image-picker@~58.0.10, expo-file-system, expo-image-picker, pickImage(), storageId()

### Community 173 - "Rework v3: a venue always knows where it stands (decided with the owner on 2026-11-29)"
Cohesion: 0.25
Nodes (8): A request that waits (2026-11-29), Deal form, Join, Known limits (v3), Opening hours editor, Pictures, Profile gaps, Rework v3: a venue always knows where it stands (decided with the owner on 2026-11-29)

### Community 176 - "Age & alcohol"
Cohesion: 0.50
Nodes (4): Age & alcohol, Data, Open, Rules

### Community 178 - "AGENTS.md"
Cohesion: 0.29
Nodes (6): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules, Link

### Community 180 - "@convex-dev/auth"
Cohesion: 0.40
Nodes (3): app, @convex-dev/auth@^2.1.0, @convex-dev/auth

### Community 183 - "Presse & Posts — articles and Instagram/TikTok posts"
Cohesion: 0.40
Nodes (5): Not built, Presse & Posts — articles and Instagram/TikTok posts, Risks, What people see, Who adds links

### Community 184 - "lib/taste.ts"
Cohesion: 0.43
Nodes (5): WEIGHT, TASTE_FULL, tasteOf(), TasteSignal, weight()

### Community 185 - "knip.json"
Cohesion: 0.50
Nodes (3): entry, project, $schema

### Community 186 - "Conversion: from the vote link to the app"
Cohesion: 0.29
Nodes (7): After the answer: the offer, Conversion: from the vote link to the app, Funnel, `/get`: the smart link, Link preview and smart banner, Store links: two env vars, The bridge is the account

### Community 189 - "content/program.ts"
Cohesion: 0.53
Nodes (4): addDays(), TierProblem, tierProblems(), weekStartOf()

### Community 190 - "formatEuro"
Cohesion: 0.70
Nodes (3): Strings and errors, formatEuro(), parseEuro()

### Community 191 - "android"
Cohesion: 0.50
Nodes (4): exclude, android, expo, autolinking

## Knowledge Gaps
- **13 isolated node(s):** `RFC-1918`, `RFC-5322`, `RFC-3834`, `ActivityKit`, `SwiftUI` (+8 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1483 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **24 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `convex` connect `convex` to `panes.tsx`, `sign-in.tsx`, `utils/seo.ts`, `t`, `requireAdmin`, `convex/admin.ts`, `use-home.ts`, `reminder.ts`, `auth.ts`, `convex/visits.ts`, `surprise/index.tsx`, `form.tsx`, `ListRow`, `shell.tsx`, `app/_layout.tsx`, `next-step.tsx`, `use-legs.ts`, `format.ts`, `share/index.tsx`, `convex`, `match.ts`, `convex/transit.ts`, `social.ts`, `convex/crew.ts`, `plans/index.tsx`, `ThemedText`, `screens/manage/admin/index.tsx`, `server.d.ts`, `categoryColor`, `convex/manage.ts`, `useGoBack`, `Section`, `@convex-dev/auth`, `event-card.tsx`, `feed/index.tsx`, `convex/less.ts`, `schema.ts`, `convex/series.ts`, `redemptions.ts`, `load-test.mjs`, `plans.ts`, `i18n/index.ts`, `time.ts`, `mine.tsx`, `screens/round/edit.tsx`, `use-heimweg.ts`, `round-live-sync.tsx`, `convex/rounds.ts`, `place/index.tsx`, `setup-gate.tsx`, `mirror.ts`, `use-visit-hint.ts`, `join.tsx`, `venue.tsx`, `guest.ts`, `view.tsx`, `finder.ts`, `filters.ts`?**
  _High betweenness centrality (0.130) - this node is a cross-community bridge._
- **What connects `RFC-1918`, `RFC-5322`, `RFC-3834` to the rest of the system?**
  _13 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `panes.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06434418427565201 - nodes in this community are weakly interconnected._
- **Why does `t` connect `t` to `panes.tsx`, `appMeta`, `sign-in.tsx`, `utils/seo.ts`, `form.tsx`, `surprise/index.tsx`, `ListRow`, `shell.tsx`, `app/_layout.tsx`, `next-step.tsx`, `useStackScreenOptions`, `Program`, `format.ts`, `manage/hours.tsx`, `convex`, `plans/index.tsx`, `theme.ts`, `ThemedText`, `screens/manage/admin/index.tsx`, `categoryColor`, `useGoBack`, `Section`, `utils/tips.ts`, `event-card.tsx`, `feed/index.tsx`, `plans.ts`, `i18n/index.ts`, `use-nudge.ts`, `plan-tray.ts`, `mine.tsx`, `screens/round/edit.tsx`, `heimweg.android.ts`, `use-heimweg.ts`, `pageMeta`, `lib/hours.ts`, `round-live.android.ts`, `components/hours.tsx`, `place/index.tsx`, `setup-gate.tsx`, `utils/seo.ts`, `round-live.ios.ts`, `join.tsx`, `use-near.ts`, `RouteError`, `venue.tsx`, `view.tsx`, `filters.ts`, `Touchable`?**
  _High betweenness centrality (0.111) - this node is a cross-community bridge._
- **Should `appMeta` be split into smaller, more focused modules?**
  _Cohesion score 0.06707317073170732 - nodes in this community are weakly interconnected._
- **Why does `Components — one of each` connect `useStackScreenOptions` to `feed/index.tsx`, `shell.tsx`, `plans/index.tsx`, `SITE.md`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Should `expo` be split into smaller, more focused modules?**
  _Cohesion score 0.043478260869565216 - nodes in this community are weakly interconnected._