# Graph Report - chems  (2026-11-28)

## Corpus Check
- 595 files · ~433,113 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 10 file(s) not represented in the graph (top: (none) 5, .podspec 2, .example 1)

## Summary
- 4055 nodes · 16424 edges · 160 communities (141 shown, 19 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 401 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `d4adbdbc`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- ListRow
- image.tsx
- PRODUCT.md
- expo
- backend
- Product Brief — "Chems" (working title)
- hero.tsx
- crew/index.tsx
- web-server.mjs
- tsconfig.json
- build5.py
- prefs.ts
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
- ThemedText
- homeReminders.ts
- heimweg.ios.ts
- lib/again.ts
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
- screen-state.tsx
- convex/less.ts
- with
- with
- event-map.web.tsx
- use-home.ts
- convex/drop.ts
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
- en.ts
- ics.ts
- build2.py
- build3.py
- Context
- Age & alcohol
- shell.tsx
- cut_saxony.py
- round/index.tsx
- Testing on real devices (no developer accounts)
- i18n/index.ts
- HeimwegNotifier.kt
- Hype: social proof without numbers
- manage/index.ts
- site-shot.mjs
- timetable
- heimweg.android.ts
- reminder.ts
- social/index.ts
- lib/transit.ts
- way-home.test.ts
- use-heimweg.ts
- Legal texts
- filters.ts
- Appear
- ManageEvent
- feed/index.tsx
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
- convex/hype.ts
- Launch checklist — mitda
- lib/program.test.ts
- Brand — mitda
- UI consistency: what is still open (2026-11-26)
- screens/manage/admin/content.tsx
- picks.tsx
- event/index.tsx
- follows.ts
- convex/links.ts
- access.ts
- expo
- Platforms — iOS, Android, Web
- app-links.ts
- formatEuro
- i18n/less.ts
- Ranking: what gets to whom
- "Überrasch mich" — Evening Builder (+ Kneipentour preset)
- i18n/site.ts
- utils/tips.ts
- attestNode.ts
- devDependencies
- i18n/tips.ts
- app/_layout.tsx
- sign.ts
- i18n/calendar.ts
- story-card.tsx
- plans.ts
- scripts
- users.ts
- withNames
- store
- edit.tsx
- heimweg-core.test.ts
- AGENTS.md
- ManageDeal
- de.ts
- tonight.ts
- Button
- SaveSheet
- Motion & Haptics
- convex/card.tsx
- System Integration
- Conversion: from the vote link to the app
- Presse & Posts — articles and Instagram/TikTok posts
- updates
- components/hours.tsx
- alcohol.ts
- Social
- fixed.ts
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
- `Feedback: one rule per outcome` --references--> `useRun()`  [INFERRED]
  docs/design/COMPONENTS.md → src/hooks/use-run.ts

## Import Cycles
- None detected.

## Communities (160 total, 19 thin omitted)

### Community 0 - "ListRow"
Cohesion: 0.11
Nodes (37): Admin screens, Programm (event form), ManageTeamRoute(), ListRow(), Row(), when(), ReasonForm(), ReasonSheet() (+29 more)

### Community 1 - "image.tsx"
Cohesion: 0.27
Nodes (7): ImageState, Source, errorText(), key(), IMAGE_TYPES, MAX_IMAGE_BYTES, pickImage()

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
Nodes (17): siteHero, siteType, FeedItem, aspect, fit, hm(), Lines(), paused (+9 more)

### Community 7 - "crew/index.tsx"
Cohesion: 0.11
Nodes (29): FollowRoute(), SectionHeader(), skeletonOut, useKept(), useGate(), Bell(), EventFollowButton(), FollowButton() (+21 more)

### Community 8 - "web-server.mjs"
Cohesion: 0.08
Nodes (15): canvas(), inner(), require, require, MAP, out, seen, client (+7 more)

### Community 9 - "tsconfig.json"
Cohesion: 0.20
Nodes (9): expo/tsconfig.base, compilerOptions, allowImportingTsExtensions, paths, strict, extends, include, @/assets/* (+1 more)

### Community 10 - "build5.py"
Cohesion: 0.12
Nodes (22): add(), ang(), cap(), finger(), hand(), left_n(), lerp(), mark() (+14 more)

### Community 11 - "prefs.ts"
Cohesion: 0.24
Nodes (10): Appearance, applyAppearance(), hapticsOn(), Language, pick(), saveAppearance(), savedAppearance(), savedLanguage() (+2 more)

### Community 12 - "Welcome to your Expo app 👋"
Cohesion: 0.29
Nodes (6): Get a fresh project, Get started, Join the community, Learn more, Other setup steps, Welcome to your Expo app 👋

### Community 13 - "convex/manage.ts"
Cohesion: 0.06
Nodes (85): allPlaces(), approveAllFrom, approveRequest, auditLog, decide(), EVENT_STATUSES, hide, nameOf() (+77 more)

### Community 14 - "plan-tray.ts"
Cohesion: 0.25
Nodes (8): byKind(), clearPlan(), listeners, places, PLAN_MAX, planKinds(), toggle(), tray

### Community 15 - "convex/visits.ts"
Cohesion: 0.11
Nodes (45): nightOf(), askable(), byEvidence(), COLLECT_HOURS, dedupe(), duringEvent(), eventEnd(), forWinner() (+37 more)

### Community 16 - "TipAnchorModule.kt"
Cohesion: 0.07
Nodes (3): RichTooltip(), TipAnchorModule, TipSpecRecord

### Community 17 - "CLAUDE.md"
Cohesion: 0.40
Nodes (4): Design, graphify, Ownership, Product

### Community 18 - "package.json"
Cohesion: 0.04
Nodes (75): dependencies, convex@^1.51.0, @convex-dev/auth@^2.1.0, @expo/app-integrity@^58.0.2, expo-application@~58.1.2, expo-clipboard@~58.0.4, expo-constants@~58.0.16, expo-dev-client@~58.0.21 (+67 more)

### Community 19 - "ref_node_assert"
Cohesion: 0.10
Nodes (10): appReturnUrl(), known, T, D, manager, owner, ago(), EAGER_PULLS (+2 more)

### Community 21 - "Auth & Accounts"
Cohesion: 0.17
Nodes (12): Account deletion, Auth & Accounts, Backend requirement, Bans, Buttons per platform, Deployment env vars (`npx convex env set …`), Email limits, Flows (+4 more)

### Community 22 - "convex/alerts.ts"
Cohesion: 0.11
Nodes (33): activations(), check, cleanup, perPlace(), placeName(), self, Activation, Alert (+25 more)

### Community 24 - "api.d.ts"
Cohesion: 0.03
Nodes (120): b64url(), bearer(), liveActivity, post(), challenge, consume, enabled(), record (+112 more)

### Community 25 - "t"
Cohesion: 0.05
Nodes (50): AWARENESS, AwarenessKey, Components — one of each, Feedback: one rule per outcome, Native adoptions (iOS), Sheet, Component map, ErrorBoundary() (+42 more)

### Community 26 - "build4.py"
Cohesion: 0.11
Nodes (30): bounds(), curve(), D(), ellipse(), from_d(), grow(), line(), roundoff() (+22 more)

### Community 27 - "event-card.tsx"
Cohesion: 0.17
Nodes (38): fitsAge(), Building blocks, Code, hoursLabel(), Distance(), SwipeAction(), Zoom(), ZoomHero() (+30 more)

### Community 28 - "convex/manage.ts"
Cohesion: 0.14
Nodes (42): announce(), formState(), publishState(), Access, clearNote(), createDeal, createEvent, deal (+34 more)

### Community 29 - "convex/lists.ts"
Cohesion: 0.10
Nodes (50): crewOf(), list, notifyPlan, remove, signals, votesOf(), requireUser(), pushTo() (+42 more)

### Community 30 - "Section"
Cohesion: 0.10
Nodes (47): parseExceptions(), parseRanges(), ManagePlaceRoute(), ReportRoute(), Field(), Section(), weekday(), ReportSheet() (+39 more)

### Community 31 - "lib/surprise.ts"
Cohesion: 0.10
Nodes (23): build(), buildEvenings(), Candidate, Evening, Options, Placed, placeStopType(), random() (+15 more)

### Community 32 - "convex/stock.ts"
Cohesion: 0.15
Nodes (19): internalQuery, fromCommons(), Meta, Page, pickStock(), plain(), searchUrl(), Stock (+11 more)

### Community 33 - "ThemedText"
Cohesion: 0.07
Nodes (70): Brand colors (hook-only: `useBrand()`), Where tokens live, Stock photos, expo-web-browser, TabsLayout(), AddToCalendar(), AvatarStack(), Badge() (+62 more)

### Community 34 - "homeReminders.ts"
Cohesion: 0.12
Nodes (23): attachLiveActivity, check, create, drop, expire, forgetActivity, get, latLng (+15 more)

### Community 35 - "heimweg.ios.ts"
Cohesion: 0.14
Nodes (25): expo-widgets@~58.0.30, expo-widgets, Baked, BAKED_PLACEHOLDER, HeimwegLayout(), HeimwegProps, HeimwegState, Labels (+17 more)

### Community 36 - "lib/again.ts"
Cohesion: 0.09
Nodes (32): again(), AHEAD, Candidate, Liked, LikedPlace, MAX, night(), Option (+24 more)

### Community 37 - "server.js"
Cohesion: 0.08
Nodes (59): current, get, eventRow(), eventsIn(), list, myFollows(), placeRow(), places (+51 more)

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
Nodes (26): Big sites, expo-location@~58.0.23, expo-location, LocateButton(), NearHint(), PlacesHeader(), enable(), initial (+18 more)

### Community 42 - "Logo — mitda"
Cohesion: 0.18
Nodes (10): Anatomy, Decided, Editing the logo, Files, Logo — mitda, Parked (backup), Rejected, Rules for the hand (owner feedback) (+2 more)

### Community 43 - "Transit — "Wie komm ich heim?""
Cohesion: 0.14
Nodes (14): Algorithm: "last connection home", Caching and ids, Data, Engine: self-hosted MOTIS, First release, Keeping answers correct (freshness), Later, Live surface (native) (+6 more)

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

### Community 49 - "screen-state.tsx"
Cohesion: 0.10
Nodes (37): expo-glass-effect, react-native-safe-area-context, AppAuthReturn(), MagicLinkRoute(), RedeemRoute(), DetailScroll, DetailState(), IllustrationName (+29 more)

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
Cohesion: 0.16
Nodes (25): expo-maps, maplibre-gl, EventMap(), AREA_ALPHA, camera, EventMap(), EventMapProps, EventMap() (+17 more)

### Community 54 - "use-home.ts"
Cohesion: 0.21
Nodes (11): LatLng, Algorithm, answers, device, fresh(), listeners, pending, useHomeStop() (+3 more)

### Community 55 - "convex/drop.ts"
Cohesion: 0.13
Nodes (23): adminGet, adminList, candidates, cityBySlug(), itemValidator, nextSlot, publish(), publishDue (+15 more)

### Community 56 - "board.tsx"
Cohesion: 0.07
Nodes (43): OnSoft, brandBody, brandBodyBold, brandSurface, categoryColor(), CategoryFamily, siteBoard, siteMotion (+35 more)

### Community 58 - "Venue & Admin Dashboard ("Mein Place")"
Cohesion: 0.12
Nodes (16): Assumptions to validate, Awareness signals, Data, Flows, House organizer, Known limits (v2), New code, Not in v1 (and why) (+8 more)

### Community 60 - "series.tsx"
Cohesion: 0.08
Nodes (74): Caption(), ChoiceChips(), DateTimeField(), FormScreen(), localIso(), MoneyField(), showLocal(), two() (+66 more)

### Community 62 - "Product Marketing Context — mitda"
Cohesion: 0.12
Nodes (17): Age & alcohol in marketing, Brand Voice, Changelog, Competitive Landscape, Customer Language, Differentiation, Goals, Learnings (+9 more)

### Community 63 - "server.d.ts"
Cohesion: 0.25
Nodes (6): ActionCtx, DatabaseReader, DatabaseWriter, Env, MutationCtx, QueryCtx

### Community 64 - "theme.ts"
Cohesion: 0.05
Nodes (100): @expo/ui@~58.0.29, expo-image, expo-symbols, @expo/ui, react, react-native, react-native-reanimated, Entry (+92 more)

### Community 65 - "Page"
Cohesion: 0.10
Nodes (25): ManageClaimRoute(), ManageHomeRoute(), ManageSeriesRoute(), ManageSeriesListRoute(), ManageSeriesNewRoute(), reviewBadge(), ManageClaim(), dayName() (+17 more)

### Community 66 - "redemptions.ts"
Cohesion: 0.11
Nodes (41): deviceStatus(), activated(), addDays(), checkId(), CLAIM_MS, dealCap(), DealRules, Fix (+33 more)

### Community 67 - "manage/page.tsx"
Cohesion: 0.12
Nodes (34): Motion vocabulary, Motion vocabulary, ManageRedemptionsRoute(), Card(), Pop(), Spotlight(), useFadeThrough(), RollingNumber() (+26 more)

### Community 68 - "start.ts"
Cohesion: 0.24
Nodes (8): middleware(), unstable_settings, ErrorBoundary(), FeedRoute(), markSeen(), SEEN_COOKIE, seenBefore(), startRedirect()

### Community 69 - "heimweg-core.ts"
Cohesion: 0.19
Nodes (13): END_AFTER_MS, HeimwegAttributes, LABEL_KEYS, LIVE_TINT, NotificationSpec, parseHeimwegPush(), parseSaved(), parseState() (+5 more)

### Community 70 - "en.ts"
Cohesion: 0.16
Nodes (11): en, en, de, en, de, en, de, en (+3 more)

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

### Community 76 - "shell.tsx"
Cohesion: 0.11
Nodes (56): Screens, Pages, generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), Result, WaitlistRoute() (+48 more)

### Community 77 - "cut_saxony.py"
Cohesion: 0.26
Nodes (8): cut(), stop_times(), fields(), inside(), rows(), write(), CutSaxony, table()

### Community 78 - "round/index.tsx"
Cohesion: 0.12
Nodes (19): Stepper(), currentOffer(), redeemCode(), redeemError(), RedeemSheet(), key(), useRoundAction(), Deal (+11 more)

### Community 79 - "Testing on real devices (no developer accounts)"
Cohesion: 0.33
Nodes (5): Android: local build on Windows, Checking the standalone (Release) app without a phone, Daily loop (both platforms), iOS: GitHub Actions + Feather, Testing on real devices (no developer accounts)

### Community 80 - "i18n/index.ts"
Cohesion: 0.09
Nodes (41): expo-linking, expo-router, BannedRoute(), InviteRoute(), ListRoute(), unstable_settings, SearchRoute(), fadeOut (+33 more)

### Community 82 - "Hype: social proof without numbers"
Cohesion: 0.15
Nodes (13): Admin, Deals, Deliberately not built, Heute was los, How "hyped" is decided, Hype: social proof without numbers, Live signals, Not built (+5 more)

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
Nodes (11): HeimwegLive, HeimwegLiveNative, activeHeimweg(), endHeimweg(), post(), startHeimweg(), updateHeimweg(), androidSpec() (+3 more)

### Community 87 - "reminder.ts"
Cohesion: 0.18
Nodes (22): Change, changeCopy(), changeOf(), cleanupAt(), connection, Copy, decide(), dueAtStart() (+14 more)

### Community 88 - "social/index.ts"
Cohesion: 0.17
Nodes (8): de, en, de, en, de, en, de, en

### Community 89 - "lib/transit.ts"
Cohesion: 0.13
Nodes (31): round3(), start, BOX, connection(), GeoHit, inArea(), Itinerary, Leg (+23 more)

### Community 90 - "way-home.test.ts"
Cohesion: 0.24
Nodes (8): HomeAnswer, leave(), HomeCheck, homeCheck(), LEAVE_BUFFER_MS, MIN_EVENING_MS, last, NOW

### Community 91 - "use-heimweg.ts"
Cohesion: 0.23
Nodes (12): canRemind(), connectionOf(), load(), Ref, saveRef(), useHeimweg(), activeHeimweg(), endHeimweg() (+4 more)

### Community 92 - "Legal texts"
Cohesion: 0.40
Nodes (5): Decisions (owner, 2026-11-26), Legal texts, Open before launch, Reports, What the texts cover, and why

### Community 93 - "filters.ts"
Cohesion: 0.08
Nodes (42): FeedRange, Floating(), TitledScreen(), useTabFocused(), DayBar(), dateLine, dayOptions(), emit() (+34 more)

### Community 94 - "Appear"
Cohesion: 0.06
Nodes (78): api, After the answer: the offer, expo-notifications, GetRoute(), ShareRoute(), VoteRoute(), AppBanner(), LegalNote() (+70 more)

### Community 95 - "ManageEvent"
Cohesion: 0.60
Nodes (3): ManageEventRoute(), ManageEventNewRoute(), ManageEvent()

### Community 96 - "feed/index.tsx"
Cohesion: 0.12
Nodes (27): Reason, LinkCardData, Illustration(), VisibleCenter(), useTitleScroll(), firstName(), useMe(), openedBefore (+19 more)

### Community 99 - "Foundations — Tokens & Brand Layer"
Cohesion: 0.14
Nodes (14): Brand display font, Brand layer: where "playful" lives, Color, Elevation, Foundations — Tokens & Brand Layer, Icons, Imagery, Roles (+6 more)

### Community 101 - "utils/funnel.ts"
Cohesion: 0.22
Nodes (12): PICK_KINDS, PICK_STEPS, PickKind, pickReport(), pickStep(), FUNNEL_STEPS, Pick counts, FunnelStep (+4 more)

### Community 102 - "ManageEvents"
Cohesion: 0.31
Nodes (8): ManageEventsRoute(), ManageEvents(), matches(), addDays(), cityDate(), TierProblem, tierProblems(), weekStartOf()

### Community 103 - "run.sh"
Cohesion: 0.83
Nodes (3): serve(), run.sh script, update()

### Community 104 - "convex/series.ts"
Cohesion: 0.07
Nodes (56): audience(), eventChanged(), flush, isPublic(), stateOf(), needsReview(), Change, changeOf() (+48 more)

### Community 105 - "Design System — Index & Rules"
Cohesion: 0.22
Nodes (9): Design System — Index & Rules, Named anti-patterns (reject in review), Owner decisions (2026-11-25), Owner decisions (2026-11-26), Owner decisions (2026-11-27), Personality, Review checklist (before calling a screen done), The golden rules (+1 more)

### Community 106 - "The public site: start page, about, venues"
Cohesion: 0.12
Nodes (16): Visibility rules, Before launch, Counting, Layout and tokens, Motion, Poster by the clock, Proof without numbers we don't have, Rules for the copy (+8 more)

### Community 108 - "convex/hype.ts"
Cohesion: 0.14
Nodes (18): recompute, tonight(), Entry, FLOOR, HALF_LIFE, HYPE, Hype, HypeOverride (+10 more)

### Community 109 - "Launch checklist — mitda"
Cohesion: 0.17
Nodes (12): 0. Order, 1. What to buy, 2. Free accounts and registrations, 3. Legal, 4. Production server, 5. App and repo changes for production, 6. Store listings, 7. Content (+4 more)

### Community 110 - "lib/program.test.ts"
Cohesion: 0.29
Nodes (6): groupProgram(), isLive(), ProgramDay, Slot, slotEnd(), slots

### Community 111 - "Brand — mitda"
Cohesion: 0.20
Nodes (10): Brand — mitda, Category colours (owner, 2026-11-27), Colour, Mail (2026-11-28), Name & line, Open, Personality, Reference look: web voting page (+2 more)

### Community 112 - "UI consistency: what is still open (2026-11-26)"
Cohesion: 0.33
Nodes (6): Layering, Look or behaviour that changed as a side effect (decide: keep or restore), Needs a look on a real device (iOS 26, an older iOS, Android, web; light and dark), Spec still ahead of the code, Tokens still missing, UI consistency: what is still open (2026-11-26)

### Community 113 - "screens/manage/admin/content.tsx"
Cohesion: 0.07
Nodes (62): AdminContentRoute(), AdminDropRoute(), AdminLogRoute(), AdminOrganizerRoute(), AdminPlaceRoute(), ManageActivityRoute(), Chip(), BadgeSpec (+54 more)

### Community 114 - "picks.tsx"
Cohesion: 0.13
Nodes (22): Rail(), sitePicks, bobs, cluster, ADULT, Categorised, Pick, PICKS (+14 more)

### Community 116 - "event/index.tsx"
Cohesion: 0.07
Nodes (66): dealFor(), EventRoute(), PlaceRoute(), useAddToCalendar(), AwarenessList(), DealBox(), ActionBar(), DecisionLine() (+58 more)

### Community 117 - "follows.ts"
Cohesion: 0.18
Nodes (17): followableOrganizer(), followedIds(), followRow(), mine, publicOrganizer(), removeUserFollows(), rowsOf(), state (+9 more)

### Community 118 - "convex/links.ts"
Cohesion: 0.07
Nodes (58): fetchableUrl(), IMAGE_TYPES, imageType(), MAX_IMAGE_BYTES, own(), storageUrl(), WithImage, cleanLink() (+50 more)

### Community 119 - "access.ts"
Cohesion: 0.24
Nodes (13): claimable(), HOUSE_NAME, isClaimable(), RANK, Role, TRUST_AFTER, claimState, contactFields() (+5 more)

### Community 120 - "expo"
Cohesion: 0.20
Nodes (8): config, { getDefaultConfig }, waiting, native, TipAnchorProps, TipSpec, expo@~58.0.26, expo

### Community 121 - "Platforms — iOS, Android, Web"
Cohesion: 0.33
Nodes (6): Liquid Glass rules, Material 3 Expressive rules (Android), Navigation structure, Platform targets, Platforms — iOS, Android, Web, Web rules

### Community 122 - "app-links.ts"
Cohesion: 0.25
Nodes (11): Android: the plan rides through Play, generateMetadata(), plannerOf(), InstallReferrer(), hasStore(), iosAppId(), planToken(), platformOf() (+3 more)

### Community 123 - "formatEuro"
Cohesion: 0.27
Nodes (7): Form kit (`@/components/form`), Routes (`src/app/manage/**` = thin files, screens live here), Screen pattern, Strings and errors, Venue dashboard screens ("Mein Place"), formatEuro(), parseEuro()

### Community 125 - "Ranking: what gets to whom"
Cohesion: 0.25
Nodes (8): pickRail(), Admin, Measuring it, Not built yet, Principle, Ranking: what gets to whom, What the user sees (Entdecken), Where it runs

### Community 126 - ""Überrasch mich" — Evening Builder (+ Kneipentour preset)"
Cohesion: 0.29
Nodes (7): Failure behaviour, Implementation (v1, 2026-11-26), Inputs, Kneipentour (not a prominent feature), Output → existing flows, Reuse, "Überrasch mich" — Evening Builder (+ Kneipentour preset)

### Community 128 - "utils/tips.ts"
Cohesion: 0.25
Nodes (18): TipAnchor(), TipSpot(), PlanBar(), bump(), claim(), count(), emit(), key() (+10 more)

### Community 129 - "attestNode.ts"
Cohesion: 0.22
Nodes (14): b64url(), decodePlay(), googleToken(), verify, AAGUID_DEV, AAGUID_PROD, cbor(), checkPlayVerdict() (+6 more)

### Community 130 - "devDependencies"
Cohesion: 0.15
Nodes (13): { defineConfig }, expoConfig, devDependencies, eslint@^9.0.0, eslint-config-expo@~58.0.4, @types/node@^26.6.10, @types/react@~19.3.0, typescript@~6.0.3 (+5 more)

### Community 132 - "app/_layout.tsx"
Cohesion: 0.21
Nodes (12): Quick actions (built 2026-11-27), convex, RootLayout(), unstable_settings, ClaimGuestVotes(), SetupGate(), SIGN_IN, ToastProvider() (+4 more)

### Community 133 - "sign.ts"
Cohesion: 0.27
Nodes (11): daySign(), hmac(), liveCode(), SIGN_COLORS, SignColor, TICK_MS, tickSlot(), WORDS (+3 more)

### Community 135 - "story-card.tsx"
Cohesion: 0.21
Nodes (11): react-native-gesture-handler, BlobCrew(), BlobName, BLOBS, SIZE, sizeOf(), StoryCard(), StoryRow (+3 more)

### Community 136 - "plans.ts"
Cohesion: 0.06
Nodes (71): offer, authUserId(), ensureHouse(), atOn(), checkName(), checkToken(), daysAhead(), defaultAt() (+63 more)

### Community 137 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, android, ios, lint, postinstall, start, web

### Community 138 - "users.ts"
Cohesion: 0.07
Nodes (44): DataModel, Doc, Id, TableNames, requireRole(), roleCovers(), identityValue(), homeAnswerV (+36 more)

### Community 139 - "withNames"
Cohesion: 0.39
Nodes (8): tally(), adminStats, byId(), forOrganizer, group(), mine, titleOf(), withNames()

### Community 140 - "store"
Cohesion: 0.57
Nodes (5): Devices, DeviceSync(), attestDevice(), deviceId(), store

### Community 141 - "edit.tsx"
Cohesion: 0.15
Nodes (17): 5. Haptics, SwitchRow(), ask(), HoldToConfirm(), useScreenReader(), interestsOf(), DeleteAccount(), EditInterests() (+9 more)

### Community 142 - "heimweg-core.test.ts"
Cohesion: 0.32
Nodes (6): AndroidSpec, ATTRS, hm(), opts(), STATE, t()

### Community 143 - "AGENTS.md"
Cohesion: 0.29
Nodes (6): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules, Link

### Community 144 - "ManageDeal"
Cohesion: 0.60
Nodes (3): ManageDealRoute(), ManageDealNewRoute(), ManageDeal()

### Community 145 - "de.ts"
Cohesion: 0.18
Nodes (9): de, de, en, de, en, de, en, de (+1 more)

### Community 147 - "Button"
Cohesion: 0.08
Nodes (54): Full-screen brand moments (2026-11-26), AgeRoute(), HoursThanksRoute(), NudgeRoute(), WelcomeRoute(), BrandMark(), marks, Button() (+46 more)

### Community 148 - "SaveSheet"
Cohesion: 0.38
Nodes (6): Shared layer: gaps found during migration, SaveRoute(), errorText(), SaveSheet(), useListRun(), useToggle()

### Community 149 - "Motion & Haptics"
Cohesion: 0.17
Nodes (12): 1. Should it animate?, 2. Tokens, 3. Transitions, 4. Press & gesture feedback, 6. Reduced motion & accessibility, 7. Performance rules, Delight moments, Motion & Haptics (+4 more)

### Community 150 - "convex/card.tsx"
Cohesion: 0.19
Nodes (11): euro(), ready, render, require, time, DM_SANS_600, UNBOUNDED_800, @resvg/resvg-wasm@^2.6.2 (+3 more)

### Community 151 - "System Integration"
Cohesion: 0.29
Nodes (7): Build mode, MVP: baseline, MVP: home-screen widgets, MVP: Live Activities (iOS) / Live Updates (Android), Permissions etiquette, Post-MVP (documented, not built), System Integration

### Community 152 - "Conversion: from the vote link to the app"
Cohesion: 0.29
Nodes (7): App banner: the rest of the web app, Conversion: from the vote link to the app, Funnel, `/get`: the smart link, Link preview and smart banner, Store links: two env vars, The bridge is the account

### Community 153 - "Presse & Posts — articles and Instagram/TikTok posts"
Cohesion: 0.40
Nodes (5): Not built, Presse & Posts — articles and Instagram/TikTok posts, Risks, What people see, Who adds links

### Community 154 - "updates"
Cohesion: 0.18
Nodes (10): patterns, expo, interval, updates, directory, groups, open-pull-requests-limit, package-ecosystem (+2 more)

### Community 155 - "components/hours.tsx"
Cohesion: 0.05
Nodes (61): importOsm, Clock, clock(), formatExceptions(), formatRanges(), Hours, HoursState, hoursState() (+53 more)

### Community 156 - "alcohol.ts"
Cohesion: 0.50
Nodes (3): BEER_WINE, guessAgeMin(), SPIRITS

### Community 157 - "Social"
Cohesion: 0.15
Nodes (13): Changes to events, Code, Crew, Data, Friend signals, Listen, Look, Offene Runde (+5 more)

### Community 158 - "fixed.ts"
Cohesion: 0.83
Nodes (3): landedOf(), rememberOpen(), seenOpen()

### Community 163 - "Visits: "Wie war's?""
Cohesion: 0.29
Nodes (7): Data, Hints, Open, Privacy, The question, Visits: "Wie war's?", What an answer does

## Knowledge Gaps
- **10 isolated node(s):** `RFC-5322`, `pendingConfirm`, `RFC-1918`, `ActivityKit`, `SwiftUI` (+5 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1094 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **19 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `convex` connect `api.d.ts` to `ListRow`, `attestNode.ts`, `image.tsx`, `app/_layout.tsx`, `crew/index.tsx`, `plans.ts`, `users.ts`, `store`, `convex/manage.ts`, `edit.tsx`, `convex/visits.ts`, `package.json`, `Button`, `convex/card.tsx`, `convex/alerts.ts`, `components/hours.tsx`, `convex/manage.ts`, `convex/lists.ts`, `event-card.tsx`, `Section`, `convex/stock.ts`, `homeReminders.ts`, `server.js`, `map/index.tsx`, `screen-state.tsx`, `convex/less.ts`, `event-map.web.tsx`, `use-home.ts`, `convex/drop.ts`, `series.tsx`, `server.d.ts`, `theme.ts`, `Page`, `redemptions.ts`, `manage/page.tsx`, `shell.tsx`, `round/index.tsx`, `i18n/index.ts`, `reminder.ts`, `lib/transit.ts`, `use-heimweg.ts`, `filters.ts`, `Appear`, `feed/index.tsx`, `convex/series.ts`, `convex/hype.ts`, `screens/manage/admin/content.tsx`, `event/index.tsx`, `follows.ts`, `convex/links.ts`, `access.ts`?**
  _High betweenness centrality (0.197) - this node is a cross-community bridge._
- **What connects `RFC-5322`, `pendingConfirm`, `RFC-1918` to the rest of the system?**
  _10 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `ListRow` be split into smaller, more focused modules?**
  _Cohesion score 0.1076923076923077 - nodes in this community are weakly interconnected._
- **Why does `t` connect `t` to `utils/tips.ts`, `ListRow`, `image.tsx`, `app/_layout.tsx`, `hero.tsx`, `crew/index.tsx`, `plans.ts`, `edit.tsx`, `ManageDeal`, `Button`, `SaveSheet`, `event-card.tsx`, `components/hours.tsx`, `Section`, `ThemedText`, `heimweg.ios.ts`, `legal/index.tsx`, `map/index.tsx`, `screen-state.tsx`, `event-map.web.tsx`, `board.tsx`, `series.tsx`, `theme.ts`, `Page`, `manage/page.tsx`, `start.ts`, `shell.tsx`, `round/index.tsx`, `i18n/index.ts`, `heimweg.android.ts`, `filters.ts`, `Appear`, `ManageEvent`, `feed/index.tsx`, `ManageEvents`, `screens/manage/admin/content.tsx`, `picks.tsx`, `event/index.tsx`, `app-links.ts`?**
  _High betweenness centrality (0.075) - this node is a cross-community bridge._
- **Should `expo` be split into smaller, more focused modules?**
  _Cohesion score 0.05128205128205128 - nodes in this community are weakly interconnected._
- **Why does `Brand — mitda` connect `Brand — mitda` to `Button`, `design/README.md`?**
  _High betweenness centrality (0.045) - this node is a cross-community bridge._
- **Should `backend` be split into smaller, more focused modules?**
  _Cohesion score 0.08333333333333333 - nodes in this community are weakly interconnected._