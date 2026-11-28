# Graph Report - chems  (2026-11-28)

## Corpus Check
- 596 files · ~434,204 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 10 file(s) not represented in the graph (top: (none) 5, .podspec 2, .example 1)

## Summary
- 4063 nodes · 16441 edges · 150 communities (136 shown, 14 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 402 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `6f31628d`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- ListRow
- convex/notify.ts
- PRODUCT.md
- expo
- backend
- Product Brief — "Chems" (working title)
- hero.tsx
- FollowSheet
- web-server.mjs
- tsconfig.json
- build5.py
- mine.tsx
- Welcome to your Expo app 👋
- convex/manage.ts
- plan-tray.ts
- convex/visits.ts
- TipAnchorModule.kt
- CLAUDE.md
- package.json
- ref_node_assert
- Auth & Accounts
- convex/alerts.ts
- SKILL.md
- api.d.ts
- t
- build4.py
- event-card.tsx
- convex/manage.ts
- convex/lists.ts
- Section
- lib/surprise.ts
- convex/stock.ts
- ListRow
- homeReminders.ts
- heimweg.ios.ts
- lib/again.ts
- server.js
- surprise/index.tsx
- build7.py
- guest.ts
- map/index.tsx
- Logo — mitda
- Transit — "Wie komm ich heim?"
- Architecture (proposal)
- TipAnchorView
- Weather-aware Suggestions
- HeimwegLiveModule.kt
- build6.py
- components/motion.tsx
- lib/manage.ts
- with
- with
- event-map.web.tsx
- use-home.ts
- wallClock
- board.tsx
- TipAnchorView
- Venue & Admin Dashboard ("Mein Place")
- { signOut, refreshSession, isAuthenticated }
- series.tsx
- app-store.web.ts
- Product Marketing Context — mitda
- server.d.ts
- theme.ts
- Page
- redemptions.ts
- manage/page.tsx
- start.ts
- heimweg-core.ts
- de.ts
- ics.ts
- build2.py
- build3.py
- Context
- Age & alcohol
- shell.tsx
- cut_saxony.py
- use-tonight.ts
- Testing on real devices (no developer accounts)
- share/index.tsx
- HeimwegNotifier.kt
- Hype: social proof without numbers
- manage/index.ts
- site/index.tsx
- timetable
- heimweg.android.ts
- reminder.ts
- social/index.ts
- lib/transit.ts
- way-home.test.ts
- use-heimweg.ts
- Legal texts
- filters.ts
- ThemedText
- deal.tsx
- feed/index.tsx
- use-nudge.ts
- i18n/links.ts
- Foundations — Tokens & Brand Layer
- .mcp.json
- utils/funnel.ts
- ManageEvents
- run.sh
- convex/series.ts
- useStackScreenOptions
- The public site: start page, about, venues
- convex/hype.ts
- Launch checklist — mitda
- lib/program.test.ts
- Brand — mitda
- UI consistency: what is still open (2026-11-26)
- i18n/index.ts
- picks-filter.ts
- event/index.tsx
- follows.ts
- convex/links.ts
- access.ts
- expo
- Platforms — iOS, Android, Web
- get.tsx
- formatEuro
- mirror.ts
- Ranking: what gets to whom
- loadSaved
- Sharing & Voting
- utils/tips.ts
- attestNode.ts
- devDependencies
- Picks
- app/_layout.tsx
- LiveScreen
- Mail
- plans.ts
- scripts
- schema.ts
- store
- useRun
- AGENTS.md
- Button
- Motion & Haptics
- System Integration
- Presse & Posts — articles and Instagram/TikTok posts
- updates
- components/hours.tsx
- Social
- Visits: "Wie war's?"

## God Nodes (most connected - your core abstractions)
1. `t` - 477 edges
2. `ThemedText()` - 233 edges
3. `Button()` - 178 edges
4. `convex` - 154 edges
5. `react` - 152 edges
6. `Section()` - 140 edges
7. `expo-router` - 139 edges
8. `react-native` - 135 edges
9. `Appear()` - 133 edges
10. `space` - 116 edges

## Surprising Connections (you probably didn't know these)
- `Mail (2026-11-28)` --references--> `render()`  [INFERRED]
  docs/design/BRAND.md → convex/lib/mail.ts
- `Changes to events` --references--> `pushTo()`  [INFERRED]
  docs/tech/SOCIAL.md → convex/lib/notify.ts
- `Code` --references--> `pushTo()`  [INFERRED]
  docs/tech/SOCIAL.md → convex/lib/notify.ts
- `Category colours (owner, 2026-11-27)` --references--> `categoryColor()`  [INFERRED]
  docs/design/BRAND.md → src/constants/theme.ts
- `Where it lives (grouping)` --references--> `endsAt()`  [INFERRED]
  docs/tech/SOCIAL.md → src/live/heimweg-core.ts

## Import Cycles
- None detected.

## Communities (150 total, 14 thin omitted)

### Community 0 - "ListRow"
Cohesion: 0.11
Nodes (35): Admin screens, Programm (event form), ManageActivityRoute(), LatLng, DealPreview(), Picture(), PlacePreview(), ManageActivity() (+27 more)

### Community 1 - "convex/notify.ts"
Cohesion: 0.06
Nodes (44): audience(), flush, isPublic(), stateOf(), Change, changeOf(), DEBOUNCE_MS, Known (+36 more)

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
Cohesion: 0.16
Nodes (17): siteHero, aspect, fit, Hero(), hm(), Lines(), paused, ProofCard() (+9 more)

### Community 7 - "FollowSheet"
Cohesion: 0.50
Nodes (4): FollowRoute(), FollowSheet(), FollowSwitch(), useFollow()

### Community 8 - "web-server.mjs"
Cohesion: 0.05
Nodes (27): euro(), ready, render, require, time, DM_SANS_600, UNBOUNDED_800, canvas() (+19 more)

### Community 9 - "tsconfig.json"
Cohesion: 0.20
Nodes (9): expo/tsconfig.base, compilerOptions, allowImportingTsExtensions, paths, strict, extends, include, @/assets/* (+1 more)

### Community 10 - "build5.py"
Cohesion: 0.12
Nodes (22): add(), ang(), cap(), finger(), hand(), left_n(), lerp(), mark() (+14 more)

### Community 11 - "mine.tsx"
Cohesion: 0.19
Nodes (18): Page(), FollowingScreen(), SavedScreen(), segment, SettingsScreen(), CrewVisibleSwitch(), MyLists(), setHapticsEnabled() (+10 more)

### Community 12 - "Welcome to your Expo app 👋"
Cohesion: 0.29
Nodes (6): Get a fresh project, Get started, Join the community, Learn more, Other setup steps, Welcome to your Expo app 👋

### Community 13 - "convex/manage.ts"
Cohesion: 0.08
Nodes (60): allPlaces(), approveAllFrom, approveRequest, auditLog, decide(), EVENT_STATUSES, hide, nameOf() (+52 more)

### Community 14 - "plan-tray.ts"
Cohesion: 0.24
Nodes (9): byKind(), listeners, places, PLAN_MAX, PLAN_MIN, planKinds(), toggle(), togglePlan() (+1 more)

### Community 15 - "convex/visits.ts"
Cohesion: 0.10
Nodes (44): askable(), byEvidence(), COLLECT_HOURS, dedupe(), duringEvent(), eventEnd(), forWinner(), Hint (+36 more)

### Community 16 - "TipAnchorModule.kt"
Cohesion: 0.07
Nodes (3): RichTooltip(), TipAnchorModule, TipSpecRecord

### Community 17 - "CLAUDE.md"
Cohesion: 0.40
Nodes (4): Design, graphify, Ownership, Product

### Community 18 - "package.json"
Cohesion: 0.04
Nodes (73): dependencies, convex@^1.51.0, @convex-dev/auth@^2.1.0, expo-calendar@~58.0.8, expo-clipboard@~58.0.4, expo-dev-client@~58.0.21, expo-device@~58.0.5, expo-font@~58.0.12 (+65 more)

### Community 19 - "ref_node_assert"
Cohesion: 0.08
Nodes (16): appReturnUrl(), D, NotifyKind, KINDS, fold(), matches(), MIN_QUERY, manager (+8 more)

### Community 21 - "Auth & Accounts"
Cohesion: 0.17
Nodes (12): Account deletion, Auth & Accounts, Backend requirement, Bans, Buttons per platform, Deployment env vars (`npx convex env set …`), Email limits, Flows (+4 more)

### Community 22 - "convex/alerts.ts"
Cohesion: 0.11
Nodes (33): activations(), check, cleanup, perPlace(), placeName(), self, Activation, Alert (+25 more)

### Community 24 - "api.d.ts"
Cohesion: 0.04
Nodes (105): b64url(), bearer(), liveActivity, post(), challenge, consume, enabled(), record (+97 more)

### Community 25 - "t"
Cohesion: 0.06
Nodes (41): ErrorBoundary(), ErrorBoundary(), RedeemRoute(), ErrorBoundary(), ErrorBoundary(), MapRoute(), ErrorBoundary(), PlansRoute() (+33 more)

### Community 26 - "build4.py"
Cohesion: 0.11
Nodes (30): bounds(), curve(), D(), ellipse(), from_d(), grow(), line(), roundoff() (+22 more)

### Community 27 - "event-card.tsx"
Cohesion: 0.17
Nodes (34): fitsAge(), Building blocks, hoursLabel(), HoursLookUpRow(), HoursSection(), span(), time(), useLookUp() (+26 more)

### Community 28 - "convex/manage.ts"
Cohesion: 0.13
Nodes (43): announce(), TRUST_AFTER, formState(), IMAGE_TYPES, publishState(), Access, clearNote(), createDeal (+35 more)

### Community 29 - "convex/lists.ts"
Cohesion: 0.12
Nodes (38): crewOf(), list, notifyPlan, remove, signals, votesOf(), pushTo(), ageOf() (+30 more)

### Community 30 - "Section"
Cohesion: 0.09
Nodes (49): AWARENESS, AwarenessKey, AdminLinksRoute(), Caption(), ChoiceChips(), Field(), Section(), SwitchRow() (+41 more)

### Community 31 - "lib/surprise.ts"
Cohesion: 0.07
Nodes (30): build(), Candidate, Evening, Options, Placed, placeStopType(), random(), Relax (+22 more)

### Community 32 - "convex/stock.ts"
Cohesion: 0.15
Nodes (19): fromCommons(), Meta, Page, pickStock(), plain(), searchUrl(), Stock, termFor() (+11 more)

### Community 33 - "ListRow"
Cohesion: 0.08
Nodes (36): ListRow(), EventPreview(), Program(), Preview(), Coverage(), actionName(), logRows(), targetPath() (+28 more)

### Community 34 - "homeReminders.ts"
Cohesion: 0.12
Nodes (21): action, attachLiveActivity, create, drop, expire, forgetActivity, get, latLng (+13 more)

### Community 35 - "heimweg.ios.ts"
Cohesion: 0.18
Nodes (12): HeimwegLive, HeimwegLiveNative, Baked, BAKED_PLACEHOLDER, HeimwegLayout(), HeimwegProps, HeimwegState, Labels (+4 more)

### Community 36 - "lib/again.ts"
Cohesion: 0.08
Nodes (32): AHEAD, Candidate, Liked, LikedPlace, MAX, night(), Option, similar() (+24 more)

### Community 37 - "server.js"
Cohesion: 0.07
Nodes (77): review, adminGet, adminList, candidates, cityBySlug(), current, itemValidator, nextSlot (+69 more)

### Community 38 - "surprise/index.tsx"
Cohesion: 0.07
Nodes (35): @expo/ui, ChipProps, DayStrip(), DayStrip(), DayStripProps, Frame, Edge, EdgeMask() (+27 more)

### Community 39 - "build7.py"
Cohesion: 0.11
Nodes (15): save(), svg(), word(), wordmark(), ymax(), board(), fills(), glyph() (+7 more)

### Community 40 - "guest.ts"
Cohesion: 0.14
Nodes (19): ageAt(), AgeRoute(), device, listeners, AGE_FROM, AgeFrom, AgeSheet(), Item (+11 more)

### Community 41 - "map/index.tsx"
Cohesion: 0.14
Nodes (24): nearVenue(), Big sites, LocateButton(), enable(), initial, listeners, read(), refresh() (+16 more)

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

### Community 49 - "components/motion.tsx"
Cohesion: 0.06
Nodes (46): expo-glass-effect, react-native-reanimated, react-native-safe-area-context, fadeIn, fadeOut, rise(), slide, soft (+38 more)

### Community 50 - "lib/manage.ts"
Cohesion: 0.11
Nodes (32): updatePlace, createPlace, cleanImageUrl(), imageType(), cents(), checkCoords(), checkDeal(), checkEvent() (+24 more)

### Community 51 - "with"
Cohesion: 0.06
Nodes (32): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+24 more)

### Community 52 - "with"
Cohesion: 0.08
Nodes (23): env, runs-on, steps, timeout-minutes, EXPO_PUBLIC_CONVEX_HTTP_URL, EXPO_PUBLIC_CONVEX_SITE_URL, EXPO_PUBLIC_CONVEX_URL, EXPO_PUBLIC_WEB_URL (+15 more)

### Community 53 - "event-map.web.tsx"
Cohesion: 0.13
Nodes (31): maplibre-gl, TabsLayout(), unstable_settings, EventMap(), AREA_ALPHA, camera, EventMap(), EventMapProps (+23 more)

### Community 54 - "use-home.ts"
Cohesion: 0.18
Nodes (12): answers, device, fresh(), listeners, pending, useHomeStop(), useWayHome(), HomeSheet() (+4 more)

### Community 55 - "wallClock"
Cohesion: 0.11
Nodes (28): offer, ensureHouse(), again(), placeAt(), checkDrop(), DROP_TTL_MS, DropInput, DropItem (+20 more)

### Community 56 - "board.tsx"
Cohesion: 0.16
Nodes (20): siteBoard, siteMotion, siteType, Board(), flaps(), head, line, quiet (+12 more)

### Community 58 - "Venue & Admin Dashboard ("Mein Place")"
Cohesion: 0.13
Nodes (15): Assumptions to validate, Awareness signals, Data, Flows, House organizer, Known limits (v2), New code, Not in v1 (and why) (+7 more)

### Community 60 - "series.tsx"
Cohesion: 0.08
Nodes (66): DateTimeField(), FormScreen(), localIso(), reviewBadge(), showLocal(), two(), useLeaveGuard(), DealForm() (+58 more)

### Community 62 - "Product Marketing Context — mitda"
Cohesion: 0.12
Nodes (17): Age & alcohol in marketing, Brand Voice, Changelog, Competitive Landscape, Customer Language, Differentiation, Goals, Learnings (+9 more)

### Community 63 - "server.d.ts"
Cohesion: 0.25
Nodes (6): ActionCtx, DatabaseReader, DatabaseWriter, Env, MutationCtx, QueryCtx

### Community 64 - "theme.ts"
Cohesion: 0.04
Nodes (115): expo-image, expo-symbols, react-native, react-native-gesture-handler, react-native-worklets, SaveRoute(), Badge(), cardSurface (+107 more)

### Community 65 - "Page"
Cohesion: 0.13
Nodes (17): ManageClaimRoute(), ManagePlaceRoute(), ManageSeriesRoute(), ManageSeriesListRoute(), ManageSeriesNewRoute(), ManageTeamRoute(), ManageClaim(), ManageSeries() (+9 more)

### Community 66 - "redemptions.ts"
Cohesion: 0.08
Nodes (61): tonight(), deviceStatus(), activated(), addDays(), checkId(), CLAIM_MS, DealRules, Fix (+53 more)

### Community 67 - "manage/page.tsx"
Cohesion: 0.09
Nodes (49): Motion vocabulary, Motion vocabulary, ManageHomeRoute(), ManageRedemptionsRoute(), Card(), Pop(), Spotlight(), sprung() (+41 more)

### Community 68 - "start.ts"
Cohesion: 0.22
Nodes (9): middleware(), unstable_settings, ErrorBoundary(), FeedRoute(), markSeen(), SEEN_COOKIE, seenBefore(), START_PATH (+1 more)

### Community 69 - "heimweg-core.ts"
Cohesion: 0.15
Nodes (18): Visibility rules, Shortcuts and open points, AndroidSpec, END_AFTER_MS, endsAt(), HeimwegAttributes, isOver(), LABEL_KEYS (+10 more)

### Community 70 - "de.ts"
Cohesion: 0.08
Nodes (34): live(), de, en, de, en, de, en, de (+26 more)

### Community 71 - "ics.ts"
Cohesion: 0.24
Nodes (8): RFC-5545, addToCalendar(), CalendarEntry, icsFor(), entry, stamp, text(), utc()

### Community 72 - "build2.py"
Cohesion: 0.29
Nodes (7): face(), lockup(), m_path(), save(), stickers(), svg(), wordmark_units()

### Community 73 - "build3.py"
Cohesion: 0.29
Nodes (5): card(), save(), svg(), symbol(), word()

### Community 75 - "Age & alcohol"
Cohesion: 0.40
Nodes (5): Age & alcohol, Code, Data, Open, Rules

### Community 76 - "shell.tsx"
Cohesion: 0.14
Nodes (39): Screens, Pages, generateMetadata(), generateMetadata(), generateMetadata(), Result, WaitlistRoute(), BlobCrew() (+31 more)

### Community 77 - "cut_saxony.py"
Cohesion: 0.26
Nodes (8): cut(), stop_times(), fields(), inside(), rows(), write(), CutSaxony, table()

### Community 78 - "use-tonight.ts"
Cohesion: 0.18
Nodes (16): isTonight(), DealBox(), Busy, dealState(), useDealState(), Window, currentOffer(), dealTerms() (+8 more)

### Community 79 - "Testing on real devices (no developer accounts)"
Cohesion: 0.33
Nodes (5): Android: local build on Windows, Checking the standalone (Release) app without a phone, Daily loop (both platforms), iOS: GitHub Actions + Feather, Testing on real devices (no developer accounts)

### Community 80 - "share/index.tsx"
Cohesion: 0.11
Nodes (30): Component map, ShareRoute(), AddToCalendar(), Entry, useAddToCalendar(), useToast(), noted, useNearHint() (+22 more)

### Community 82 - "Hype: social proof without numbers"
Cohesion: 0.18
Nodes (11): Admin, Deals, Deliberately not built, How "hyped" is decided, Hype: social proof without numbers, Live signals, Not built, Rounds (+3 more)

### Community 83 - "manage/index.ts"
Cohesion: 0.08
Nodes (16): de, en, de, en, de, en, de, en (+8 more)

### Community 84 - "site/index.tsx"
Cohesion: 0.19
Nodes (12): generateMetadata(), brandBodyBold, site, Css(), FindScreen(), GoScreen(), Screen(), Thumb() (+4 more)

### Community 85 - "timetable"
Cohesion: 0.12
Nodes (16): sn, geocoding, osm, osr_footpath, reverse_geocoding, url, path, rt (+8 more)

### Community 86 - "heimweg.android.ts"
Cohesion: 0.19
Nodes (13): activeHeimweg(), endHeimweg(), post(), startHeimweg(), updateHeimweg(), androidSpec(), Saved, STORE_KEY (+5 more)

### Community 87 - "reminder.ts"
Cohesion: 0.15
Nodes (27): check, liveIos(), Change, changeCopy(), changeOf(), cleanupAt(), connection, Copy (+19 more)

### Community 88 - "social/index.ts"
Cohesion: 0.17
Nodes (8): de, en, de, en, de, en, de, en

### Community 89 - "lib/transit.ts"
Cohesion: 0.14
Nodes (29): start, BOX, connection(), GeoHit, inArea(), Itinerary, Leg, MAX_TRIP_MS (+21 more)

### Community 90 - "way-home.test.ts"
Cohesion: 0.21
Nodes (9): HomeAnswer, SwipeAway(), leave(), HomeCheck, homeCheck(), LEAVE_BUFFER_MS, MIN_EVENING_MS, last (+1 more)

### Community 91 - "use-heimweg.ts"
Cohesion: 0.22
Nodes (12): LatLng, canRemind(), connectionOf(), load(), Ref, saveRef(), useHeimweg(), activeHeimweg() (+4 more)

### Community 92 - "Legal texts"
Cohesion: 0.40
Nodes (5): Decisions (owner, 2026-11-26), Legal texts, Open before launch, Reports, What the texts cover, and why

### Community 93 - "filters.ts"
Cohesion: 0.08
Nodes (35): FeedRange, chips, FilterSheet(), Group(), dateLine, dayOptions(), emit(), FACT_FLAGS (+27 more)

### Community 94 - "ThemedText"
Cohesion: 0.07
Nodes (76): Voting v4 (2026-11-27), AvatarStack(), LegalNote(), marks, underline, Appear(), TitledScreen(), useTitleScroll() (+68 more)

### Community 95 - "deal.tsx"
Cohesion: 0.11
Nodes (19): ManageDealRoute(), ManageDealNewRoute(), ManageEventRoute(), ManageEventNewRoute(), Alcohol, ALCOHOL, bySize(), CAP_PERIODS (+11 more)

### Community 96 - "feed/index.tsx"
Cohesion: 0.16
Nodes (21): NearHint(), PlacesHeader(), Floating(), shift, useTabFocused(), DayBar(), FeedPlace, FeedSkeleton() (+13 more)

### Community 97 - "use-nudge.ts"
Cohesion: 0.30
Nodes (10): NudgeRoute(), useNudge(), Nudge(), nudgeState(), saveNudgeState(), canNudge(), dismissed(), NUDGE_TRIGGERS (+2 more)

### Community 99 - "Foundations — Tokens & Brand Layer"
Cohesion: 0.12
Nodes (15): Brand colors (hook-only: `useBrand()`), Brand display font, Brand layer: where "playful" lives, Color, Elevation, Foundations — Tokens & Brand Layer, Icons, Imagery (+7 more)

### Community 101 - "utils/funnel.ts"
Cohesion: 0.36
Nodes (7): pickStep(), Pick counts, FunnelStep, shown, SITE, trackPickOpen(), trackPicksShown()

### Community 102 - "ManageEvents"
Cohesion: 0.31
Nodes (8): ManageEventsRoute(), ManageEvents(), matches(), addDays(), cityDate(), TierProblem, tierProblems(), weekStartOf()

### Community 103 - "run.sh"
Cohesion: 0.83
Nodes (3): serve(), run.sh script, update()

### Community 104 - "convex/series.ts"
Cohesion: 0.14
Nodes (36): eventChanged(), needsReview(), addDays(), fromDay(), isDate(), isTime(), localDate(), nthWeekday() (+28 more)

### Community 105 - "useStackScreenOptions"
Cohesion: 0.10
Nodes (20): Components — one of each, Feedback: one rule per outcome, Native adoptions (iOS), Sheet, Design System — Index & Rules, Named anti-patterns (reject in review), Owner decisions (2026-11-25), Owner decisions (2026-11-26) (+12 more)

### Community 106 - "The public site: start page, about, venues"
Cohesion: 0.12
Nodes (18): Before launch, Counting, Layout and tokens, Motion, Poster by the clock, Proof without numbers we don't have, Rules for the copy, The public site: start page, about, venues (+10 more)

### Community 108 - "convex/hype.ts"
Cohesion: 0.15
Nodes (17): recompute, Entry, FLOOR, HALF_LIFE, HYPE, Hype, HypeOverride, levels() (+9 more)

### Community 109 - "Launch checklist — mitda"
Cohesion: 0.17
Nodes (12): 0. Order, 1. What to buy, 2. Free accounts and registrations, 3. Legal, 4. Production server, 5. App and repo changes for production, 6. Store listings, 7. Content (+4 more)

### Community 110 - "lib/program.test.ts"
Cohesion: 0.29
Nodes (6): groupProgram(), isLive(), ProgramDay, Slot, slotEnd(), slots

### Community 111 - "Brand — mitda"
Cohesion: 0.18
Nodes (11): Brand — mitda, Category colours (owner, 2026-11-27), Colour, Full-screen brand moments (2026-11-26), Mail (2026-11-28), Name & line, Open, Personality (+3 more)

### Community 112 - "UI consistency: what is still open (2026-11-26)"
Cohesion: 0.33
Nodes (6): Layering, Look or behaviour that changed as a side effect (decide: keep or restore), Needs a look on a real device (iOS 26, an older iOS, Android, web; light and dark), Spec still ahead of the code, Tokens still missing, UI consistency: what is still open (2026-11-26)

### Community 113 - "i18n/index.ts"
Cohesion: 0.05
Nodes (113): api, expo-router, react, AppAuthReturn(), MagicLinkRoute(), generateMetadata(), ListRoute(), AdminContentRoute() (+105 more)

### Community 114 - "picks-filter.ts"
Cohesion: 0.17
Nodes (11): ADULT, Categorised, Pick, PICKS, SHELF, shelfOf(), shown(), stickersOf() (+3 more)

### Community 116 - "event/index.tsx"
Cohesion: 0.13
Nodes (41): dealFor(), Stock photos, EventRoute(), PlaceRoute(), AwarenessList(), ActionBar(), DecisionLine(), DetailEyebrow() (+33 more)

### Community 117 - "follows.ts"
Cohesion: 0.15
Nodes (20): followableOrganizer(), followedIds(), followRow(), mine, publicOrganizer(), removeUserFollows(), rowsOf(), state (+12 more)

### Community 118 - "convex/links.ts"
Cohesion: 0.12
Nodes (38): fetchableUrl(), cleanLink(), decodeEntities(), ENTITIES, handleOf(), hostOf(), MAX_LINKS, MAX_PAGE_BYTES (+30 more)

### Community 119 - "access.ts"
Cohesion: 0.09
Nodes (42): add, drop(), MAX, mine, NONE, put(), remove, what (+34 more)

### Community 120 - "expo"
Cohesion: 0.33
Nodes (5): config, { getDefaultConfig }, waiting, expo@~58.0.26, expo

### Community 121 - "Platforms — iOS, Android, Web"
Cohesion: 0.33
Nodes (6): Liquid Glass rules, Material 3 Expressive rules (Android), Navigation structure, Platform targets, Platforms — iOS, Android, Web, Web rules

### Community 122 - "get.tsx"
Cohesion: 0.12
Nodes (28): After the answer: the offer, Android: the plan rides through Play, App banner: the rest of the web app, Conversion: from the vote link to the app, Funnel, `/get`: the smart link, Link preview and smart banner, Store links: two env vars (+20 more)

### Community 123 - "formatEuro"
Cohesion: 0.25
Nodes (8): MoneyField(), Form kit (`@/components/form`), Routes (`src/app/manage/**` = thin files, screens live here), Screen pattern, Strings and errors, Venue dashboard screens ("Mein Place"), formatEuro(), parseEuro()

### Community 124 - "mirror.ts"
Cohesion: 0.19
Nodes (12): MAX_IMAGE_BYTES, backfill, Item, mirror(), page, run, save, table (+4 more)

### Community 125 - "Ranking: what gets to whom"
Cohesion: 0.33
Nodes (6): Admin, Measuring it, Not built yet, Principle, Ranking: what gets to whom, Where it runs

### Community 126 - "loadSaved"
Cohesion: 0.26
Nodes (13): activeHeimweg(), endHeimweg(), find(), getFactory(), instances(), onHeimwegPushToken(), onHeimwegPushToStartToken(), staleDate() (+5 more)

### Community 127 - "Sharing & Voting"
Cohesion: 0.25
Nodes (8): Deep links (mitda.de), Guest voting, Measuring, Option A — vote link, Option B — image & text, Share sheet: two options, clear hierarchy, Sharing & Voting, Voting (v3, 2026-11-27)

### Community 128 - "utils/tips.ts"
Cohesion: 0.20
Nodes (20): native, TipAnchor(), TipAnchorProps, TipSpec, TipSpot(), bump(), claim(), count() (+12 more)

### Community 129 - "attestNode.ts"
Cohesion: 0.22
Nodes (14): b64url(), decodePlay(), googleToken(), verify, AAGUID_DEV, AAGUID_PROD, cbor(), checkPlayVerdict() (+6 more)

### Community 130 - "devDependencies"
Cohesion: 0.15
Nodes (13): { defineConfig }, expoConfig, devDependencies, eslint@^9.0.0, eslint-config-expo@~58.0.4, @types/node@^26.6.10, @types/react@~19.3.0, typescript@~6.0.3 (+5 more)

### Community 131 - "Picks"
Cohesion: 0.32
Nodes (7): labelOf(), markOf(), Picks(), Sticker(), StickerRoom(), Stickers(), Throw()

### Community 132 - "app/_layout.tsx"
Cohesion: 0.10
Nodes (25): expo-constants@~58.0.16, @expo-google-fonts/dm-sans@^0.4.2, @expo-google-fonts/unbounded@^0.4.1, expo-notifications@~58.1.9, expo-secure-store@~58.0.3, expo-constants, @expo-google-fonts/dm-sans, @expo-google-fonts/unbounded (+17 more)

### Community 133 - "LiveScreen"
Cohesion: 0.40
Nodes (6): DealScreen(), LiveScreen(), Screen(), ShopScreen(), Sign(), Tag()

### Community 134 - "Mail"
Cohesion: 0.40
Nodes (4): Mail, One shape, The logo, The mails

### Community 136 - "plans.ts"
Cohesion: 0.12
Nodes (41): authUserId(), PICK_KINDS, PICK_STEPS, PickKind, pickReport(), checkName(), checkToken(), daysAhead() (+33 more)

### Community 137 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, android, ios, lint, postinstall, start, web

### Community 138 - "schema.ts"
Cohesion: 0.08
Nodes (29): DataModel, Doc, Id, TableNames, Element, importOsm, missing, store (+21 more)

### Community 140 - "store"
Cohesion: 0.22
Nodes (12): Devices, @expo/app-integrity@^58.0.2, expo-application@~58.1.2, @expo/app-integrity, expo-application, DeviceSync(), landedOf(), rememberOpen() (+4 more)

### Community 141 - "useRun"
Cohesion: 0.11
Nodes (29): Shared layer: gaps found during migration, 5. Haptics, BannedRoute(), HoursThanksRoute(), ask(), HoldToConfirm(), useScreenReader(), Sheet() (+21 more)

### Community 143 - "AGENTS.md"
Cohesion: 0.29
Nodes (6): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules, Link

### Community 147 - "Button"
Cohesion: 0.10
Nodes (40): generateMetadata(), InviteRoute(), WelcomeRoute(), BrandMark(), marks, Button(), Poster(), BrandInput() (+32 more)

### Community 149 - "Motion & Haptics"
Cohesion: 0.17
Nodes (12): 1. Should it animate?, 2. Tokens, 3. Transitions, 4. Press & gesture feedback, 6. Reduced motion & accessibility, 7. Performance rules, Delight moments, Motion & Haptics (+4 more)

### Community 151 - "System Integration"
Cohesion: 0.17
Nodes (11): Build mode, MVP: baseline, MVP: home-screen widgets, MVP: Live Activities (iOS) / Live Updates (Android), Permissions etiquette, Post-MVP (documented, not built), Quick actions (built 2026-11-27), System Integration (+3 more)

### Community 153 - "Presse & Posts — articles and Instagram/TikTok posts"
Cohesion: 0.40
Nodes (5): Not built, Presse & Posts — articles and Instagram/TikTok posts, Risks, What people see, Who adds links

### Community 154 - "updates"
Cohesion: 0.18
Nodes (10): patterns, expo, interval, updates, directory, groups, open-pull-requests-limit, package-ecosystem (+2 more)

### Community 155 - "components/hours.tsx"
Cohesion: 0.06
Nodes (60): Clock, clock(), covers(), formatExceptions(), formatRanges(), Hours, HoursState, hoursState() (+52 more)

### Community 157 - "Social"
Cohesion: 0.14
Nodes (14): Changes to events, Code, Crew, Data, Friend signals, Listen, Look, Offene Runde (+6 more)

### Community 163 - "Visits: "Wie war's?""
Cohesion: 0.25
Nodes (8): Data, Hints, Nochmal?, Open, Privacy, The question, Visits: "Wie war's?", What an answer does

## Knowledge Gaps
- **10 isolated node(s):** `RFC-1918`, `RFC-5322`, `ActivityKit`, `SwiftUI`, `TipKit` (+5 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1099 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **14 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `convex` connect `api.d.ts` to `ListRow`, `attestNode.ts`, `convex/notify.ts`, `app/_layout.tsx`, `web-server.mjs`, `plans.ts`, `schema.ts`, `mine.tsx`, `store`, `convex/manage.ts`, `useRun`, `convex/visits.ts`, `package.json`, `Button`, `convex/alerts.ts`, `t`, `components/hours.tsx`, `convex/manage.ts`, `convex/lists.ts`, `Section`, `convex/stock.ts`, `homeReminders.ts`, `server.js`, `surprise/index.tsx`, `guest.ts`, `components/motion.tsx`, `lib/manage.ts`, `event-map.web.tsx`, `use-home.ts`, `wallClock`, `series.tsx`, `server.d.ts`, `theme.ts`, `Page`, `redemptions.ts`, `manage/page.tsx`, `shell.tsx`, `use-tonight.ts`, `share/index.tsx`, `site/index.tsx`, `reminder.ts`, `lib/transit.ts`, `use-heimweg.ts`, `ThemedText`, `deal.tsx`, `feed/index.tsx`, `use-nudge.ts`, `convex/series.ts`, `convex/hype.ts`, `i18n/index.ts`, `event/index.tsx`, `follows.ts`, `convex/links.ts`, `access.ts`, `get.tsx`, `mirror.ts`?**
  _High betweenness centrality (0.184) - this node is a cross-community bridge._
- **What connects `RFC-1918`, `RFC-5322`, `ActivityKit` to the rest of the system?**
  _10 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `ListRow` be split into smaller, more focused modules?**
  _Cohesion score 0.1106612685560054 - nodes in this community are weakly interconnected._
- **Why does `t` connect `t` to `ListRow`, `utils/tips.ts`, `Picks`, `app/_layout.tsx`, `LiveScreen`, `hero.tsx`, `FollowSheet`, `mine.tsx`, `useRun`, `Button`, `System Integration`, `event-card.tsx`, `components/hours.tsx`, `Section`, `ListRow`, `heimweg.ios.ts`, `surprise/index.tsx`, `guest.ts`, `map/index.tsx`, `components/motion.tsx`, `event-map.web.tsx`, `use-home.ts`, `board.tsx`, `series.tsx`, `theme.ts`, `Page`, `manage/page.tsx`, `start.ts`, `shell.tsx`, `use-tonight.ts`, `share/index.tsx`, `site/index.tsx`, `heimweg.android.ts`, `filters.ts`, `ThemedText`, `deal.tsx`, `feed/index.tsx`, `use-nudge.ts`, `ManageEvents`, `useStackScreenOptions`, `i18n/index.ts`, `event/index.tsx`, `get.tsx`, `formatEuro`?**
  _High betweenness centrality (0.095) - this node is a cross-community bridge._
- **Should `convex/notify.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05714285714285714 - nodes in this community are weakly interconnected._
- **Why does `Brand — mitda` connect `Brand — mitda` to `design/README.md`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Should `expo` be split into smaller, more focused modules?**
  _Cohesion score 0.05128205128205128 - nodes in this community are weakly interconnected._