# Graph Report - chems  (2026-11-28)

## Corpus Check
- 586 files · ~428,828 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 3, .podspec 2, .example 1)

## Summary
- 3990 nodes · 16225 edges · 151 communities (132 shown, 19 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 400 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `4e363a69`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- i18n/index.ts
- convex
- PRODUCT.md
- expo
- backend
- Product Brief — "Chems" (working title)
- hero.tsx
- Message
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
- wallClock
- Auth & Accounts
- convex/alerts.ts
- SKILL.md
- feed.ts
- components/motion.tsx
- build4.py
- lib/manage.ts
- site/index.tsx
- convex/lists.ts
- space
- convex/series.ts
- mirror.ts
- event-card.tsx
- reminder.ts
- heimweg.ios.ts
- rank.ts
- toast.tsx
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
- convex/notify.ts
- with
- sign.ts
- map-pins.ts
- track
- use-near.ts
- lib/again.ts
- TipAnchorView
- Venue & Admin Dashboard ("Mein Laden")
- { signOut, refreshSession, isAuthenticated }
- t
- app-store.web.ts
- Product Marketing Context — mitda
- convex/admin.ts
- react-native
- legal/index.tsx
- redemptions.ts
- ThemedText
- board.tsx
- components/hours.tsx
- de.ts
- ics.ts
- build2.py
- build3.py
- Context
- lib/hype.ts
- theme.ts
- cut_saxony.py
- System Integration
- Testing on real devices (no developer accounts)
- ref_node_assert
- HeimwegNotifier.kt
- Hype: social proof without numbers
- manage/index.ts
- lib/hours.ts
- timetable
- ManageEvents
- useAge
- social/index.ts
- home/index.tsx
- way-home.test.ts
- use-heimweg.ts
- Legal texts
- filters.ts
- share.ts
- Button
- site/index.tsx
- Motion & Haptics
- convex/links.ts
- formatEuro
- .mcp.json
- app-links.ts
- content/program.ts
- run.sh
- redemptions.ts
- follows.ts
- The public site: start page, about, venues
- AGENTS.md
- Launch checklist — mitda
- lib/program.test.ts
- Story
- UI consistency: what is still open (2026-11-26)
- Section
- picks.tsx
- event/index.tsx
- deal-box.tsx
- use-nudge.ts
- crew/index.tsx
- Visits: "Wie war's?"
- i18n/less.ts
- Age & alcohol
- start.ts
- i18n/site.ts
- adminContent.ts
- lib/surprise.ts
- i18n/tips.ts
- utils/tips.ts
- attestNode.ts
- t
- ThemedText
- app/_layout.tsx
- Platforms — iOS, Android, Web
- i18n/calendar.ts
- i18n/hours.ts
- plans.ts
- scripts
- useRun
- i18n/links.ts
- convex
- en.ts
- tonight.ts
- api
- useStackScreenOptions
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
- `6. Reduced motion & accessibility` --references--> `useStackScreenOptions()`  [INFERRED]
  docs/design/MOTION.md → src/constants/theme.ts
- `Sheet` --references--> `confirm()`  [INFERRED]
  docs/design/COMPONENTS.md → src/utils/confirm.ts
- `Reports` --references--> `reportItem()`  [INFERRED]
  docs/tech/LEGAL.md → src/components/legal.tsx
- `What people see` --references--> `LinkRail()`  [INFERRED]
  docs/tech/LINKS.md → src/components/link-card.tsx
- `Brand layer: where "playful" lives` --references--> `DealSticker()`  [INFERRED]
  docs/design/FOUNDATIONS.md → src/components/media.tsx

## Import Cycles
- None detected.

## Communities (151 total, 19 thin omitted)

### Community 0 - "i18n/index.ts"
Cohesion: 0.06
Nodes (60): expo-image, expo-router, react, AppAuthReturn(), ErrorBoundary(), ErrorBoundary(), RedeemRoute(), ErrorBoundary() (+52 more)

### Community 1 - "convex"
Cohesion: 0.06
Nodes (74): challenge, consume, enabled(), record, register, deliver, dropCode, redeemCode (+66 more)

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
Cohesion: 0.17
Nodes (12): Hero(), hm(), Lines(), ProofCard(), ADULT, Ask, ASKS, Event (+4 more)

### Community 7 - "Message"
Cohesion: 0.09
Nodes (40): Shared layer: gaps found during migration, Component map, MagicLinkRoute(), generateMetadata(), ListRoute(), AdminLogRoute(), ManageActivityRoute(), SaveRoute() (+32 more)

### Community 8 - "site-shot.mjs"
Cohesion: 0.07
Nodes (14): canvas(), inner(), require, require, MAP, out, seen, lock (+6 more)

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
Cohesion: 0.14
Nodes (43): announce(), TRUST_AFTER, formState(), publishState(), Access, clearNote(), createDeal, createEvent (+35 more)

### Community 14 - "plan-tray.ts"
Cohesion: 0.24
Nodes (9): byKind(), clearPlan(), listeners, places, PLAN_MAX, planKinds(), toggle(), togglePlan() (+1 more)

### Community 15 - "convex/visits.ts"
Cohesion: 0.11
Nodes (45): nightOf(), askable(), byEvidence(), COLLECT_HOURS, dedupe(), duringEvent(), eventEnd(), forWinner() (+37 more)

### Community 16 - "TipAnchorModule.kt"
Cohesion: 0.07
Nodes (3): RichTooltip(), TipAnchorModule, TipSpecRecord

### Community 17 - "CLAUDE.md"
Cohesion: 0.40
Nodes (4): Design, graphify, Ownership, Product

### Community 18 - "dependencies"
Cohesion: 0.03
Nodes (80): dependencies, convex@^1.51.0, @convex-dev/auth@^2.1.0, @expo/app-integrity@^58.0.2, expo-calendar@~58.0.8, expo-clipboard@~58.0.4, expo-constants@~58.0.16, expo-dev-client@~58.0.21 (+72 more)

### Community 19 - "wallClock"
Cohesion: 0.12
Nodes (22): checkDrop(), DROP_TTL_MS, DropInput, DropItem, MAX_ITEMS, nextSlot(), code(), ok (+14 more)

### Community 21 - "Auth & Accounts"
Cohesion: 0.18
Nodes (11): Account deletion, Auth & Accounts, Backend requirement, Bans, Buttons per platform, Deployment env vars (`npx convex env set …`), Flows, Nudge (+3 more)

### Community 22 - "convex/alerts.ts"
Cohesion: 0.11
Nodes (33): activations(), check, cleanup, perPlace(), placeName(), self, Activation, Alert (+25 more)

### Community 24 - "feed.ts"
Cohesion: 0.07
Nodes (73): adminGet, adminList, candidates, cityBySlug(), current, itemValidator, nextSlot, publish() (+65 more)

### Community 25 - "components/motion.tsx"
Cohesion: 0.10
Nodes (28): fadeIn, fadeOut, soft, Spring, SpringBuilder, sprung(), roll(), ROLL (+20 more)

### Community 26 - "build4.py"
Cohesion: 0.11
Nodes (30): bounds(), curve(), D(), ellipse(), from_d(), grow(), line(), roundoff() (+22 more)

### Community 27 - "lib/manage.ts"
Cohesion: 0.17
Nodes (22): updatePlace, createPlace, cleanImageUrl(), cents(), checkCoords(), checkDeal(), checkEvent(), checkPriceLevel() (+14 more)

### Community 28 - "site/index.tsx"
Cohesion: 0.16
Nodes (35): Screens, Pages, generateMetadata(), generateMetadata(), BlobCrew(), site, About(), Block() (+27 more)

### Community 29 - "convex/lists.ts"
Cohesion: 0.08
Nodes (53): crewOf(), list, notifyPlan, remove, signals, votesOf(), pushTo(), MAX_VOTE_ROWS (+45 more)

### Community 30 - "space"
Cohesion: 0.08
Nodes (47): expo-symbols, react-native-reanimated, react-native-safe-area-context, AvatarStack(), cardSurface, HoldAsk, useScreenReader(), slide (+39 more)

### Community 31 - "convex/series.ts"
Cohesion: 0.14
Nodes (36): eventChanged(), needsReview(), addDays(), fromDay(), isDate(), isTime(), localDate(), nthWeekday() (+28 more)

### Community 32 - "mirror.ts"
Cohesion: 0.09
Nodes (29): count, dayOf(), last30Days(), picks, report, internalQuery, PICK_KINDS, PICK_STEPS (+21 more)

### Community 33 - "event-card.tsx"
Cohesion: 0.16
Nodes (42): Building blocks, Badge(), hoursLabel(), LinkCard(), openLink(), KindPill(), Distance(), SwipeAction() (+34 more)

### Community 34 - "reminder.ts"
Cohesion: 0.09
Nodes (44): attachLiveActivity, check, create, drop, expire, forgetActivity, get, latLng (+36 more)

### Community 35 - "heimweg.ios.ts"
Cohesion: 0.05
Nodes (68): Data Model (proposal), Deal, Opening hours, Programme, Visibility rules, Shortcuts and open points, Where it lives (grouping), config (+60 more)

### Community 36 - "rank.ts"
Cohesion: 0.11
Nodes (21): AHEAD, LikedPlace, MAX, Option, Proof, LESS, PICK_MIN, pickRail() (+13 more)

### Community 37 - "toast.tsx"
Cohesion: 0.09
Nodes (19): expo-glass-effect, marks, underline, rise(), PageMenuItem, frostedBar, ClearanceContext, Shown (+11 more)

### Community 38 - "devDependencies"
Cohesion: 0.15
Nodes (13): { defineConfig }, expoConfig, devDependencies, eslint@^9.0.0, eslint-config-expo@~58.0.4, @types/node@^26.6.10, @types/react@~19.3.0, typescript@~6.0.3 (+5 more)

### Community 39 - "build7.py"
Cohesion: 0.11
Nodes (15): save(), svg(), word(), wordmark(), ymax(), board(), fills(), glyph() (+7 more)

### Community 40 - "react-native"
Cohesion: 0.30
Nodes (12): DayStrip(), DayStrip(), DayStripProps, Frame, Edge, EdgeMask(), Masked, MaskEdge() (+4 more)

### Community 41 - "lib/transit.ts"
Cohesion: 0.12
Nodes (33): round3(), start, BOX, connection(), GeoHit, inArea(), Itinerary, LatLng (+25 more)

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
Cohesion: 0.10
Nodes (37): add, drop(), MAX, mine, NONE, put(), remove, what (+29 more)

### Community 50 - "convex/notify.ts"
Cohesion: 0.07
Nodes (36): audience(), flush, isPublic(), stateOf(), Change, changeOf(), DEBOUNCE_MS, Known (+28 more)

### Community 51 - "with"
Cohesion: 0.06
Nodes (32): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+24 more)

