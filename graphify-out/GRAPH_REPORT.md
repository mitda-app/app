# Graph Report - chems  (2026-11-29)

## Corpus Check
- 756 files · ~567,564 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: (none) 5, .podspec 2, .example 1)

## Summary
- 5254 nodes · 22011 edges · 188 communities (164 shown, 24 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 604 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `8b4f3aff`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Section
- users.ts
- PRODUCT.md
- expo
- backend
- Product Brief — "Chems" (working title)
- deal-box.tsx
- use-share-plan.ts
- convex/rounds.ts
- tsconfig.json
- build5.py
- ListRow
- Welcome to your Expo app 👋
- Swap
- form.tsx
- convex/visits.ts
- TipAnchorModule.kt
- CLAUDE.md
- round-live.ios.ts
- format.ts
- Auth & Accounts
- convex/alerts.ts
- SKILL.md
- useRun
- near.tsx
- build4.py
- convex/admin.ts
- package.json
- Building blocks
- finds.ts
- lib/surprise.ts
- Button
- plans/index.tsx
- Brand — mitda
- @convex-dev/auth
- convex/series.ts
- feed.ts
- ref_node_assert
- build7.py
- endOf
- categoryColor
- Logo — mitda
- Transit — "Wie komm ich heim?"
- Architecture (proposal)
- TipAnchorView
- Weather-aware Suggestions
- MaterialColorsModule.kt
- build6.py
- legal/index.tsx
- Conversion: from the vote link to the app
- with
- with
- Social
- place/index.tsx
- Hype: social proof without numbers
- screens/manage/admin/queue.tsx
- TipAnchorView
- t
- { signOut, refreshSession, isAuthenticated }
- utils/seo.ts
- app-store.web.ts
- Product Marketing Context — mitda
- use-nudge.ts
- The public site: start page, about, venues
- convex/team.ts
- redemptions.ts
- load-test.mjs
- plans.ts
- convex/manage.ts
- lib/hype.ts
- ics.ts
- build2.py
- build3.py
- Context
- map/index.tsx
- de.ts
- cut_saxony.py
- theme.ts
- Testing on real devices (no developer accounts)
- Foundations — Tokens & Brand Layer
- HeimwegNotifier.kt
- report-sheet.tsx
- manage/index.ts
- PopoverDelegate
- timetable
- Venue & Admin Dashboard ("Mein Place")
- ThemedText
- store
- TipAnchorModule.swift
- heimweg.android.ts
- use-heimweg.ts
- Legal texts
- round-live-sync.tsx
- mine.tsx
- lib/attest.ts
- shell.tsx
- homeReminders.ts
- app/_layout.tsx
- rank.ts
- .mcp.json
- ux-drive.mjs
- feed/index.tsx
- run.sh
- push.ts
- home-line.tsx
- use-visit-hint.ts
- Releases and older app builds
- Launch checklist — mitda
- share/index.tsx
- entry.ts
- devDependencies
- structured-data.ts
- use-near.ts
- utils/seo.ts
- time.ts
- finder.ts
- surprise/index.tsx
- brand-assets.mjs
- Touchable
- Visits: "Wie war's?"
- Venue dashboard screens ("Mein Place")
- filters.ts
- env
- guest.ts
- convex_generated_server_queryctx
- plan-tray.ts
- api-diff.test.mjs
- round/page.tsx
- Error reports (GlitchTip)
- app-links.ts
- en.ts
- convex/card.tsx
- +html.tsx
- Ranking: what gets to whom
- scripts
- version-check.mjs
- social/index.ts
- lib/stock.ts
- Platforms — iOS, Android, Web
- i18n/calendar.ts
- System Integration
- sign.ts
- round-core.ts
- 1. Android
- i18n/index.ts
- round-live.android.ts
- Motion & Haptics
- UI consistency: what is still open (2026-11-26)
- tonight.ts
- program.tsx
- Design System — Index & Rules
- updates
- lib/hours.ts
- Search and link previews
- convex/transit.ts
- liveActivityKit
- error-reports.ts
- manage/hours.tsx
- content/program.ts
- Presse & Posts — articles and Instagram/TikTok posts
- web-server.mjs
- document-title.tsx
- api.js
- haptics-android.ts
- i18n/hours.ts
- server.d.ts
- i18n/links.ts
- finder.ts
- MAIL.md
- AdminContent
- Picks
- android
- Age & alcohol
- AGENTS.md
- icon-glyphs.web.ts
- tip-anchor/index.ts
- i18n/less.ts
- i18n/site.ts
- dataModel.d.ts
- i18n/tips.ts
- knip.json
- glyphs
- utils/funnel.ts

## God Nodes (most connected - your core abstractions)
1. `t` - 643 edges
2. `ThemedText()` - 267 edges
3. `Button()` - 199 edges
4. `react` - 181 edges
5. `convex` - 180 edges
6. `react-native` - 165 edges
7. `expo-router` - 163 edges
8. `Section()` - 154 edges
9. `Appear()` - 147 edges
10. `space` - 140 edges

## Surprising Connections (you probably didn't know these)
- `What admins hear` --references--> `tellAdmins()`  [INFERRED]
  docs/tech/FINDS.md → convex/finds.ts
- `Duplicates (`convex/lib/match.ts`, tested)` --references--> `flagDuplicate()`  [INFERRED]
  docs/tech/FINDS.md → convex/finds.ts
- `Limits and shortcuts` --references--> `fetchableUrl()`  [INFERRED]
  docs/tech/FINDS.md → convex/lib/images.ts
- `Pictures` --references--> `imageFor()`  [INFERRED]
  docs/tech/FINDS.md → convex/lib/images.ts
- `Semantic colors (static-safe)` --references--> `tint()`  [INFERRED]
  docs/design/FOUNDATIONS.md → src/constants/theme.ts

## Import Cycles
- 2-file cycle: `convex/crew.ts -> convex/visits.ts -> convex/crew.ts`

## Communities (188 total, 24 thin omitted)

### Community 0 - "Section"
Cohesion: 0.07
Nodes (80): AdminDropRoute(), AdminLinksRoute(), AdminLogRoute(), AdminOrganizerRoute(), ManageActivityRoute(), ManageTeamRoute(), Section(), sourceText() (+72 more)

### Community 1 - "users.ts"
Cohesion: 0.11
Nodes (35): challenge, consume, enabled(), record, removeUserCrew(), blocked, ipHit, register (+27 more)

### Community 3 - "expo"
Cohesion: 0.05
Nodes (43): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, blockedPermissions, intentFilters, package (+35 more)

### Community 4 - "backend"
Cohesion: 0.08
Nodes (23): condition, environment, healthcheck, image, ports, stop_grace_period, stop_signal, volumes (+15 more)

### Community 5 - "Product Brief — "Chems" (working title)"
Cohesion: 0.09
Nodes (23): 10. Weak spots & risks, 11. Metrics & gates (no monetisation before gates), 12. Monetisation (after gates), 13. Growth, 14. Open decisions (owner), 15. Research notes (2026-11-25), 1. One-liner, 2. Competitive landscape (+15 more)

### Community 6 - "deal-box.tsx"
Cohesion: 0.13
Nodes (26): ADULT_CATEGORIES, ageAt(), dealFor(), fitsAge(), Code, againFmt, Deal, DealBox() (+18 more)

### Community 7 - "use-share-plan.ts"
Cohesion: 0.09
Nodes (39): defaultAt(), optionIds(), Deep links (mitda.de), Guest voting, Measuring, Option A — vote link, Option B — image & text, Places in a plan (2026-11-27) (+31 more)

### Community 8 - "convex/rounds.ts"
Cohesion: 0.06
Nodes (107): again, crewOf(), eventLine(), joinOut, list, matesOf(), namesOf(), notifyPlan (+99 more)

### Community 9 - "tsconfig.json"
Cohesion: 0.20
Nodes (9): expo/tsconfig.base, compilerOptions, allowImportingTsExtensions, paths, strict, extends, include, @/assets/* (+1 more)

### Community 10 - "build5.py"
Cohesion: 0.12
Nodes (22): add(), ang(), cap(), finger(), hand(), left_n(), lerp(), mark() (+14 more)

### Community 11 - "ListRow"
Cohesion: 0.10
Nodes (40): ManageClaimRoute(), ManageHomeRoute(), ManageRedemptionsRoute(), ManageSeriesListRoute(), ListRow(), reviewBadge(), AdminOverview(), ManageClaim() (+32 more)

### Community 12 - "Welcome to your Expo app 👋"
Cohesion: 0.29
Nodes (6): Get a fresh project, Get started, Join the community, Learn more, Other setup steps, Welcome to your Expo app 👋

### Community 13 - "Swap"
Cohesion: 0.07
Nodes (57): App banner: the rest of the web app, MagicLinkRoute(), keyFor(), snooze(), Strip(), WebBanner(), Card(), LegalNote() (+49 more)

### Community 14 - "form.tsx"
Cohesion: 0.05
Nodes (111): IMAGE_TYPES, ManageDealRoute(), ManageDealNewRoute(), ManageEventRoute(), ManageEventNewRoute(), ManageEventsRoute(), ManagePlaceRoute(), ManageSeriesRoute() (+103 more)

### Community 15 - "convex/visits.ts"
Cohesion: 0.10
Nodes (46): noteMates(), openMates(), addDays(), askable(), asks(), AWAY_M, byEvidence(), COLLECT_HOURS (+38 more)

### Community 16 - "TipAnchorModule.kt"
Cohesion: 0.07
Nodes (3): RichTooltip(), TipAnchorModule, TipSpecRecord

### Community 17 - "CLAUDE.md"
Cohesion: 0.29
Nodes (6): Backend changes, Design, graphify, Ownership, Product, Versioning

### Community 18 - "round-live.ios.ts"
Cohesion: 0.18
Nodes (13): ROUND_BAKED_PLACEHOLDER, RoundBaked, RoundLayout(), RoundProps, RoundLabels, roundLabels(), kit, roundLiveSupported (+5 more)

### Community 19 - "format.ts"
Cohesion: 0.13
Nodes (21): weekGroups(), HoursPlace, HoursSection(), span(), time(), useLookUp(), weekday(), dateFmt (+13 more)

### Community 21 - "Auth & Accounts"
Cohesion: 0.18
Nodes (11): Account deletion, Auth & Accounts, Backend requirement, Buttons per platform, Deployment env vars (`npx convex env set …`), Email limits, Flows, Nudge (+3 more)

### Community 22 - "convex/alerts.ts"
Cohesion: 0.11
Nodes (32): activations(), check, cleanup, perPlace(), placeName(), Activation, Alert, atLimit() (+24 more)

### Community 24 - "useRun"
Cohesion: 0.08
Nodes (43): HYPE, Hype, HypeOverride, OVERRIDES, Tier, TIERS, Shared layer: gaps found during migration, Admin screens (+35 more)

### Community 25 - "near.tsx"
Cohesion: 0.17
Nodes (14): core(), localityOf(), metersApart, metersToRegion(), nearestRegion(), Point, towns, townOf() (+6 more)

### Community 26 - "build4.py"
Cohesion: 0.11
Nodes (30): bounds(), curve(), D(), ellipse(), from_d(), grow(), line(), roundoff() (+22 more)

### Community 27 - "convex/admin.ts"
Cohesion: 0.05
Nodes (106): allPlaces(), approveAllFrom, approveRequest, auditLog, cityEvents(), dealOut(), decide(), EVENT_STATUSES (+98 more)

### Community 28 - "package.json"
Cohesion: 0.04
Nodes (74): dependencies, convex@^1.51.0, expo-calendar@~58.0.8, expo-clipboard@~58.0.4, expo-dev-client@~58.0.22, expo-file-system@~58.0.15, expo-font@~58.0.12, expo-glass-effect@~58.0.6 (+66 more)

### Community 29 - "Building blocks"
Cohesion: 0.14
Nodes (47): Geo, High, Building blocks, EventMeta(), stubLine(), stubOf(), Teaser, useLargeText() (+39 more)

### Community 30 - "finds.ts"
Cohesion: 0.04
Nodes (93): audience(), eventChanged(), flush, isPublic(), stateOf(), failed, ingest, ingestSpots (+85 more)

### Community 31 - "lib/surprise.ts"
Cohesion: 0.06
Nodes (41): now, build(), buildEvening(), Candidate, Evening, Leg, legBetween(), meters() (+33 more)

### Community 32 - "Button"
Cohesion: 0.08
Nodes (57): expo-web-browser, HoursThanksRoute(), BrandMark(), marks, Button(), sprung(), Poster(), PosterCard() (+49 more)

### Community 33 - "plans/index.tsx"
Cohesion: 0.07
Nodes (66): isOver(), isTonight(), nextUp(), planState(), Motion vocabulary, Motion vocabulary, Spotlight(), useFadeThrough() (+58 more)

### Community 34 - "Brand — mitda"
Cohesion: 0.18
Nodes (11): Brand — mitda, Category colours (owner, 2026-11-27), Colour, Full-screen brand moments (2026-11-26), Mail (2026-11-28), Name & line, Open, Personality (+3 more)

### Community 35 - "@convex-dev/auth"
Cohesion: 0.40
Nodes (3): app, @convex-dev/auth@^2.1.0, @convex-dev/auth

### Community 36 - "convex/series.ts"
Cohesion: 0.13
Nodes (33): needsReview(), fromDay(), isDate(), isTime, nthWeekday(), occurrences(), Rule, startMs() (+25 more)

### Community 37 - "feed.ts"
Cohesion: 0.05
Nodes (103): assignTowns(), CHEMNITZ_TOWNS, list, reassignTowns, seedChemnitzTowns, townName(), townNames, townsOf() (+95 more)

### Community 38 - "ref_node_assert"
Cohesion: 0.08
Nodes (16): appReturnUrl(), known, T, D, NotifyKind, KINDS, manager, owner (+8 more)

### Community 39 - "build7.py"
Cohesion: 0.11
Nodes (15): save(), svg(), word(), wordmark(), ymax(), board(), fills(), glyph() (+7 more)

### Community 40 - "endOf"
Cohesion: 0.16
Nodes (18): crewsOf(), recompute, tonight(), ALMOST_GONE_MAX, ALMOST_GONE_SHARE, almostGone(), CLOSING_SOON_MIN, commitments() (+10 more)

### Community 41 - "categoryColor"
Cohesion: 0.11
Nodes (45): expo-maps, maplibre-gl, EventMap(), AREA_ALPHA, EventMapProps, EventMap(), none, noop() (+37 more)

### Community 42 - "Logo — mitda"
Cohesion: 0.18
Nodes (10): Anatomy, Decided, Editing the logo, Files, Logo — mitda, Parked (backup), Rejected, Rules for the hand (owner feedback) (+2 more)

### Community 43 - "Transit — "Wie komm ich heim?""
Cohesion: 0.14
Nodes (14): Algorithm: "last connection home", Caching and ids, Data, Engine: self-hosted MOTIS, Failure behaviour, First release, Keeping answers correct (freshness), Later (+6 more)

### Community 44 - "Architecture (proposal)"
Cohesion: 0.20
Nodes (10): Architecture (proposal), Auth model, Background job rules, Compliance checklist (must exist before public launch), Components, Local development, Location, Stack (+2 more)

### Community 46 - "Weather-aware Suggestions"
Cohesion: 0.25
Nodes (8): Classification per time window, Data requirement, Data source, Failure behaviour, Implementation (v1, 2026-11-26), Pipeline, Ranking effect, Weather-aware Suggestions

### Community 47 - "MaterialColorsModule.kt"
Cohesion: 0.12
Nodes (4): HeimwegLiveModule, HeimwegLiveModule, MaterialColorsModule, TipAnchorModule

### Community 48 - "build6.py"
Cohesion: 0.19
Nodes (14): board(), both(), clearance(), seg(), flat(), icon(), in_tile(), in_word() (+6 more)

### Community 49 - "legal/index.tsx"
Cohesion: 0.11
Nodes (28): generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata() (+20 more)

### Community 50 - "Conversion: from the vote link to the app"
Cohesion: 0.25
Nodes (8): After the answer: the offer, Android: the plan rides through Play, Conversion: from the vote link to the app, Funnel, `/get`: the smart link, Link preview and smart banner, Store links: two env vars, The bridge is the account

### Community 51 - "with"
Cohesion: 0.06
Nodes (34): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+26 more)

### Community 52 - "with"
Cohesion: 0.08
Nodes (25): env, runs-on, steps, timeout-minutes, EXPO_PUBLIC_CONVEX_HTTP_URL, EXPO_PUBLIC_CONVEX_SITE_URL, EXPO_PUBLIC_CONVEX_URL, EXPO_PUBLIC_WEB_URL (+17 more)

### Community 53 - "Social"
Cohesion: 0.14
Nodes (14): Changes to events, Code, Crew, Data, Folgen, Friend signals, Listen, Look (+6 more)

### Community 54 - "place/index.tsx"
Cohesion: 0.12
Nodes (48): Client UI and hooks, useAddToCalendar(), AwarenessList(), SectionHeader(), ActionBar(), CancelledLine(), DecisionLine(), DetailEyebrow() (+40 more)

### Community 55 - "Hype: social proof without numbers"
Cohesion: 0.17
Nodes (12): Admin, Deals, Deliberately not built, Heute was los, How "hyped" is decided, Hype: social proof without numbers, Live signals, Not built (+4 more)

### Community 56 - "screens/manage/admin/queue.tsx"
Cohesion: 0.10
Nodes (47): AdminSourceRoute(), openLink(), Appear(), DealPreview(), EventPreview(), Picture(), AdminFinds(), AdminSource() (+39 more)

### Community 58 - "t"
Cohesion: 0.04
Nodes (78): Components — one of each, Feedback: one rule per outcome, Native adoptions (iOS), Sheet, AgeRoute(), generateMetadata(), BlockedRoute(), generateMetadata() (+70 more)

### Community 60 - "utils/seo.ts"
Cohesion: 0.16
Nodes (11): generateMetadata(), InviteRoute(), generateMetadata(), ListRoute(), RoundRoute(), ConfirmSheet(), InvitePage(), clearConfirm() (+3 more)

### Community 62 - "Product Marketing Context — mitda"
Cohesion: 0.12
Nodes (17): Age & alcohol in marketing, Brand Voice, Changelog, Competitive Landscape, Customer Language, Differentiation, Goals, Learnings (+9 more)

### Community 63 - "use-nudge.ts"
Cohesion: 0.19
Nodes (13): generateMetadata(), NudgeRoute(), generateMetadata(), WelcomeRoute(), useNudge(), Nudge(), nudgeState(), saveNudgeState() (+5 more)

### Community 64 - "The public site: start page, about, venues"
Cohesion: 0.10
Nodes (21): Awareness signals, Core entities, Data Model (proposal), Deal, Opening hours, Programme, Regions, Visibility rules (+13 more)

### Community 65 - "convex/team.ts"
Cohesion: 0.17
Nodes (23): ensureHouse(), gateManager(), HOUSE_NAME, houseOf(), membershipOf(), requireRole(), TRUST_AFTER, Role (+15 more)

### Community 66 - "redemptions.ts"
Cohesion: 0.09
Nodes (55): cleanup, dealAgeMin(), deviceStatus(), activated(), checkId(), CLAIM_MS, dealCap(), DealRules (+47 more)

### Community 67 - "load-test.mjs"
Cohesion: 0.12
Nodes (23): all, argv, CITY, errors, fail(), flag(), guest(), ipOf() (+15 more)

### Community 68 - "plans.ts"
Cohesion: 0.06
Nodes (78): byToken(), cleanup, coordsOf(), create, get, Item, itemOf(), mine (+70 more)

### Community 69 - "convex/manage.ts"
Cohesion: 0.06
Nodes (70): eventFromFact(), announce(), limitCreates(), AWARENESS, AwarenessKey, claim(), decided(), formState() (+62 more)

### Community 70 - "lib/hype.ts"
Cohesion: 0.12
Nodes (17): Entry, FLOOR, HALF_LIFE, levels(), NEW_FOR, OPEN_WEIGHT, Signal, Sums (+9 more)

### Community 71 - "ics.ts"
Cohesion: 0.24
Nodes (8): RFC-5545, addToCalendar(), CalendarEntry, icsFor(), entry, stamp, text(), utc()

### Community 72 - "build2.py"
Cohesion: 0.29
Nodes (7): face(), lockup(), m_path(), save(), stickers(), svg(), wordmark_units()

### Community 73 - "build3.py"
Cohesion: 0.29
Nodes (5): card(), save(), svg(), symbol(), word()

### Community 75 - "map/index.tsx"
Cohesion: 0.15
Nodes (20): ErrorBoundary(), generateMetadata(), MapRoute(), EventMap(), MapControl(), LocateButton(), NearHint(), Floating() (+12 more)

### Community 76 - "de.ts"
Cohesion: 0.18
Nodes (9): de, de, en, de, en, de, en, de (+1 more)

### Community 77 - "cut_saxony.py"
Cohesion: 0.26
Nodes (8): cut(), stop_times(), fields(), inside(), rows(), write(), CutSaxony, table()

### Community 78 - "theme.ts"
Cohesion: 0.04
Nodes (52): expo-glass-effect, expo-status-bar, react-native-gesture-handler, react-native-worklets, DetailScroll, MenuPill(), PageMenuItem, fade() (+44 more)

### Community 79 - "Testing on real devices (no developer accounts)"
Cohesion: 0.29
Nodes (6): Android: GitHub Actions, Android: local build on Windows, Checking the standalone (Release) app without a phone, Daily loop (both platforms), iOS: GitHub Actions + Feather, Testing on real devices (no developer accounts)

### Community 80 - "Foundations — Tokens & Brand Layer"
Cohesion: 0.17
Nodes (12): Brand colors (hook-only: `useBrand()`), Brand display font, Brand layer: where "playful" lives, Color, Elevation, Foundations — Tokens & Brand Layer, Icons, Imagery (+4 more)

### Community 82 - "report-sheet.tsx"
Cohesion: 0.23
Nodes (13): checkReport(), EMAIL_MAX, NO_HOURS, NOT_HELD, NOTE_MAX, ONLY, Reason, REASONS (+5 more)

### Community 83 - "manage/index.ts"
Cohesion: 0.08
Nodes (16): de, en, de, en, de, en, de, en (+8 more)

### Community 85 - "timetable"
Cohesion: 0.12
Nodes (16): sn, geocoding, osm, osr_footpath, reverse_geocoding, url, path, rt (+8 more)

### Community 86 - "Venue & Admin Dashboard ("Mein Place")"
Cohesion: 0.12
Nodes (16): Assumptions to validate, Awareness signals, Data, Flows, House organizer, Known limits (v2), New code, Not in v1 (and why) (+8 more)

### Community 87 - "ThemedText"
Cohesion: 0.06
Nodes (83): minutesUntil(), expo-symbols, AddToCalendar(), Entry, AvatarStack(), pictureFor(), pictures, Badge() (+75 more)

### Community 88 - "store"
Cohesion: 0.30
Nodes (9): Devices, @expo/app-integrity@^58.0.2, expo-application@~58.1.2, @expo/app-integrity, expo-application, DeviceSync(), attestDevice(), deviceId() (+1 more)

### Community 89 - "TipAnchorModule.swift"
Cohesion: 0.15
Nodes (7): ActivityKit, ExpoModulesCore, AnchorTip, TipSpecRecord, SwiftUI, TipKit, UIKit

### Community 90 - "heimweg.android.ts"
Cohesion: 0.09
Nodes (43): accentHex, Baked, BAKED_PLACEHOLDER, HeimwegLayout(), HeimwegProps, activeHeimweg(), endHeimweg(), post() (+35 more)

### Community 91 - "use-heimweg.ts"
Cohesion: 0.32
Nodes (12): canRemind(), connectionOf(), load(), Ref, saveRef(), useHeimweg(), activeHeimweg(), endHeimweg() (+4 more)

### Community 92 - "Legal texts"
Cohesion: 0.40
Nodes (5): Decisions (owner, 2026-11-26), Legal texts, Open before launch, Reports, What the texts cover, and why

### Community 93 - "round-live-sync.tsx"
Cohesion: 0.33
Nodes (12): endRoundLive(), onRoundActivityToken(), roundLiveSaved(), roundLiveShown(), roundLiveSupported(), startRoundLive(), queue, RoundLiveSync() (+4 more)

### Community 94 - "mine.tsx"
Cohesion: 0.24
Nodes (15): segment, SettingsScreen(), CrewVisibleSwitch(), setHapticsEnabled(), Appearance, applyAppearance(), hapticsOn(), Language (+7 more)

### Community 95 - "lib/attest.ts"
Cohesion: 0.24
Nodes (11): verify, AAGUID_DEV, AAGUID_PROD, cbor(), checkPlayVerdict(), NONCE_EXT, PlayVerdict, sha256() (+3 more)

### Community 96 - "shell.tsx"
Cohesion: 0.04
Nodes (134): Screens, Before launch, Pages, Waitlist, expo-image, generateMetadata(), Result, WaitlistRoute() (+126 more)

### Community 97 - "homeReminders.ts"
Cohesion: 0.10
Nodes (44): attachLiveActivity, check, create, drop, expire, forgetActivity, get, latLng (+36 more)

### Community 98 - "app/_layout.tsx"
Cohesion: 0.16
Nodes (16): Where tokens live, ErrorBoundary(), RootLayout(), unstable_settings, ClaimGuestVotes(), InstallReferrer(), ResumeInvite(), RootError() (+8 more)

### Community 99 - "rank.ts"
Cohesion: 0.08
Nodes (35): offer, again(), AHEAD, Candidate, Liked, LikedPlace, MAX, night() (+27 more)

### Community 101 - "ux-drive.mjs"
Cohesion: 0.08
Nodes (21): AI personas (UX), Load (backend), Simulated users: AI personas and load, connect(), launchChrome(), lock, [path = 'hallo', out = 'shot.png', ...rest], profile (+13 more)

### Community 102 - "feed/index.tsx"
Cohesion: 0.10
Nodes (33): pickRail(), Component map, Pick counts, LinkCard(), LinkCardData, PlacesHeader(), DetailState(), Illustration() (+25 more)

### Community 103 - "run.sh"
Cohesion: 0.83
Nodes (3): serve(), run.sh script, update()

### Community 104 - "push.ts"
Cohesion: 0.26
Nodes (11): expo-constants@~58.0.16, expo-notifications@~58.1.10, expo-constants, expo-notifications, devicePushToken(), ensureChannels(), expoToken(), Platform (+3 more)

### Community 105 - "home-line.tsx"
Cohesion: 0.29
Nodes (7): Connection, leave(), HomeCheck, homeCheck(), LEAVE_BUFFER_MS, last, NOW

### Community 106 - "use-visit-hint.ts"
Cohesion: 0.33
Nodes (9): wasAway(), wasNear(), TonightHint(), noted, quarter(), useNearHint(), useTonightHint(), useVisitHint() (+1 more)

### Community 108 - "Releases and older app builds"
Cohesion: 0.20
Nodes (8): 1. The rule: compatible backend, deployed first, 2. Minimum version: the update screen, 3. EAS Update: JS fixes without the store, 4. Version numbers (semver), 5. The API check, Releases and older app builds, Catch, UpdateGate()

### Community 109 - "Launch checklist — mitda"
Cohesion: 0.17
Nodes (12): 0. Order, 1. What to buy, 2. Free accounts and registrations, 3. Legal, 4. Production server, 5. App and repo changes for production, 6. Store listings, 7. Content (+4 more)

### Community 110 - "share/index.tsx"
Cohesion: 0.15
Nodes (18): atOn(), daysAhead(), ShareRoute(), CrewNotifyButton(), aligned, NotifyMeButton(), Plan, planText() (+10 more)

### Community 111 - "entry.ts"
Cohesion: 0.39
Nodes (6): generateMetadata(), PlaceRoute(), savedCity(), queryClock(), cityName(), DEFAULT_CITY_NAME

### Community 112 - "devDependencies"
Cohesion: 0.13
Nodes (15): { defineConfig }, expoConfig, devDependencies, esbuild@^0.27.0, eslint@^9.0.0, eslint-config-expo@~58.0.4, @types/node@^26.6.10, @types/react@~19.3.0 (+7 more)

### Community 113 - "structured-data.ts"
Cohesion: 0.25
Nodes (13): Metadata, address(), clip(), eventLd(), EventLike, geo(), placeLd(), PlaceLike (+5 more)

### Community 114 - "use-near.ts"
Cohesion: 0.25
Nodes (13): Big sites, byNearest(), entranceFor(), kmFmts, kmText(), metersBetween(), metersTo(), near() (+5 more)

### Community 116 - "utils/seo.ts"
Cohesion: 0.15
Nodes (17): expo-server, middleware(), MOVED, sitemap(), unstable_settings, ErrorBoundary(), FeedRoute(), generateMetadata() (+9 more)

### Community 117 - "time.ts"
Cohesion: 0.08
Nodes (43): count, dayOf(), last30Days(), picks, report, internalQuery, Change, whenLabel() (+35 more)

### Community 118 - "finder.ts"
Cohesion: 0.05
Nodes (70): BROWSER, Element, OSM_CATEGORY, page(), picture, SCHEMA, setPicture, source (+62 more)

### Community 119 - "surprise/index.tsx"
Cohesion: 0.06
Nodes (59): Mode, BannedRoute(), generateMetadata(), SaveShareRow(), useWayHome(), answers, Ask, carried() (+51 more)

### Community 120 - "brand-assets.mjs"
Cohesion: 0.14
Nodes (7): canvas(), inner(), require, require, MAP, out, seen

### Community 121 - "Touchable"
Cohesion: 0.05
Nodes (63): @expo/ui, Chip(), ChipProps, DayStrip(), DayStrip(), DayStripProps, ask(), HoldAsk (+55 more)

### Community 122 - "Visits: "Wie war's?""
Cohesion: 0.25
Nodes (8): Data, Hints, Nochmal?, Open, Privacy, The question, Visits: "Wie war's?", What an answer does

### Community 123 - "Venue dashboard screens ("Mein Place")"
Cohesion: 0.40
Nodes (4): Form kit (`@/components/form`), Routes (`src/app/manage/**` = thin files, screens live here), Screen pattern, Venue dashboard screens ("Mein Place")

### Community 124 - "filters.ts"
Cohesion: 0.08
Nodes (44): FeedRange, FilterSheet(), dayOptions(), emit(), FACT_FLAGS, Filters, Flag, FLAGS (+36 more)

### Community 125 - "env"
Cohesion: 0.05
Nodes (36): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+28 more)

### Community 126 - "guest.ts"
Cohesion: 0.11
Nodes (22): device, answers, device, UNKNOWN, usePlanActions(), Birth, birthYears(), parseBirth() (+14 more)

### Community 127 - "convex_generated_server_queryctx"
Cohesion: 0.14
Nodes (20): lookup(), MAX_MANY, MAX_WALK_S, Near, NEAR_M, nearby(), oneToManyUrl(), Spot (+12 more)

### Community 128 - "plan-tray.ts"
Cohesion: 0.16
Nodes (16): TabsLayout(), unstable_settings, WebTabs(), useAddToPlan(), byKind(), listeners, places, PLAN_MAX (+8 more)

### Community 129 - "api-diff.test.mjs"
Cohesion: 0.11
Nodes (15): baseline, baselinePath, { breaking, info }, current, entries, root, accepts(), diffApi() (+7 more)

### Community 130 - "round/page.tsx"
Cohesion: 0.15
Nodes (30): MEET_LEAD_DEFAULT, SIGNS, 4. Client performance (React Native and web), Low, Medium, ScreenMessage(), useGoBack(), Group() (+22 more)

### Community 131 - "Error reports (GlitchTip)"
Cohesion: 0.40
Nodes (5): Error reports (GlitchTip), Not covered, Setting it up, Source maps (open), What a report holds, and what never does

### Community 132 - "app-links.ts"
Cohesion: 0.18
Nodes (16): EveningRoute(), generateMetadata(), EventRoute(), generateMetadata(), generateMetadata(), plannerOf(), VoteRoute(), eveningTitle() (+8 more)

### Community 133 - "en.ts"
Cohesion: 0.16
Nodes (11): en, Strings, en, de, en, de, en, de (+3 more)

### Community 134 - "convex/card.tsx"
Cohesion: 0.18
Nodes (14): day, og, PAGES, photo(), Poster(), ready, render, require (+6 more)

### Community 135 - "+html.tsx"
Cohesion: 0.20
Nodes (9): @expo-google-fonts/dm-sans@^0.4.2, @expo-google-fonts/unbounded@^0.4.1, @expo-google-fonts/dm-sans, @expo-google-fonts/unbounded, FONT_CSS, FONTS, has(), Root() (+1 more)

### Community 136 - "Ranking: what gets to whom"
Cohesion: 0.29
Nodes (7): Admin, Measuring it, Not built yet, Principle, Ranking: what gets to whom, What the user sees (Entdecken), Where it runs

### Community 137 - "scripts"
Cohesion: 0.18
Nodes (11): scripts, android, api:check, api:save, deploy:backend, ios, kill:expo, lint (+3 more)

### Community 138 - "version-check.mjs"
Cohesion: 0.26
Nodes (9): isExpoServer(), mine, servers, git(), isSemver(), main(), SHIPS, ships() (+1 more)

### Community 139 - "social/index.ts"
Cohesion: 0.17
Nodes (8): de, en, de, en, de, en, de, en

### Community 140 - "lib/stock.ts"
Cohesion: 0.18
Nodes (15): fromCommons(), Meta, Page, pickStock(), plain(), searchUrl(), termFor(), TERMS (+7 more)

### Community 141 - "Platforms — iOS, Android, Web"
Cohesion: 0.33
Nodes (6): Liquid Glass rules, Material 3 Expressive rules (Android), Navigation structure, Platform targets, Platforms — iOS, Android, Web, Web rules

### Community 143 - "System Integration"
Cohesion: 0.22
Nodes (9): Build mode, MVP: baseline, MVP: home-screen widgets, MVP: Live Activities (iOS) / Live Updates (Android), Permissions etiquette, Post-MVP (documented, not built), Quick actions (built 2026-11-27), System Integration (+1 more)

### Community 144 - "sign.ts"
Cohesion: 0.33
Nodes (8): daySign(), hmac(), liveCode(), SIGN_COLORS, SignColor, TICK_MS, tickSlot(), WORDS

### Community 145 - "round-core.ts"
Cohesion: 0.15
Nodes (20): LIVE_NAME, liveEndsAt(), liveWindow(), parseRoundPush(), roundLivePayload(), RoundLiveState, safe(), state (+12 more)

### Community 146 - "1. Android"
Cohesion: 0.13
Nodes (17): 1.1 Blockers, 1.2 Major, 1.3 Minor, 1.4 Polish and possible, 1. Android, 2.1 Blockers, 2.2 Major, 2.3 Minor (+9 more)

### Community 147 - "i18n/index.ts"
Cohesion: 0.06
Nodes (110): api, Roles, expo-linking, expo-router, react, react-native, react-native-reanimated, react-native-safe-area-context (+102 more)

### Community 148 - "round-live.android.ts"
Cohesion: 0.18
Nodes (19): parseRoundData(), parseRoundSaved(), ROUND_STORE_KEY, RoundSaved, validState(), endRoundLive(), handleRoundPush(), hasSlot() (+11 more)

### Community 149 - "Motion & Haptics"
Cohesion: 0.15
Nodes (13): 1. Should it animate?, 2. Tokens, 3. Transitions, 4. Press & gesture feedback, 5. Haptics, 6. Reduced motion & accessibility, 7. Performance rules, Delight moments (+5 more)

### Community 150 - "UI consistency: what is still open (2026-11-26)"
Cohesion: 0.33
Nodes (6): Layering, Look or behaviour that changed as a side effect (decide: keep or restore), Needs a look on a real device (iOS 26, an older iOS, Android, web; light and dark), Spec still ahead of the code, Tokens still missing, UI consistency: what is still open (2026-11-26)

### Community 152 - "program.tsx"
Cohesion: 0.16
Nodes (15): groupProgram(), isLive(), ProgramDay, Slot, slotEnd(), slots, useNow(), dayFmt (+7 more)

### Community 153 - "Design System — Index & Rules"
Cohesion: 0.22
Nodes (9): Design System — Index & Rules, Named anti-patterns (reject in review), Owner decisions (2026-11-25), Owner decisions (2026-11-26), Owner decisions (2026-11-27), Personality, Review checklist (before calling a screen done), The golden rules (+1 more)

### Community 154 - "updates"
Cohesion: 0.18
Nodes (10): patterns, expo, interval, updates, directory, groups, open-pull-requests-limit, package-ecosystem (+2 more)

### Community 155 - "lib/hours.ts"
Cohesion: 0.18
Nodes (16): Clock, clock, covers(), Hours, HoursState, hoursState(), minuteOf(), minutes() (+8 more)

### Community 156 - "Search and link previews"
Cohesion: 0.33
Nodes (6): Preview pictures, Search and link previews, Shortcuts and open points, Sitemap and robots, Structured data, What is indexed

### Community 157 - "convex/transit.ts"
Cohesion: 0.10
Nodes (43): round3(), start, BOX, connection(), direct(), geocodeUrl(), GeoHit, inArea() (+35 more)

### Community 158 - "liveActivityKit"
Cohesion: 0.32
Nodes (6): liveActivityKit(), firstToken(), done(), getFactory(), register(), start()

### Community 159 - "error-reports.ts"
Cohesion: 0.13
Nodes (12): config, { getSentryExpoConfig }, waiting, @sentry/react-native@~8.28.1, @sentry/react-native, errorOptions, early, hold() (+4 more)

### Community 160 - "manage/hours.tsx"
Cohesion: 0.57
Nodes (6): formatExceptions(), formatRanges(), parseExceptions(), parseRanges(), DAYS, useHours()

### Community 161 - "content/program.ts"
Cohesion: 0.53
Nodes (4): addDays(), TierProblem, tierProblems(), weekStartOf()

### Community 162 - "Presse & Posts — articles and Instagram/TikTok posts"
Cohesion: 0.33
Nodes (6): How the preview is read (no key), Not built, Presse & Posts — articles and Instagram/TikTok posts, Risks, What people see, Who adds links

### Community 163 - "web-server.mjs"
Cohesion: 0.13
Nodes (16): RFC-9110, cacheControl(), COMPRESSIBLE, etagOf(), notModified(), pickEncoding(), brotli, client (+8 more)

### Community 164 - "document-title.tsx"
Cohesion: 0.40
Nodes (5): DocumentTitle(), focusRestored(), Ref, titleOf(), SheetModal()

### Community 165 - "api.js"
Cohesion: 0.03
Nodes (100): b64url(), bearer(), liveActivity, post(), b64url(), decodePlay(), googleToken(), allowedRedirectOrigins (+92 more)

### Community 166 - "haptics-android.ts"
Cohesion: 0.47
Nodes (4): AndroidHaptic, androidHaptic(), table, droid()

### Community 168 - "server.d.ts"
Cohesion: 0.25
Nodes (6): ActionCtx, DatabaseReader, DatabaseWriter, Env, MutationCtx, QueryCtx

### Community 170 - "finder.ts"
Cohesion: 0.08
Nodes (42): gemini(), overpass(), read, sha(), backed(), cents(), clean(), decode() (+34 more)

### Community 171 - "MAIL.md"
Cohesion: 0.40
Nodes (4): Mail, One shape, The logo, The mails

### Community 172 - "AdminContent"
Cohesion: 0.60
Nodes (3): AdminContentRoute(), AdminPlaceRoute(), AdminContent()

### Community 173 - "Picks"
Cohesion: 0.11
Nodes (17): isAllAges(), Ask, ASKS, Event, heroProofs(), Proof, got(), Categorised (+9 more)

### Community 174 - "android"
Cohesion: 0.50
Nodes (4): exclude, android, expo, autolinking

### Community 176 - "Age & alcohol"
Cohesion: 0.50
Nodes (4): Age & alcohol, Data, Open, Rules

### Community 178 - "AGENTS.md"
Cohesion: 0.29
Nodes (6): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules, Link

### Community 180 - "tip-anchor/index.ts"
Cohesion: 0.15
Nodes (11): HeimwegLive, HeimwegLiveNative, materialColor(), native, native, TipAnchorProps, TipSpec, expo@~58.1.0 (+3 more)

### Community 183 - "dataModel.d.ts"
Cohesion: 0.40
Nodes (4): DataModel, Doc, Id, TableNames

### Community 185 - "knip.json"
Cohesion: 0.50
Nodes (3): entry, project, $schema

### Community 188 - "utils/funnel.ts"
Cohesion: 0.29
Nodes (8): PICK_KINDS, PICK_STEPS, PickKind, pickReport(), pickStep(), FUNNEL_STEPS, FunnelStep, shown

## Knowledge Gaps
- **12 isolated node(s):** `RFC-1918`, `pendingConfirm`, `RFC-9110`, `RFC-5322`, `glyphs` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1380 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **24 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `convex` connect `feed.ts` to `Section`, `users.ts`, `round/page.tsx`, `convex/card.tsx`, `deal-box.tsx`, `convex/rounds.ts`, `use-share-plan.ts`, `ListRow`, `Swap`, `form.tsx`, `convex/visits.ts`, `i18n/index.ts`, `useRun`, `near.tsx`, `convex/admin.ts`, `package.json`, `convex/transit.ts`, `finds.ts`, `Building blocks`, `Button`, `plans/index.tsx`, `@convex-dev/auth`, `convex/series.ts`, `api.js`, `server.d.ts`, `categoryColor`, `place/index.tsx`, `dataModel.d.ts`, `screens/manage/admin/queue.tsx`, `utils/seo.ts`, `use-nudge.ts`, `convex/team.ts`, `redemptions.ts`, `load-test.mjs`, `plans.ts`, `convex/manage.ts`, `report-sheet.tsx`, `ThemedText`, `store`, `use-heimweg.ts`, `round-live-sync.tsx`, `mine.tsx`, `shell.tsx`, `homeReminders.ts`, `app/_layout.tsx`, `rank.ts`, `feed/index.tsx`, `push.ts`, `use-visit-hint.ts`, `share/index.tsx`, `time.ts`, `finder.ts`, `surprise/index.tsx`, `Touchable`, `filters.ts`, `guest.ts`, `convex_generated_server_queryctx`?**
  _High betweenness centrality (0.149) - this node is a cross-community bridge._
- **What connects `RFC-1918`, `pendingConfirm`, `RFC-9110` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Section` be split into smaller, more focused modules?**
  _Cohesion score 0.07066589011842361 - nodes in this community are weakly interconnected._
- **Why does `t` connect `t` to `plan-tray.ts`, `Section`, `round/page.tsx`, `app-links.ts`, `deal-box.tsx`, `use-share-plan.ts`, `ListRow`, `Swap`, `form.tsx`, `1. Android`, `i18n/index.ts`, `format.ts`, `round-live.android.ts`, `round-live.ios.ts`, `useRun`, `program.tsx`, `Building blocks`, `Button`, `plans/index.tsx`, `manage/hours.tsx`, `endOf`, `categoryColor`, `AdminContent`, `legal/index.tsx`, `place/index.tsx`, `screens/manage/admin/queue.tsx`, `utils/seo.ts`, `use-nudge.ts`, `map/index.tsx`, `theme.ts`, `report-sheet.tsx`, `ThemedText`, `heimweg.android.ts`, `use-heimweg.ts`, `mine.tsx`, `shell.tsx`, `app/_layout.tsx`, `feed/index.tsx`, `push.ts`, `share/index.tsx`, `entry.ts`, `utils/seo.ts`, `surprise/index.tsx`, `Touchable`, `filters.ts`, `guest.ts`?**
  _High betweenness centrality (0.082) - this node is a cross-community bridge._
- **Should `users.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10685249709639953 - nodes in this community are weakly interconnected._
- **Why does `Components — one of each` connect `t` to `shell.tsx`, `plans/index.tsx`, `SITE.md`, `Building blocks`?**
  _High betweenness centrality (0.035) - this node is a cross-community bridge._
- **Should `expo` be split into smaller, more focused modules?**
  _Cohesion score 0.045454545454545456 - nodes in this community are weakly interconnected._