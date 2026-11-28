# Graph Report - chems  (2026-11-28)

## Corpus Check
- 606 files · ~445,158 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 10 file(s) not represented in the graph (top: (none) 5, .podspec 2, .example 1)

## Summary
- 4124 nodes · 16849 edges · 154 communities (132 shown, 22 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 409 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `6c174178`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- expo-router
- admin/place.tsx
- PRODUCT.md
- expo
- backend
- Product Brief — "Chems" (working title)
- hero.tsx
- convex/notify.ts
- web-server.mjs
- tsconfig.json
- build5.py
- mine.tsx
- Welcome to your Expo app 👋
- convex/admin.ts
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
- Appear
- build4.py
- event-card.tsx
- access.ts
- convex/lists.ts
- react
- lib/surprise.ts
- site/motion.tsx
- format.ts
- manage/team.tsx
- report-sheet.tsx
- theme.ts
- server.js
- lib/program.ts
- build7.py
- guest.ts
- use-near.ts
- Logo — mitda
- Transit — "Wie komm ich heim?"
- Architecture (proposal)
- TipAnchorView
- Weather-aware Suggestions
- HeimwegLiveModule.kt
- build6.py
- legal/index.tsx
- components/hours.tsx
- with
- with
- event-map.web.tsx
- convex/hype.ts
- lib/again.ts
- i18n/index.ts
- TipAnchorView
- Venue & Admin Dashboard ("Mein Place")
- { signOut, refreshSession, isAuthenticated }
- Button
- app-store.web.ts
- Product Marketing Context — mitda
- server.d.ts
- Visits: "Wie war's?"
- ThemedText
- redemptions.ts
- Section
- start.ts
- Data Model (proposal)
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
- t
- HeimwegNotifier.kt
- Hype: social proof without numbers
- manage/index.ts
- en.ts
- timetable
- heimweg.android.ts
- reminder.ts
- social/index.ts
- utils/near.ts
- way-home.test.ts
- use-heimweg.ts
- Legal texts
- feed/index.tsx
- plans/index.tsx
- board.tsx
- sign.ts
- use-nudge.ts
- Motion & Haptics
- convex/card.tsx
- .mcp.json
- utils/funnel.ts
- ManageEvents
- run.sh
- convex/manage.ts
- useStackScreenOptions
- Social
- components/motion.tsx
- Launch checklist — mitda
- mirror.ts
- lib/taste.ts
- UI consistency: what is still open (2026-11-26)
- Swap
- picks-filter.ts
- event/index.tsx
- brand-assets.mjs
- convex/links.ts
- site-shot.mjs
- dataModel.d.ts
- Platforms — iOS, Android, Web
- site/get.tsx
- Venue dashboard screens ("Mein Place")
- The public site: start page, about, venues
- alcohol.ts
- heimweg.ios.ts
- lib/live.ts
- utils/tips.ts
- attestNode.ts
- devDependencies
- Ranking: what gets to whom
- app/_layout.tsx
- Sharing & Voting
- Mail
- lib/stock.ts
- plans.ts
- scripts
- osmHours.ts
- formatEuro
- authReturn.test.ts
- i18n/hours.ts
- i18n/near.ts
- i18n/report.ts
- pull.test.ts
- i18n/visits.ts
- i18n/calendar.ts
- Button
- well-known.mjs
- ZoomHero
- i18n/links.ts
- updates
- lib/hours.ts
- tonight.ts

## God Nodes (most connected - your core abstractions)
1. `t` - 496 edges
2. `ThemedText()` - 249 edges
3. `Button()` - 186 edges
4. `convex` - 156 edges
5. `react` - 155 edges
6. `expo-router` - 142 edges
7. `react-native` - 141 edges
8. `Section()` - 140 edges
9. `Appear()` - 135 edges
10. `space` - 122 edges

## Surprising Connections (you probably didn't know these)
- `Data` --references--> `removeUser()`  [INFERRED]
  docs/tech/SOCIAL.md → convex/users.ts
- `Deals` --references--> `locationVerdict()`  [INFERRED]
  docs/tech/SECURITY.md → convex/lib/redeem.ts
- `6. Reduced motion & accessibility` --references--> `useStackScreenOptions()`  [INFERRED]
  docs/design/MOTION.md → src/constants/theme.ts
- `Reports` --references--> `reportItem()`  [INFERRED]
  docs/tech/LEGAL.md → src/components/legal.tsx
- `What people see` --references--> `LinkRail()`  [INFERRED]
  docs/tech/LINKS.md → src/components/link-card.tsx

## Import Cycles
- None detected.

## Communities (154 total, 22 thin omitted)

### Community 0 - "expo-router"
Cohesion: 0.08
Nodes (49): AdminContentRoute(), AdminDropRoute(), AdminLogRoute(), AdminOrganizerRoute(), AdminPlaceRoute(), AdminContent(), dots(), HIDE_REASONS (+41 more)

### Community 1 - "admin/place.tsx"
Cohesion: 0.08
Nodes (42): AWARENESS, AwarenessKey, TIERS, Admin screens, ManagePlaceRoute(), MenuPill(), LatLng, Picture() (+34 more)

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
Cohesion: 0.14
Nodes (19): siteHero, stickerTilt, aspect, fit, Hero(), hm(), Lines(), paused (+11 more)

### Community 7 - "convex/notify.ts"
Cohesion: 0.08
Nodes (35): audience(), flush, isPublic(), stateOf(), Change, changeOf(), DEBOUNCE_MS, Known (+27 more)

### Community 8 - "web-server.mjs"
Cohesion: 0.22
Nodes (6): client, { createRequestHandler }, dist, expo, port, TYPES

### Community 9 - "tsconfig.json"
Cohesion: 0.20
Nodes (9): expo/tsconfig.base, compilerOptions, allowImportingTsExtensions, paths, strict, extends, include, @/assets/* (+1 more)

### Community 10 - "build5.py"
Cohesion: 0.12
Nodes (22): add(), ang(), cap(), finger(), hand(), left_n(), lerp(), mark() (+14 more)

### Community 11 - "mine.tsx"
Cohesion: 0.12
Nodes (26): expo-constants@~58.0.16, expo-notifications@~58.1.10, expo-constants, expo-notifications, FollowingScreen(), SavedScreen(), segment, SettingsScreen() (+18 more)

### Community 12 - "Welcome to your Expo app 👋"
Cohesion: 0.29
Nodes (6): Get a fresh project, Get started, Join the community, Learn more, Other setup steps, Welcome to your Expo app 👋

### Community 13 - "convex/admin.ts"
Cohesion: 0.04
Nodes (105): allPlaces(), approveAllFrom, auditLog, EVENT_STATUSES, hide, nameOf(), organizers, pinOf() (+97 more)

### Community 14 - "plan-tray.ts"
Cohesion: 0.27
Nodes (8): byKind(), listeners, places, PLAN_MAX, planKinds(), toggle(), togglePlan(), tray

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
Nodes (81): dependencies, convex@^1.51.0, @convex-dev/auth@^2.1.0, @expo/app-integrity@^58.0.2, expo-application@~58.1.2, expo-calendar@~58.0.8, expo-clipboard@~58.0.4, expo-dev-client@~58.0.22 (+73 more)

### Community 19 - "ref_node_assert"
Cohesion: 0.08
Nodes (15): known, T, D, NotifyKind, KINDS, Listed, plain(), sameName() (+7 more)

### Community 21 - "Auth & Accounts"
Cohesion: 0.18
Nodes (11): Account deletion, Auth & Accounts, Backend requirement, Buttons per platform, Deployment env vars (`npx convex env set …`), Email limits, Flows, Nudge (+3 more)

### Community 22 - "convex/alerts.ts"
Cohesion: 0.11
Nodes (32): activations(), check, cleanup, perPlace(), self, Activation, Alert, atLimit() (+24 more)

### Community 24 - "api.d.ts"
Cohesion: 0.04
Nodes (115): approveRequest, deleteUser, b64url(), bearer(), liveActivity, post(), challenge, consume (+107 more)

### Community 25 - "Appear"
Cohesion: 0.08
Nodes (53): AdminLinksRoute(), ManageActivityRoute(), ManageTeamRoute(), Section(), openLink(), sourceText(), Appear(), Pop() (+45 more)

### Community 26 - "build4.py"
Cohesion: 0.11
Nodes (30): bounds(), curve(), D(), ellipse(), from_d(), grow(), line(), roundoff() (+22 more)

### Community 27 - "event-card.tsx"
Cohesion: 0.23
Nodes (32): fitsAge(), Building blocks, Badge(), Distance(), SwipeAction(), leadCard, useNearText(), phaseLabel() (+24 more)

### Community 28 - "access.ts"
Cohesion: 0.17
Nodes (19): HOUSE_NAME, isClaimable(), RANK, requireRole(), Role, roleCovers(), TRUST_AFTER, isLastOwner() (+11 more)

### Community 29 - "convex/lists.ts"
Cohesion: 0.08
Nodes (52): crewOf(), list, notifyPlan, remove, signals, votesOf(), add, drop() (+44 more)

### Community 30 - "react"
Cohesion: 0.06
Nodes (52): api, expo-router, react, FollowRoute(), againFmt, Deal, SIGN_IN, MaxContentWidth (+44 more)

### Community 31 - "lib/surprise.ts"
Cohesion: 0.07
Nodes (30): build(), Candidate, Evening, Options, Placed, placeStopType(), random(), Relax (+22 more)

### Community 32 - "site/motion.tsx"
Cohesion: 0.06
Nodes (47): expo-image, generateMetadata(), generateMetadata(), brandBody, brandBodyBold, brandSurface, categoryColors, CategoryFamily (+39 more)

### Community 33 - "format.ts"
Cohesion: 0.08
Nodes (28): @expo/ui, ChipProps, DayStrip(), DayStrip(), DayStripProps, Frame, Edge, EdgeMask() (+20 more)

### Community 34 - "manage/team.tsx"
Cohesion: 0.17
Nodes (16): oauth(), ProviderButtons(), StatusLine(), ImageSection(), isImageLink(), Source, Role, ROLES (+8 more)

### Community 35 - "report-sheet.tsx"
Cohesion: 0.26
Nodes (12): checkReport(), EMAIL_MAX, isEmail(), NO_HOURS, NOT_HELD, NOTE_MAX, ONLY, Reason (+4 more)

### Community 36 - "theme.ts"
Cohesion: 0.05
Nodes (99): expo-glass-effect, expo-web-browser, react-native, react-native-reanimated, react-native-safe-area-context, cardSurface, fade, DetailScroll (+91 more)

### Community 37 - "server.js"
Cohesion: 0.06
Nodes (84): offer, app, get, eventRow(), eventsIn(), list, myFollows(), placeRow() (+76 more)

### Community 38 - "lib/program.ts"
Cohesion: 0.29
Nodes (6): groupProgram(), isLive(), ProgramDay, Slot, slotEnd(), slots

### Community 39 - "build7.py"
Cohesion: 0.11
Nodes (15): save(), svg(), word(), wordmark(), ymax(), board(), fills(), glyph() (+7 more)

### Community 40 - "guest.ts"
Cohesion: 0.10
Nodes (26): expo-clipboard, expo-linking, answers, device, fresh(), listeners, pending, useHomeStop() (+18 more)

### Community 41 - "use-near.ts"
Cohesion: 0.15
Nodes (17): AddToCalendar(), Entry, useAddToCalendar(), enable(), initial, listeners, read(), refresh() (+9 more)

### Community 42 - "Logo — mitda"
Cohesion: 0.18
Nodes (10): Anatomy, Decided, Editing the logo, Files, Logo — mitda, Parked (backup), Rejected, Rules for the hand (owner feedback) (+2 more)

### Community 43 - "Transit — "Wie komm ich heim?""
Cohesion: 0.08
Nodes (24): leaveAt(), Build mode, MVP: baseline, MVP: home-screen widgets, MVP: Live Activities (iOS) / Live Updates (Android), Permissions etiquette, Post-MVP (documented, not built), Quick actions (built 2026-11-27) (+16 more)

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

### Community 50 - "components/hours.tsx"
Cohesion: 0.24
Nodes (12): weekGroups(), HoursPlace, HoursSection(), span(), time(), useLookUp(), notifiedNoHours(), saveNotifiedNoHours() (+4 more)

### Community 51 - "with"
Cohesion: 0.06
Nodes (32): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+24 more)

### Community 52 - "with"
Cohesion: 0.08
Nodes (25): env, runs-on, steps, timeout-minutes, EXPO_PUBLIC_CONVEX_HTTP_URL, EXPO_PUBLIC_CONVEX_SITE_URL, EXPO_PUBLIC_CONVEX_URL, EXPO_PUBLIC_WEB_URL (+17 more)

### Community 53 - "event-map.web.tsx"
Cohesion: 0.07
Nodes (57): Brand — mitda, Category colours (owner, 2026-11-27), Colour, Mail (2026-11-28), Name & line, Open, Personality, Reference look: web voting page (+49 more)

### Community 54 - "convex/hype.ts"
Cohesion: 0.14
Nodes (18): recompute, tonight(), Entry, FLOOR, HALF_LIFE, HYPE, Hype, HypeOverride (+10 more)

### Community 55 - "lib/again.ts"
Cohesion: 0.08
Nodes (35): again(), AHEAD, Candidate, Liked, LikedPlace, MAX, night(), Option (+27 more)

### Community 56 - "i18n/index.ts"
Cohesion: 0.15
Nodes (18): ErrorBoundary(), ErrorBoundary(), ErrorBoundary(), ErrorBoundary(), FeedRoute(), ErrorBoundary(), MapRoute(), ErrorBoundary() (+10 more)

### Community 58 - "Venue & Admin Dashboard ("Mein Place")"
Cohesion: 0.13
Nodes (15): Assumptions to validate, Awareness signals, Data, Flows, House organizer, Known limits (v2), New code, Not in v1 (and why) (+7 more)

### Community 60 - "Button"
Cohesion: 0.07
Nodes (86): Programm (event form), ManageDealRoute(), ManageDealNewRoute(), ManageEventRoute(), ManageEventNewRoute(), ManageSeriesRoute(), ManageSeriesNewRoute(), Caption() (+78 more)

### Community 62 - "Product Marketing Context — mitda"
Cohesion: 0.12
Nodes (17): Age & alcohol in marketing, Brand Voice, Changelog, Competitive Landscape, Customer Language, Differentiation, Goals, Learnings (+9 more)

### Community 63 - "server.d.ts"
Cohesion: 0.25
Nodes (6): ActionCtx, DatabaseReader, DatabaseWriter, Env, MutationCtx, QueryCtx

### Community 64 - "Visits: "Wie war's?""
Cohesion: 0.29
Nodes (7): Data, Hints, Open, Privacy, The question, Visits: "Wie war's?", What an answer does

### Community 65 - "ThemedText"
Cohesion: 0.09
Nodes (55): AvatarStack(), Icon(), LinkCard(), KindPill(), Media(), More(), ProviderButton(), StubTile() (+47 more)

### Community 66 - "redemptions.ts"
Cohesion: 0.09
Nodes (51): deviceStatus(), activated(), addDays(), checkId(), CLAIM_MS, dealCap(), DealRules, Fix (+43 more)

### Community 67 - "Section"
Cohesion: 0.09
Nodes (50): ManageClaimRoute(), ManageEventsRoute(), ManageHomeRoute(), ManageRedemptionsRoute(), ManageSeriesListRoute(), ListRow(), reviewBadge(), LegalNote() (+42 more)

### Community 68 - "start.ts"
Cohesion: 0.31
Nodes (6): middleware(), MOVED, unstable_settings, SEEN_COOKIE, seenBefore(), startRedirect()

### Community 69 - "Data Model (proposal)"
Cohesion: 0.33
Nodes (6): Core entities, Data Model (proposal), Deal, Opening hours, Programme, Visibility rules

### Community 70 - "de.ts"
Cohesion: 0.17
Nodes (10): de, de, en, Strings, de, en, de, en (+2 more)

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
Cohesion: 0.12
Nodes (48): Screens, Pages, BlockedRoute(), generateMetadata(), ErrorBoundary(), generateMetadata(), NotFound(), generateMetadata() (+40 more)

### Community 77 - "cut_saxony.py"
Cohesion: 0.26
Nodes (8): cut(), stop_times(), fields(), inside(), rows(), write(), CutSaxony, table()

### Community 78 - "use-tonight.ts"
Cohesion: 0.33
Nodes (9): DealBox(), Busy, dealState(), Window, dealTerms(), Offer, setOffer(), startsInMin() (+1 more)

### Community 79 - "Testing on real devices (no developer accounts)"
Cohesion: 0.33
Nodes (5): Android: local build on Windows, Checking the standalone (Release) app without a phone, Daily loop (both platforms), iOS: GitHub Actions + Feather, Testing on real devices (no developer accounts)

### Community 80 - "t"
Cohesion: 0.05
Nodes (82): Shared layer: gaps found during migration, 5. Haptics, Component map, BannedRoute(), HoursThanksRoute(), generateMetadata(), InviteRoute(), generateMetadata() (+74 more)

### Community 82 - "Hype: social proof without numbers"
Cohesion: 0.11
Nodes (18): Admin, Deals, Deliberately not built, Heute was los, How "hyped" is decided, Hype: social proof without numbers, Live signals, Not built (+10 more)

### Community 83 - "manage/index.ts"
Cohesion: 0.08
Nodes (16): de, en, de, en, de, en, de, en (+8 more)

### Community 84 - "en.ts"
Cohesion: 0.16
Nodes (11): en, de, en, en, de, en, de, en (+3 more)

### Community 85 - "timetable"
Cohesion: 0.12
Nodes (16): sn, geocoding, osm, osr_footpath, reverse_geocoding, url, path, rt (+8 more)

### Community 86 - "heimweg.android.ts"
Cohesion: 0.07
Nodes (38): Shortcuts and open points, Where it lives (grouping), config, { getDefaultConfig }, waiting, HeimwegLive, HeimwegLiveNative, expo@~58.1.0 (+30 more)

### Community 87 - "reminder.ts"
Cohesion: 0.06
Nodes (74): attachLiveActivity, check, create, drop, expire, forgetActivity, latLng, liveIos() (+66 more)

### Community 88 - "social/index.ts"
Cohesion: 0.17
Nodes (8): de, en, de, en, de, en, de, en

### Community 89 - "utils/near.ts"
Cohesion: 0.35
Nodes (9): Big sites, byNearest(), entranceFor(), metersBetween(), metersTo(), onSite(), rad(), markt (+1 more)

### Community 90 - "way-home.test.ts"
Cohesion: 0.27
Nodes (7): leave(), HomeCheck, homeCheck(), LEAVE_BUFFER_MS, MIN_EVENING_MS, last, NOW

### Community 91 - "use-heimweg.ts"
Cohesion: 0.21
Nodes (13): get, toHeimwegState(), canRemind(), connectionOf(), load(), Ref, saveRef(), useHeimweg() (+5 more)

### Community 92 - "Legal texts"
Cohesion: 0.40
Nodes (5): Decisions (owner, 2026-11-26), Legal texts, Open before launch, Reports, What the texts cover, and why

### Community 93 - "feed/index.tsx"
Cohesion: 0.06
Nodes (73): FeedRange, ErrorBoundary(), SearchRoute(), SectionHeader(), Chip(), IconButton(), useFadeThrough(), LocateButton() (+65 more)

### Community 94 - "plans/index.tsx"
Cohesion: 0.08
Nodes (55): isTonight(), minutesUntil(), Motion vocabulary, expo-symbols, Spotlight(), RollingNumber(), ScreenTitle(), TitledScreen() (+47 more)

### Community 95 - "board.tsx"
Cohesion: 0.20
Nodes (16): siteBoard, FeedItem, Board(), flaps(), head, line, quiet, Row() (+8 more)

### Community 96 - "sign.ts"
Cohesion: 0.29
Nodes (10): daySign(), hmac(), liveCode(), SIGN_COLORS, SignColor, TICK_MS, tickSlot(), WORDS (+2 more)

### Community 97 - "use-nudge.ts"
Cohesion: 0.31
Nodes (9): NudgeRoute(), Nudge(), nudgeState(), saveNudgeState(), canNudge(), dismissed(), NUDGE_TRIGGERS, NudgeState (+1 more)

### Community 98 - "Motion & Haptics"
Cohesion: 0.17
Nodes (12): 1. Should it animate?, 2. Tokens, 3. Transitions, 4. Press & gesture feedback, 6. Reduced motion & accessibility, 7. Performance rules, Delight moments, Motion & Haptics (+4 more)

### Community 99 - "convex/card.tsx"
Cohesion: 0.31
Nodes (7): euro(), ready, render, require, time, DM_SANS_600, UNBOUNDED_800

### Community 101 - "utils/funnel.ts"
Cohesion: 0.23
Nodes (11): PICK_KINDS, PICK_STEPS, PickKind, pickReport(), pickStep(), Pick counts, FunnelStep, shown (+3 more)

### Community 102 - "ManageEvents"
Cohesion: 0.48
Nodes (5): addDays(), cityDate(), TierProblem, tierProblems(), weekStartOf()

### Community 103 - "run.sh"
Cohesion: 0.83
Nodes (3): serve(), run.sh script, update()

### Community 104 - "convex/manage.ts"
Cohesion: 0.05
Nodes (107): decide(), updatePlace, banUser, createPlace, updateOrganizer, eventChanged(), announce(), audit() (+99 more)

### Community 105 - "useStackScreenOptions"
Cohesion: 0.10
Nodes (20): Components — one of each, Feedback: one rule per outcome, Native adoptions (iOS), Sheet, Design System — Index & Rules, Named anti-patterns (reject in review), Owner decisions (2026-11-25), Owner decisions (2026-11-26) (+12 more)

### Community 106 - "Social"
Cohesion: 0.15
Nodes (13): Changes to events, Code, Crew, Data, Friend signals, Listen, Look, Offene Runde (+5 more)

### Community 108 - "components/motion.tsx"
Cohesion: 0.15
Nodes (17): Motion vocabulary, fadeIn, fadeOut, skeletonOut, slide, soft, Spring, SpringBuilder (+9 more)

### Community 109 - "Launch checklist — mitda"
Cohesion: 0.17
Nodes (12): 0. Order, 1. What to buy, 2. Free accounts and registrations, 3. Legal, 4. Production server, 5. App and repo changes for production, 6. Store listings, 7. Content (+4 more)

### Community 110 - "mirror.ts"
Cohesion: 0.08
Nodes (29): count, dayOf(), last30Days(), picks, report, imageType(), termFor(), backfill (+21 more)

### Community 111 - "lib/taste.ts"
Cohesion: 0.43
Nodes (5): WEIGHT, TASTE_FULL, tasteOf(), TasteSignal, weight()

### Community 112 - "UI consistency: what is still open (2026-11-26)"
Cohesion: 0.33
Nodes (6): Layering, Look or behaviour that changed as a side effect (decide: keep or restore), Needs a look on a real device (iOS 26, an older iOS, Android, web; light and dark), Spec still ahead of the code, Tokens still missing, UI consistency: what is still open (2026-11-26)

### Community 113 - "Swap"
Cohesion: 0.09
Nodes (41): expo-status-bar, AppAuthReturn(), MagicLinkRoute(), RedeemRoute(), Card(), Swap(), PageTitle(), Stepper() (+33 more)

### Community 114 - "picks-filter.ts"
Cohesion: 0.11
Nodes (23): sitePicks, bobs, cluster, ADULT, Categorised, Pick, PICKS, SHELF (+15 more)

### Community 116 - "event/index.tsx"
Cohesion: 0.13
Nodes (44): dealFor(), PlaceRoute(), AwarenessList(), ActionBar(), DecisionLine(), DetailEyebrow(), DetailFooter(), DetailPage() (+36 more)

### Community 117 - "brand-assets.mjs"
Cohesion: 0.22
Nodes (4): canvas(), inner(), require, require

### Community 118 - "convex/links.ts"
Cohesion: 0.08
Nodes (50): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules, fetchableUrl(), cleanLink(), decodeEntities() (+42 more)

### Community 119 - "site-shot.mjs"
Cohesion: 0.18
Nodes (5): lock, [path = 'hallo', out = 'shot.png', ...rest], proc, profile, [w, h, y, wait]

### Community 120 - "dataModel.d.ts"
Cohesion: 0.40
Nodes (4): DataModel, Doc, Id, TableNames

### Community 121 - "Platforms — iOS, Android, Web"
Cohesion: 0.33
Nodes (6): Liquid Glass rules, Material 3 Expressive rules (Android), Navigation structure, Platform targets, Platforms — iOS, Android, Web, Web rules

### Community 122 - "site/get.tsx"
Cohesion: 0.10
Nodes (33): After the answer: the offer, Android: the plan rides through Play, App banner: the rest of the web app, Conversion: from the vote link to the app, Funnel, `/get`: the smart link, Link preview and smart banner, Store links: two env vars (+25 more)

### Community 123 - "Venue dashboard screens ("Mein Place")"
Cohesion: 0.40
Nodes (4): Form kit (`@/components/form`), Routes (`src/app/manage/**` = thin files, screens live here), Screen pattern, Venue dashboard screens ("Mein Place")

### Community 124 - "The public site: start page, about, venues"
Cohesion: 0.17
Nodes (12): Before launch, Counting, Layout and tokens, Motion, Poster by the clock, Proof without numbers we don't have, Rules for the copy, The public site: start page, about, venues (+4 more)

### Community 125 - "alcohol.ts"
Cohesion: 0.50
Nodes (3): BEER_WINE, guessAgeMin(), SPIRITS

### Community 126 - "heimweg.ios.ts"
Cohesion: 0.15
Nodes (23): expo-widgets, Baked, BAKED_PLACEHOLDER, HeimwegLayout(), HeimwegProps, HeimwegState, Labels, labels() (+15 more)

### Community 127 - "lib/live.ts"
Cohesion: 0.31
Nodes (9): ALMOST_GONE_MAX, ALMOST_GONE_SHARE, almostGone(), CLOSING_SOON_MIN, commitments(), dealLeft(), eventPhase(), STARTING_SOON (+1 more)

### Community 128 - "utils/tips.ts"
Cohesion: 0.19
Nodes (21): native, TipAnchor(), TipAnchorProps, TipSpec, TipSpot(), WelcomeCard(), bump(), claim() (+13 more)

### Community 129 - "attestNode.ts"
Cohesion: 0.27
Nodes (11): verify, AAGUID_DEV, AAGUID_PROD, cbor(), checkPlayVerdict(), NONCE_EXT, PlayVerdict, sha256() (+3 more)

### Community 130 - "devDependencies"
Cohesion: 0.15
Nodes (13): { defineConfig }, expoConfig, devDependencies, eslint@^9.0.0, eslint-config-expo@~58.0.4, @types/node@^26.6.10, @types/react@~19.3.0, typescript@~6.0.3 (+5 more)

### Community 131 - "Ranking: what gets to whom"
Cohesion: 0.25
Nodes (8): pickRail(), Admin, Measuring it, Not built yet, Principle, Ranking: what gets to whom, What the user sees (Entdecken), Where it runs

### Community 132 - "app/_layout.tsx"
Cohesion: 0.23
Nodes (13): Devices, convex, RootLayout(), unstable_settings, ClaimGuestVotes(), DeviceSync(), SetupGate(), ToastProvider() (+5 more)

### Community 133 - "Sharing & Voting"
Cohesion: 0.20
Nodes (10): Deep links (mitda.de), Guest voting, Measuring, Option A — vote link, Option B — image & text, Share sheet: two options, clear hierarchy, Sharing & Voting, Voting (v3, 2026-11-27) (+2 more)

### Community 134 - "Mail"
Cohesion: 0.40
Nodes (4): Mail, One shape, The logo, The mails

### Community 135 - "lib/stock.ts"
Cohesion: 0.20
Nodes (11): fromCommons(), Meta, Page, pickStock(), plain(), searchUrl(), TERMS, fill (+3 more)

### Community 136 - "plans.ts"
Cohesion: 0.09
Nodes (53): placeName(), internalMutation, authUserId(), atOn(), checkName(), checkToken(), daysAhead(), defaultAt() (+45 more)

### Community 137 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, android, ios, lint, postinstall, start, web

### Community 138 - "osmHours.ts"
Cohesion: 0.27
Nodes (9): importOsm, Range, DAYS, metres(), nameMatches(), norm(), parseOpeningHours(), range() (+1 more)

### Community 139 - "formatEuro"
Cohesion: 0.70
Nodes (3): Strings and errors, formatEuro(), parseEuro()

### Community 144 - "pull.test.ts"
Cohesion: 0.70
Nodes (3): EAGER_PULLS, EAGER_WINDOW_MS, pull()

### Community 147 - "Button"
Cohesion: 0.09
Nodes (38): Full-screen brand moments (2026-11-26), AgeRoute(), WelcomeRoute(), BrandMark(), marks, Poster(), PosterCard(), Finish (+30 more)

### Community 154 - "updates"
Cohesion: 0.18
Nodes (10): patterns, expo, interval, updates, directory, groups, open-pull-requests-limit, package-ecosystem (+2 more)

### Community 155 - "lib/hours.ts"
Cohesion: 0.16
Nodes (24): Clock, clock(), covers(), formatExceptions(), formatRanges(), HoursState, hoursState(), minuteOf() (+16 more)

## Knowledge Gaps
- **10 isolated node(s):** `RFC-5322`, `RFC-1918`, `ActivityKit`, `SwiftUI`, `TipKit` (+5 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1121 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **22 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `convex` connect `server.js` to `expo-router`, `admin/place.tsx`, `app/_layout.tsx`, `convex/notify.ts`, `plans.ts`, `mine.tsx`, `convex/admin.ts`, `convex/visits.ts`, `package.json`, `Button`, `convex/alerts.ts`, `api.d.ts`, `Appear`, `event-card.tsx`, `access.ts`, `convex/lists.ts`, `react`, `site/motion.tsx`, `manage/team.tsx`, `report-sheet.tsx`, `theme.ts`, `guest.ts`, `use-near.ts`, `components/hours.tsx`, `event-map.web.tsx`, `convex/hype.ts`, `i18n/index.ts`, `Button`, `server.d.ts`, `redemptions.ts`, `Section`, `shell.tsx`, `use-tonight.ts`, `t`, `Hype: social proof without numbers`, `reminder.ts`, `use-heimweg.ts`, `feed/index.tsx`, `plans/index.tsx`, `use-nudge.ts`, `convex/card.tsx`, `convex/manage.ts`, `components/motion.tsx`, `mirror.ts`, `Swap`, `event/index.tsx`, `convex/links.ts`, `dataModel.d.ts`, `site/get.tsx`?**
  _High betweenness centrality (0.179) - this node is a cross-community bridge._
- **What connects `RFC-5322`, `RFC-1918`, `ActivityKit` to the rest of the system?**
  _10 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `expo-router` be split into smaller, more focused modules?**
  _Cohesion score 0.08135593220338982 - nodes in this community are weakly interconnected._
- **Why does `t` connect `t` to `utils/tips.ts`, `admin/place.tsx`, `expo-router`, `app/_layout.tsx`, `hero.tsx`, `mine.tsx`, `Button`, `Appear`, `lib/hours.ts`, `event-card.tsx`, `react`, `site/motion.tsx`, `format.ts`, `manage/team.tsx`, `report-sheet.tsx`, `theme.ts`, `guest.ts`, `use-near.ts`, `legal/index.tsx`, `components/hours.tsx`, `event-map.web.tsx`, `i18n/index.ts`, `Button`, `ThemedText`, `Section`, `shell.tsx`, `use-tonight.ts`, `Hype: social proof without numbers`, `heimweg.android.ts`, `feed/index.tsx`, `plans/index.tsx`, `board.tsx`, `use-nudge.ts`, `useStackScreenOptions`, `components/motion.tsx`, `Swap`, `picks-filter.ts`, `event/index.tsx`, `site/get.tsx`, `heimweg.ios.ts`?**
  _High betweenness centrality (0.104) - this node is a cross-community bridge._
- **Should `admin/place.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.08325624421831637 - nodes in this community are weakly interconnected._
- **Why does `Brand — mitda` connect `event-map.web.tsx` to `Button`, `design/README.md`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **Should `expo` be split into smaller, more focused modules?**
  _Cohesion score 0.05128205128205128 - nodes in this community are weakly interconnected._