### Community 52 - "sign.ts"
Cohesion: 0.22
Nodes (13): checkId(), daySign(), hmac(), liveCode(), SIGN_COLORS, SignColor, TICK_MS, tickSlot() (+5 more)

### Community 53 - "map-pins.ts"
Cohesion: 0.06
Nodes (56): Brand — mitda, Category colours (owner, 2026-11-27), Colour, Name & line, Open, Personality, Reference look: web voting page, The brand in the app (2026-11-26) (+48 more)

### Community 54 - "track"
Cohesion: 0.12
Nodes (22): pickStep(), Pick counts, Deep links (mitda.de), Guest voting, Measuring, Option A — vote link, Option B — image & text, Share sheet: two options, clear hierarchy (+14 more)

### Community 55 - "use-near.ts"
Cohesion: 0.12
Nodes (29): Big sites, LocateButton(), NearHint(), PlacesHeader(), enable(), initial, listeners, read() (+21 more)

### Community 56 - "lib/again.ts"
Cohesion: 0.17
Nodes (15): offer, again(), Candidate, Liked, night(), placeAt(), similar(), at() (+7 more)

### Community 58 - "Venue & Admin Dashboard ("Mein Laden")"
Cohesion: 0.10
Nodes (20): organizers, isTrusted(), myOrganizers, Assumptions to validate, Awareness signals, Data, Flows, House organizer (+12 more)

