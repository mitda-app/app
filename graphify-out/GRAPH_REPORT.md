# Graph Report - chems  (2026-11-28)

## Corpus Check
- 593 files · ~432,096 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 10 file(s) not represented in the graph (top: (none) 5, .podspec 2, .example 1)

## Summary
- 4046 nodes · 16397 edges · 153 communities (133 shown, 20 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 400 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `39c25bf4`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- shared.tsx
- pick-image.ts
- PRODUCT.md
- expo
- backend
- Product Brief — "Chems" (working title)
- hero.tsx
- api.js
- web-server.mjs
- tsconfig.json
- build5.py
- mine.tsx
- Welcome to your Expo app 👋
- convex/manage.ts
- use-share-plan.ts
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
- authUserId
- site/motion.tsx
- lib/surprise.ts
- mirror.ts
- plans/index.tsx
- homeReminders.ts
- heimweg.ios.ts
- wallClock
- server.js
- scroll-hint.tsx
- build7.py
- legal/index.tsx
- map/index.tsx
- Logo — mitda
- Transit — "Wie komm ich heim?"
- Architecture (proposal)
- TipAnchorView
- Weather-aware Suggestions
- HeimwegLiveModule.kt
- build6.py
- manage-dates.ts
- convex/less.ts
- with
- with
- event-map.web.tsx
- use-home.ts
- utils/near.ts
- board.tsx
- TipAnchorView
- Venue & Admin Dashboard ("Mein Place")
- { signOut, refreshSession, isAuthenticated }
- event.tsx
- app-store.web.ts
- Product Marketing Context — mitda
- server.d.ts
- theme.ts
- ManageSeries
- redemptions.ts
- manage/page.tsx
- start.ts
- heimweg-core.ts
- en.ts
- ics.ts
- build2.py
- build3.py
- Context
- Age & alcohol
- shell.tsx
- cut_saxony.py
- format.ts
- Testing on real devices (no developer accounts)
- home/index.tsx
- HeimwegNotifier.kt
- Hype: social proof without numbers
- manage/index.ts
- site-shot.mjs
- timetable
- heimweg.android.ts
- use-nudge.ts
- social/index.ts
- lib/transit.ts
- way-home.test.ts
- use-heimweg.ts
- Legal texts
- filters.ts
- ThemedText
- ManageEvent
- guest.ts
- i18n/hours.ts
- i18n/links.ts
- Foundations — Tokens & Brand Layer
- .mcp.json
- utils/funnel.ts
- ManageEvents
- run.sh
- convex/series.ts
- Design System — Index & Rules
- The public site: start page, about, venues
- pull.test.ts
- Launch checklist — mitda
- lib/program.test.ts
- Brand — mitda
- UI consistency: what is still open (2026-11-26)
- Button
- picks.tsx
- event/index.tsx
- heimweg-activity.tsx
- convex/links.ts
- use-tonight.ts
- expo
- Platforms — iOS, Android, Web
- lib/live.ts
- formatEuro
- i18n/less.ts
- use-age.ts
- "Überrasch mich" — Evening Builder (+ Kneipentour preset)
- i18n/site.ts
- utils/tips.ts
- attestNode.ts
- ChoiceChips
- i18n/tips.ts
- app/_layout.tsx
- i18n/calendar.ts
- share/index.tsx
- plans.ts
- scripts
- internalMutation
- lineup.tsx
- Venue dashboard screens ("Mein Place")
- deal.tsx
- de.ts
- tonight.ts
- Button
- phone.tsx
- useStackScreenOptions
- convex/card.tsx
- osmHours.ts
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
- `Feedback: one rule per outcome` --references--> `useRun()`  [INFERRED]
  docs/design/COMPONENTS.md → src/hooks/use-run.ts
- `Reports` --references--> `reportItem()`  [INFERRED]
  docs/tech/LEGAL.md → src/components/legal.tsx
- `Brand layer: where "playful" lives` --references--> `DealSticker()`  [INFERRED]
  docs/design/FOUNDATIONS.md → src/components/media.tsx
- `Friend signals` --references--> `useSignals()`  [INFERRED]
  docs/tech/SOCIAL.md → src/screens/crew/index.tsx
- `Where it lives (grouping)` --references--> `endsAt()`  [INFERRED]
  docs/tech/SOCIAL.md → src/live/heimweg-core.ts

## Import Cycles
- None detected.

## Communities (153 total, 20 thin omitted)

### Community 0 - "shared.tsx"
Cohesion: 0.18
Nodes (12): MoneyField(), AGES, CATEGORIES, Details, MAX_AGES, MoreDetails(), Outcome, Places (+4 more)

### Community 1 - "pick-image.ts"
Cohesion: 0.40
Nodes (4): IMAGE_TYPES, MAX_IMAGE_BYTES, pickImage(), storageId()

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
Cohesion: 0.13
Nodes (19): onPoster, siteHero, siteType, FeedItem, aspect, fit, Hero(), hm() (+11 more)

### Community 7 - "api.js"
Cohesion: 0.08
Nodes (46): api, AppAuthReturn(), MagicLinkRoute(), FollowRoute(), generateMetadata(), InviteRoute(), reviewBadge(), skeletonOut (+38 more)

### Community 8 - "web-server.mjs"
Cohesion: 0.10
Nodes (12): canvas(), inner(), require, require, client, { createRequestHandler }, dist, expo (+4 more)

### Community 9 - "tsconfig.json"
Cohesion: 0.20
Nodes (9): expo/tsconfig.base, compilerOptions, allowImportingTsExtensions, paths, strict, extends, include, @/assets/* (+1 more)

### Community 10 - "build5.py"
Cohesion: 0.12
Nodes (22): add(), ang(), cap(), finger(), hand(), left_n(), lerp(), mark() (+14 more)

### Community 11 - "mine.tsx"
Cohesion: 0.21
Nodes (15): FollowingScreen(), SavedScreen(), segment, SettingsScreen(), CrewVisibleSwitch(), setHapticsEnabled(), Appearance, hapticsOn() (+7 more)

### Community 12 - "Welcome to your Expo app 👋"
Cohesion: 0.29
Nodes (6): Get a fresh project, Get started, Join the community, Learn more, Other setup steps, Welcome to your Expo app 👋

### Community 13 - "convex/manage.ts"
Cohesion: 0.06
Nodes (85): allPlaces(), approveAllFrom, approveRequest, auditLog, decide(), EVENT_STATUSES, hide, nameOf() (+77 more)

### Community 14 - "use-share-plan.ts"
Cohesion: 0.11
Nodes (24): defaultAt(), Deep links (mitda.de), Guest voting, Measuring, Option A — vote link, Option B — image & text, Places in a plan (2026-11-27), Share sheet: two options, clear hierarchy (+16 more)

### Community 15 - "convex/visits.ts"
Cohesion: 0.11
Nodes (46): tryHit(), nightOf(), askable(), byEvidence(), COLLECT_HOURS, dedupe(), duringEvent(), eventEnd() (+38 more)

### Community 16 - "TipAnchorModule.kt"
Cohesion: 0.07
Nodes (3): RichTooltip(), TipAnchorModule, TipSpecRecord

### Community 17 - "CLAUDE.md"
Cohesion: 0.40
Nodes (4): Design, graphify, Ownership, Product

### Community 18 - "package.json"
Cohesion: 0.03
Nodes (90): { defineConfig }, expoConfig, dependencies, convex@^1.51.0, @convex-dev/auth@^2.1.0, @expo/app-integrity@^58.0.2, expo-application@~58.1.2, expo-calendar@~58.0.8 (+82 more)

### Community 19 - "ref_node_assert"
Cohesion: 0.09
Nodes (13): appReturnUrl(), known, T, D, NotifyKind, KINDS, fold(), matches() (+5 more)

### Community 21 - "Auth & Accounts"
Cohesion: 0.17
Nodes (12): Account deletion, Auth & Accounts, Backend requirement, Bans, Buttons per platform, Deployment env vars (`npx convex env set …`), Email limits, Flows (+4 more)

### Community 22 - "convex/alerts.ts"
Cohesion: 0.11
Nodes (33): activations(), check, cleanup, perPlace(), placeName(), self, Activation, Alert (+25 more)

### Community 24 - "api.d.ts"
Cohesion: 0.04
Nodes (99): challenge, consume, enabled(), record, b64url(), decodePlay(), googleToken(), allowedRedirectOrigins (+91 more)

### Community 25 - "t"
Cohesion: 0.04
Nodes (103): ROUND_MAX_GROUP, ROUND_MAX_SPOTS, expo-linking, expo-router, BannedRoute(), ErrorBoundary(), generateMetadata(), generateMetadata() (+95 more)

### Community 26 - "build4.py"
Cohesion: 0.11
Nodes (30): bounds(), curve(), D(), ellipse(), from_d(), grow(), line(), roundoff() (+22 more)

### Community 27 - "event-card.tsx"
Cohesion: 0.16
Nodes (40): Building blocks, Badge(), hoursLabel(), LinkCard(), openLink(), KindPill(), Media(), Distance() (+32 more)

### Community 28 - "convex/manage.ts"
Cohesion: 0.12
Nodes (48): announce(), claim(), decided(), formState(), List, signals(), some(), IMAGE_TYPES (+40 more)

### Community 29 - "authUserId"
Cohesion: 0.04
Nodes (108): crewOf(), list, notifyPlan, remove, signals, votesOf(), followableOrganizer(), followRow() (+100 more)

### Community 30 - "site/motion.tsx"
Cohesion: 0.13
Nodes (15): categoryIcons, brandBodyBold, site, sitePhase, sitePoster, stickerTilt, phaseArgs, setPhase() (+7 more)

### Community 31 - "lib/surprise.ts"
Cohesion: 0.10
Nodes (24): build(), buildEvenings(), Candidate, Evening, Options, Placed, placeStopType(), random() (+16 more)

### Community 32 - "mirror.ts"
Cohesion: 0.06
Nodes (41): b64url(), bearer(), liveActivity, post(), internalAction, imageType(), MAX_IMAGE_BYTES, fromCommons() (+33 more)

### Community 33 - "plans/index.tsx"
Cohesion: 0.11
Nodes (32): isTonight(), ClaimGuestVotes(), people(), when(), usePlanActions(), eventHref(), Fixed, mapsQuery() (+24 more)

### Community 34 - "homeReminders.ts"
Cohesion: 0.09
Nodes (45): attachLiveActivity, check, create, drop, expire, forgetActivity, get, latLng (+37 more)

### Community 35 - "heimweg.ios.ts"
Cohesion: 0.21
Nodes (17): labels(), activeHeimweg(), endHeimweg(), find(), getFactory(), instances(), onHeimwegPushToken(), onHeimwegPushToStartToken() (+9 more)

### Community 36 - "wallClock"
Cohesion: 0.04
Nodes (67): recompute, tonight(), ensureHouse(), again(), AHEAD, Candidate, Liked, LikedPlace (+59 more)

### Community 37 - "server.js"
Cohesion: 0.06
Nodes (79): offer, adminGet, adminList, candidates, cityBySlug(), current, itemValidator, nextSlot (+71 more)

### Community 38 - "scroll-hint.tsx"
Cohesion: 0.31
Nodes (10): DayStrip(), DayStrip(), Edge, EdgeMask(), Masked, MaskEdge(), ScrollHint(), useScrollHints() (+2 more)

### Community 39 - "build7.py"
Cohesion: 0.11
Nodes (15): save(), svg(), word(), wordmark(), ymax(), board(), fills(), glyph() (+7 more)

### Community 40 - "legal/index.tsx"
Cohesion: 0.19
Nodes (11): Block, IMPRINT, ImprintScreen(), LegalPage(), OPERATOR, PARTNERS, PartnersScreen(), PRIVACY (+3 more)

### Community 41 - "map/index.tsx"
Cohesion: 0.12
Nodes (28): MapRoute(), LocateButton(), NearHint(), PlacesHeader(), Rail(), Floating(), useAge(), enable() (+20 more)

### Community 42 - "Logo — mitda"
Cohesion: 0.18
Nodes (10): Anatomy, Decided, Editing the logo, Files, Logo — mitda, Parked (backup), Rejected, Rules for the hand (owner feedback) (+2 more)

### Community 43 - "Transit — "Wie komm ich heim?""
Cohesion: 0.15
Nodes (13): Algorithm: "last connection home", Caching and ids, Data, Engine: self-hosted MOTIS, First release, Keeping answers correct (freshness), Later, Measured 2026-11-26 (MOTIS v2.11.4, Docker, Saxony cut + Saxony OSM) (+5 more)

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

### Community 49 - "manage-dates.ts"
Cohesion: 0.20
Nodes (15): DAY, endOfDay(), fromHHMM(), fromYmd(), HOUR, isoWeekday(), nextSlotStart(), nextWeekSameTime() (+7 more)

### Community 50 - "convex/less.ts"
Cohesion: 0.15
Nodes (15): add, drop(), MAX, mine, NONE, put(), remove, what (+7 more)

### Community 51 - "with"
Cohesion: 0.06
Nodes (32): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+24 more)

### Community 52 - "with"
Cohesion: 0.08
Nodes (23): env, runs-on, steps, timeout-minutes, EXPO_PUBLIC_CONVEX_HTTP_URL, EXPO_PUBLIC_CONVEX_SITE_URL, EXPO_PUBLIC_CONVEX_URL, EXPO_PUBLIC_WEB_URL (+15 more)

### Community 53 - "event-map.web.tsx"
Cohesion: 0.15
Nodes (28): expo-maps@~58.0.11, expo-maps, maplibre-gl, EventMap(), AREA_ALPHA, camera, EventMap(), EventMapProps (+20 more)

### Community 54 - "use-home.ts"
Cohesion: 0.18
Nodes (13): HomeAnswer, LatLng, answers, device, fresh(), listeners, pending, useHomeStop() (+5 more)

### Community 55 - "utils/near.ts"
Cohesion: 0.35
Nodes (9): Big sites, byNearest(), entranceFor(), metersBetween(), metersTo(), onSite(), rad(), markt (+1 more)

### Community 56 - "board.tsx"
Cohesion: 0.21
Nodes (15): siteBoard, Board(), flaps(), head, line, quiet, Row(), boardList() (+7 more)

### Community 58 - "Venue & Admin Dashboard ("Mein Place")"
Cohesion: 0.11
Nodes (18): Admin screens, Assumptions to validate, Awareness signals, Data, Flows, House organizer, Known limits (v2), New code (+10 more)

### Community 60 - "event.tsx"
Cohesion: 0.21
Nodes (25): FormScreen(), useLeaveGuard(), EventPreview(), bySize(), DealForm(), EventData, EventForm(), Templates() (+17 more)

### Community 62 - "Product Marketing Context — mitda"
Cohesion: 0.12
Nodes (17): Age & alcohol in marketing, Brand Voice, Changelog, Competitive Landscape, Customer Language, Differentiation, Goals, Learnings (+9 more)

### Community 63 - "server.d.ts"
Cohesion: 0.25
Nodes (6): ActionCtx, DatabaseReader, DatabaseWriter, Env, MutationCtx, QueryCtx

### Community 64 - "theme.ts"
Cohesion: 0.05
Nodes (121): expo-glass-effect, expo-image, expo-symbols, react, react-native, react-native-reanimated, react-native-safe-area-context, cardSurface (+113 more)

### Community 65 - "ManageSeries"
Cohesion: 0.22
Nodes (12): ManageSeriesRoute(), ManageSeriesListRoute(), ManageSeriesNewRoute(), dayName(), hours, ManageSeries(), ManageSeriesList(), nthKey() (+4 more)

### Community 66 - "redemptions.ts"
Cohesion: 0.08
Nodes (60): deviceStatus(), activated(), addDays(), checkId(), CLAIM_MS, dealCap(), DealRules, Fix (+52 more)

### Community 67 - "manage/page.tsx"
Cohesion: 0.10
Nodes (49): Motion vocabulary, Motion vocabulary, ManageHomeRoute(), ManageRedemptionsRoute(), Card(), ListRow(), Appear(), Pop() (+41 more)

### Community 68 - "start.ts"
Cohesion: 0.24
Nodes (8): middleware(), unstable_settings, FeedRoute(), markSeen(), SEEN_COOKIE, seenBefore(), START_PATH, startRedirect()

### Community 69 - "heimweg-core.ts"
Cohesion: 0.15
Nodes (18): Visibility rules, Shortcuts and open points, AndroidSpec, END_AFTER_MS, endsAt(), HeimwegAttributes, isOver(), LABEL_KEYS (+10 more)

### Community 70 - "en.ts"
Cohesion: 0.16
Nodes (11): en, en, de, en, de, en, de, en (+3 more)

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
Cohesion: 0.50
Nodes (4): Age & alcohol, Data, Open, Rules

### Community 76 - "shell.tsx"
Cohesion: 0.14
Nodes (48): Screens, Pages, Result, WaitlistRoute(), BlobCrew(), siteShell, About(), Block() (+40 more)

### Community 77 - "cut_saxony.py"
Cohesion: 0.26
Nodes (8): cut(), stop_times(), fields(), inside(), rows(), write(), CutSaxony, table()

### Community 78 - "format.ts"
Cohesion: 0.17
Nodes (12): dateFmt, dateNumFmt, dayFmt, euro(), euroFmt, euroWholeFmt, formatPrice(), longFmt (+4 more)

### Community 79 - "Testing on real devices (no developer accounts)"
Cohesion: 0.33
Nodes (5): Android: local build on Windows, Checking the standalone (Release) app without a phone, Daily loop (both platforms), iOS: GitHub Actions + Feather, Testing on real devices (no developer accounts)

### Community 80 - "home/index.tsx"
Cohesion: 0.11
Nodes (19): @expo/ui, AddToCalendar(), Entry, useAddToCalendar(), ChipProps, SegmentedProps, useVisitHint(), label() (+11 more)

### Community 82 - "Hype: social proof without numbers"
Cohesion: 0.17
Nodes (12): Admin, Deals, Deliberately not built, Heute was los, How "hyped" is decided, Hype: social proof without numbers, Live signals, Not built (+4 more)

### Community 83 - "manage/index.ts"
Cohesion: 0.08
Nodes (16): de, en, de, en, de, en, de, en (+8 more)

### Community 84 - "site-shot.mjs"
Cohesion: 0.18
Nodes (5): lock, [path = 'hallo', out = 'shot.png', ...rest], proc, profile, [w, h, y, wait]

### Community 85 - "timetable"
Cohesion: 0.12
Nodes (16): sn, geocoding, osm, osr_footpath, reverse_geocoding, url, path, rt (+8 more)

### Community 86 - "heimweg.android.ts"
Cohesion: 0.19
Nodes (13): activeHeimweg(), endHeimweg(), post(), startHeimweg(), updateHeimweg(), androidSpec(), Saved, STORE_KEY (+5 more)

### Community 87 - "use-nudge.ts"
Cohesion: 0.30
Nodes (10): NudgeRoute(), useNudge(), Nudge(), nudgeState(), saveNudgeState(), canNudge(), dismissed(), NUDGE_TRIGGERS (+2 more)

### Community 88 - "social/index.ts"
Cohesion: 0.17
Nodes (8): de, en, de, en, de, en, de, en

### Community 89 - "lib/transit.ts"
Cohesion: 0.12
Nodes (27): round3(), start, BOX, connection(), GeoHit, inArea(), Itinerary, Leg (+19 more)

### Community 90 - "way-home.test.ts"
Cohesion: 0.25
Nodes (8): Connection, leave(), HomeCheck, homeCheck(), LEAVE_BUFFER_MS, MIN_EVENING_MS, last, NOW

### Community 91 - "use-heimweg.ts"
Cohesion: 0.22
Nodes (13): canRemind(), connectionOf(), load(), Ref, saveRef(), useHeimweg(), activeHeimweg(), endHeimweg() (+5 more)

### Community 92 - "Legal texts"
Cohesion: 0.40
Nodes (5): Decisions (owner, 2026-11-26), Legal texts, Open before launch, Reports, What the texts cover, and why

### Community 93 - "filters.ts"
Cohesion: 0.08
Nodes (39): FeedRange, chips, FilterSheet(), Group(), dateLine, dayOptions(), emit(), FACT_FLAGS (+31 more)

### Community 94 - "ThemedText"
Cohesion: 0.07
Nodes (79): After the answer: the offer, App banner: the rest of the web app, generateMetadata(), GetRoute(), SaveRoute(), AppBanner(), AvatarStack(), Icon() (+71 more)

### Community 95 - "ManageEvent"
Cohesion: 0.31
Nodes (6): ManageEventRoute(), ManageEventNewRoute(), ManagePlaceRoute(), ManageEvent(), PageState(), ManagePlace()

### Community 96 - "guest.ts"
Cohesion: 0.22
Nodes (11): Birth, birthYears(), parseBirth(), serializeBirth(), appStore, ageCardDismissed(), dismissAgeCard(), memory (+3 more)

### Community 99 - "Foundations — Tokens & Brand Layer"
Cohesion: 0.12
Nodes (16): Brand colors (hook-only: `useBrand()`), Brand display font, Brand layer: where "playful" lives, Color, Elevation, Foundations — Tokens & Brand Layer, Icons, Imagery (+8 more)

### Community 101 - "utils/funnel.ts"
Cohesion: 0.13
Nodes (19): PICK_KINDS, PICK_STEPS, PickKind, pickReport(), pickStep(), FUNNEL_STEPS, Android: the plan rides through Play, Conversion: from the vote link to the app (+11 more)

### Community 102 - "ManageEvents"
Cohesion: 0.27
Nodes (9): ManageEventsRoute(), ManageEvents(), matches(), ProgramSkeleton(), addDays(), cityDate(), TierProblem, tierProblems() (+1 more)

### Community 103 - "run.sh"
Cohesion: 0.83
Nodes (3): serve(), run.sh script, update()

### Community 104 - "convex/series.ts"
Cohesion: 0.10
Nodes (47): audience(), eventChanged(), flush, isPublic(), stateOf(), needsReview(), Change, changeOf() (+39 more)

### Community 105 - "Design System — Index & Rules"
Cohesion: 0.22
Nodes (9): Design System — Index & Rules, Named anti-patterns (reject in review), Owner decisions (2026-11-25), Owner decisions (2026-11-26), Owner decisions (2026-11-27), Personality, Review checklist (before calling a screen done), The golden rules (+1 more)

### Community 106 - "The public site: start page, about, venues"
Cohesion: 0.17
Nodes (12): Before launch, Counting, Layout and tokens, Motion, Poster by the clock, Proof without numbers we don't have, Rules for the copy, The public site: start page, about, venues (+4 more)

### Community 108 - "pull.test.ts"
Cohesion: 0.70
Nodes (3): EAGER_PULLS, EAGER_WINDOW_MS, pull()

### Community 109 - "Launch checklist — mitda"
Cohesion: 0.17
Nodes (12): 0. Order, 1. What to buy, 2. Free accounts and registrations, 3. Legal, 4. Production server, 5. App and repo changes for production, 6. Store listings, 7. Content (+4 more)

### Community 110 - "lib/program.test.ts"
Cohesion: 0.29
Nodes (6): groupProgram(), isLive(), ProgramDay, Slot, slotEnd(), slots

### Community 111 - "Brand — mitda"
Cohesion: 0.22
Nodes (9): Brand — mitda, Category colours (owner, 2026-11-27), Colour, Name & line, Open, Personality, Reference look: web voting page, The brand in the app (2026-11-26) (+1 more)

### Community 112 - "UI consistency: what is still open (2026-11-26)"
Cohesion: 0.33
Nodes (6): Layering, Look or behaviour that changed as a side effect (decide: keep or restore), Needs a look on a real device (iOS 26, an older iOS, Android, web; light and dark), Spec still ahead of the code, Tokens still missing, UI consistency: what is still open (2026-11-26)

### Community 113 - "Button"
Cohesion: 0.05
Nodes (143): Shared layer: gaps found during migration, Component map, AdminContentRoute(), AdminDropRoute(), AdminLinksRoute(), AdminLogRoute(), AdminOrganizerRoute(), AdminPlaceRoute() (+135 more)

### Community 114 - "picks.tsx"
Cohesion: 0.11
Nodes (25): sitePicks, Css(), bobs, cluster, ADULT, Categorised, Pick, PICKS (+17 more)

### Community 116 - "event/index.tsx"
Cohesion: 0.11
Nodes (49): Stock photos, EventRoute(), PlaceRoute(), AwarenessList(), ActionBar(), DecisionLine(), DetailEyebrow(), DetailFooter() (+41 more)

### Community 117 - "heimweg-activity.tsx"
Cohesion: 0.22
Nodes (8): expo-widgets@~58.0.30, expo-widgets, Baked, BAKED_PLACEHOLDER, HeimwegLayout(), HeimwegProps, HeimwegState, Labels

### Community 118 - "convex/links.ts"
Cohesion: 0.08
Nodes (48): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules, fetchableUrl(), cleanLink(), decodeEntities() (+40 more)

### Community 119 - "use-tonight.ts"
Cohesion: 0.39
Nodes (7): DealBox(), Busy, dealState(), Window, setOffer(), startsInMin(), validNow()

### Community 120 - "expo"
Cohesion: 0.22
Nodes (7): config, { getDefaultConfig }, waiting, HeimwegLive, HeimwegLiveNative, expo@~58.0.26, expo

### Community 121 - "Platforms — iOS, Android, Web"
Cohesion: 0.33
Nodes (6): Liquid Glass rules, Material 3 Expressive rules (Android), Navigation structure, Platform targets, Platforms — iOS, Android, Web, Web rules

### Community 122 - "lib/live.ts"
Cohesion: 0.31
Nodes (9): ALMOST_GONE_MAX, ALMOST_GONE_SHARE, almostGone(), CLOSING_SOON_MIN, commitments(), dealLeft(), eventPhase(), STARTING_SOON (+1 more)

### Community 123 - "formatEuro"
Cohesion: 0.70
Nodes (3): Strings and errors, formatEuro(), parseEuro()

### Community 125 - "use-age.ts"
Cohesion: 0.09
Nodes (26): ageAt(), dealFor(), fitsAge(), LESS, PICK_MIN, pickRail(), rank(), Rankable (+18 more)

### Community 126 - ""Überrasch mich" — Evening Builder (+ Kneipentour preset)"
Cohesion: 0.29
Nodes (7): Failure behaviour, Implementation (v1, 2026-11-26), Inputs, Kneipentour (not a prominent feature), Output → existing flows, Reuse, "Überrasch mich" — Evening Builder (+ Kneipentour preset)

### Community 128 - "utils/tips.ts"
Cohesion: 0.18
Nodes (22): native, TipAnchor(), TipAnchorProps, TipSpec, TipSpot(), PlanBar(), WelcomeCard(), bump() (+14 more)

### Community 129 - "attestNode.ts"
Cohesion: 0.27
Nodes (11): verify, AAGUID_DEV, AAGUID_PROD, cbor(), checkPlayVerdict(), NONCE_EXT, PlayVerdict, sha256() (+3 more)

### Community 130 - "ChoiceChips"
Cohesion: 0.36
Nodes (7): AWARENESS, AwarenessKey, ChoiceChips(), AwarenessSection(), label(), OPTIONS, PlaceChips()

### Community 132 - "app/_layout.tsx"
Cohesion: 0.10
Nodes (28): Build mode, MVP: baseline, MVP: home-screen widgets, MVP: Live Activities (iOS) / Live Updates (Android), Permissions etiquette, Post-MVP (documented, not built), Quick actions (built 2026-11-27), System Integration (+20 more)

### Community 135 - "share/index.tsx"
Cohesion: 0.18
Nodes (18): atOn(), daysAhead(), expo-notifications, ShareRoute(), CrewNotifyButton(), NotifyMeButton(), Plan, planText() (+10 more)

### Community 136 - "plans.ts"
Cohesion: 0.15
Nodes (31): checkName(), checkToken(), isOver(), leading(), MAX_VOTE_ROWS, MAX_VOTERS, minutesUntil(), nextUp() (+23 more)

### Community 137 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, android, ios, lint, postinstall, start, web

### Community 138 - "internalMutation"
Cohesion: 0.08
Nodes (26): count, dayOf(), last30Days(), picks, report, DataModel, Doc, Id (+18 more)

### Community 141 - "lineup.tsx"
Cohesion: 0.22
Nodes (12): Caption(), DateTimeField(), localIso(), showLocal(), SwitchRow(), two(), Act, actsOf() (+4 more)

### Community 143 - "Venue dashboard screens ("Mein Place")"
Cohesion: 0.40
Nodes (4): Form kit (`@/components/form`), Routes (`src/app/manage/**` = thin files, screens live here), Screen pattern, Venue dashboard screens ("Mein Place")

### Community 144 - "deal.tsx"
Cohesion: 0.15
Nodes (14): ManageDealRoute(), ManageDealNewRoute(), BEER_WINE, guessAgeMin(), SPIRITS, Alcohol, DealData, ManageDeal() (+6 more)

### Community 145 - "de.ts"
Cohesion: 0.18
Nodes (9): de, de, en, de, en, de, en, de (+1 more)

### Community 147 - "Button"
Cohesion: 0.06
Nodes (62): Full-screen brand moments (2026-11-26), expo-web-browser, react-native-worklets, AgeRoute(), WelcomeRoute(), BrandMark(), marks, sprung() (+54 more)

### Community 148 - "phone.tsx"
Cohesion: 0.25
Nodes (10): CategoryFamily, siteMotion, sitePhone, at(), beats, d(), hidden, StepText() (+2 more)

### Community 149 - "useStackScreenOptions"
Cohesion: 0.08
Nodes (24): Components — one of each, Feedback: one rule per outcome, Native adoptions (iOS), Sheet, 1. Should it animate?, 2. Tokens, 3. Transitions, 4. Press & gesture feedback (+16 more)

### Community 150 - "convex/card.tsx"
Cohesion: 0.19
Nodes (11): euro(), ready, render, require, time, DM_SANS_600, UNBOUNDED_800, @resvg/resvg-wasm@^2.6.2 (+3 more)

### Community 151 - "osmHours.ts"
Cohesion: 0.31
Nodes (8): importOsm, DAYS, metres(), nameMatches(), norm(), parseOpeningHours(), range(), RULE

### Community 154 - "updates"
Cohesion: 0.18
Nodes (10): patterns, expo, interval, updates, directory, groups, open-pull-requests-limit, package-ecosystem (+2 more)

### Community 155 - "components/hours.tsx"
Cohesion: 0.07
Nodes (56): Clock, clock(), covers(), formatExceptions(), formatRanges(), Hours, HoursState, hoursState() (+48 more)

### Community 157 - "Social"
Cohesion: 0.14
Nodes (14): Changes to events, Code, Crew, Data, Friend signals, Listen, Look, Offene Runde (+6 more)

### Community 163 - "Visits: "Wie war's?""
Cohesion: 0.25
Nodes (8): Data, Hints, Nochmal?, Open, Privacy, The question, Visits: "Wie war's?", What an answer does

## Knowledge Gaps
- **10 isolated node(s):** `RFC-5322`, `pendingConfirm`, `RFC-1918`, `ActivityKit`, `SwiftUI` (+5 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1091 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **20 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `convex` connect `server.js` to `shared.tsx`, `app/_layout.tsx`, `api.js`, `plans.ts`, `share/index.tsx`, `internalMutation`, `mine.tsx`, `convex/manage.ts`, `use-share-plan.ts`, `convex/visits.ts`, `deal.tsx`, `package.json`, `Button`, `convex/card.tsx`, `convex/alerts.ts`, `api.d.ts`, `t`, `components/hours.tsx`, `convex/manage.ts`, `authUserId`, `event-card.tsx`, `mirror.ts`, `plans/index.tsx`, `homeReminders.ts`, `wallClock`, `map/index.tsx`, `convex/less.ts`, `event-map.web.tsx`, `use-home.ts`, `event.tsx`, `server.d.ts`, `theme.ts`, `ManageSeries`, `redemptions.ts`, `manage/page.tsx`, `shell.tsx`, `home/index.tsx`, `use-nudge.ts`, `use-heimweg.ts`, `filters.ts`, `ThemedText`, `convex/series.ts`, `Button`, `event/index.tsx`, `convex/links.ts`, `use-tonight.ts`, `use-age.ts`?**
  _High betweenness centrality (0.192) - this node is a cross-community bridge._
- **What connects `RFC-5322`, `pendingConfirm`, `RFC-1918` to the rest of the system?**
  _10 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `expo` be split into smaller, more focused modules?**
  _Cohesion score 0.05128205128205128 - nodes in this community are weakly interconnected._
- **Why does `t` connect `t` to `shared.tsx`, `utils/tips.ts`, `ChoiceChips`, `app/_layout.tsx`, `hero.tsx`, `api.js`, `share/index.tsx`, `mine.tsx`, `lineup.tsx`, `use-share-plan.ts`, `deal.tsx`, `Button`, `useStackScreenOptions`, `event-card.tsx`, `components/hours.tsx`, `site/motion.tsx`, `plans/index.tsx`, `heimweg.ios.ts`, `server.js`, `legal/index.tsx`, `map/index.tsx`, `event-map.web.tsx`, `use-home.ts`, `board.tsx`, `event.tsx`, `theme.ts`, `ManageSeries`, `manage/page.tsx`, `shell.tsx`, `format.ts`, `home/index.tsx`, `heimweg.android.ts`, `use-nudge.ts`, `use-heimweg.ts`, `filters.ts`, `ThemedText`, `ManageEvent`, `ManageEvents`, `Button`, `picks.tsx`, `event/index.tsx`, `use-tonight.ts`?**
  _High betweenness centrality (0.097) - this node is a cross-community bridge._
- **Should `backend` be split into smaller, more focused modules?**
  _Cohesion score 0.08333333333333333 - nodes in this community are weakly interconnected._
- **Why does `Brand — mitda` connect `Brand — mitda` to `Button`, `design/README.md`?**
  _High betweenness centrality (0.033) - this node is a cross-community bridge._
- **Should `Product Brief — "Chems" (working title)` be split into smaller, more focused modules?**
  _Cohesion score 0.08695652173913043 - nodes in this community are weakly interconnected._