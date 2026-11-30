# Graph Report - chems  (2026-11-30)

## Corpus Check
- 837 files · ~758,493 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 12 file(s) not represented in the graph (top: (none) 5, .podspec 2, .example 1)

## Summary
- 5796 nodes · 24676 edges · 197 communities (173 shown, 24 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 639 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `e7776d61`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- theme.ts
- round/page.tsx
- expo
- backend
- Product Brief — "Chems" (working title)
- live.tsx
- convex
- event-card.tsx
- tsconfig.json
- build5.py
- convex/stock.ts
- Welcome to your Expo app 👋
- plans.ts
- Section
- convex/visits.ts
- TipAnchorModule.kt
- CLAUDE.md
- screens/manage/admin/index.tsx
- shell.tsx
- Auth & Accounts
- convex/alerts.ts
- SKILL.md
- appMeta
- Section
- build4.py
- plans.ts
- package.json
- Appear
- match.ts
- lib/surprise.ts
- manage/page.tsx
- convex/series.ts
- Brand — mitda
- utils/tips.ts
- map/index.tsx
- reader-check.mjs
- Button
- build7.py
- redemptions.ts
- categoryColor
- Logo — mitda
- Transit — "Wie komm ich heim?"
- Architecture (proposal)
- TipAnchorView
- Weather-aware Suggestions
- HeimwegLiveModule.kt
- build6.py
- surprise/index.tsx
- picks.tsx
- with
- with
- Funde — new events and places, found automatically
- utils/seo.ts
- feed/index.tsx
- Hype: social proof without numbers
- TipAnchorView
- lib/hype.ts
- { signOut, refreshSession, isAuthenticated }
- format.ts
- app-store.web.ts
- Product Marketing Context — mitda
- convex/manage.ts
- The public site: start page, about, venues
- guest.ts
- redemptions.ts
- load-test.mjs
- store
- lib/again.ts
- use-city.ts
- legs.ts
- build2.py
- build3.py
- Context
- findStats.ts
- de.ts
- cut_saxony.py
- ref_node_assert
- Testing on real devices (no developer accounts)
- Android and web: design and UX audit, what is still open (2026-11-29)
- HeimwegNotifier.kt
- Venue & Admin Dashboard ("Mein Place")
- manage/index.ts
- lib/journey.ts
- timetable
- Skeleton
- time.ts
- TipAnchorModule.swift
- place/index.tsx
- heimweg.android.ts
- use-heimweg.ts
- Legal texts
- Foundations — Tokens & Brand Layer
- convex/rounds.ts
- +middleware.ts
- convex/card.tsx
- Venue dashboard screens ("Mein Place")
- lib/live.ts
- round-live.android.ts
- .mcp.json
- ux-drive.mjs
- lib/attest.ts
- run.sh
- Admin area v3: inbox, venues, conversations
- ics.ts
- screens/manage/admin/finds.tsx
- auth.ts
- Launch checklist — mitda
- mail.ts
- Sharing & Voting
- mine.tsx
- use-visit-hint.ts
- use-near.ts
- convex/threads.ts
- liveActivityKit
- model.ts
- api-check.mjs
- brand-assets.mjs
- t
- lib/age.ts
- extract.ts
- filters.ts
- env
- ThemedText
- convex_generated_server_queryctx
- tip-anchor/index.ts
- api-diff.test.mjs
- store
- Error reports (GlitchTip)
- dataModel.d.ts
- Touchable
- why-sheet.tsx
- Ranking: what gets to whom
- convex/links.ts
- entry.ts
- version-check.mjs
- social/index.ts
- Design System — Index & Rules
- Motion & Haptics
- convex/team.ts
- System Integration
- Building blocks
- round-core.ts
- lib/hours.ts
- Technical Documentation — Index
- round-live-sync.tsx
- use-legs.ts
- convex/stock.ts
- Social
- i18n/less.ts
- Data Model (proposal)
- updates
- manage/hours.tsx
- account/edit.tsx
- Presse & Posts — articles and Instagram/TikTok posts
- i18n/links.ts
- error-reports.ts
- Rework v2 (decided with the owner on 2026-11-26)
- scripts
- "Überrasch mich" — Evening Builder (+ Kneipentour preset)
- web-server.mjs
- Rework v3: a venue always knows where it stands (decided with the owner on 2026-11-29)
- i18n/index.ts
- app/_layout.tsx
- error.ts
- server.d.ts
- way-home.test.ts
- convex/admin.ts
- manage/inbox.ts
- Platforms — iOS, Android, Web
- structured-data.ts
- manage/team.ts
- UI consistency: what is still open (2026-11-26)
- Age & alcohol
- i18n/report.ts
- AGENTS.md
- icon-glyphs.web.ts
- tonight.ts
- i18n/visits.ts
- @convex-dev/auth
- MAIL.md
- program.tsx
- knip.json
- components/hours.tsx
- glyphs
- lib/taste.ts
- pick-image.ts
- use-tonight.ts
- android
- utils/site.ts
- Releases and older app builds
- Search and link previews
- confirm/index.tsx
- stageOf

## God Nodes (most connected - your core abstractions)
1. `t` - 738 edges
2. `ThemedText()` - 301 edges
3. `Button()` - 238 edges
4. `convex` - 202 edges
5. `react` - 197 edges
6. `expo-router` - 181 edges
7. `Section()` - 178 edges
8. `Appear()` - 178 edges
9. `react-native` - 178 edges
10. `space` - 152 edges

## Surprising Connections (you probably didn't know these)
- `Convex data access` --references--> `Input`  [INFERRED]
  docs/audit/2026-11-29-code-audit.md → convex/series.ts
- `Full-screen brand moments (2026-11-26)` --references--> `PosterCard()`  [INFERRED]
  docs/design/BRAND.md → src/components/poster.tsx
- `Night reminder (server)` --references--> `liveActivityPayload()`  [INFERRED]
  docs/tech/TRANSIT.md → convex/lib/reminder.ts
- `7. Performance rules` --references--> `useHydrated()`  [INFERRED]
  docs/design/MOTION.md → src/components/motion.tsx
- `Owner decisions` --references--> `sendPush()`  [INFERRED]
  docs/audit/2026-11-29-android-web-ux-audit.md → convex/notify.ts

## Import Cycles
- 2-file cycle: `src/screens/manage/admin/panes.tsx -> src/screens/manage/admin/search/bar.tsx -> src/screens/manage/admin/panes.tsx`
- 2-file cycle: `src/screens/manage/admin/panes.tsx -> src/screens/manage/admin/search/frame.tsx -> src/screens/manage/admin/panes.tsx`
- 2-file cycle: `convex/admin.ts -> convex/manage.ts -> convex/admin.ts`
- 2-file cycle: `convex/crew.ts -> convex/visits.ts -> convex/crew.ts`
- 3-file cycle: `convex/admin.ts -> convex/manage.ts -> convex/finds.ts -> convex/admin.ts`
- 3-file cycle: `src/screens/manage/admin/panes.tsx -> src/screens/manage/admin/search/frame.tsx -> src/screens/manage/admin/search/results.tsx -> src/screens/manage/admin/panes.tsx`

## Communities (197 total, 24 thin omitted)

### Community 0 - "theme.ts"
Cohesion: 0.03
Nodes (113): AgeRoute(), generateMetadata(), HoursThanksRoute(), generateMetadata(), NudgeRoute(), generateMetadata(), WelcomeRoute(), BrandMark() (+105 more)

### Community 1 - "round/page.tsx"
Cohesion: 0.13
Nodes (35): MEET_LEAD_DEFAULT, ROUND_TAGS, ROUND_TAGS_MAX, SIGNS, ActionBar(), CancelledLine(), DetailPage(), DetailSkeleton() (+27 more)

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
Cohesion: 0.09
Nodes (36): expo-location, expo-status-bar, RedeemRoute(), Stepper(), posterMaxScale, sitePicks, DEFAULT_CITY, useNow() (+28 more)

### Community 7 - "convex"
Cohesion: 0.04
Nodes (123): assignTowns(), CHEMNITZ_TOWNS, list, reassignTowns, seedChemnitzTowns, townName(), townNames, townsOf() (+115 more)

### Community 8 - "event-card.tsx"
Cohesion: 0.16
Nodes (44): High, Badge(), CardFrame(), EventMeta(), stubLine(), stubOf(), Teaser, useLargeText() (+36 more)

### Community 9 - "tsconfig.json"
Cohesion: 0.20
Nodes (9): expo/tsconfig.base, compilerOptions, allowImportingTsExtensions, paths, strict, extends, include, @/assets/* (+1 more)

### Community 10 - "build5.py"
Cohesion: 0.12
Nodes (22): add(), ang(), cap(), finger(), hand(), left_n(), lerp(), mark() (+14 more)

### Community 11 - "convex/stock.ts"
Cohesion: 0.08
Nodes (28): count, dayOf(), last30Days(), picks, report, internalQuery, Element, store (+20 more)

### Community 12 - "Welcome to your Expo app 👋"
Cohesion: 0.29
Nodes (6): Get a fresh project, Get started, Join the community, Learn more, Other setup steps, Welcome to your Expo app 👋

### Community 13 - "plans.ts"
Cohesion: 0.08
Nodes (62): byToken(), cleanup, coordsOf(), create, get, Item, itemOf(), mine (+54 more)

### Community 14 - "Section"
Cohesion: 0.05
Nodes (128): ManageDealRoute(), ManageDealNewRoute(), ManageEventRoute(), ManageEventNewRoute(), ManagePlaceRoute(), ManageSeriesRoute(), ManageSeriesNewRoute(), Caption() (+120 more)

### Community 15 - "convex/visits.ts"
Cohesion: 0.10
Nodes (45): noteMates(), addDays(), askable(), asks(), AWAY_M, byEvidence(), COLLECT_HOURS, dedupe() (+37 more)

### Community 16 - "TipAnchorModule.kt"
Cohesion: 0.07
Nodes (3): RichTooltip(), TipAnchorModule, TipSpecRecord

### Community 17 - "CLAUDE.md"
Cohesion: 0.29
Nodes (6): Backend changes, Design, graphify, Ownership, Product, Versioning

### Community 18 - "screens/manage/admin/index.tsx"
Cohesion: 0.11
Nodes (33): AdminInboxRoute(), Chip(), CardKeys, drop(), dropKey(), Entry, EntryOf, Inbox (+25 more)

### Community 19 - "shell.tsx"
Cohesion: 0.04
Nodes (137): Screens, Before launch, Pages, Waitlist, expo-image, Result, WaitlistRoute(), QrCode() (+129 more)

### Community 21 - "Auth & Accounts"
Cohesion: 0.18
Nodes (11): Account deletion, Auth & Accounts, Backend requirement, Buttons per platform, Deployment env vars (`npx convex env set …`), Email limits, Flows, Nudge (+3 more)

### Community 22 - "convex/alerts.ts"
Cohesion: 0.11
Nodes (33): activations(), check, cleanup, perPlace(), placeName(), Activation, Alert, atLimit() (+25 more)

### Community 24 - "appMeta"
Cohesion: 0.07
Nodes (29): generateMetadata(), ErrorBoundary(), generateMetadata(), generateMetadata(), generateMetadata(), ErrorBoundary(), generateMetadata(), ReportRoute() (+21 more)

### Community 25 - "Section"
Cohesion: 0.06
Nodes (72): AdminNumbersRoute(), ManageClaimRoute(), JoinMessagesRoute(), ManageActivityRoute(), ManageGuideRoute(), ManageHomeRoute(), ManageMessagesRoute(), ManageRedemptionsRoute() (+64 more)

### Community 26 - "build4.py"
Cohesion: 0.11
Nodes (30): bounds(), curve(), D(), ellipse(), from_d(), grow(), line(), roundoff() (+22 more)

### Community 27 - "plans.ts"
Cohesion: 0.03
Nodes (161): b64url(), bearer(), liveActivity, post(), challenge, consume, enabled(), record (+153 more)

### Community 28 - "package.json"
Cohesion: 0.03
Nodes (86): { defineConfig }, expoConfig, dependencies, convex@^1.51.0, expo-apple-authentication@~58.0.3, expo-calendar@~58.0.8, expo-clipboard@~58.0.4, expo-dev-client@~58.0.22 (+78 more)

### Community 29 - "Appear"
Cohesion: 0.09
Nodes (44): api, TIERS, Admin screens, Programm (event form), MenuPill(), Appear(), LatLng, useCity() (+36 more)

### Community 30 - "match.ts"
Cohesion: 0.08
Nodes (32): importOsm, bestEvent(), bestPlace(), CLOSE_MS, EventLike, eventMatch(), Field, FIELDS (+24 more)

### Community 31 - "lib/surprise.ts"
Cohesion: 0.08
Nodes (31): build(), buildEvening(), Evening, Leg, legBetween(), meters(), Options, pick() (+23 more)

### Community 32 - "manage/page.tsx"
Cohesion: 0.05
Nodes (86): fill(), Components — one of each, Feedback: one rule per outcome, Motion vocabulary, Native adoptions (iOS), Sheet, Motion vocabulary, AdminDropRoute() (+78 more)

### Community 33 - "convex/series.ts"
Cohesion: 0.08
Nodes (52): audience(), eventChanged(), flush, isPublic(), stateOf(), isClaimable(), marksUnseen(), needsReview() (+44 more)

### Community 34 - "Brand — mitda"
Cohesion: 0.18
Nodes (11): Brand — mitda, Category colours (owner, 2026-11-27), Colour, Full-screen brand moments (2026-11-26), Mail (2026-11-28), Name & line, Open, Personality (+3 more)

### Community 35 - "utils/tips.ts"
Cohesion: 0.10
Nodes (31): TipSpot(), PlanBar(), WelcomeCard(), addToPlan(), useAddToPlan(), byKind(), listeners, places (+23 more)

### Community 36 - "map/index.tsx"
Cohesion: 0.18
Nodes (22): ErrorBoundary(), generateMetadata(), MapRoute(), MapControl(), LocateButton(), NearHint(), Floating(), enable() (+14 more)

### Community 37 - "reader-check.mjs"
Cohesion: 0.15
Nodes (16): dir, euros(), FIELDS, fieldsOf(), fromLabel(), JOBS, local(), [model, thinkingLevel, only, asJson] (+8 more)

### Community 38 - "Button"
Cohesion: 0.07
Nodes (82): Role, ROLES, Component map, AdminContentRoute(), AdminPlaceRoute(), ManageTeamRoute(), Button(), openLink() (+74 more)

### Community 39 - "build7.py"
Cohesion: 0.11
Nodes (15): save(), svg(), word(), wordmark(), ymax(), board(), fills(), glyph() (+7 more)

### Community 40 - "redemptions.ts"
Cohesion: 0.10
Nodes (44): crewsOf(), recompute, tonight(), deviceStatus(), activated(), dealCap(), guestLimit(), locationVerdict() (+36 more)

### Community 41 - "categoryColor"
Cohesion: 0.11
Nodes (45): expo-maps, maplibre-gl, EventMap(), AREA_ALPHA, EventMap(), EventMapProps, EventMap(), none (+37 more)

### Community 42 - "Logo — mitda"
Cohesion: 0.18
Nodes (10): Anatomy, Decided, Editing the logo, Files, Logo — mitda, Parked (backup), Rejected, Rules for the hand (owner feedback) (+2 more)

### Community 43 - "Transit — "Wie komm ich heim?""
Cohesion: 0.14
Nodes (14): Algorithm: "last connection home", Caching and ids, Data, Engine: self-hosted MOTIS, Failure behaviour, First release, Keeping answers correct (freshness), Later (+6 more)

### Community 44 - "Architecture (proposal)"
Cohesion: 0.20
Nodes (10): Organizer, Architecture (proposal), Auth model, Background job rules, Compliance checklist (must exist before public launch), Components, Local development, Location (+2 more)

### Community 46 - "Weather-aware Suggestions"
Cohesion: 0.25
Nodes (8): Classification per time window, Data requirement, Data source, Failure behaviour, Implementation (v1, 2026-11-26), Pipeline, Ranking effect, Weather-aware Suggestions

### Community 48 - "build6.py"
Cohesion: 0.19
Nodes (14): board(), both(), clearance(), seg(), flat(), icon(), in_tile(), in_word() (+6 more)

### Community 49 - "surprise/index.tsx"
Cohesion: 0.05
Nodes (80): CITY_TZ, Voting (v3, 2026-11-27), Voting v4 (2026-11-27), expo-linking, AppAuthReturn(), MagicLinkRoute(), AddToCalendar(), keyFor() (+72 more)

### Community 50 - "picks.tsx"
Cohesion: 0.11
Nodes (15): isAllAges(), Ask, ASKS, Event, heroProofs(), Proof, got(), Categorised (+7 more)

### Community 51 - "with"
Cohesion: 0.06
Nodes (34): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+26 more)

### Community 52 - "with"
Cohesion: 0.08
Nodes (25): env, runs-on, steps, timeout-minutes, EXPO_PUBLIC_CONVEX_HTTP_URL, EXPO_PUBLIC_CONVEX_SITE_URL, EXPO_PUBLIC_CONVEX_URL, EXPO_PUBLIC_WEB_URL (+17 more)

### Community 53 - "Funde — new events and places, found automatically"
Cohesion: 0.14
Nodes (14): Discarding a find (`finds.discard`), Duplicates (`convex/lib/match.ts`, tested), Filling in and adding by hand (`finds.saveEvent`), Funde — new events and places, found automatically, Merging (`convex/merge.ts`), Pictures, Places, Publishing without review (+6 more)

### Community 54 - "utils/seo.ts"
Cohesion: 0.14
Nodes (19): EveningRoute(), generateMetadata(), generateMetadata(), InviteRoute(), generateMetadata(), ListRoute(), RoundRoute(), ShareRoute() (+11 more)

### Community 55 - "feed/index.tsx"
Cohesion: 0.08
Nodes (38): PICK_KINDS, PICK_STEPS, PickKind, pickReport(), pickStep(), pickRail(), Pick counts, LinkCardData (+30 more)

### Community 56 - "Hype: social proof without numbers"
Cohesion: 0.17
Nodes (12): Admin, Deals, Deliberately not built, Heute was los, How "hyped" is decided, Hype: social proof without numbers, Live signals, Not built (+4 more)

### Community 58 - "lib/hype.ts"
Cohesion: 0.12
Nodes (16): Entry, FLOOR, HALF_LIFE, HYPE, Hype, HypeOverride, levels(), NEW_FOR (+8 more)

### Community 60 - "format.ts"
Cohesion: 0.11
Nodes (21): 4. Client performance (React Native and web), Low, Medium, Companion(), EveningCard(), dateFmt, dateNumFmt, dayFmt (+13 more)

### Community 62 - "Product Marketing Context — mitda"
Cohesion: 0.12
Nodes (17): Age & alcohol in marketing, Brand Voice, Changelog, Competitive Landscape, Customer Language, Differentiation, Goals, Learnings (+9 more)

### Community 63 - "convex/manage.ts"
Cohesion: 0.04
Nodes (104): imageLink(), placeText(), updatePlace, createPlace, setDetail, askDetail(), eventFromFact(), nightAge() (+96 more)

### Community 64 - "The public site: start page, about, venues"
Cohesion: 0.20
Nodes (10): Counting, Layout and tokens, Motion, Poster by the clock, Proof without numbers we don't have, Rules for the copy, The public site: start page, about, venues, The start page, top to bottom (+2 more)

### Community 65 - "guest.ts"
Cohesion: 0.09
Nodes (23): expo-secure-store@~58.0.3, expo-sqlite@~58.0.18, expo-secure-store, expo-sqlite, device, answers, device, UNKNOWN (+15 more)

### Community 66 - "redemptions.ts"
Cohesion: 0.12
Nodes (22): dealAgeMin(), checkId(), CLAIM_MS, DealRules, Fix, FIX_MAX_AGE_MS, holdsSpot(), Limit (+14 more)

### Community 67 - "load-test.mjs"
Cohesion: 0.12
Nodes (23): all, argv, CITY, errors, fail(), flag(), guest(), ipOf() (+15 more)

### Community 68 - "store"
Cohesion: 0.15
Nodes (17): Age pools, Attestation (App Attest / Play Integrity), Deals, Devices, Fraud alerts (admins only), Open, Security, fraud and abuse, Sign-in emails (+9 more)

### Community 69 - "lib/again.ts"
Cohesion: 0.14
Nodes (19): offer, again(), AHEAD, Candidate, Liked, LikedPlace, MAX, night() (+11 more)

### Community 70 - "use-city.ts"
Cohesion: 0.14
Nodes (15): generateMetadata(), hasListings(), Region, setCity(), slug, initial, read(), refresh() (+7 more)

### Community 71 - "legs.ts"
Cohesion: 0.27
Nodes (8): LegAnswer, arrival(), Ok, ok(), Options, smartMode(), none, unknown

### Community 72 - "build2.py"
Cohesion: 0.29
Nodes (7): face(), lockup(), m_path(), save(), stickers(), svg(), wordmark_units()

### Community 73 - "build3.py"
Cohesion: 0.29
Nodes (5): card(), save(), svg(), symbol(), word()

### Community 75 - "findStats.ts"
Cohesion: 0.21
Nodes (13): countFind(), creatorOf(), edited(), isFix(), name(), noteEdit(), Said, same() (+5 more)

### Community 76 - "de.ts"
Cohesion: 0.11
Nodes (24): de, en, de, en, de, en, de, en (+16 more)

### Community 77 - "cut_saxony.py"
Cohesion: 0.26
Nodes (8): cut(), stop_times(), fields(), inside(), rows(), write(), CutSaxony, table()

### Community 78 - "ref_node_assert"
Cohesion: 0.07
Nodes (20): appReturnUrl(), known, T, D, NotifyKind, KINDS, week, manager (+12 more)

### Community 79 - "Testing on real devices (no developer accounts)"
Cohesion: 0.29
Nodes (6): Android: GitHub Actions, Android: local build on Windows, Checking the standalone (Release) app without a phone, Daily loop (both platforms), iOS: GitHub Actions + Feather, Testing on real devices (no developer accounts)

### Community 80 - "Android and web: design and UX audit, what is still open (2026-11-29)"
Cohesion: 0.40
Nodes (4): Android and web: design and UX audit, what is still open (2026-11-29), Not checked on a device yet (Android), Not covered by the audit at all, Owner decisions

### Community 82 - "Venue & Admin Dashboard ("Mein Place")"
Cohesion: 0.25
Nodes (8): Assumptions to validate, Data, Flows, Not in v1 (and why), Repeating events, Shape, Trust and review, Venue & Admin Dashboard ("Mein Place")

### Community 83 - "manage/index.ts"
Cohesion: 0.07
Nodes (20): de, en, de, en, de, en, de, en (+12 more)

### Community 84 - "lib/journey.ts"
Cohesion: 0.23
Nodes (9): profileDone(), Stage, STAGES, base, full, Venue, waitingOn(), Gap (+1 more)

### Community 85 - "timetable"
Cohesion: 0.12
Nodes (16): sn, geocoding, osm, osr_footpath, reverse_geocoding, url, path, rt (+8 more)

### Community 86 - "Skeleton"
Cohesion: 0.25
Nodes (15): Shared layer: gaps found during migration, Skeleton(), SwipeAction(), useAge(), Drop(), EveningPage(), shareText(), spot() (+7 more)

### Community 87 - "time.ts"
Cohesion: 0.03
Nodes (142): coverageOf(), build(), tick, today, action, attachLiveActivity, check, create (+134 more)

### Community 88 - "TipAnchorModule.swift"
Cohesion: 0.10
Nodes (9): ActivityKit, ExpoModulesCore, HeimwegLiveModule, AnchorTip, TipAnchorModule, TipSpecRecord, SwiftUI, TipKit (+1 more)

### Community 89 - "place/index.tsx"
Cohesion: 0.12
Nodes (45): Client UI and hooks, EventRoute(), AwarenessList(), SectionHeader(), DecisionLine(), DetailEyebrow(), DetailFooter(), DetailMissing() (+37 more)

### Community 90 - "heimweg.android.ts"
Cohesion: 0.09
Nodes (45): Shortcuts and open points, accentHex, Baked, BAKED_PLACEHOLDER, HeimwegLayout(), HeimwegProps, activeHeimweg(), endHeimweg() (+37 more)

### Community 91 - "use-heimweg.ts"
Cohesion: 0.12
Nodes (28): get, toHeimwegState(), expo-constants@~58.0.16, expo-notifications@~58.1.10, expo-constants, expo-notifications, canRemind(), connectionOf() (+20 more)

### Community 92 - "Legal texts"
Cohesion: 0.40
Nodes (5): Decisions (owner, 2026-11-26), Legal texts, Open before launch, Reports, What the texts cover, and why

### Community 93 - "Foundations — Tokens & Brand Layer"
Cohesion: 0.15
Nodes (13): Brand colors (hook-only: `useBrand()`), Brand display font, Brand layer: where "playful" lives, Color, Elevation, Foundations — Tokens & Brand Layer, Icons, Imagery (+5 more)

### Community 94 - "convex/rounds.ts"
Cohesion: 0.06
Nodes (101): again, cleanup, crewOf(), eventLine(), joinOut, list, matesOf(), namesOf() (+93 more)

### Community 95 - "+middleware.ts"
Cohesion: 0.23
Nodes (12): middleware(), MOVED, sitemap(), unstable_settings, indexLive, day(), robotsTxt(), sitemapXml() (+4 more)

### Community 96 - "convex/card.tsx"
Cohesion: 0.18
Nodes (14): day, og, PAGES, photo(), Poster(), ready, render, require (+6 more)

### Community 97 - "Venue dashboard screens ("Mein Place")"
Cohesion: 0.31
Nodes (7): Form kit (`@/components/form`), Routes (`src/app/manage/**` = thin files, screens live here), Screen pattern, Strings and errors, Venue dashboard screens ("Mein Place"), formatEuro(), parseEuro()

### Community 98 - "lib/live.ts"
Cohesion: 0.21
Nodes (14): ALMOST_GONE_MAX, ALMOST_GONE_SHARE, almostGone(), CLOSING_SOON_MIN, commitments(), dealLeft(), eventPhase(), STARTING_SOON (+6 more)

### Community 99 - "round-live.android.ts"
Cohesion: 0.11
Nodes (30): ROUND_BAKED_PLACEHOLDER, RoundBaked, RoundLayout(), RoundProps, parseRoundData(), ROUND_STORE_KEY, RoundLabels, roundLabels() (+22 more)

### Community 101 - "ux-drive.mjs"
Cohesion: 0.08
Nodes (21): AI personas (UX), Load (backend), Simulated users: AI personas and load, connect(), launchChrome(), lock, [path = 'hallo', out = 'shot.png', ...rest], profile (+13 more)

### Community 102 - "lib/attest.ts"
Cohesion: 0.27
Nodes (11): verify, AAGUID_DEV, AAGUID_PROD, cbor(), checkPlayVerdict(), NONCE_EXT, PlayVerdict, sha256() (+3 more)

### Community 103 - "run.sh"
Cohesion: 0.83
Nodes (3): serve(), run.sh script, update()

### Community 104 - "Admin area v3: inbox, venues, conversations"
Cohesion: 0.18
Nodes (11): Admin area v3: inbox, venues, conversations, As built (2026-11-29), Conversations, Data, Digest, Inbox, Known limits, Rework of 2026-11-30 (owner: "edit everything natively, fewer jumps") (+3 more)

### Community 105 - "ics.ts"
Cohesion: 0.24
Nodes (8): RFC-5545, addToCalendar(), CalendarEntry, icsFor(), entry, stamp, text(), utc()

### Community 106 - "screens/manage/admin/finds.tsx"
Cohesion: 0.12
Nodes (39): AdminSourceRoute(), ManageEventsRoute(), ListRow(), AdminFinds(), AdminSource(), category(), changes(), editPath() (+31 more)

### Community 108 - "auth.ts"
Cohesion: 0.08
Nodes (25): allowedRedirectOrigins, appleKeysFetchedAt, appleNative, auth, Bindable, completeSignInWithApple, completeSignInWithGoogle, NativeCtx (+17 more)

### Community 109 - "Launch checklist — mitda"
Cohesion: 0.17
Nodes (12): 0. Order, 1. What to buy, 2. Free accounts and registrations, 3. Legal, 4. Production server, 5. App and repo changes for production, 6. Store listings, 7. Content (+4 more)

### Community 110 - "mail.ts"
Cohesion: 0.33
Nodes (8): a(), C, esc(), Fine, LEGAL, Mail, render(), safeUrl()

### Community 111 - "Sharing & Voting"
Cohesion: 0.29
Nodes (7): Deep links (mitda.de), Guest voting, Measuring, Option A — vote link, Option B — image & text, Share sheet: two options, clear hierarchy, Sharing & Voting

### Community 112 - "mine.tsx"
Cohesion: 0.20
Nodes (16): generateMetadata(), FollowingScreen(), segment, SettingsScreen(), CrewVisibleSwitch(), setHapticsEnabled(), Appearance, applyAppearance() (+8 more)

### Community 113 - "use-visit-hint.ts"
Cohesion: 0.16
Nodes (18): wasAway(), wasNear(), removeUserVisits(), Code, Data, Hints, Nochmal?, Open (+10 more)

### Community 114 - "use-near.ts"
Cohesion: 0.15
Nodes (21): core(), localityOf(), metersApart, metersToRegion(), nearestRegion(), Point, towns, townOf() (+13 more)

### Community 116 - "convex/threads.ts"
Cohesion: 0.06
Nodes (62): accept, Attachment, attachments, fail, fetch, file, get, keep (+54 more)

### Community 117 - "liveActivityKit"
Cohesion: 0.32
Nodes (6): liveActivityKit(), firstToken(), done(), getFactory(), register(), start()

### Community 118 - "model.ts"
Cohesion: 0.31
Nodes (8): About, ABOUT_KINDS, aboutPath(), byDay(), mergeMessages(), one(), parseAbout(), noon

### Community 119 - "api-check.mjs"
Cohesion: 0.20
Nodes (6): baseline, baselinePath, { breaking, info }, current, entries, root

### Community 120 - "brand-assets.mjs"
Cohesion: 0.20
Nodes (4): canvas(), inner(), require, require

### Community 121 - "t"
Cohesion: 0.04
Nodes (87): generateMetadata(), BannedRoute(), generateMetadata(), BlockedRoute(), generateMetadata(), generateMetadata(), FollowRoute(), generateMetadata() (+79 more)

### Community 122 - "lib/age.ts"
Cohesion: 0.39
Nodes (7): ADULT_CATEGORIES, ageAt(), dealFor(), fitsAge(), Code, planText(), optionPrice()

### Community 123 - "extract.ts"
Cohesion: 0.08
Nodes (64): BROWSER, detail, DETAIL_SCHEMA, Element, failed, OSM_CATEGORY, OVERPASS, PLACE_KINDS (+56 more)

### Community 124 - "filters.ts"
Cohesion: 0.07
Nodes (39): EVENING_H, FeedRange, generateMetadata(), generateMetadata(), FilterSheet(), dayOptions(), emit(), FACT_FLAGS (+31 more)

### Community 125 - "env"
Cohesion: 0.05
Nodes (36): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+28 more)

### Community 126 - "ThemedText"
Cohesion: 0.04
Nodes (118): expo-symbols, AvatarStack(), pictureFor(), pictures, Card(), cardSurface, DealLine(), CardAction (+110 more)

### Community 127 - "convex_generated_server_queryctx"
Cohesion: 0.19
Nodes (13): MAX_MANY, MAX_WALK_S, Near, NEAR_M, nearby(), oneToManyUrl(), Spot, a (+5 more)

### Community 128 - "tip-anchor/index.ts"
Cohesion: 0.18
Nodes (10): HeimwegLive, HeimwegLiveNative, native, TipAnchor(), TipAnchorProps, TipSpec, expo@~58.1.0, expo-widgets@~58.0.30 (+2 more)

### Community 129 - "api-diff.test.mjs"
Cohesion: 0.22
Nodes (9): accepts(), diffApi(), diffArgs(), same(), args(), check(), fn(), num (+1 more)

### Community 130 - "store"
Cohesion: 0.15
Nodes (13): After the answer: the offer, Android: the plan rides through Play, App banner: the rest of the web app, Conversion: from the vote link to the app, Funnel, `/get`: the smart link, Link preview and smart banner, Store links: two env vars (+5 more)

### Community 131 - "Error reports (GlitchTip)"
Cohesion: 0.33
Nodes (5): Error reports (GlitchTip), Not covered, Setting it up, Source maps (open), What a report holds, and what never does

### Community 132 - "dataModel.d.ts"
Cohesion: 0.40
Nodes (4): DataModel, Doc, Id, TableNames

### Community 133 - "Touchable"
Cohesion: 0.05
Nodes (70): @expo/ui, Entry, ChipProps, DayStrip(), DayStrip(), DayStripProps, IconButton(), below() (+62 more)

### Community 134 - "why-sheet.tsx"
Cohesion: 0.17
Nodes (13): LESS, PICK_MIN, rank(), Rankable, Ranked, Reason, seenKey(), mikwe (+5 more)

### Community 135 - "Ranking: what gets to whom"
Cohesion: 0.29
Nodes (7): Admin, Measuring it, Not built yet, Principle, Ranking: what gets to whom, What the user sees (Entdecken), Where it runs

### Community 136 - "convex/links.ts"
Cohesion: 0.09
Nodes (43): htmlOf(), overpass(), page(), read, fetchChecked(), fetchableUrl(), cleanLink(), decodeEntities() (+35 more)

### Community 137 - "entry.ts"
Cohesion: 0.33
Nodes (7): Geo, PlaceRoute(), savedCity(), cityName(), DEFAULT_CITY_NAME, mapsQuery(), openPlaceInMaps()

### Community 138 - "version-check.mjs"
Cohesion: 0.26
Nodes (9): isExpoServer(), mine, servers, git(), isSemver(), main(), SHIPS, ships() (+1 more)

### Community 139 - "social/index.ts"
Cohesion: 0.17
Nodes (8): de, en, de, en, de, en, de, en

### Community 140 - "Design System — Index & Rules"
Cohesion: 0.22
Nodes (9): Design System — Index & Rules, Named anti-patterns (reject in review), Owner decisions (2026-11-25), Owner decisions (2026-11-26), Owner decisions (2026-11-27), Personality, Review checklist (before calling a screen done), The golden rules (+1 more)

### Community 141 - "Motion & Haptics"
Cohesion: 0.17
Nodes (12): 1. Should it animate?, 2. Tokens, 3. Transitions, 4. Press & gesture feedback, 6. Reduced motion & accessibility, 7. Performance rules, Delight moments, Motion & Haptics (+4 more)

### Community 142 - "convex/team.ts"
Cohesion: 0.13
Nodes (25): membershipOf(), requireRole(), roleCovers(), INVITE_TTL, isLastOwner(), acceptInvite, createInvite, invite (+17 more)

### Community 143 - "System Integration"
Cohesion: 0.22
Nodes (9): Build mode, MVP: baseline, MVP: home-screen widgets, MVP: Live Activities (iOS) / Live Updates (Android), Permissions etiquette, Post-MVP (documented, not built), Quick actions (built 2026-11-27), System Integration (+1 more)

### Community 144 - "Building blocks"
Cohesion: 0.13
Nodes (28): isTonight(), Building blocks, useAddToCalendar(), useToast(), CrewScreen(), CrewTonight(), tonightOf(), usePlanActions() (+20 more)

### Community 145 - "round-core.ts"
Cohesion: 0.14
Nodes (22): LIVE_NAME, liveEndsAt(), liveWindow(), parseRoundPush(), roundLivePayload(), RoundLiveState, safe(), state (+14 more)

### Community 146 - "lib/hours.ts"
Cohesion: 0.16
Nodes (19): now, Clock, clock, covers(), formatRanges(), Hours, HoursState, hoursState() (+11 more)

### Community 148 - "round-live-sync.tsx"
Cohesion: 0.39
Nodes (10): endRoundLive(), onRoundActivityToken(), roundLiveSaved(), roundLiveShown(), roundLiveSupported(), startRoundLive(), queue, RoundLiveSync() (+2 more)

### Community 149 - "use-legs.ts"
Cohesion: 0.24
Nodes (11): answers, Ask, carried(), keyOf(), LegAsk, LegOptions, minute(), ok() (+3 more)

### Community 150 - "convex/stock.ts"
Cohesion: 0.17
Nodes (16): fromCommons(), Meta, Page, pickStock(), plain(), searchUrl(), Stock, termFor() (+8 more)

### Community 151 - "Social"
Cohesion: 0.14
Nodes (14): Changes to events, Code, Crew, Data, Friend signals, Listen, Look, Offene Runde (+6 more)

### Community 153 - "Data Model (proposal)"
Cohesion: 0.25
Nodes (8): Awareness signals, Core entities, Data Model (proposal), Deal, Opening hours, Programme, Regions, Visibility rules

### Community 154 - "updates"
Cohesion: 0.18
Nodes (10): patterns, expo, interval, updates, directory, groups, open-pull-requests-limit, package-ecosystem (+2 more)

### Community 155 - "manage/hours.tsx"
Cohesion: 0.20
Nodes (22): DAYS, Draft, byDate(), copyDay(), dateLabel(), datesBetween(), defaultRanges(), Exceptions (+14 more)

### Community 156 - "account/edit.tsx"
Cohesion: 0.16
Nodes (15): 5. Haptics, generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), ask(), HoldToConfirm(), useScreenReader() (+7 more)

### Community 157 - "Presse & Posts — articles and Instagram/TikTok posts"
Cohesion: 0.40
Nodes (5): Not built, Presse & Posts — articles and Instagram/TikTok posts, Risks, What people see, Who adds links

### Community 159 - "error-reports.ts"
Cohesion: 0.13
Nodes (12): config, { getSentryExpoConfig }, waiting, @sentry/react-native@~8.28.1, @sentry/react-native, errorOptions, early, hold() (+4 more)

### Community 160 - "Rework v2 (decided with the owner on 2026-11-26)"
Cohesion: 0.25
Nodes (8): Awareness signals, House organizer, Known limits (v2), New code, Redemption (claim, then activate in front of staff), Review, Rework v2 (decided with the owner on 2026-11-26), Wochenend-Drop

### Community 161 - "scripts"
Cohesion: 0.17
Nodes (12): scripts, android, api:check, api:save, deploy:backend, ios, kill:expo, lint (+4 more)

### Community 162 - ""Überrasch mich" — Evening Builder (+ Kneipentour preset)"
Cohesion: 0.25
Nodes (8): Failure behaviour, Implementation (v1, 2026-11-26), Inputs, Kneipentour (not a prominent feature), Output → existing flows, Reuse, v3 (2026-11-28), "Überrasch mich" — Evening Builder (+ Kneipentour preset)

### Community 163 - "web-server.mjs"
Cohesion: 0.13
Nodes (16): RFC-9110, cacheControl(), COMPRESSIBLE, etagOf(), notModified(), pickEncoding(), brotli, client (+8 more)

### Community 164 - "Rework v3: a venue always knows where it stands (decided with the owner on 2026-11-29)"
Cohesion: 0.25
Nodes (8): A request that waits (2026-11-29), Deal form, Join, Known limits (v3), Opening hours editor, Pictures, Profile gaps, Rework v3: a venue always knows where it stands (decided with the owner on 2026-11-29)

### Community 165 - "i18n/index.ts"
Cohesion: 0.06
Nodes (93): Known and not fixed, Roles, expo-glass-effect, expo-router, react, react-native, react-native-gesture-handler, react-native-reanimated (+85 more)

### Community 166 - "app/_layout.tsx"
Cohesion: 0.09
Nodes (24): @expo-google-fonts/dm-sans@^0.4.2, @expo-google-fonts/unbounded@^0.4.1, @expo-google-fonts/dm-sans, @expo-google-fonts/unbounded, ErrorBoundary(), RootLayout(), unstable_settings, ClaimGuestVotes() (+16 more)

### Community 168 - "server.d.ts"
Cohesion: 0.25
Nodes (6): ActionCtx, DatabaseReader, DatabaseWriter, Env, MutationCtx, QueryCtx

### Community 169 - "way-home.test.ts"
Cohesion: 0.25
Nodes (8): Connection, SwipeAway(), leave(), HomeCheck, homeCheck(), LEAVE_BUFFER_MS, last, NOW

### Community 170 - "convex/admin.ts"
Cohesion: 0.03
Nodes (184): allPlaces(), approveAllFrom, approvedEdit(), approveRequest, auditLog, cityEvents(), dealOut(), decide() (+176 more)

### Community 172 - "Platforms — iOS, Android, Web"
Cohesion: 0.33
Nodes (6): Liquid Glass rules, Material 3 Expressive rules (Android), Navigation structure, Platform targets, Platforms — iOS, Android, Web, Web rules

### Community 173 - "structured-data.ts"
Cohesion: 0.14
Nodes (20): Metadata, FONT_CSS, FONTS, has(), Root(), SITE_LD, address(), clip() (+12 more)

### Community 175 - "UI consistency: what is still open (2026-11-26)"
Cohesion: 0.33
Nodes (6): Layering, Look or behaviour that changed as a side effect (decide: keep or restore), Needs a look on a real device (iOS 26, an older iOS, Android, web; light and dark), Spec still ahead of the code, Tokens still missing, UI consistency: what is still open (2026-11-26)

### Community 176 - "Age & alcohol"
Cohesion: 0.50
Nodes (4): Age & alcohol, Data, Open, Rules

### Community 178 - "AGENTS.md"
Cohesion: 0.29
Nodes (6): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules, Link

### Community 182 - "@convex-dev/auth"
Cohesion: 0.22
Nodes (7): app, @convex-dev/auth@^2.1.0, @convex-dev/auth, generateMetadata(), SetupRoute(), SIGN_IN, useHeldOpen()

### Community 183 - "MAIL.md"
Cohesion: 0.40
Nodes (4): Mail, One shape, The logo, The mails

### Community 184 - "program.tsx"
Cohesion: 0.29
Nodes (6): groupProgram(), isLive(), ProgramDay, Slot, slotEnd(), slots

### Community 185 - "knip.json"
Cohesion: 0.50
Nodes (3): entry, project, $schema

### Community 186 - "components/hours.tsx"
Cohesion: 0.31
Nodes (9): Range, HoursPlace, span(), time(), useLookUp(), weekday(), notifiedNoHours(), saveNotifiedNoHours() (+1 more)

### Community 188 - "lib/taste.ts"
Cohesion: 0.43
Nodes (5): WEIGHT, TASTE_FULL, tasteOf(), TasteSignal, weight()

### Community 189 - "pick-image.ts"
Cohesion: 0.33
Nodes (6): expo-file-system@~58.0.15, expo-image-picker@~58.0.10, expo-file-system, expo-image-picker, pickImage(), storageId()

### Community 190 - "use-tonight.ts"
Cohesion: 0.48
Nodes (6): DealBox(), Busy, dealState(), Window, startsInMin(), validNow()

### Community 191 - "android"
Cohesion: 0.50
Nodes (4): exclude, android, expo, autolinking

### Community 192 - "utils/site.ts"
Cohesion: 0.33
Nodes (5): CONVEX_HTTP, WEB_ORIGIN, appAuthReturnUrl, postVote(), VoteError

### Community 193 - "Releases and older app builds"
Cohesion: 0.33
Nodes (6): 1. The rule: compatible backend, deployed first, 2. Minimum version: the update screen, 3. EAS Update: JS fixes without the store, 4. Version numbers (semver), 5. The API check, Releases and older app builds

### Community 194 - "Search and link previews"
Cohesion: 0.33
Nodes (6): Preview pictures, Search and link previews, Shortcuts and open points, Sitemap and robots, Structured data, What is indexed

### Community 195 - "confirm/index.tsx"
Cohesion: 0.60
Nodes (3): ConfirmSheet(), clearConfirm(), pendingConfirm

### Community 196 - "stageOf"
Cohesion: 0.50
Nodes (4): stageOf(), Code map, Venues, Where a venue stands

## Knowledge Gaps
- **13 isolated node(s):** `RFC-5545`, `RFC-3834`, `RFC-9110`, `glyphs`, `RFC-5322` (+8 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1513 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **24 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `t` connect `t` to `theme.ts`, `round/page.tsx`, `Touchable`, `live.tsx`, `event-card.tsx`, `entry.ts`, `plans.ts`, `Section`, `Building blocks`, `screens/manage/admin/index.tsx`, `shell.tsx`, `appMeta`, `Section`, `manage/hours.tsx`, `account/edit.tsx`, `Appear`, `manage/page.tsx`, `utils/tips.ts`, `map/index.tsx`, `i18n/index.ts`, `app/_layout.tsx`, `Button`, `categoryColor`, `surprise/index.tsx`, `utils/seo.ts`, `@convex-dev/auth`, `feed/index.tsx`, `components/hours.tsx`, `format.ts`, `use-tonight.ts`, `use-city.ts`, `Skeleton`, `time.ts`, `place/index.tsx`, `heimweg.android.ts`, `use-heimweg.ts`, `round-live.android.ts`, `screens/manage/admin/finds.tsx`, `mine.tsx`, `lib/age.ts`, `filters.ts`, `ThemedText`?**
  _High betweenness centrality (0.132) - this node is a cross-community bridge._
- **What connects `RFC-5545`, `RFC-3834`, `RFC-9110` to the rest of the system?**
  _13 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `theme.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.030691530691530692 - nodes in this community are weakly interconnected._
- **Why does `convex` connect `plans.ts` to `theme.ts`, `round/page.tsx`, `dataModel.d.ts`, `Touchable`, `live.tsx`, `convex`, `convex/links.ts`, `event-card.tsx`, `convex/stock.ts`, `plans.ts`, `convex/team.ts`, `convex/visits.ts`, `Section`, `Building blocks`, `screens/manage/admin/index.tsx`, `shell.tsx`, `round-live-sync.tsx`, `use-legs.ts`, `Section`, `package.json`, `Appear`, `account/edit.tsx`, `manage/page.tsx`, `convex/series.ts`, `map/index.tsx`, `i18n/index.ts`, `app/_layout.tsx`, `Button`, `server.d.ts`, `redemptions.ts`, `convex/admin.ts`, `categoryColor`, `surprise/index.tsx`, `@convex-dev/auth`, `feed/index.tsx`, `utils/seo.ts`, `use-tonight.ts`, `convex/manage.ts`, `utils/site.ts`, `guest.ts`, `load-test.mjs`, `store`, `use-city.ts`, `time.ts`, `place/index.tsx`, `use-heimweg.ts`, `convex/rounds.ts`, `convex/card.tsx`, `screens/manage/admin/finds.tsx`, `auth.ts`, `mine.tsx`, `use-visit-hint.ts`, `convex/threads.ts`, `t`, `extract.ts`, `ThemedText`?**
  _High betweenness centrality (0.122) - this node is a cross-community bridge._
- **Should `round/page.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.13333333333333333 - nodes in this community are weakly interconnected._
- **Why does `Components — one of each` connect `manage/page.tsx` to `Building blocks`, `shell.tsx`, `SITE.md`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Should `expo` be split into smaller, more focused modules?**
  _Cohesion score 0.043478260869565216 - nodes in this community are weakly interconnected._