### Community 60 - "t"
Cohesion: 0.06
Nodes (95): ManageDealRoute(), ManageDealNewRoute(), ManageEventRoute(), ManageEventNewRoute(), ManagePlaceRoute(), ManageSeriesRoute(), ManageSeriesNewRoute(), Caption() (+87 more)

### Community 62 - "Product Marketing Context — mitda"
Cohesion: 0.12
Nodes (17): Age & alcohol in marketing, Brand Voice, Changelog, Competitive Landscape, Customer Language, Differentiation, Goals, Learnings (+9 more)

### Community 63 - "convex/admin.ts"
Cohesion: 0.07
Nodes (36): approveAllFrom, approveRequest, decide(), EVENT_STATUSES, hide, pinOf(), rejectRequest, reviewItem (+28 more)

### Community 64 - "react-native"
Cohesion: 0.06
Nodes (64): @expo/ui@~58.0.29, @expo/ui, react-native, ChipProps, fade, againFmt, Deal, BadgeSpec (+56 more)

### Community 65 - "legal/index.tsx"
Cohesion: 0.19
Nodes (11): Block, IMPRINT, ImprintScreen(), LegalPage(), OPERATOR, PARTNERS, PartnersScreen(), PRIVACY (+3 more)

### Community 66 - "redemptions.ts"
Cohesion: 0.12
Nodes (26): addDays(), CLAIM_MS, dealCap(), DealRules, Fix, FIX_MAX_AGE_MS, guestLimit(), holdsSpot() (+18 more)

