# Graph Report - chems  (2026-11-28)

## Corpus Check
- 588 files · ~429,419 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 10 file(s) not represented in the graph (top: (none) 5, .podspec 2, .example 1)

## Summary
- 4023 nodes · 16259 edges · 150 communities (132 shown, 18 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 400 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `ea844910`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- t
- convex
- PRODUCT.md
- expo
- backend
- Product Brief — "Chems" (working title)
- hero.tsx
- list/index.tsx
- site-shot.mjs
- tsconfig.json
- build5.py
- mine.tsx
- Welcome to your Expo app 👋
- convex/manage.ts
- plan-tray.ts
- convex/visits.ts
- TipAnchorModule.kt
- CLAUDE.md
- dependencies
- convex/drop.ts
- design/README.md
- Auth & Accounts
- convex/alerts.ts
- SKILL.md
- feed.ts
- surprise/index.tsx
- build4.py
- screens/manage/admin/queue.tsx
- package.json
- convex/lists.ts
- Button
- convex/series.ts
- lib/stock.ts
- form.tsx
- reminder.ts
- heimweg.ios.ts
- lib/again.ts
- deals.ts
- devDependencies
- build7.py
- react-native
- lib/transit.ts
- Logo — mitda
- Transit — "Wie komm ich heim?"
- Architecture (proposal)
- TipAnchorView
- Weather-aware Suggestions
- HeimwegLiveModule.kt
- build6.py
- access.ts
- convex/changes.ts
- with
- with
- map-pins.ts
- Sharing & Voting
- use-near.ts
- homeReminders.ts
- TipAnchorView
- Venue & Admin Dashboard ("Mein Laden")
- { signOut, refreshSession, isAuthenticated }
- t
- app-store.web.ts
- Product Marketing Context — mitda
- schema.ts
- react
- legal/index.tsx
- redemptions.ts
- manage/page.tsx
- format.ts
- heimweg-core.ts
- de.ts
- ics.ts
- build2.py
- build3.py
- Context
- lib/hype.ts
- ThemedText
- cut_saxony.py
- System Integration
- Testing on real devices (no developer accounts)
- ref_node_assert
- HeimwegNotifier.kt
- Hype: social proof without numbers
- manage/index.ts
- lib/hours.ts
- timetable
- heimweg.android.ts
- picks.tsx
- social/index.ts
- feed/index.tsx
- lib/transit.ts
- use-heimweg.ts
- Legal texts
- filters.ts
- share/index.tsx
- convex/funnel.ts
- home/index.tsx
- Motion & Haptics
- convex/links.ts
- Foundations — Tokens & Brand Layer
- .mcp.json
- app-links.ts
- content/events.tsx
- run.sh
- lib/awareness.ts
- Social
- The public site: start page, about, venues
- AGENTS.md
- Launch checklist — mitda
- lib/program.test.ts
- Brand — mitda
- UI consistency: what is still open (2026-11-26)
- screens/manage/admin/content.tsx
- picks.tsx
- event-card.tsx
- server.d.ts
- fetchableUrl
- push.ts
- expo
- i18n/less.ts
- Age & alcohol
- start.ts
- i18n/site.ts
- Data Model (proposal)
- lib/surprise.ts
- i18n/tips.ts
- deal-box.tsx
- attestNode.ts
- Section
- app-store.ts
- app/_layout.tsx
- Platforms — iOS, Android, Web
- i18n/calendar.ts
- i18n/hours.ts
- plans.ts
- scripts
- i18n/links.ts
- osmHours.ts
- en.ts
- tonight.ts
- setup/index.tsx
- Design System — Index & Rules
- Ranking: what gets to whom
- store
- updates
- "Überrasch mich" — Evening Builder (+ Kneipentour preset)
- Presse & Posts — articles and Instagram/TikTok posts
- pull.test.ts

## God Nodes (most connected - your core abstractions)
1. `t` - 472 edges
2. `ThemedText()` - 231 edges
3. `Button()` - 174 edges
4. `convex` - 151 edges
5. `react` - 150 edges
6. `Section()` - 140 edges
7. `expo-router` - 138 edges
8. `react-native` - 133 edges
9. `Appear()` - 129 edges
10. `space` - 114 edges

## Surprising Connections (you probably didn't know these)
- `Data` --references--> `removeUser()`  [INFERRED]
  docs/tech/SOCIAL.md → convex/users.ts
- `Data` --references--> `removeUserVisits()`  [INFERRED]
  docs/tech/VISITS.md → convex/visits.ts
- `Deals` --references--> `locationVerdict()`  [INFERRED]
  docs/tech/SECURITY.md → convex/lib/redeem.ts
- `Sheet` --references--> `confirm()`  [INFERRED]
  docs/design/COMPONENTS.md → src/utils/confirm.ts
- `Reports` --references--> `reportItem()`  [INFERRED]
  docs/tech/LEGAL.md → src/components/legal.tsx

## Import Cycles
- None detected.

## Communities (150 total, 18 thin omitted)

### Community 0 - "t"
Cohesion: 0.06
Nodes (53): Component map, expo-router, ErrorBoundary(), generateMetadata(), generateMetadata(), generateMetadata(), InviteRoute(), generateMetadata() (+45 more)

### Community 1 - "convex"
Cohesion: 0.03
Nodes (121): b64url(), bearer(), liveActivity, post(), challenge, consume, enabled(), record (+113 more)

### Community 3 - "expo"
Cohesion: 0.05
Nodes (38): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, intentFilters, package, predictiveBackGestureEnabled (+30 more)

### Community 4 - "backend"
Cohesion: 0.08
Nodes (23): condition, environment, healthcheck, image, ports, stop_grace_period, stop_signal, volumes (+15 more)

### Community 5 - "Product Brief — "Chems" (working title)"
Cohesion: 0.09
Nodes (23): 10. Weak spots & risks, 11. Metrics & gates (no monetisation before gates), 12. Monetisation (after gates), 13. Growth, 14. Open decisions (owner), 15. Research notes (2026-11-25), 1. One-liner, 2. Competitive landscape (+15 more)

### Community 6 - "hero.tsx"
Cohesion: 0.24
Nodes (7): ADULT, Ask, ASKS, Event, heroProofs(), Proof, got()

### Community 7 - "list/index.tsx"
Cohesion: 0.07
Nodes (68): Shared layer: gaps found during migration, AppAuthReturn(), MagicLinkRoute(), FollowRoute(), ManageActivityRoute(), SaveRoute(), skeletonOut, Page() (+60 more)

### Community 8 - "site-shot.mjs"
Cohesion: 0.05
Nodes (28): euro(), ready, render, require, time, DM_SANS_600, UNBOUNDED_800, @resvg/resvg-wasm@^2.6.2 (+20 more)

### Community 9 - "tsconfig.json"
Cohesion: 0.20
Nodes (9): expo/tsconfig.base, compilerOptions, allowImportingTsExtensions, paths, strict, extends, include, @/assets/* (+1 more)

### Community 10 - "build5.py"
Cohesion: 0.12
Nodes (22): add(), ang(), cap(), finger(), hand(), left_n(), lerp(), mark() (+14 more)

### Community 11 - "mine.tsx"
Cohesion: 0.20
Nodes (16): FollowingScreen(), SavedScreen(), segment, SettingsScreen(), CrewVisibleSwitch(), setHapticsEnabled(), Appearance, applyAppearance() (+8 more)

### Community 12 - "Welcome to your Expo app 👋"
Cohesion: 0.29
Nodes (6): Get a fresh project, Get started, Join the community, Learn more, Other setup steps, Welcome to your Expo app 👋

### Community 13 - "convex/manage.ts"
Cohesion: 0.04
Nodes (139): allPlaces(), approveAllFrom, approveRequest, auditLog, decide(), EVENT_STATUSES, hide, nameOf() (+131 more)

### Community 14 - "plan-tray.ts"
Cohesion: 0.27
Nodes (7): byKind(), listeners, places, PLAN_MAX, PLAN_MIN, toggle(), tray

### Community 15 - "convex/visits.ts"
Cohesion: 0.10
Nodes (46): tryHit(), nightOf(), askable(), byEvidence(), COLLECT_HOURS, dedupe(), duringEvent(), eventEnd() (+38 more)

### Community 16 - "TipAnchorModule.kt"
Cohesion: 0.07
Nodes (3): RichTooltip(), TipAnchorModule, TipSpecRecord

### Community 17 - "CLAUDE.md"
Cohesion: 0.40
Nodes (4): Design, graphify, Ownership, Product

### Community 18 - "dependencies"
Cohesion: 0.04
Nodes (51): dependencies, convex@^1.51.0, @convex-dev/auth@^2.1.0, expo@~58.0.26, expo-calendar@~58.0.8, expo-clipboard@~58.0.4, expo-dev-client@~58.0.21, expo-device@~58.0.5 (+43 more)

### Community 19 - "convex/drop.ts"
Cohesion: 0.14
Nodes (21): adminGet, adminList, candidates, cityBySlug(), current, itemValidator, nextSlot, publish() (+13 more)

### Community 20 - "design/README.md"
Cohesion: 0.30
Nodes (4): Components — one of each, Feedback: one rule per outcome, Native adoptions (iOS), Sheet

### Community 21 - "Auth & Accounts"
Cohesion: 0.18
Nodes (11): Account deletion, Auth & Accounts, Backend requirement, Bans, Buttons per platform, Deployment env vars (`npx convex env set …`), Flows, Nudge (+3 more)

### Community 22 - "convex/alerts.ts"
Cohesion: 0.11
Nodes (33): activations(), check, cleanup, perPlace(), placeName(), self, Activation, Alert (+25 more)

### Community 24 - "feed.ts"
Cohesion: 0.16
Nodes (25): list, myFollows(), places, dealValidAt(), eventPriceLevel(), classify(), DEFAULT_EVENT_MS, FACTOR (+17 more)

### Community 25 - "surprise/index.tsx"
Cohesion: 0.07
Nodes (35): 5. Haptics, expo-haptics, expo-linking, @expo/ui, ChipProps, fade, ask(), HoldAsk (+27 more)

### Community 26 - "build4.py"
Cohesion: 0.11
Nodes (30): bounds(), curve(), D(), ellipse(), from_d(), grow(), line(), roundoff() (+22 more)

### Community 27 - "screens/manage/admin/queue.tsx"
Cohesion: 0.13
Nodes (32): DealPreview(), Picture(), PlacePreview(), SheetHost(), ReasonForm(), ReasonProps, ReasonSheet(), useRowAction() (+24 more)

### Community 28 - "package.json"
Cohesion: 0.06
Nodes (32): @maplibre/maplibre-react-native@^11.5.1, main, name, private, version, expo-image, expo-location, expo-status-bar (+24 more)

### Community 29 - "convex/lists.ts"
Cohesion: 0.06
Nodes (81): crewOf(), list, notifyPlan, remove, signals, votesOf(), followableOrganizer(), followedIds() (+73 more)

### Community 30 - "Button"
Cohesion: 0.07
Nodes (78): leading(), Motion vocabulary, Motion vocabulary, After the answer: the offer, Voting (v3, 2026-11-27), Voting v4 (2026-11-27), @convex-dev/auth, AddToCalendar() (+70 more)

### Community 31 - "convex/series.ts"
Cohesion: 0.14
Nodes (35): eventChanged(), addDays(), fromDay(), isDate(), isTime(), localDate(), nthWeekday(), occurrences() (+27 more)

### Community 32 - "lib/stock.ts"
Cohesion: 0.16
Nodes (14): fromCommons(), Meta, Page, pickStock(), plain(), searchUrl(), Stock, termFor() (+6 more)

### Community 33 - "form.tsx"
Cohesion: 0.13
Nodes (18): AdminLinksRoute(), dateOpts, localIso(), Mode, pad, showLocal(), timeOpts, two() (+10 more)

### Community 34 - "reminder.ts"
Cohesion: 0.15
Nodes (23): Change, changeCopy(), changeOf(), connection, Copy, dueAtStart(), goneCopy(), HeimwegState (+15 more)

### Community 35 - "heimweg.ios.ts"
Cohesion: 0.15
Nodes (24): expo-widgets@~58.0.30, expo-widgets, Baked, BAKED_PLACEHOLDER, HeimwegLayout(), HeimwegProps, HeimwegState, Labels (+16 more)

### Community 36 - "lib/again.ts"
Cohesion: 0.07
Nodes (42): offer, again(), AHEAD, Candidate, Liked, LikedPlace, MAX, night() (+34 more)

### Community 37 - "deals.ts"
Cohesion: 0.16
Nodes (23): get, eventRow(), eventsIn(), placeRow(), siteOf(), activeDeal(), dealTeaser(), publicDeal() (+15 more)

### Community 38 - "devDependencies"
Cohesion: 0.15
Nodes (13): { defineConfig }, expoConfig, devDependencies, eslint@^9.0.0, eslint-config-expo@~58.0.4, @types/node@^26.6.10, @types/react@~19.3.0, typescript@~6.0.3 (+5 more)

### Community 39 - "build7.py"
Cohesion: 0.11
Nodes (15): save(), svg(), word(), wordmark(), ymax(), board(), fills(), glyph() (+7 more)

### Community 40 - "react-native"
Cohesion: 0.27
Nodes (13): @react-native-masked-view/masked-view, DayStrip(), DayStrip(), DayStripProps, Frame, Edge, EdgeMask(), Masked (+5 more)

### Community 41 - "lib/transit.ts"
Cohesion: 0.16
Nodes (18): round3(), start, inArea(), Itinerary, planUrl(), publishedUntil(), AFTER, at() (+10 more)

### Community 42 - "Logo — mitda"
Cohesion: 0.18
Nodes (10): Anatomy, Decided, Editing the logo, Files, Logo — mitda, Parked (backup), Rejected, Rules for the hand (owner feedback) (+2 more)

### Community 43 - "Transit — "Wie komm ich heim?""
Cohesion: 0.15
Nodes (13): Algorithm: "last connection home", Caching and ids, Data, Engine: self-hosted MOTIS, First release, Keeping answers correct (freshness), Later, Measured 2026-11-26 (MOTIS v2.11.4, Docker, Saxony cut + Saxony OSM) (+5 more)

### Community 44 - "Architecture (proposal)"
Cohesion: 0.22
Nodes (9): Architecture (proposal), Auth model, Background job rules, Compliance checklist (must exist before public launch), Components, Local development, Location, Stack (+1 more)

### Community 45 - "TipAnchorView"
Cohesion: 0.06
Nodes (11): ActivityKit, ExpoModulesCore, HeimwegLiveModule, AnchorTip, PopoverDelegate, TipAnchorModule, TipAnchorView, TipSpecRecord (+3 more)

### Community 46 - "Weather-aware Suggestions"
Cohesion: 0.25
Nodes (8): Classification per time window, Data requirement, Data source, Failure behaviour, Implementation (v1, 2026-11-26), Pipeline, Ranking effect, Weather-aware Suggestions

### Community 48 - "build6.py"
Cohesion: 0.19
Nodes (14): board(), both(), clearance(), seg(), flat(), icon(), in_tile(), in_word() (+6 more)

### Community 49 - "access.ts"
Cohesion: 0.13
Nodes (25): claimable(), HOUSE_NAME, isClaimable(), RANK, requireRole(), Role, roleCovers(), TRUST_AFTER (+17 more)

### Community 50 - "convex/changes.ts"
Cohesion: 0.09
Nodes (27): audience(), flush, isPublic(), stateOf(), unbanUser(), Change, changeOf(), DEBOUNCE_MS (+19 more)

### Community 51 - "with"
Cohesion: 0.06
Nodes (32): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+24 more)

### Community 52 - "with"
Cohesion: 0.08
Nodes (23): env, runs-on, steps, timeout-minutes, EXPO_PUBLIC_CONVEX_HTTP_URL, EXPO_PUBLIC_CONVEX_SITE_URL, EXPO_PUBLIC_CONVEX_URL, EXPO_PUBLIC_WEB_URL (+15 more)

### Community 53 - "map-pins.ts"
Cohesion: 0.07
Nodes (51): Semantic colors (static-safe), expo-maps, maplibre-gl, EventMap(), AREA_ALPHA, camera, EventMap(), EventMapProps (+43 more)

### Community 54 - "Sharing & Voting"
Cohesion: 0.29
Nodes (7): Deep links (mitda.de), Guest voting, Measuring, Option A — vote link, Option B — image & text, Share sheet: two options, clear hierarchy, Sharing & Voting

### Community 55 - "use-near.ts"
Cohesion: 0.10
Nodes (38): wasNear(), Big sites, LocateButton(), NearHint(), PlacesHeader(), Floating(), enable(), initial (+30 more)

### Community 56 - "homeReminders.ts"
Cohesion: 0.14
Nodes (22): attachLiveActivity, check, create, drop, expire, forgetActivity, get, latLng (+14 more)

### Community 58 - "Venue & Admin Dashboard ("Mein Laden")"
Cohesion: 0.12
Nodes (16): Assumptions to validate, Awareness signals, Data, Flows, House organizer, Known limits (v2), New code, Not in v1 (and why) (+8 more)

### Community 60 - "t"
Cohesion: 0.06
Nodes (88): Programm (event form), ManageDealRoute(), ManageDealNewRoute(), ManageEventRoute(), ManageEventNewRoute(), ManageSeriesRoute(), ManageSeriesNewRoute(), Caption() (+80 more)

### Community 62 - "Product Marketing Context — mitda"
Cohesion: 0.12
Nodes (17): Age & alcohol in marketing, Brand Voice, Changelog, Competitive Landscape, Customer Language, Differentiation, Goals, Learnings (+9 more)

### Community 63 - "schema.ts"
Cohesion: 0.11
Nodes (17): DataModel, Doc, Id, TableNames, homeAnswerV, hintV, awarenessFields, hourRanges (+9 more)

### Community 64 - "react"
Cohesion: 0.08
Nodes (71): expo-glass-effect, react, react-native, react-native-reanimated, react-native-safe-area-context, cardSurface, DetailScroll, IconButton() (+63 more)

### Community 65 - "legal/index.tsx"
Cohesion: 0.19
Nodes (11): Block, IMPRINT, ImprintScreen(), LegalPage(), OPERATOR, PARTNERS, PartnersScreen(), PRIVACY (+3 more)

### Community 66 - "redemptions.ts"
Cohesion: 0.08
Nodes (62): deviceStatus(), hit(), activated(), addDays(), checkId(), CLAIM_MS, dealCap(), DealRules (+54 more)

### Community 67 - "manage/page.tsx"
Cohesion: 0.11
Nodes (43): ManageHomeRoute(), ManageRedemptionsRoute(), ManageSeriesListRoute(), ListRow(), reviewBadge(), i18n, AdminOverview(), EventRow() (+35 more)

### Community 68 - "format.ts"
Cohesion: 0.12
Nodes (18): AdminLogRoute(), Chip(), actionName(), AdminLog(), LogRow, logRows(), targetPath(), dateFmt (+10 more)

### Community 69 - "heimweg-core.ts"
Cohesion: 0.16
Nodes (17): Shortcuts and open points, Where it lives (grouping), AndroidSpec, androidSpec(), END_AFTER_MS, endsAt(), LABEL_KEYS, LIVE_TINT (+9 more)

### Community 70 - "de.ts"
Cohesion: 0.16
Nodes (11): en, Strings, en, de, en, de, en, de (+3 more)

### Community 71 - "ics.ts"
Cohesion: 0.24
Nodes (8): RFC-5545, addToCalendar(), CalendarEntry, icsFor(), entry, stamp, text(), utc()

### Community 72 - "build2.py"
Cohesion: 0.29
Nodes (7): face(), lockup(), m_path(), save(), stickers(), svg(), wordmark_units()

### Community 73 - "build3.py"
Cohesion: 0.29
Nodes (5): card(), save(), svg(), symbol(), word()

### Community 75 - "lib/hype.ts"
Cohesion: 0.11
Nodes (18): recompute, Entry, FLOOR, HALF_LIFE, HYPE, Hype, HypeOverride, levels() (+10 more)

### Community 76 - "ThemedText"
Cohesion: 0.06
Nodes (108): Screens, Pages, OnSoft, ThemedText(), brandBodyBold, brandSurface, CategoryFamily, onPoster (+100 more)

### Community 77 - "cut_saxony.py"
Cohesion: 0.26
Nodes (8): cut(), stop_times(), fields(), inside(), rows(), write(), CutSaxony, table()

### Community 78 - "System Integration"
Cohesion: 0.17
Nodes (11): Build mode, MVP: baseline, MVP: home-screen widgets, MVP: Live Activities (iOS) / Live Updates (Android), Permissions etiquette, Post-MVP (documented, not built), Quick actions (built 2026-11-27), System Integration (+3 more)

### Community 79 - "Testing on real devices (no developer accounts)"
Cohesion: 0.40
Nodes (4): Android: local build on Windows, Daily loop (both platforms), iOS: GitHub Actions + Feather, Testing on real devices (no developer accounts)

### Community 80 - "ref_node_assert"
Cohesion: 0.08
Nodes (15): appReturnUrl(), known, T, D, DOMAINS, isDisposable(), NotifyKind, KINDS (+7 more)

### Community 82 - "Hype: social proof without numbers"
Cohesion: 0.17
Nodes (12): Admin, Deals, Deliberately not built, Heute was los, How "hyped" is decided, Hype: social proof without numbers, Live signals, Not built (+4 more)

### Community 83 - "manage/index.ts"
Cohesion: 0.08
Nodes (16): de, en, de, en, de, en, de, en (+8 more)

### Community 84 - "lib/hours.ts"
Cohesion: 0.13
Nodes (33): Clock, clock(), covers(), formatExceptions(), formatRanges(), Hours, HoursState, hoursState() (+25 more)

### Community 85 - "timetable"
Cohesion: 0.12
Nodes (16): sn, geocoding, osm, osr_footpath, reverse_geocoding, url, path, rt (+8 more)

### Community 86 - "heimweg.android.ts"
Cohesion: 0.17
Nodes (14): activeHeimweg(), endHeimweg(), post(), startHeimweg(), updateHeimweg(), HeimwegAttributes, isOver(), Saved (+6 more)

### Community 87 - "picks.tsx"
Cohesion: 0.21
Nodes (12): sitePicks, stickerFloat, bobs, cluster, hidden, labelOf(), markOf(), pill (+4 more)

### Community 88 - "social/index.ts"
Cohesion: 0.17
Nodes (8): de, en, de, en, de, en, de, en

### Community 89 - "feed/index.tsx"
Cohesion: 0.06
Nodes (71): api, pickStep(), pickRail(), Reason, Code, Pick counts, What the user sees (Entdecken), LinkCard() (+63 more)

### Community 90 - "lib/transit.ts"
Cohesion: 0.11
Nodes (20): BOX, Connection, connection(), GeoHit, HomeAnswer, LatLng, Leg, MAX_TRIP_MS (+12 more)

### Community 91 - "use-heimweg.ts"
Cohesion: 0.24
Nodes (11): canRemind(), connectionOf(), load(), Ref, saveRef(), useHeimweg(), activeHeimweg(), endHeimweg() (+3 more)

### Community 92 - "Legal texts"
Cohesion: 0.40
Nodes (5): Decisions (owner, 2026-11-26), Legal texts, Open before launch, Reports, What the texts cover, and why

### Community 93 - "filters.ts"
Cohesion: 0.05
Nodes (57): FeedRange, BannedRoute(), HoursThanksRoute(), NudgeRoute(), Sheet(), useCloseSheet(), DeleteAccount(), EditInterests() (+49 more)

### Community 94 - "share/index.tsx"
Cohesion: 0.17
Nodes (18): expo-clipboard, ShareRoute(), Entry, useAddToCalendar(), useNudge(), CrewNotifyButton(), NotifyMeButton(), Plan (+10 more)

### Community 95 - "convex/funnel.ts"
Cohesion: 0.27
Nodes (10): count, dayOf(), last30Days(), picks, report, PICK_KINDS, PICK_STEPS, PickKind (+2 more)

### Community 96 - "home/index.tsx"
Cohesion: 0.14
Nodes (21): StubTile(), answers, device, fresh(), listeners, pending, useHomeStop(), useWayHome() (+13 more)

### Community 97 - "Motion & Haptics"
Cohesion: 0.17
Nodes (12): 1. Should it animate?, 2. Tokens, 3. Transitions, 4. Press & gesture feedback, 6. Reduced motion & accessibility, 7. Performance rules, Delight moments, Motion & Haptics (+4 more)

### Community 98 - "convex/links.ts"
Cohesion: 0.13
Nodes (33): cleanLink(), decodeEntities(), ENTITIES, handleOf(), hostOf(), MAX_LINKS, MAX_PAGE_BYTES, MAX_TITLE (+25 more)

### Community 99 - "Foundations — Tokens & Brand Layer"
Cohesion: 0.15
Nodes (13): Brand colors (hook-only: `useBrand()`), Brand display font, Brand layer: where "playful" lives, Color, Elevation, Foundations — Tokens & Brand Layer, Icons, Imagery (+5 more)

### Community 101 - "app-links.ts"
Cohesion: 0.08
Nodes (39): checkReport(), EMAIL_MAX, isEmail(), NO_HOURS, NOT_HELD, NOTE_MAX, ONLY, Reason (+31 more)

### Community 102 - "content/events.tsx"
Cohesion: 0.17
Nodes (16): ManageEventsRoute(), BadgeSpec, dateFmt, Filter, FILTERS, longDayFmt, ManageEvents(), matches() (+8 more)

### Community 103 - "run.sh"
Cohesion: 0.83
Nodes (3): serve(), run.sh script, update()

### Community 104 - "lib/awareness.ts"
Cohesion: 0.40
Nodes (8): AWARENESS, AwarenessKey, claim(), decided(), hasSignal(), List, signals(), some()

### Community 105 - "Social"
Cohesion: 0.15
Nodes (13): Changes to events, Code, Crew, Data, Friend signals, Listen, Look, Offene Runde (+5 more)

### Community 106 - "The public site: start page, about, venues"
Cohesion: 0.20
Nodes (10): Counting, Layout and tokens, Motion, Poster by the clock, Proof without numbers we don't have, Rules for the copy, The public site: start page, about, venues, The start page, top to bottom (+2 more)

### Community 108 - "AGENTS.md"
Cohesion: 0.29
Nodes (6): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules, Link

### Community 109 - "Launch checklist — mitda"
Cohesion: 0.17
Nodes (12): 0. Order, 1. What to buy, 2. Free accounts and registrations, 3. Legal, 4. Production server, 5. App and repo changes for production, 6. Store listings, 7. Content (+4 more)

### Community 110 - "lib/program.test.ts"
Cohesion: 0.29
Nodes (6): groupProgram(), isLive(), ProgramDay, Slot, slotEnd(), slots

### Community 111 - "Brand — mitda"
Cohesion: 0.20
Nodes (10): Brand — mitda, Category colours (owner, 2026-11-27), Colour, Full-screen brand moments (2026-11-26), Name & line, Open, Personality, Reference look: web voting page (+2 more)

### Community 112 - "UI consistency: what is still open (2026-11-26)"
Cohesion: 0.33
Nodes (6): Layering, Look or behaviour that changed as a side effect (decide: keep or restore), Needs a look on a real device (iOS 26, an older iOS, Android, web; light and dark), Spec still ahead of the code, Tokens still missing, UI consistency: what is still open (2026-11-26)

### Community 113 - "screens/manage/admin/content.tsx"
Cohesion: 0.10
Nodes (44): AdminContentRoute(), AdminDropRoute(), AdminOrganizerRoute(), AdminPlaceRoute(), AdminContent(), dots(), HIDE_REASONS, List() (+36 more)

### Community 114 - "picks.tsx"
Cohesion: 0.17
Nodes (11): ADULT, Categorised, Pick, PICKS, SHELF, shelfOf(), shown(), stickersOf() (+3 more)

### Community 116 - "event-card.tsx"
Cohesion: 0.09
Nodes (84): dealFor(), fitsAge(), Building blocks, EventRoute(), PlaceRoute(), AwarenessList(), Badge(), ActionBar() (+76 more)

### Community 117 - "server.d.ts"
Cohesion: 0.25
Nodes (6): ActionCtx, DatabaseReader, DatabaseWriter, Env, MutationCtx, QueryCtx

### Community 118 - "fetchableUrl"
Cohesion: 0.36
Nodes (7): fetchableUrl(), imageType(), fetchPage(), copy(), readCapped(), Own copies (privacy), How the preview is read (no key)

### Community 119 - "push.ts"
Cohesion: 0.25
Nodes (10): expo-constants@~58.0.16, expo-notifications@~58.1.9, expo-constants, expo-notifications, devicePushToken(), expoToken(), Platform, Push() (+2 more)

### Community 120 - "expo"
Cohesion: 0.25
Nodes (6): config, { getDefaultConfig }, waiting, HeimwegLive, HeimwegLiveNative, expo

### Community 122 - "Age & alcohol"
Cohesion: 0.50
Nodes (4): Age & alcohol, Data, Open, Rules

### Community 123 - "start.ts"
Cohesion: 0.24
Nodes (8): middleware(), unstable_settings, FeedRoute(), markSeen(), SEEN_COOKIE, seenBefore(), START_PATH, startRedirect()

### Community 125 - "Data Model (proposal)"
Cohesion: 0.33
Nodes (6): Core entities, Data Model (proposal), Deal, Opening hours, Programme, Visibility rules

### Community 126 - "lib/surprise.ts"
Cohesion: 0.10
Nodes (23): build(), buildEvenings(), Candidate, Evening, Options, Placed, placeStopType(), random() (+15 more)

### Community 128 - "deal-box.tsx"
Cohesion: 0.07
Nodes (47): ALMOST_GONE_MAX, ALMOST_GONE_SHARE, almostGone(), CLOSING_SOON_MIN, commitments(), dealLeft(), eventPhase(), STARTING_SOON (+39 more)

### Community 129 - "attestNode.ts"
Cohesion: 0.20
Nodes (14): b64url(), decodePlay(), googleToken(), verify, AAGUID_DEV, AAGUID_PROD, cbor(), checkPlayVerdict() (+6 more)

### Community 130 - "Section"
Cohesion: 0.08
Nodes (55): TIERS, Admin screens, ManagePlaceRoute(), ManageTeamRoute(), ReportRoute(), ChoiceChips(), Field(), MoneyField() (+47 more)

### Community 131 - "app-store.ts"
Cohesion: 0.50
Nodes (3): expo-sqlite@~58.0.18, expo-sqlite, appStore

### Community 132 - "app/_layout.tsx"
Cohesion: 0.14
Nodes (17): @expo-google-fonts/dm-sans@^0.4.2, @expo-google-fonts/unbounded@^0.4.1, expo-secure-store@~58.0.3, @expo-google-fonts/dm-sans, @expo-google-fonts/unbounded, expo-secure-store, convex, RootLayout() (+9 more)

### Community 133 - "Platforms — iOS, Android, Web"
Cohesion: 0.33
Nodes (6): Liquid Glass rules, Material 3 Expressive rules (Android), Navigation structure, Platform targets, Platforms — iOS, Android, Web, Web rules

### Community 136 - "plans.ts"
Cohesion: 0.08
Nodes (54): tonight(), DropInput, MAX_ITEMS, nextSlot(), atOn(), checkName(), checkToken(), daysAhead() (+46 more)

### Community 137 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, android, ios, lint, postinstall, start, web

### Community 144 - "osmHours.ts"
Cohesion: 0.27
Nodes (9): importOsm, Range, DAYS, metres(), nameMatches(), norm(), parseOpeningHours(), range() (+1 more)

### Community 145 - "en.ts"
Cohesion: 0.18
Nodes (9): de, de, en, de, en, de, en, de (+1 more)

### Community 147 - "setup/index.tsx"
Cohesion: 0.09
Nodes (40): AgeRoute(), WelcomeRoute(), BrandMark(), marks, Pop(), sprung(), Poster(), roll() (+32 more)

### Community 149 - "Design System — Index & Rules"
Cohesion: 0.22
Nodes (9): Design System — Index & Rules, Named anti-patterns (reject in review), Owner decisions (2026-11-25), Owner decisions (2026-11-26), Owner decisions (2026-11-27), Personality, Review checklist (before calling a screen done), The golden rules (+1 more)

### Community 152 - "Ranking: what gets to whom"
Cohesion: 0.33
Nodes (6): Admin, Measuring it, Not built yet, Principle, Ranking: what gets to whom, Where it runs

### Community 153 - "store"
Cohesion: 0.33
Nodes (8): Devices, @expo/app-integrity@^58.0.2, expo-application@~58.1.2, @expo/app-integrity, expo-application, DeviceSync(), attestDevice(), deviceId()

### Community 154 - "updates"
Cohesion: 0.18
Nodes (10): patterns, expo, interval, updates, directory, groups, open-pull-requests-limit, package-ecosystem (+2 more)

### Community 156 - ""Überrasch mich" — Evening Builder (+ Kneipentour preset)"
Cohesion: 0.25
Nodes (8): Algorithm, Failure behaviour, Implementation (v1, 2026-11-26), Inputs, Kneipentour (not a prominent feature), Output → existing flows, Reuse, "Überrasch mich" — Evening Builder (+ Kneipentour preset)

### Community 158 - "Presse & Posts — articles and Instagram/TikTok posts"
Cohesion: 0.40
Nodes (5): Not built, Presse & Posts — articles and Instagram/TikTok posts, Risks, What people see, Who adds links

### Community 159 - "pull.test.ts"
Cohesion: 0.70
Nodes (3): EAGER_PULLS, EAGER_WINDOW_MS, pull()

## Knowledge Gaps
- **9 isolated node(s):** `ActivityKit`, `SwiftUI`, `TipKit`, `UIKit`, `{ signOut, refreshSession, isAuthenticated }` (+4 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1082 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **18 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `convex` connect `convex` to `deal-box.tsx`, `t`, `Section`, `app/_layout.tsx`, `list/index.tsx`, `site-shot.mjs`, `plans.ts`, `mine.tsx`, `convex/manage.ts`, `convex/visits.ts`, `dependencies`, `convex/drop.ts`, `setup/index.tsx`, `convex/alerts.ts`, `feed.ts`, `store`, `surprise/index.tsx`, `screens/manage/admin/queue.tsx`, `package.json`, `convex/lists.ts`, `Button`, `convex/series.ts`, `form.tsx`, `reminder.ts`, `deals.ts`, `access.ts`, `convex/changes.ts`, `map-pins.ts`, `use-near.ts`, `homeReminders.ts`, `t`, `schema.ts`, `react`, `redemptions.ts`, `manage/page.tsx`, `format.ts`, `ThemedText`, `feed/index.tsx`, `use-heimweg.ts`, `filters.ts`, `share/index.tsx`, `convex/funnel.ts`, `home/index.tsx`, `convex/links.ts`, `app-links.ts`, `content/events.tsx`, `lib/awareness.ts`, `screens/manage/admin/content.tsx`, `event-card.tsx`, `server.d.ts`, `push.ts`?**
  _High betweenness centrality (0.192) - this node is a cross-community bridge._
- **What connects `ActivityKit`, `SwiftUI`, `TipKit` to the rest of the system?**
  _9 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `t` be split into smaller, more focused modules?**
  _Cohesion score 0.05524537173082574 - nodes in this community are weakly interconnected._
- **Why does `t` connect `t` to `deal-box.tsx`, `Section`, `app/_layout.tsx`, `list/index.tsx`, `plans.ts`, `mine.tsx`, `setup/index.tsx`, `surprise/index.tsx`, `screens/manage/admin/queue.tsx`, `package.json`, `Button`, `form.tsx`, `heimweg.ios.ts`, `map-pins.ts`, `use-near.ts`, `t`, `react`, `legal/index.tsx`, `manage/page.tsx`, `format.ts`, `ThemedText`, `System Integration`, `lib/hours.ts`, `heimweg.android.ts`, `picks.tsx`, `feed/index.tsx`, `filters.ts`, `share/index.tsx`, `home/index.tsx`, `app-links.ts`, `content/events.tsx`, `screens/manage/admin/content.tsx`, `event-card.tsx`?**
  _High betweenness centrality (0.085) - this node is a cross-community bridge._
- **Should `convex` be split into smaller, more focused modules?**
  _Cohesion score 0.03411949685534591 - nodes in this community are weakly interconnected._
- **Why does `Brand — mitda` connect `Brand — mitda` to `design/README.md`?**
  _High betweenness centrality (0.043) - this node is a cross-community bridge._
- **Should `expo` be split into smaller, more focused modules?**
  _Cohesion score 0.05128205128205128 - nodes in this community are weakly interconnected._