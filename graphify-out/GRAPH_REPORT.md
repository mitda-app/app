# Graph Report - chems  (2026-11-28)

## Corpus Check
- 634 files · ~464,547 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 10 file(s) not represented in the graph (top: (none) 5, .podspec 2, .example 1)

## Summary
- 4331 nodes · 17812 edges · 148 communities (129 shown, 19 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 417 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `988e64e8`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Button
- admin/place.tsx
- expo
- backend
- Product Brief — "Chems" (working title)
- convex/team.ts
- utils/tips.ts
- options.tsx
- tsconfig.json
- build5.py
- mine.tsx
- Welcome to your Expo app 👋
- convex/admin.ts
- web-server.mjs
- convex/visits.ts
- TipAnchorModule.kt
- CLAUDE.md
- package.json
- convex/notify.ts
- design/README.md
- Auth & Accounts
- convex/alerts.ts
- SKILL.md
- convex
- site-shot.mjs
- build4.py
- event-card.tsx
- brand-assets.mjs
- convex/lists.ts
- t
- lib/surprise.ts
- theme.ts
- share/index.tsx
- use-share-plan.ts
- convex/series.ts
- api.js
- server.js
- lib/program.ts
- build7.py
- Technical Documentation — Index
- guest.ts
- Logo — mitda
- Transit — "Wie komm ich heim?"
- Architecture (proposal)
- TipAnchorView
- Weather-aware Suggestions
- HeimwegLiveModule.kt
- build6.py
- legal/index.tsx
- Button
- with
- with
- event-map.web.tsx
- convex/hype.ts
- TipAnchorView
- Venue & Admin Dashboard ("Mein Place")
- { signOut, refreshSession, isAuthenticated }
- form.tsx
- app-store.web.ts
- Product Marketing Context — mitda
- server.d.ts
- The public site: start page, about, venues
- ThemedText
- redemptions.ts
- Section
- plan.ts
- lib/again.ts
- ics.ts
- build2.py
- build3.py
- Context
- Age & alcohol
- ThemedText
- cut_saxony.py
- Foundations — Tokens & Brand Layer
- Testing on real devices (no developer accounts)
- convex/manage.ts
- HeimwegNotifier.kt
- Hype: social proof without numbers
- manage/index.ts
- en.ts
- timetable
- schema.ts
- devDependencies
- convex/transit.ts
- use-heimweg.ts
- Legal texts
- filters.ts
- surprise/index.tsx
- board.tsx
- use-nudge.ts
- ref_node_assert
- Motion & Haptics
- .mcp.json
- content/events.tsx
- run.sh
- heimweg.android.ts
- Data Model (proposal)
- Social
- Brand — mitda
- Launch checklist — mitda
- picks.tsx
- utils/seo.ts
- UI consistency: what is still open (2026-11-26)
- picks-filter.ts
- event/index.tsx
- convex/card.tsx
- convex/links.ts
- Design System — Index & Rules
- app-links.ts
- Platforms — iOS, Android, Web
- Venue dashboard screens ("Mein Place")
- setup/index.tsx
- heimweg-core.ts
- heimweg.ios.ts
- town.ts
- tip-anchor/index.ts
- attestNode.ts
- +middleware.ts
- Ranking: what gets to whom
- app/_layout.tsx
- de.ts
- Mail
- convex/stock.ts
- wallClock
- scripts
- use-tonight.ts
- social/index.ts
- map/index.tsx
- AGENTS.md
- System Integration
- store
- i18n/calendar.ts
- i18n/hours.ts
- i18n/less.ts
- i18n/links.ts
- i18n/site.ts
- use-near.ts
- i18n/tips.ts
- tonight.ts
- structured-data.ts
- updates
- components/hours.tsx
- reminder.ts
- lib/links.ts

## God Nodes (most connected - your core abstractions)
1. `t` - 508 edges
2. `ThemedText()` - 256 edges
3. `Button()` - 188 edges
4. `convex` - 165 edges
5. `react` - 159 edges
6. `expo-router` - 146 edges
7. `react-native` - 144 edges
8. `Section()` - 142 edges
9. `Appear()` - 137 edges
10. `space` - 125 edges

## Surprising Connections (you probably didn't know these)
- `Live surface (native)` --references--> `leaveAt()`  [INFERRED]
  docs/tech/TRANSIT.md → convex/lib/reminder.ts
- `Feedback: one rule per outcome` --references--> `useRun()`  [INFERRED]
  docs/design/COMPONENTS.md → src/hooks/use-run.ts
- `Layout and tokens` --references--> `pageMeta()`  [INFERRED]
  docs/tech/SITE.md → src/utils/seo.ts
- `Structured data` --references--> `JsonLd()`  [INFERRED]
  docs/tech/SEO.md → src/components/json-ld.tsx
- `Reports` --references--> `reportItem()`  [INFERRED]
  docs/tech/LEGAL.md → src/components/legal.tsx

## Import Cycles
- None detected.

## Communities (148 total, 19 thin omitted)

### Community 0 - "Button"
Cohesion: 0.05
Nodes (115): AdminContentRoute(), AdminDropRoute(), AdminLinksRoute(), AdminLogRoute(), AdminOrganizerRoute(), AdminPlaceRoute(), ManageActivityRoute(), ManageTeamRoute() (+107 more)

### Community 1 - "admin/place.tsx"
Cohesion: 0.11
Nodes (29): TIERS, Admin screens, MenuPill(), LatLng, PlacePreview(), de, Submit(), Entrance (+21 more)

### Community 3 - "expo"
Cohesion: 0.05
Nodes (38): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, intentFilters, package, predictiveBackGestureEnabled (+30 more)

### Community 4 - "backend"
Cohesion: 0.08
Nodes (23): condition, environment, healthcheck, image, ports, stop_grace_period, stop_signal, volumes (+15 more)

### Community 5 - "Product Brief — "Chems" (working title)"
Cohesion: 0.09
Nodes (23): 10. Weak spots & risks, 11. Metrics & gates (no monetisation before gates), 12. Monetisation (after gates), 13. Growth, 14. Open decisions (owner), 15. Research notes (2026-11-25), 1. One-liner, 2. Competitive landscape (+15 more)

### Community 6 - "convex/team.ts"
Cohesion: 0.30
Nodes (13): requireRole(), roleCovers(), isLastOwner(), acceptInvite, createInvite, invite, inviteByToken(), members (+5 more)

### Community 7 - "utils/tips.ts"
Cohesion: 0.31
Nodes (12): bump(), claim(), count(), emit(), key(), learn(), learned(), listeners (+4 more)

### Community 8 - "options.tsx"
Cohesion: 0.09
Nodes (52): isTonight(), After the answer: the offer, App banner: the rest of the web app, Voting (v3, 2026-11-27), Voting v4 (2026-11-27), react-native-safe-area-context, AppBanner(), AvatarStack() (+44 more)

### Community 9 - "tsconfig.json"
Cohesion: 0.20
Nodes (9): expo/tsconfig.base, compilerOptions, allowImportingTsExtensions, paths, strict, extends, include, @/assets/* (+1 more)

### Community 10 - "build5.py"
Cohesion: 0.12
Nodes (22): add(), ang(), cap(), finger(), hand(), left_n(), lerp(), mark() (+14 more)

### Community 11 - "mine.tsx"
Cohesion: 0.21
Nodes (15): FollowingScreen(), SavedScreen(), segment, SettingsScreen(), setHapticsEnabled(), Appearance, applyAppearance(), hapticsOn() (+7 more)

### Community 12 - "Welcome to your Expo app 👋"
Cohesion: 0.29
Nodes (6): Get a fresh project, Get started, Join the community, Learn more, Other setup steps, Welcome to your Expo app 👋

### Community 13 - "convex/admin.ts"
Cohesion: 0.05
Nodes (96): allPlaces(), approveAllFrom, approveRequest, auditLog, decide(), EVENT_STATUSES, hide, nameOf() (+88 more)

### Community 14 - "web-server.mjs"
Cohesion: 0.15
Nodes (8): client, { createRequestHandler }, dist, expo, port, TYPES, dir, PATHS

### Community 15 - "convex/visits.ts"
Cohesion: 0.11
Nodes (44): nightOf(), askable(), byEvidence(), COLLECT_HOURS, dedupe(), duringEvent(), eventEnd(), forWinner() (+36 more)

### Community 16 - "TipAnchorModule.kt"
Cohesion: 0.07
Nodes (3): RichTooltip(), TipAnchorModule, TipSpecRecord

### Community 17 - "CLAUDE.md"
Cohesion: 0.40
Nodes (4): Design, graphify, Ownership, Product

### Community 18 - "package.json"
Cohesion: 0.04
Nodes (74): dependencies, convex@^1.51.0, @convex-dev/auth@^2.1.0, @expo/app-integrity@^58.0.2, expo-application@~58.1.2, expo-clipboard@~58.0.4, expo-dev-client@~58.0.22, expo-device@~58.0.5 (+66 more)

### Community 19 - "convex/notify.ts"
Cohesion: 0.06
Nodes (42): audience(), flush, isPublic(), stateOf(), Change, changeOf(), DEBOUNCE_MS, Known (+34 more)

### Community 20 - "design/README.md"
Cohesion: 0.30
Nodes (4): Components — one of each, Feedback: one rule per outcome, Native adoptions (iOS), Sheet

### Community 21 - "Auth & Accounts"
Cohesion: 0.18
Nodes (11): Account deletion, Auth & Accounts, Backend requirement, Buttons per platform, Deployment env vars (`npx convex env set …`), Email limits, Flows, Nudge (+3 more)

### Community 22 - "convex/alerts.ts"
Cohesion: 0.11
Nodes (33): activations(), check, cleanup, perPlace(), placeName(), self, Activation, Alert (+25 more)

### Community 24 - "convex"
Cohesion: 0.04
Nodes (112): challenge, consume, enabled(), record, b64url(), decodePlay(), googleToken(), allowedRedirectOrigins (+104 more)

### Community 25 - "site-shot.mjs"
Cohesion: 0.18
Nodes (5): lock, [path = 'hallo', out = 'shot.png', ...rest], proc, profile, [w, h, y, wait]

### Community 26 - "build4.py"
Cohesion: 0.11
Nodes (30): bounds(), curve(), D(), ellipse(), from_d(), grow(), line(), roundoff() (+22 more)

### Community 27 - "event-card.tsx"
Cohesion: 0.06
Nodes (94): Reason, Building blocks, Motion vocabulary, Motion vocabulary, Pick counts, native, TipAnchor(), TipAnchorProps (+86 more)

### Community 28 - "brand-assets.mjs"
Cohesion: 0.22
Nodes (4): canvas(), inner(), require, require

### Community 29 - "convex/lists.ts"
Cohesion: 0.05
Nodes (92): crewOf(), list, notifyPlan, remove, signals, votesOf(), create, followRow() (+84 more)

### Community 30 - "t"
Cohesion: 0.05
Nodes (65): expo-router, BlockedRoute(), ErrorBoundary(), generateMetadata(), InviteRoute(), generateMetadata(), ListRoute(), ErrorBoundary() (+57 more)

### Community 31 - "lib/surprise.ts"
Cohesion: 0.06
Nodes (37): build(), Evening, Leg, legBetween(), meters(), Mode, Options, Placed (+29 more)

### Community 32 - "theme.ts"
Cohesion: 0.05
Nodes (97): expo-glass-effect, expo-web-browser, react, react-native, react-native-gesture-handler, react-native-reanimated, cardSurface, fade (+89 more)

### Community 33 - "share/index.tsx"
Cohesion: 0.08
Nodes (30): expo-clipboard, expo-linking, @expo/ui, ChipProps, DayStrip(), DayStrip(), DayStripProps, Frame (+22 more)

### Community 34 - "use-share-plan.ts"
Cohesion: 0.09
Nodes (28): defaultAt(), Deep links (mitda.de), Guest voting, Measuring, Option A — vote link, Option B — image & text, Share sheet: two options, clear hierarchy, Sharing & Voting (+20 more)

### Community 35 - "convex/series.ts"
Cohesion: 0.14
Nodes (36): eventChanged(), needsReview(), addDays(), fromDay(), isDate(), isTime(), localDate(), nthWeekday() (+28 more)

### Community 36 - "api.js"
Cohesion: 0.13
Nodes (21): api, Shared layer: gaps found during migration, ManageClaimRoute(), useRun(), DeleteAccount(), EditInterests(), EditName(), EditSheet() (+13 more)

### Community 37 - "server.js"
Cohesion: 0.05
Nodes (105): offer, assignTowns(), CHEMNITZ_TOWNS, list, reassignTowns, seedChemnitzTowns, townName(), townsOf() (+97 more)

### Community 38 - "lib/program.ts"
Cohesion: 0.24
Nodes (8): groupProgram(), isLive(), ProgramDay, Slot, slotEnd(), slots, dayFmt, dayLongFmt

### Community 39 - "build7.py"
Cohesion: 0.11
Nodes (15): save(), svg(), word(), wordmark(), ymax(), board(), fills(), glyph() (+7 more)

### Community 41 - "guest.ts"
Cohesion: 0.10
Nodes (26): expo-secure-store@~58.0.3, expo-secure-store, device, listeners, answers, device, fresh(), listeners (+18 more)

### Community 42 - "Logo — mitda"
Cohesion: 0.18
Nodes (10): Anatomy, Decided, Editing the logo, Files, Logo — mitda, Parked (backup), Rejected, Rules for the hand (owner feedback) (+2 more)

### Community 43 - "Transit — "Wie komm ich heim?""
Cohesion: 0.14
Nodes (14): Algorithm: "last connection home", Caching and ids, Data, Engine: self-hosted MOTIS, Failure behaviour, First release, Keeping answers correct (freshness), Later (+6 more)

### Community 44 - "Architecture (proposal)"
Cohesion: 0.20
Nodes (10): Architecture (proposal), Auth model, Background job rules, Compliance checklist (must exist before public launch), Components, Local development, Location, Stack (+2 more)

### Community 45 - "TipAnchorView"
Cohesion: 0.06
Nodes (11): ActivityKit, ExpoModulesCore, HeimwegLiveModule, AnchorTip, PopoverDelegate, TipAnchorModule, TipAnchorView, TipSpecRecord (+3 more)

### Community 46 - "Weather-aware Suggestions"
Cohesion: 0.25
Nodes (8): Classification per time window, Data requirement, Data source, Failure behaviour, Implementation (v1, 2026-11-26), Pipeline, Ranking effect, Weather-aware Suggestions

### Community 48 - "build6.py"
Cohesion: 0.19
Nodes (14): board(), both(), clearance(), seg(), flat(), icon(), in_tile(), in_word() (+6 more)

### Community 49 - "legal/index.tsx"
Cohesion: 0.19
Nodes (11): Block, IMPRINT, ImprintScreen(), LegalPage(), OPERATOR, PARTNERS, PartnersScreen(), PRIVACY (+3 more)

### Community 50 - "Button"
Cohesion: 0.06
Nodes (87): MagicLinkRoute(), BannedRoute(), FollowRoute(), HoursThanksRoute(), ReportRoute(), SaveRoute(), Button(), skeletonOut (+79 more)

### Community 51 - "with"
Cohesion: 0.06
Nodes (32): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+24 more)

### Community 52 - "with"
Cohesion: 0.08
Nodes (25): env, runs-on, steps, timeout-minutes, EXPO_PUBLIC_CONVEX_HTTP_URL, EXPO_PUBLIC_CONVEX_SITE_URL, EXPO_PUBLIC_CONVEX_URL, EXPO_PUBLIC_WEB_URL (+17 more)

### Community 53 - "event-map.web.tsx"
Cohesion: 0.16
Nodes (29): expo-maps, maplibre-gl, EventMap(), AREA_ALPHA, EventMap(), EventMapProps, EventMap(), PinPicker() (+21 more)

### Community 54 - "convex/hype.ts"
Cohesion: 0.08
Nodes (32): recompute, tonight(), Entry, FLOOR, HALF_LIFE, HYPE, Hype, HypeOverride (+24 more)

### Community 58 - "Venue & Admin Dashboard ("Mein Place")"
Cohesion: 0.12
Nodes (16): Assumptions to validate, Awareness signals, Data, Flows, House organizer, Known limits (v2), New code, Not in v1 (and why) (+8 more)

### Community 60 - "form.tsx"
Cohesion: 0.05
Nodes (111): ManageDealRoute(), ManageDealNewRoute(), ManageEventRoute(), ManageEventNewRoute(), ManagePlaceRoute(), ManageSeriesRoute(), ManageSeriesListRoute(), ManageSeriesNewRoute() (+103 more)

### Community 62 - "Product Marketing Context — mitda"
Cohesion: 0.12
Nodes (17): Age & alcohol in marketing, Brand Voice, Changelog, Competitive Landscape, Customer Language, Differentiation, Goals, Learnings (+9 more)

### Community 63 - "server.d.ts"
Cohesion: 0.25
Nodes (6): ActionCtx, DatabaseReader, DatabaseWriter, Env, MutationCtx, QueryCtx

### Community 64 - "The public site: start page, about, venues"
Cohesion: 0.20
Nodes (10): Counting, Layout and tokens, Motion, Poster by the clock, Proof without numbers we don't have, Rules for the copy, The public site: start page, about, venues, The start page, top to bottom (+2 more)

### Community 65 - "ThemedText"
Cohesion: 0.11
Nodes (38): 5. Haptics, TabsLayout(), unstable_settings, ask(), HoldToConfirm(), useScreenReader(), Icon(), MenuPill() (+30 more)

### Community 66 - "redemptions.ts"
Cohesion: 0.08
Nodes (63): dealAgeMin(), publicDeal(), deviceStatus(), activated(), addDays(), checkId(), CLAIM_MS, dealCap() (+55 more)

### Community 67 - "Section"
Cohesion: 0.11
Nodes (48): Component map, ManageHomeRoute(), ManageRedemptionsRoute(), Card(), ListRow(), Message(), StaggerIn(), i18n (+40 more)

### Community 68 - "plan.ts"
Cohesion: 0.12
Nodes (25): PICK_KINDS, PICK_STEPS, PickKind, pickReport(), pickStep(), FUNNEL_STEPS, isOver(), leading() (+17 more)

### Community 70 - "lib/again.ts"
Cohesion: 0.09
Nodes (34): again(), AHEAD, Candidate, Liked, LikedPlace, MAX, night(), Option (+26 more)

### Community 71 - "ics.ts"
Cohesion: 0.18
Nodes (11): RFC-5545, expo-calendar@~58.0.8, expo-calendar, addToCalendar(), addToCalendar(), CalendarEntry, icsFor(), entry (+3 more)

### Community 72 - "build2.py"
Cohesion: 0.29
Nodes (7): face(), lockup(), m_path(), save(), stickers(), svg(), wordmark_units()

### Community 73 - "build3.py"
Cohesion: 0.29
Nodes (5): card(), save(), svg(), symbol(), word()

### Community 75 - "Age & alcohol"
Cohesion: 0.50
Nodes (4): Age & alcohol, Data, Open, Rules

### Community 76 - "ThemedText"
Cohesion: 0.06
Nodes (104): Screens, Before launch, Pages, Waitlist, expo-image, generateMetadata(), Result, WaitlistRoute() (+96 more)

### Community 77 - "cut_saxony.py"
Cohesion: 0.26
Nodes (8): cut(), stop_times(), fields(), inside(), rows(), write(), CutSaxony, table()

### Community 78 - "Foundations — Tokens & Brand Layer"
Cohesion: 0.13
Nodes (15): Brand colors (hook-only: `useBrand()`), Brand display font, Brand layer: where "playful" lives, Color, Elevation, Foundations — Tokens & Brand Layer, Icons, Imagery (+7 more)

### Community 79 - "Testing on real devices (no developer accounts)"
Cohesion: 0.33
Nodes (5): Android: local build on Windows, Checking the standalone (Release) app without a phone, Daily loop (both platforms), iOS: GitHub Actions + Feather, Testing on real devices (no developer accounts)

### Community 80 - "convex/manage.ts"
Cohesion: 0.11
Nodes (50): announce(), AWARENESS, AwarenessKey, claim(), decided(), formState(), hasSignal(), List (+42 more)

### Community 82 - "Hype: social proof without numbers"
Cohesion: 0.12
Nodes (16): Admin, Deals, Deliberately not built, Heute was los, How "hyped" is decided, Hype: social proof without numbers, Live signals, Not built (+8 more)

### Community 83 - "manage/index.ts"
Cohesion: 0.08
Nodes (16): de, en, de, en, de, en, de, en (+8 more)

### Community 84 - "en.ts"
Cohesion: 0.16
Nodes (11): en, Strings, en, de, en, de, en, de (+3 more)

### Community 85 - "timetable"
Cohesion: 0.12
Nodes (16): sn, geocoding, osm, osr_footpath, reverse_geocoding, url, path, rt (+8 more)

### Community 87 - "schema.ts"
Cohesion: 0.09
Nodes (26): DataModel, Doc, Id, TableNames, Element, importOsm, store, DAYS (+18 more)

### Community 88 - "devDependencies"
Cohesion: 0.15
Nodes (13): { defineConfig }, expoConfig, devDependencies, eslint@^9.0.0, eslint-config-expo@~58.0.4, @types/node@^26.6.10, @types/react@~19.3.0, typescript@~6.0.3 (+5 more)

### Community 90 - "convex/transit.ts"
Cohesion: 0.08
Nodes (50): round3(), start, BOX, connection(), direct(), GeoHit, inArea(), Itinerary (+42 more)

### Community 91 - "use-heimweg.ts"
Cohesion: 0.18
Nodes (15): get, toHeimwegState(), expo-constants@~58.0.16, expo-constants, canRemind(), connectionOf(), load(), Ref (+7 more)

### Community 92 - "Legal texts"
Cohesion: 0.40
Nodes (5): Decisions (owner, 2026-11-26), Legal texts, Open before launch, Reports, What the texts cover, and why

### Community 93 - "filters.ts"
Cohesion: 0.08
Nodes (46): FeedRange, chips, FilterSheet(), Group(), CATEGORIES, dateLabel(), dateLine, dayOf() (+38 more)

### Community 94 - "surprise/index.tsx"
Cohesion: 0.09
Nodes (33): useLegs(), Dealt(), DECK_BLOCK, Phase, HomeLine(), where(), BUDGETS, GROUP (+25 more)

### Community 95 - "board.tsx"
Cohesion: 0.21
Nodes (15): siteBoard, Board(), flaps(), head, line, quiet, Row(), boardList() (+7 more)

### Community 97 - "use-nudge.ts"
Cohesion: 0.31
Nodes (9): NudgeRoute(), Nudge(), nudgeState(), saveNudgeState(), canNudge(), dismissed(), NUDGE_TRIGGERS, NudgeState (+1 more)

### Community 98 - "ref_node_assert"
Cohesion: 0.05
Nodes (31): appReturnUrl(), known, T, D, NotifyKind, KINDS, Listed, plain() (+23 more)

### Community 99 - "Motion & Haptics"
Cohesion: 0.17
Nodes (12): 1. Should it animate?, 2. Tokens, 3. Transitions, 4. Press & gesture feedback, 6. Reduced motion & accessibility, 7. Performance rules, Delight moments, Motion & Haptics (+4 more)

### Community 101 - "content/events.tsx"
Cohesion: 0.17
Nodes (16): ManageEventsRoute(), BadgeSpec, dateFmt, Filter, FILTERS, longDayFmt, ManageEvents(), matches() (+8 more)

### Community 103 - "run.sh"
Cohesion: 0.83
Nodes (3): serve(), run.sh script, update()

### Community 104 - "heimweg.android.ts"
Cohesion: 0.18
Nodes (15): activeHeimweg(), endHeimweg(), post(), startHeimweg(), updateHeimweg(), androidSpec(), Saved, STORE_KEY (+7 more)

### Community 105 - "Data Model (proposal)"
Cohesion: 0.22
Nodes (9): Core entities, Data Model (proposal), Deal, Opening hours, Regions, Visibility rules, Shortcuts and open points, Where it lives (grouping) (+1 more)

### Community 106 - "Social"
Cohesion: 0.15
Nodes (13): Changes to events, Code, Crew, Data, Friend signals, Listen, Look, Offene Runde (+5 more)

### Community 108 - "Brand — mitda"
Cohesion: 0.20
Nodes (10): Brand — mitda, Category colours (owner, 2026-11-27), Colour, Mail (2026-11-28), Name & line, Open, Personality, Reference look: web voting page (+2 more)

### Community 109 - "Launch checklist — mitda"
Cohesion: 0.17
Nodes (12): 0. Order, 1. What to buy, 2. Free accounts and registrations, 3. Legal, 4. Production server, 5. App and repo changes for production, 6. Store listings, 7. Content (+4 more)

### Community 110 - "picks.tsx"
Cohesion: 0.19
Nodes (13): sitePicks, stickerFloat, FeedItem, bobs, cluster, hidden, labelOf(), markOf() (+5 more)

### Community 111 - "utils/seo.ts"
Cohesion: 0.09
Nodes (34): Metadata, Preview pictures, Search and link previews, Shortcuts and open points, Sitemap and robots, Structured data, What is indexed, EveningRoute() (+26 more)

### Community 112 - "UI consistency: what is still open (2026-11-26)"
Cohesion: 0.33
Nodes (6): Layering, Look or behaviour that changed as a side effect (decide: keep or restore), Needs a look on a real device (iOS 26, an older iOS, Android, web; light and dark), Spec still ahead of the code, Tokens still missing, UI consistency: what is still open (2026-11-26)

### Community 114 - "picks-filter.ts"
Cohesion: 0.17
Nodes (11): ADULT, Categorised, Pick, PICKS, SHELF, shelfOf(), shown(), stickersOf() (+3 more)

### Community 116 - "event/index.tsx"
Cohesion: 0.13
Nodes (42): dealFor(), Code, useAddToCalendar(), AwarenessList(), ActionBar(), DecisionLine(), DetailEyebrow(), DetailFooter() (+34 more)

### Community 117 - "convex/card.tsx"
Cohesion: 0.20
Nodes (13): Blobs(), day, euro(), og, PAGES, photo(), Poster(), ready (+5 more)

### Community 118 - "convex/links.ts"
Cohesion: 0.04
Nodes (76): b64url(), bearer(), liveActivity, post(), count, dayOf(), last30Days(), picks (+68 more)

### Community 119 - "Design System — Index & Rules"
Cohesion: 0.22
Nodes (9): Design System — Index & Rules, Named anti-patterns (reject in review), Owner decisions (2026-11-25), Owner decisions (2026-11-26), Owner decisions (2026-11-27), Personality, Review checklist (before calling a screen done), The golden rules (+1 more)

### Community 120 - "app-links.ts"
Cohesion: 0.18
Nodes (14): Android: the plan rides through Play, Conversion: from the vote link to the app, Funnel, `/get`: the smart link, Link preview and smart banner, Store links: two env vars, The bridge is the account, InstallReferrer() (+6 more)

### Community 121 - "Platforms — iOS, Android, Web"
Cohesion: 0.33
Nodes (6): Liquid Glass rules, Material 3 Expressive rules (Android), Navigation structure, Platform targets, Platforms — iOS, Android, Web, Web rules

### Community 123 - "Venue dashboard screens ("Mein Place")"
Cohesion: 0.40
Nodes (4): Form kit (`@/components/form`), Routes (`src/app/manage/**` = thin files, screens live here), Screen pattern, Venue dashboard screens ("Mein Place")

### Community 124 - "setup/index.tsx"
Cohesion: 0.06
Nodes (68): Full-screen brand moments (2026-11-26), expo-status-bar, react-native-worklets, AgeRoute(), WelcomeRoute(), BrandMark(), marks, IconButton() (+60 more)

### Community 125 - "heimweg-core.ts"
Cohesion: 0.18
Nodes (14): AndroidSpec, END_AFTER_MS, HeimwegAttributes, LABEL_KEYS, LIVE_TINT, NotificationSpec, parseHeimwegPush(), parseSaved() (+6 more)

### Community 126 - "heimweg.ios.ts"
Cohesion: 0.13
Nodes (24): expo-widgets@~58.0.30, expo-widgets, Baked, BAKED_PLACEHOLDER, HeimwegLayout(), HeimwegProps, HeimwegState, isOver() (+16 more)

### Community 127 - "town.ts"
Cohesion: 0.13
Nodes (22): core(), localityOf(), metersApart(), metersToRegion(), nearestRegion(), Point, rad(), towns (+14 more)

### Community 128 - "tip-anchor/index.ts"
Cohesion: 0.22
Nodes (7): config, { getDefaultConfig }, waiting, HeimwegLive, HeimwegLiveNative, expo@~58.1.0, expo

### Community 129 - "attestNode.ts"
Cohesion: 0.24
Nodes (11): verify, AAGUID_DEV, AAGUID_PROD, cbor(), checkPlayVerdict(), NONCE_EXT, PlayVerdict, sha256() (+3 more)

### Community 130 - "+middleware.ts"
Cohesion: 0.19
Nodes (14): middleware(), MOVED, sitemap(), unstable_settings, FeedRoute(), day(), robotsTxt(), sitemapXml() (+6 more)

### Community 131 - "Ranking: what gets to whom"
Cohesion: 0.33
Nodes (6): Admin, Measuring it, Not built yet, Principle, Ranking: what gets to whom, Where it runs

### Community 132 - "app/_layout.tsx"
Cohesion: 0.17
Nodes (15): expo-notifications@~58.1.10, expo-notifications, convex, RootLayout(), unstable_settings, ClaimGuestVotes(), ResumeInvite(), takePendingInvite() (+7 more)

### Community 133 - "de.ts"
Cohesion: 0.18
Nodes (9): de, de, en, de, en, de, en, de (+1 more)

### Community 134 - "Mail"
Cohesion: 0.40
Nodes (4): Mail, One shape, The logo, The mails

### Community 135 - "convex/stock.ts"
Cohesion: 0.18
Nodes (12): fromCommons(), Meta, Page, pickStock(), plain(), searchUrl(), Stock, TERMS (+4 more)

### Community 136 - "wallClock"
Cohesion: 0.10
Nodes (26): checkDrop(), DROP_TTL_MS, DropInput, DropItem, MAX_ITEMS, nextSlot(), code(), ok (+18 more)

### Community 137 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, android, ios, lint, postinstall, start, web

### Community 138 - "use-tonight.ts"
Cohesion: 0.31
Nodes (9): eventPhase(), DealBox(), Busy, dealState(), phaseLabel(), Window, startsInMin(), validNow() (+1 more)

### Community 139 - "social/index.ts"
Cohesion: 0.17
Nodes (8): de, en, de, en, de, en, de, en

### Community 141 - "map/index.tsx"
Cohesion: 0.32
Nodes (12): MapRoute(), LocateButton(), NearHint(), PlacesHeader(), Floating(), useCities(), enable(), useNear() (+4 more)

### Community 142 - "AGENTS.md"
Cohesion: 0.29
Nodes (6): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules, Link

### Community 143 - "System Integration"
Cohesion: 0.25
Nodes (8): Build mode, MVP: baseline, MVP: home-screen widgets, MVP: Live Activities (iOS) / Live Updates (Android), Permissions etiquette, Post-MVP (documented, not built), Quick actions (built 2026-11-27), System Integration

### Community 144 - "store"
Cohesion: 0.26
Nodes (10): Devices, DeviceSync(), SetupGate(), SIGN_IN, landedOf(), rememberOpen(), seenOpen(), attestDevice() (+2 more)

### Community 150 - "use-near.ts"
Cohesion: 0.13
Nodes (22): wasNear(), Big sites, initial, listeners, read(), refresh(), State, state (+14 more)

### Community 153 - "structured-data.ts"
Cohesion: 0.22
Nodes (13): address(), euro(), eventLd(), EventLike, eventLine(), geo(), placeLd(), PlaceLike (+5 more)

### Community 154 - "updates"
Cohesion: 0.18
Nodes (10): patterns, expo, interval, updates, directory, groups, open-pull-requests-limit, package-ecosystem (+2 more)

### Community 155 - "components/hours.tsx"
Cohesion: 0.08
Nodes (47): Clock, clock(), formatExceptions(), formatRanges(), Hours, HoursState, hoursState(), minuteOf() (+39 more)

### Community 157 - "reminder.ts"
Cohesion: 0.08
Nodes (40): check, create, liveIos(), saved, scheduleNext(), sendExpo(), Change, changeCopy() (+32 more)

### Community 171 - "lib/links.ts"
Cohesion: 0.15
Nodes (19): decodeEntities(), ENTITIES, handleOf(), hostOf(), MAX_LINKS, MAX_PAGE_BYTES, MAX_TITLE, metaTags() (+11 more)

## Knowledge Gaps
- **10 isolated node(s):** `RFC-1918`, `RFC-5322`, `ActivityKit`, `SwiftUI`, `TipKit` (+5 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1180 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **19 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `convex` connect `convex` to `Button`, `admin/place.tsx`, `app/_layout.tsx`, `convex/team.ts`, `wallClock`, `options.tsx`, `use-tonight.ts`, `mine.tsx`, `convex/admin.ts`, `convex/visits.ts`, `store`, `package.json`, `convex/notify.ts`, `convex/alerts.ts`, `use-near.ts`, `components/hours.tsx`, `event-card.tsx`, `reminder.ts`, `convex/lists.ts`, `t`, `theme.ts`, `share/index.tsx`, `use-share-plan.ts`, `convex/series.ts`, `api.js`, `server.js`, `guest.ts`, `Button`, `event-map.web.tsx`, `convex/hype.ts`, `form.tsx`, `server.d.ts`, `redemptions.ts`, `Section`, `plan.ts`, `ThemedText`, `convex/manage.ts`, `Hype: social proof without numbers`, `schema.ts`, `convex/transit.ts`, `use-heimweg.ts`, `filters.ts`, `surprise/index.tsx`, `use-nudge.ts`, `content/events.tsx`, `utils/seo.ts`, `event/index.tsx`, `convex/card.tsx`, `convex/links.ts`, `setup/index.tsx`?**
  _High betweenness centrality (0.155) - this node is a cross-community bridge._
- **What connects `RFC-1918`, `RFC-5322`, `ActivityKit` to the rest of the system?**
  _10 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Button` be split into smaller, more focused modules?**
  _Cohesion score 0.04714218233349079 - nodes in this community are weakly interconnected._
- **Why does `t` connect `t` to `Button`, `admin/place.tsx`, `app/_layout.tsx`, `options.tsx`, `wallClock`, `use-tonight.ts`, `mine.tsx`, `map/index.tsx`, `use-near.ts`, `components/hours.tsx`, `event-card.tsx`, `theme.ts`, `share/index.tsx`, `api.js`, `lib/program.ts`, `guest.ts`, `legal/index.tsx`, `Button`, `event-map.web.tsx`, `form.tsx`, `ThemedText`, `Section`, `plan.ts`, `ThemedText`, `filters.ts`, `surprise/index.tsx`, `board.tsx`, `use-nudge.ts`, `content/events.tsx`, `heimweg.android.ts`, `picks.tsx`, `utils/seo.ts`, `event/index.tsx`, `setup/index.tsx`, `heimweg.ios.ts`?**
  _High betweenness centrality (0.062) - this node is a cross-community bridge._
- **Should `admin/place.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.10685483870967742 - nodes in this community are weakly interconnected._
- **Why does `Brand — mitda` connect `Brand — mitda` to `setup/index.tsx`, `design/README.md`?**
  _High betweenness centrality (0.042) - this node is a cross-community bridge._
- **Should `expo` be split into smaller, more focused modules?**
  _Cohesion score 0.05128205128205128 - nodes in this community are weakly interconnected._