### Community 67 - "ThemedText"
Cohesion: 0.06
Nodes (97): Motion vocabulary, Motion vocabulary, After the answer: the offer, ManageHomeRoute(), ManageRedemptionsRoute(), PlansRoute(), Card(), SectionHeader() (+89 more)

### Community 68 - "board.tsx"
Cohesion: 0.20
Nodes (17): siteBoard, Board(), flaps(), head, line, quiet, Row(), boardList() (+9 more)

### Community 69 - "components/hours.tsx"
Cohesion: 0.32
Nodes (11): clock(), weekGroups(), HoursPlace, HoursSection(), span(), time(), useLookUp(), weekday() (+3 more)

### Community 70 - "de.ts"
Cohesion: 0.17
Nodes (10): de, de, en, de, de, en, de, en (+2 more)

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
Cohesion: 0.15
Nodes (16): Entry, FLOOR, HALF_LIFE, HYPE, Hype, HypeOverride, levels(), NEW_FOR (+8 more)

### Community 76 - "theme.ts"
Cohesion: 0.05
Nodes (61): expo-web-browser, react-native-gesture-handler, categoryIcons, Credit, Kind, OnSoft, ThemedTextProps, Tone (+53 more)

### Community 77 - "cut_saxony.py"
Cohesion: 0.26
Nodes (8): cut(), stop_times(), fields(), inside(), rows(), write(), CutSaxony, table()

### Community 78 - "System Integration"
Cohesion: 0.25
Nodes (8): Build mode, MVP: baseline, MVP: home-screen widgets, MVP: Live Activities (iOS) / Live Updates (Android), Permissions etiquette, Post-MVP (documented, not built), Quick actions (built 2026-11-27), System Integration

### Community 79 - "Testing on real devices (no developer accounts)"
Cohesion: 0.40
Nodes (4): Android: local build on Windows, Daily loop (both platforms), iOS: GitHub Actions + Feather, Testing on real devices (no developer accounts)

### Community 80 - "ref_node_assert"
Cohesion: 0.08
Nodes (20): D, DOMAINS, isDisposable(), checkReport(), EMAIL_MAX, NO_HOURS, NOT_HELD, NOTE_MAX (+12 more)

### Community 82 - "Hype: social proof without numbers"
Cohesion: 0.17
Nodes (12): Admin, Deals, Deliberately not built, Heute was los, How "hyped" is decided, Hype: social proof without numbers, Live signals, Not built (+4 more)

### Community 83 - "manage/index.ts"
Cohesion: 0.08
Nodes (16): de, en, de, en, de, en, de, en (+8 more)

### Community 84 - "lib/hours.ts"
Cohesion: 0.18
Nodes (21): Clock, covers(), formatExceptions(), formatRanges(), Hours, HoursState, hoursState(), minuteOf() (+13 more)

### Community 85 - "timetable"
Cohesion: 0.12
Nodes (16): sn, geocoding, osm, osr_footpath, reverse_geocoding, url, path, rt (+8 more)

### Community 86 - "ManageEvents"
Cohesion: 0.24
Nodes (8): ManageEventsRoute(), ManageSeriesListRoute(), reviewBadge(), EventRow(), ManageEvents(), matches(), ProgramSkeleton(), ManageSeriesList()

### Community 87 - "useAge"
Cohesion: 0.40
Nodes (8): ageAt(), dealFor(), fitsAge(), Code, useAge(), planText(), optionPrice(), VoteOptions()

### Community 88 - "social/index.ts"
Cohesion: 0.17
Nodes (8): de, en, de, en, de, en, de, en

### Community 89 - "home/index.tsx"
Cohesion: 0.11
Nodes (24): Algorithm, answers, device, fresh(), listeners, pending, useHomeStop(), useWayHome() (+16 more)

### Community 90 - "way-home.test.ts"
Cohesion: 0.24
Nodes (8): Connection, HomeAnswer, leave(), homeCheck(), LEAVE_BUFFER_MS, MIN_EVENING_MS, last, NOW

### Community 91 - "use-heimweg.ts"
Cohesion: 0.24
Nodes (11): canRemind(), connectionOf(), load(), Ref, saveRef(), useHeimweg(), activeHeimweg(), endHeimweg() (+3 more)

### Community 92 - "Legal texts"
Cohesion: 0.40
Nodes (5): Decisions (owner, 2026-11-26), Legal texts, Open before launch, Reports, What the texts cover, and why

### Community 93 - "filters.ts"
Cohesion: 0.08
Nodes (43): FeedRange, chips, FilterSheet(), Group(), dateLabel(), dateLine, dayOf(), dayOptions() (+35 more)

### Community 94 - "share.ts"
Cohesion: 0.19
Nodes (15): Where tokens live, AddToCalendar(), Entry, useAddToCalendar(), EntranceRow(), eventHref(), mapsQuery(), RailPoster() (+7 more)

### Community 95 - "Button"
Cohesion: 0.10
Nodes (35): isEmail(), BannedRoute(), HoursThanksRoute(), ReportRoute(), ShareRoute(), Button(), ask(), HoldToConfirm() (+27 more)

### Community 96 - "site/index.tsx"
Cohesion: 0.23
Nodes (13): generateMetadata(), StubTile(), Start(), PhoneStory(), Bubble(), FindScreen(), GoScreen(), Screen() (+5 more)

### Community 97 - "Motion & Haptics"
Cohesion: 0.17
Nodes (12): 1. Should it animate?, 2. Tokens, 3. Transitions, 4. Press & gesture feedback, 6. Reduced motion & accessibility, 7. Performance rules, Delight moments, Motion & Haptics (+4 more)

### Community 98 - "convex/links.ts"
Cohesion: 0.06
Nodes (58): fetchableUrl(), IMAGE_TYPES, imageType(), MAX_IMAGE_BYTES, own(), storageUrl(), WithImage, cleanLink() (+50 more)

### Community 99 - "formatEuro"
Cohesion: 0.27
Nodes (7): Form kit (`@/components/form`), Routes (`src/app/manage/**` = thin files, screens live here), Screen pattern, Strings and errors, Venue dashboard screens ("Mein Laden"), formatEuro(), parseEuro()

### Community 101 - "app-links.ts"
Cohesion: 0.10
Nodes (32): Android: the plan rides through Play, App banner: the rest of the web app, Conversion: from the vote link to the app, Funnel, `/get`: the smart link, Link preview and smart banner, Store links: two env vars, The bridge is the account (+24 more)

### Community 102 - "content/program.ts"
Cohesion: 0.48
Nodes (5): addDays(), cityDate(), TierProblem, tierProblems(), weekStartOf()

### Community 103 - "run.sh"
Cohesion: 0.83
Nodes (3): serve(), run.sh script, update()

### Community 104 - "redemptions.ts"
Cohesion: 0.19
Nodes (23): recompute, tonight(), deviceStatus(), activated(), locationVerdict(), nearVenue(), tally(), activate (+15 more)

### Community 105 - "follows.ts"
Cohesion: 0.09
Nodes (30): followableOrganizer(), followedIds(), followRow(), mine, publicOrganizer(), removeUserFollows(), rowsOf(), state (+22 more)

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

### Community 111 - "Story"
Cohesion: 0.67
Nodes (4): at(), d(), StepText(), Story()

### Community 112 - "UI consistency: what is still open (2026-11-26)"
Cohesion: 0.33
Nodes (6): Layering, Look or behaviour that changed as a side effect (decide: keep or restore), Needs a look on a real device (iOS 26, an older iOS, Android, web; light and dark), Spec still ahead of the code, Tokens still missing, UI consistency: what is still open (2026-11-26)

### Community 113 - "Section"
Cohesion: 0.06
Nodes (92): AdminDropRoute(), AdminLinksRoute(), AdminOrganizerRoute(), ManageTeamRoute(), Section(), sourceText(), DealPreview(), EventPreview() (+84 more)

### Community 114 - "picks.tsx"
Cohesion: 0.12
Nodes (18): ADULT, Categorised, Pick, PICKS, SHELF, shelfOf(), shown(), stickersOf() (+10 more)

### Community 116 - "event/index.tsx"
Cohesion: 0.12
Nodes (44): Stock photos, EventRoute(), PlaceRoute(), AwarenessList(), ActionBar(), DecisionLine(), DetailEyebrow(), DetailFooter() (+36 more)

### Community 117 - "deal-box.tsx"
Cohesion: 0.17
Nodes (17): ALMOST_GONE_MAX, ALMOST_GONE_SHARE, almostGone(), CLOSING_SOON_MIN, commitments(), dealLeft(), eventPhase(), STARTING_SOON (+9 more)

### Community 118 - "use-nudge.ts"
Cohesion: 0.30
Nodes (10): NudgeRoute(), useNudge(), Nudge(), nudgeState(), saveNudgeState(), canNudge(), dismissed(), NUDGE_TRIGGERS (+2 more)

### Community 119 - "crew/index.tsx"
Cohesion: 0.21
Nodes (14): expo-notifications, FollowRoute(), Bell(), EventFollowButton(), FollowButton(), FollowEither(), FollowSheet(), FollowSwitch() (+6 more)

### Community 120 - "Visits: "Wie war's?""
Cohesion: 0.25
Nodes (8): Data, Hints, Nochmal?, Open, Privacy, The question, Visits: "Wie war's?", What an answer does

### Community 122 - "Age & alcohol"
Cohesion: 0.50
Nodes (4): Age & alcohol, Data, Open, Rules

### Community 123 - "start.ts"
Cohesion: 0.24
Nodes (8): middleware(), unstable_settings, FeedRoute(), markSeen(), SEEN_COOKIE, seenBefore(), START_PATH, startRedirect()

### Community 125 - "adminContent.ts"
Cohesion: 0.12
Nodes (41): allPlaces(), auditLog, nameOf(), queue, rankEvent, setOrganizerStatus, stale, adoptCurated (+33 more)

### Community 126 - "lib/surprise.ts"
Cohesion: 0.10
Nodes (22): build(), Candidate, Evening, Options, Placed, placeStopType(), random(), Relax (+14 more)

### Community 128 - "utils/tips.ts"
Cohesion: 0.17
Nodes (23): native, TipAnchor(), TipAnchorProps, TipSpec, TipSpot(), useMe(), PlanBar(), WelcomeCard() (+15 more)

### Community 129 - "attestNode.ts"
Cohesion: 0.20
Nodes (15): b64url(), decodePlay(), googleToken(), verify, action, AAGUID_DEV, AAGUID_PROD, cbor() (+7 more)

### Community 130 - "t"
Cohesion: 0.05
Nodes (52): Admin screens, Programm (event form), generateMetadata(), InviteRoute(), AdminContentRoute(), AdminPlaceRoute(), WelcomeRoute(), MenuPill() (+44 more)

### Community 131 - "ThemedText"
Cohesion: 0.40
Nodes (6): DealScreen(), LiveScreen(), Screen(), ShopScreen(), Sign(), Tag()

### Community 132 - "app/_layout.tsx"
Cohesion: 0.16
Nodes (16): convex, RootLayout(), unstable_settings, ClaimGuestVotes(), SetupGate(), SIGN_IN, ToastProvider(), ResumeInvite() (+8 more)

### Community 133 - "Platforms — iOS, Android, Web"
Cohesion: 0.33
Nodes (6): Liquid Glass rules, Material 3 Expressive rules (Android), Navigation structure, Platform targets, Platforms — iOS, Android, Web, Web rules

### Community 136 - "plans.ts"
Cohesion: 0.14
Nodes (36): authUserId(), checkName(), checkToken(), defaultAt(), isOver(), isTonight(), leading(), MAX_VOTERS (+28 more)

### Community 137 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, android, ios, lint, postinstall, start, web

### Community 139 - "useRun"
Cohesion: 0.11
Nodes (24): 5. Haptics, ManageClaimRoute(), LegalNote(), oauth(), ProviderButton(), ProviderButtons(), SignIn(), SignUpPrompt() (+16 more)

### Community 144 - "convex"
Cohesion: 0.05
Nodes (44): b64url(), bearer(), liveActivity, post(), allowedRedirectOrigins, auth, completeSignInWithApple, completeSignInWithGoogle (+36 more)

### Community 145 - "en.ts"
Cohesion: 0.17
Nodes (10): en, de, en, en, de, en, de, en (+2 more)

### Community 147 - "api"
Cohesion: 0.07
Nodes (42): api, Full-screen brand moments (2026-11-26), expo-status-bar, react-native-worklets, AgeRoute(), BrandMark(), marks, Poster() (+34 more)

### Community 149 - "useStackScreenOptions"
Cohesion: 0.10
Nodes (20): Components — one of each, Feedback: one rule per outcome, Native adoptions (iOS), Sheet, Design System — Index & Rules, Named anti-patterns (reject in review), Owner decisions (2026-11-25), Owner decisions (2026-11-26) (+12 more)

### Community 152 - "Ranking: what gets to whom"
Cohesion: 0.33
Nodes (6): Admin, Measuring it, Not built yet, Principle, Ranking: what gets to whom, Where it runs

### Community 153 - "store"
Cohesion: 0.26
Nodes (10): Devices, expo-application@~58.1.2, expo-application, DeviceSync(), landedOf(), rememberOpen(), seenOpen(), attestDevice() (+2 more)

### Community 154 - "updates"
Cohesion: 0.18
Nodes (10): patterns, expo, interval, updates, directory, groups, open-pull-requests-limit, package-ecosystem (+2 more)

### Community 156 - ""Überrasch mich" — Evening Builder (+ Kneipentour preset)"
Cohesion: 0.29
Nodes (7): Failure behaviour, Implementation (v1, 2026-11-26), Inputs, Kneipentour (not a prominent feature), Output → existing flows, Reuse, "Überrasch mich" — Evening Builder (+ Kneipentour preset)

### Community 158 - "Presse & Posts — articles and Instagram/TikTok posts"
Cohesion: 0.40
Nodes (5): Not built, Presse & Posts — articles and Instagram/TikTok posts, Risks, What people see, Who adds links

### Community 159 - "pull.test.ts"
Cohesion: 0.70
Nodes (3): EAGER_PULLS, EAGER_WINDOW_MS, pull()

## Knowledge Gaps
- **9 isolated node(s):** `ActivityKit`, `SwiftUI`, `TipKit`, `UIKit`, `{ signOut, refreshSession, isAuthenticated }` (+4 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1056 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **19 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `convex` connect `convex` to `i18n/index.ts`, `convex`, `attestNode.ts`, `t`, `app/_layout.tsx`, `Message`, `plans.ts`, `mine.tsx`, `useRun`, `convex/manage.ts`, `convex/visits.ts`, `dependencies`, `wallClock`, `api`, `convex/alerts.ts`, `feed.ts`, `store`, `components/motion.tsx`, `lib/manage.ts`, `convex/lists.ts`, `space`, `convex/series.ts`, `mirror.ts`, `event-card.tsx`, `reminder.ts`, `toast.tsx`, `lib/transit.ts`, `access.ts`, `convex/notify.ts`, `map-pins.ts`, `use-near.ts`, `t`, `convex/admin.ts`, `react-native`, `ThemedText`, `lib/hype.ts`, `ref_node_assert`, `home/index.tsx`, `use-heimweg.ts`, `filters.ts`, `Button`, `site/index.tsx`, `convex/links.ts`, `app-links.ts`, `redemptions.ts`, `follows.ts`, `Section`, `event/index.tsx`, `deal-box.tsx`, `use-nudge.ts`, `crew/index.tsx`, `adminContent.ts`?**
  _High betweenness centrality (0.144) - this node is a cross-community bridge._
- **What connects `ActivityKit`, `SwiftUI`, `TipKit` to the rest of the system?**
  _9 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `i18n/index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.0581140350877193 - nodes in this community are weakly interconnected._
- **Why does `t` connect `t` to `i18n/index.ts`, `utils/tips.ts`, `ThemedText`, `app/_layout.tsx`, `hero.tsx`, `Message`, `useRun`, `mine.tsx`, `api`, `wallClock`, `useStackScreenOptions`, `feed.ts`, `components/motion.tsx`, `site/index.tsx`, `space`, `event-card.tsx`, `heimweg.ios.ts`, `toast.tsx`, `map-pins.ts`, `track`, `use-near.ts`, `t`, `react-native`, `legal/index.tsx`, `ThemedText`, `board.tsx`, `components/hours.tsx`, `theme.ts`, `lib/hours.ts`, `ManageEvents`, `useAge`, `filters.ts`, `share.ts`, `Button`, `site/index.tsx`, `app-links.ts`, `Section`, `picks.tsx`, `event/index.tsx`, `deal-box.tsx`, `use-nudge.ts`, `crew/index.tsx`?**
  _High betweenness centrality (0.120) - this node is a cross-community bridge._
- **Should `convex` be split into smaller, more focused modules?**
  _Cohesion score 0.05726975222066386 - nodes in this community are weakly interconnected._
- **Why does `Components — one of each` connect `useStackScreenOptions` to `event-card.tsx`, `ThemedText`, `design/README.md`, `site/index.tsx`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._
- **Should `expo` be split into smaller, more focused modules?**
  _Cohesion score 0.05128205128205128 - nodes in this community are weakly interconnected._