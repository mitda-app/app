# Graph Report - chems  (2026-11-29)

## Corpus Check
- 751 files · ~561,643 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: (none) 5, .podspec 2, .example 1)

## Summary
- 5219 nodes · 21902 edges · 191 communities (168 shown, 23 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 589 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `01ae9aea`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- expo-router
- shell.tsx
- expo
- backend
- Product Brief — "Chems" (working title)
- hero-proofs.ts
- utils/tips.ts
- convex/rounds.ts
- tsconfig.json
- build5.py
- screens/manage/join.tsx
- Welcome to your Expo app 👋
- components/motion.tsx
- form.tsx
- convex/visits.ts
- TipAnchorModule.kt
- CLAUDE.md
- round-live.ios.ts
- m
- Auth & Accounts
- convex/alerts.ts
- SKILL.md
- Section
- near.tsx
- build4.py
- adminContent.ts
- package.json
- Building blocks
- finds.ts
- lib/surprise.ts
- Button
- Appear
- Brand — mitda
- ScreenMessage
- convex/series.ts
- feed.ts
- ref_node_assert
- build7.py
- @expo/ui
- categoryColor
- Logo — mitda
- Transit — "Wie komm ich heim?"
- Architecture (proposal)
- TipAnchorView
- Weather-aware Suggestions
- HeimwegLiveModule.kt
- build6.py
- legal/index.tsx
- site/get.tsx
- with
- with
- Social
- PlaceDetail
- Hype: social proof without numbers
- screens/manage/admin/queue.tsx
- TipAnchorView
- t
- { signOut, refreshSession, isAuthenticated }
- convex/lists.ts
- app-store.web.ts
- Product Marketing Context — mitda
- convex/changes.ts
- phone.tsx
- convex/team.ts
- redemptions.ts
- load-test.mjs
- plans.ts
- convex/manage.ts
- convex/hype.ts
- ics.ts
- build2.py
- build3.py
- Context
- use-city.ts
- de.ts
- cut_saxony.py
- board.tsx
- Testing on real devices (no developer accounts)
- Foundations — Tokens & Brand Layer
- HeimwegNotifier.kt
- attestNode.ts
- manage/index.ts
- use-legs.ts
- timetable
- Venue & Admin Dashboard ("Mein Place")
- ThemedText
- store
- requireAdmin
- heimweg.android.ts
- use-heimweg.ts
- Legal texts
- round-live-sync.tsx
- mine.tsx
- fold
- theme.ts
- reminder.ts
- app/_layout.tsx
- rank.ts
- .mcp.json
- ux-drive.mjs
- pull.test.ts
- run.sh
- convex/less.ts
- home-line.tsx
- site/index.tsx
- Releases and older app builds
- Launch checklist — mitda
- share.ts
- pageMeta
- devDependencies
- structured-data.ts
- use-near.ts
- utils/seo.ts
- time.ts
- lib/links.ts
- surprise/index.tsx
- brand-assets.mjs
- live.tsx
- useNear
- Venue dashboard screens ("Mein Place")
- filters.ts
- env
- guest.ts
- convex_generated_server_queryctx
- plan-tray.ts
- api-diff.test.mjs
- useStackScreenOptions
- Error reports (GlitchTip)
- utils/seo.ts
- en.ts
- convex/card.tsx
- site-shot.mjs
- Ranking: what gets to whom
- scripts
- version-check.mjs
- social/index.ts
- convex/stock.ts
- Platforms — iOS, Android, Web
- i18n/calendar.ts
- System Integration
- entry.ts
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
- components/hours.tsx
- Search and link previews
- convex/transit.ts
- add-to-calendar.tsx
- error-reports.ts
- apns.ts
- content/program.ts
- arrowFocus
- web-server.mjs
- api-check.mjs
- api.d.ts
- haptics-android.ts
- i18n/hours.ts
- server.d.ts
- i18n/links.ts
- finder.ts
- MAIL.md
- AdminContent
- Picks
- ManageEvent
- use-seen.ts
- Age & alcohol
- alcohol.ts
- AGENTS.md
- icon-glyphs.web.ts
- liveActivityKit
- i18n/less.ts
- i18n/site.ts
- schema.ts
- i18n/tips.ts
- knip.json
- glyphs
- trackPickOpen
- scrape-places.mjs
- Technical Documentation — Index

## God Nodes (most connected - your core abstractions)
1. `t` - 643 edges
2. `ThemedText()` - 267 edges
3. `Button()` - 198 edges
4. `react` - 181 edges
5. `convex` - 180 edges
6. `react-native` - 165 edges
7. `expo-router` - 162 edges
8. `Section()` - 154 edges
9. `Appear()` - 147 edges
10. `space` - 139 edges

## Surprising Connections (you probably didn't know these)
- `Crew` --references--> `crewOf()`  [INFERRED]
  docs/tech/SOCIAL.md → convex/crew.ts
- `Awareness signals` --references--> `eventRow()`  [INFERRED]
  docs/tech/DATA_MODEL.md → convex/feed.ts
- `Deals` --references--> `dealTeaser()`  [INFERRED]
  docs/tech/HYPE.md → convex/lib/deals.ts
- `Decisions (owner, 2026-11-26)` --references--> `deviceKey()`  [INFERRED]
  docs/tech/LEGAL.md → convex/lib/device.ts
- `Open before launch` --references--> `deviceKey()`  [INFERRED]
  docs/tech/LEGAL.md → convex/lib/device.ts

## Import Cycles
- 2-file cycle: `convex/crew.ts -> convex/visits.ts -> convex/crew.ts`

## Communities (191 total, 23 thin omitted)

### Community 0 - "expo-router"
Cohesion: 0.04
Nodes (127): Motion vocabulary, expo-router, AdminDropRoute(), AdminLogRoute(), AdminOrganizerRoute(), ManageActivityRoute(), ManageEventsRoute(), ManageHomeRoute() (+119 more)

### Community 1 - "shell.tsx"
Cohesion: 0.21
Nodes (29): Screens, Pages, generateMetadata(), Result, WaitlistRoute(), RootError(), About(), TileCard() (+21 more)

### Community 3 - "expo"
Cohesion: 0.05
Nodes (43): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, blockedPermissions, intentFilters, package (+35 more)

### Community 4 - "backend"
Cohesion: 0.08
Nodes (23): condition, environment, healthcheck, image, ports, stop_grace_period, stop_signal, volumes (+15 more)

### Community 5 - "Product Brief — "Chems" (working title)"
Cohesion: 0.09
Nodes (23): 10. Weak spots & risks, 11. Metrics & gates (no monetisation before gates), 12. Monetisation (after gates), 13. Growth, 14. Open decisions (owner), 15. Research notes (2026-11-25), 1. One-liner, 2. Competitive landscape (+15 more)

### Community 6 - "hero-proofs.ts"
Cohesion: 0.28
Nodes (6): Ask, ASKS, Event, heroProofs(), Proof, got()

### Community 7 - "utils/tips.ts"
Cohesion: 0.16
Nodes (22): High, native, TipAnchor(), TipAnchorProps, TipSpec, TipSpot(), active, bump() (+14 more)

### Community 8 - "convex/rounds.ts"
Cohesion: 0.06
Nodes (98): again, crewOf(), eventLine(), joinOut, list, matesOf(), namesOf(), notifyPlan (+90 more)

### Community 9 - "tsconfig.json"
Cohesion: 0.20
Nodes (9): expo/tsconfig.base, compilerOptions, allowImportingTsExtensions, paths, strict, extends, include, @/assets/* (+1 more)

### Community 10 - "build5.py"
Cohesion: 0.12
Nodes (22): add(), ang(), cap(), finger(), hand(), left_n(), lerp(), mark() (+14 more)

### Community 11 - "screens/manage/join.tsx"
Cohesion: 0.15
Nodes (16): ManageClaimRoute(), ManageDealRoute(), ManageDealNewRoute(), ManageSeriesRoute(), ManageSeriesListRoute(), ManageSeriesNewRoute(), ManageClaim(), ManageDeal() (+8 more)

### Community 12 - "Welcome to your Expo app 👋"
Cohesion: 0.29
Nodes (6): Get a fresh project, Get started, Join the community, Learn more, Other setup steps, Welcome to your Expo app 👋

### Community 13 - "components/motion.tsx"
Cohesion: 0.08
Nodes (47): Voting v4 (2026-11-27), expo-linking, react-native-reanimated, react-native-safe-area-context, AppAuthReturn(), MagicLinkRoute(), Card(), fadeIn (+39 more)

### Community 14 - "form.tsx"
Cohesion: 0.09
Nodes (73): Caption(), ChoiceChips(), DateTimeField(), FormScreen(), localIso(), MoneyField(), showLocal(), switchLabel() (+65 more)

### Community 15 - "convex/visits.ts"
Cohesion: 0.09
Nodes (51): noteMates(), pushTooYoung(), endOf(), askable(), asks(), AWAY_M, awayWindow(), byEvidence() (+43 more)

### Community 16 - "TipAnchorModule.kt"
Cohesion: 0.07
Nodes (3): RichTooltip(), TipAnchorModule, TipSpecRecord

### Community 17 - "CLAUDE.md"
Cohesion: 0.29
Nodes (6): Backend changes, Design, graphify, Ownership, Product, Versioning

### Community 18 - "round-live.ios.ts"
Cohesion: 0.14
Nodes (19): accentHex, ROUND_BAKED_PLACEHOLDER, RoundBaked, RoundLayout(), RoundProps, RoundLabels, roundLabels(), roundLiveSaved() (+11 more)

### Community 19 - "m"
Cohesion: 0.15
Nodes (16): Chapter(), m(), labelOf(), markOf(), Sticker(), StickerRoom(), Stickers(), Throw() (+8 more)

### Community 21 - "Auth & Accounts"
Cohesion: 0.17
Nodes (12): Account deletion, Auth & Accounts, Backend requirement, Bans, Buttons per platform, Deployment env vars (`npx convex env set …`), Email limits, Flows (+4 more)

### Community 22 - "convex/alerts.ts"
Cohesion: 0.11
Nodes (32): activations(), check, cleanup, perPlace(), placeName(), Activation, Alert, atLimit() (+24 more)

### Community 24 - "Section"
Cohesion: 0.08
Nodes (64): TIERS, AdminLinksRoute(), ManagePlaceRoute(), ManageTeamRoute(), Field(), Section(), openLink(), sourceText() (+56 more)

### Community 25 - "near.tsx"
Cohesion: 0.25
Nodes (12): core(), localityOf(), metersApart, metersToRegion(), nearestRegion(), Point, towns, townOf() (+4 more)

### Community 26 - "build4.py"
Cohesion: 0.11
Nodes (30): bounds(), curve(), D(), ellipse(), from_d(), grow(), line(), roundoff() (+22 more)

### Community 27 - "adminContent.ts"
Cohesion: 0.08
Nodes (55): auditLog, dealOut(), EVENT_STATUSES, eventOut(), imageLink(), nameOf(), pendingChanges(), pendingQueue() (+47 more)

### Community 28 - "package.json"
Cohesion: 0.03
Nodes (81): exclude, android, dependencies, convex@^1.51.0, expo-calendar@~58.0.8, expo-clipboard@~58.0.4, expo-dev-client@~58.0.22, expo-file-system@~58.0.15 (+73 more)

### Community 29 - "Building blocks"
Cohesion: 0.16
Nodes (44): Client UI and hooks, Building blocks, CardFrame(), DealLine(), EventMeta(), stubLine(), stubOf(), Teaser (+36 more)

### Community 30 - "finds.ts"
Cohesion: 0.06
Nodes (64): allPlaces(), failed, ingest, ingestSpots, ask(), autoLog, checkNow, complete() (+56 more)

### Community 31 - "lib/surprise.ts"
Cohesion: 0.06
Nodes (38): build(), buildEvening(), Evening, Leg, legBetween(), meters(), Options, pick() (+30 more)

### Community 32 - "Button"
Cohesion: 0.06
Nodes (77): react-native-worklets, HoursThanksRoute(), Strip(), BrandMark(), marks, Button(), IconButton(), LegalNote() (+69 more)

### Community 33 - "Appear"
Cohesion: 0.07
Nodes (81): api, Appear(), skeletonOut, Skeleton(), useToast(), type, useKept(), useGate() (+73 more)

### Community 34 - "Brand — mitda"
Cohesion: 0.18
Nodes (11): Brand — mitda, Category colours (owner, 2026-11-27), Colour, Full-screen brand moments (2026-11-26), Mail (2026-11-28), Name & line, Open, Personality (+3 more)

### Community 35 - "ScreenMessage"
Cohesion: 0.11
Nodes (17): app, @convex-dev/auth@^2.1.0, @convex-dev/auth, BlockedRoute(), generateMetadata(), RoundRoute(), generateMetadata(), SetupRoute() (+9 more)

### Community 36 - "convex/series.ts"
Cohesion: 0.13
Nodes (35): needsReview(), addDays(), fromDay(), isDate(), isTime, nthWeekday(), occurrences(), Rule (+27 more)

### Community 37 - "feed.ts"
Cohesion: 0.06
Nodes (90): townName(), adminGet, adminList, candidates, current, itemValidator, nextSlot, publish() (+82 more)

### Community 38 - "ref_node_assert"
Cohesion: 0.07
Nodes (20): appReturnUrl(), known, T, D, a(), C, esc(), Fine (+12 more)

### Community 39 - "build7.py"
Cohesion: 0.11
Nodes (15): save(), svg(), word(), wordmark(), ymax(), board(), fills(), glyph() (+7 more)

### Community 40 - "@expo/ui"
Cohesion: 0.25
Nodes (3): @expo/ui, ChipProps, SegmentedProps

### Community 41 - "categoryColor"
Cohesion: 0.11
Nodes (45): maplibre-gl, EventMap(), AREA_ALPHA, EventMap(), EventMapProps, EventMap(), none, noop() (+37 more)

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
Cohesion: 0.12
Nodes (22): generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), Block, contactHref(), CONTACTS (+14 more)

### Community 50 - "site/get.tsx"
Cohesion: 0.14
Nodes (20): After the answer: the offer, Android: the plan rides through Play, App banner: the rest of the web app, Conversion: from the vote link to the app, Funnel, `/get`: the smart link, Link preview and smart banner, Store links: two env vars (+12 more)

### Community 51 - "with"
Cohesion: 0.06
Nodes (34): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+26 more)

### Community 52 - "with"
Cohesion: 0.08
Nodes (25): env, runs-on, steps, timeout-minutes, EXPO_PUBLIC_CONVEX_HTTP_URL, EXPO_PUBLIC_CONVEX_SITE_URL, EXPO_PUBLIC_CONVEX_URL, EXPO_PUBLIC_WEB_URL (+17 more)

### Community 53 - "Social"
Cohesion: 0.14
Nodes (14): Changes to events, Code, Crew, Data, Folgen, Friend signals, Listen, Look (+6 more)

### Community 54 - "PlaceDetail"
Cohesion: 0.24
Nodes (14): CrewSignal(), DetailFooter(), detailStickers(), reportItem(), ShareButton(), busyLabel(), Content(), openWhy() (+6 more)

### Community 55 - "Hype: social proof without numbers"
Cohesion: 0.18
Nodes (11): Admin, Deals, Deliberately not built, Heute was los, How "hyped" is decided, Hype: social proof without numbers, Live signals, Not built (+3 more)

### Community 56 - "screens/manage/admin/queue.tsx"
Cohesion: 0.08
Nodes (53): Shared layer: gaps found during migration, Admin screens, Programm (event form), LatLng, DealPreview(), EventPreview(), Picture(), SheetHost() (+45 more)

### Community 58 - "t"
Cohesion: 0.03
Nodes (97): 5. Haptics, AgeRoute(), generateMetadata(), BannedRoute(), generateMetadata(), generateMetadata(), ErrorBoundary(), generateMetadata() (+89 more)

### Community 60 - "convex/lists.ts"
Cohesion: 0.14
Nodes (24): WEIGHT, itemDoc(), ItemRef, publishedItem(), checkListTitle(), hasItem(), same(), toggleItem() (+16 more)

### Community 62 - "Product Marketing Context — mitda"
Cohesion: 0.12
Nodes (17): Age & alcohol in marketing, Brand Voice, Changelog, Competitive Landscape, Customer Language, Differentiation, Goals, Learnings (+9 more)

### Community 63 - "convex/changes.ts"
Cohesion: 0.08
Nodes (36): audience(), eventChanged(), flush, isPublic(), stateOf(), isClaimable(), changeOf(), Copy (+28 more)

### Community 64 - "phone.tsx"
Cohesion: 0.17
Nodes (12): Before launch, Counting, Layout and tokens, Motion, Poster by the clock, Proof without numbers we don't have, Rules for the copy, The public site: start page, about, venues (+4 more)

### Community 65 - "convex/team.ts"
Cohesion: 0.13
Nodes (30): removeUserCrew(), gateManager(), membershipOf(), requireRole(), revokeAllSessions(), roleCovers(), INVITE_TTL, isLastOwner() (+22 more)

### Community 66 - "redemptions.ts"
Cohesion: 0.08
Nodes (63): cleanup, dealAgeMin(), deviceStatus(), activated(), checkId(), CLAIM_MS, dealCap(), DealRules (+55 more)

### Community 67 - "load-test.mjs"
Cohesion: 0.08
Nodes (37): b64url(), decodePlay(), googleToken(), verify, AAGUID_DEV, AAGUID_PROD, cbor(), checkPlayVerdict() (+29 more)

### Community 68 - "plans.ts"
Cohesion: 0.07
Nodes (68): viewer, byToken(), cleanup, coordsOf(), create, get, Item, itemOf() (+60 more)

### Community 69 - "convex/manage.ts"
Cohesion: 0.12
Nodes (43): announce(), limitCreates(), TRUST_AFTER, formState(), cleanImageUrl(), publishState(), deleteLinksOf(), Access (+35 more)

### Community 70 - "convex/hype.ts"
Cohesion: 0.09
Nodes (31): crewsOf(), recompute, seen, tonight(), Entry, FLOOR, HALF_LIFE, HYPE (+23 more)

### Community 71 - "ics.ts"
Cohesion: 0.26
Nodes (9): RFC-5545, 6. Dead code and dependencies, addToCalendar(), CalendarEntry, icsFor(), entry, stamp, text() (+1 more)

### Community 72 - "build2.py"
Cohesion: 0.29
Nodes (7): face(), lockup(), m_path(), save(), stickers(), svg(), wordmark_units()

### Community 73 - "build3.py"
Cohesion: 0.29
Nodes (5): card(), save(), svg(), symbol(), word()

### Community 75 - "use-city.ts"
Cohesion: 0.13
Nodes (18): Region, slug, answers, device, UNKNOWN, useHomeStop(), enable(), initial (+10 more)

### Community 76 - "de.ts"
Cohesion: 0.18
Nodes (9): de, de, en, de, en, de, en, de (+1 more)

### Community 77 - "cut_saxony.py"
Cohesion: 0.26
Nodes (8): cut(), stop_times(), fields(), inside(), rows(), write(), CutSaxony, table()

### Community 78 - "board.tsx"
Cohesion: 0.21
Nodes (15): siteBoard, Board(), flaps(), head, line, quiet, Row(), boardList() (+7 more)

### Community 79 - "Testing on real devices (no developer accounts)"
Cohesion: 0.29
Nodes (6): Android: GitHub Actions, Android: local build on Windows, Checking the standalone (Release) app without a phone, Daily loop (both platforms), iOS: GitHub Actions + Feather, Testing on real devices (no developer accounts)

### Community 80 - "Foundations — Tokens & Brand Layer"
Cohesion: 0.12
Nodes (17): Brand colors (hook-only: `useBrand()`), Brand display font, Brand layer: where "playful" lives, Color, Elevation, Foundations — Tokens & Brand Layer, Icons, Imagery (+9 more)

### Community 82 - "attestNode.ts"
Cohesion: 0.25
Nodes (8): Deep links (mitda.de), Guest voting, Measuring, Option A — vote link, Option B — image & text, Share sheet: two options, clear hierarchy, Sharing & Voting, Voting (v3, 2026-11-27)

### Community 83 - "manage/index.ts"
Cohesion: 0.08
Nodes (16): de, en, de, en, de, en, de, en (+8 more)

### Community 84 - "use-legs.ts"
Cohesion: 0.20
Nodes (11): answers, Ask, carried(), keyOf(), LegAsk, LegOptions, minute(), ok() (+3 more)

### Community 85 - "timetable"
Cohesion: 0.12
Nodes (16): sn, geocoding, osm, osr_footpath, reverse_geocoding, url, path, rt (+8 more)

### Community 86 - "Venue & Admin Dashboard ("Mein Place")"
Cohesion: 0.10
Nodes (20): organizers, organizer, isTrusted(), myOrganizers, Assumptions to validate, Awareness signals, Data, Flows (+12 more)

### Community 87 - "ThemedText"
Cohesion: 0.08
Nodes (63): AvatarStack(), pictureFor(), pictures, Badge(), cardSurface, CardAction, Names, DealBox() (+55 more)

### Community 88 - "store"
Cohesion: 0.22
Nodes (12): Devices, @expo/app-integrity@^58.0.2, expo-application@~58.1.2, @expo/app-integrity, expo-application, DeviceSync(), landedOf(), rememberOpen() (+4 more)

### Community 89 - "requireAdmin"
Cohesion: 0.13
Nodes (32): hide, organizerText(), rankEvent, rejectRequest, reviewItem, setOrganizerStatus, adoptCurated, banUser (+24 more)

### Community 90 - "heimweg.android.ts"
Cohesion: 0.08
Nodes (46): Visibility rules, Shortcuts and open points, Where it lives (grouping), Baked, BAKED_PLACEHOLDER, HeimwegLayout(), HeimwegProps, activeHeimweg() (+38 more)

### Community 91 - "use-heimweg.ts"
Cohesion: 0.32
Nodes (12): canRemind(), connectionOf(), load(), Ref, saveRef(), useHeimweg(), activeHeimweg(), endHeimweg() (+4 more)

### Community 92 - "Legal texts"
Cohesion: 0.40
Nodes (5): Decisions (owner, 2026-11-26), Legal texts, Open before launch, Reports, What the texts cover, and why

### Community 93 - "round-live-sync.tsx"
Cohesion: 0.19
Nodes (20): endRoundLive(), onRoundActivityToken(), roundLiveSaved(), roundLiveShown(), roundLiveSupported(), startRoundLive(), queue, RoundLiveSync() (+12 more)

### Community 94 - "mine.tsx"
Cohesion: 0.15
Nodes (21): 1.1 Blockers, expo-constants@~58.0.16, expo-notifications@~58.1.10, expo-constants, expo-notifications, generateMetadata(), FollowingScreen(), segment (+13 more)

### Community 95 - "fold"
Cohesion: 0.14
Nodes (15): importOsm, Range, placeMatch(), DAYS, nameMatches(), norm(), parseOpeningHours(), range() (+7 more)

### Community 96 - "theme.ts"
Cohesion: 0.03
Nodes (161): expo-image, react, react-native, react-native-gesture-handler, listeners, restStore, DayStrip(), DayStrip() (+153 more)

### Community 97 - "reminder.ts"
Cohesion: 0.17
Nodes (20): Change, changeCopy(), changeOf(), connection, Copy, decide(), goneCopy(), HeimwegState (+12 more)

### Community 98 - "app/_layout.tsx"
Cohesion: 0.12
Nodes (19): ErrorBoundary(), RootLayout(), unstable_settings, ClaimGuestVotes(), DocumentTitle(), Ref, titleOf(), InstallReferrer() (+11 more)

### Community 99 - "rank.ts"
Cohesion: 0.07
Nodes (39): offer, again(), AHEAD, Candidate, Liked, LikedPlace, MAX, night() (+31 more)

### Community 101 - "ux-drive.mjs"
Cohesion: 0.13
Nodes (13): AI personas (UX), Load (backend), Simulated users: AI personas and load, arg, dir, evaluate(), look(), [session, cmd, ...rest] (+5 more)

### Community 102 - "pull.test.ts"
Cohesion: 0.70
Nodes (3): EAGER_PULLS, EAGER_WINDOW_MS, pull()

### Community 103 - "run.sh"
Cohesion: 0.83
Nodes (3): serve(), run.sh script, update()

### Community 104 - "convex/less.ts"
Cohesion: 0.12
Nodes (19): add, drop(), MAX, mine, NONE, put(), remove, what (+11 more)

### Community 105 - "home-line.tsx"
Cohesion: 0.25
Nodes (8): Connection, SwipeAway(), leave(), HomeCheck, homeCheck(), LEAVE_BUFFER_MS, last, NOW

### Community 106 - "site/index.tsx"
Cohesion: 0.17
Nodes (21): CityPhoto(), FEATURES, Features(), Hero(), hm(), Lines(), ProofCard(), Shot() (+13 more)

### Community 108 - "Releases and older app builds"
Cohesion: 0.33
Nodes (6): 1. The rule: compatible backend, deployed first, 2. Minimum version: the update screen, 3. EAS Update: JS fixes without the store, 4. Version numbers (semver), 5. The API check, Releases and older app builds

### Community 109 - "Launch checklist — mitda"
Cohesion: 0.17
Nodes (12): 0. Order, 1. What to buy, 2. Free accounts and registrations, 3. Legal, 4. Production server, 5. App and repo changes for production, 6. Store listings, 7. Content (+4 more)

### Community 110 - "share.ts"
Cohesion: 0.17
Nodes (16): Where tokens live, CONVEX_HTTP, WEB_ORIGIN, apple(), LatLng, modes, openDirections(), openInMaps() (+8 more)

### Community 111 - "pageMeta"
Cohesion: 0.19
Nodes (17): generateMetadata(), EventRoute(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), PlaceRoute() (+9 more)

### Community 112 - "devDependencies"
Cohesion: 0.13
Nodes (15): { defineConfig }, expoConfig, devDependencies, esbuild@^0.27.0, eslint@^9.0.0, eslint-config-expo@~58.0.4, @types/node@^26.6.10, @types/react@~19.3.0 (+7 more)

### Community 113 - "structured-data.ts"
Cohesion: 0.15
Nodes (18): Metadata, FONT_CSS, FONTS, has(), Root(), SITE_LD, address(), clip() (+10 more)

### Community 114 - "use-near.ts"
Cohesion: 0.21
Nodes (16): Big sites, byNearest(), entranceFor(), kmFmts, kmText(), metersBetween(), metersTo(), near() (+8 more)

### Community 116 - "utils/seo.ts"
Cohesion: 0.23
Nodes (12): middleware(), MOVED, sitemap(), unstable_settings, day(), robotsTxt(), sitemapXml(), STATIC_PATHS (+4 more)

### Community 117 - "time.ts"
Cohesion: 0.07
Nodes (49): placeAt(), Change, DEBOUNCE_MS, Known, whenLabel(), checkDrop(), DROP_TTL_MS, DropInput (+41 more)

### Community 118 - "lib/links.ts"
Cohesion: 0.12
Nodes (26): fetchChecked(), fetchableUrl(), cleanLink(), decodeEntities(), ENTITIES, handleOf(), hostOf(), MAX_LINKS (+18 more)

### Community 119 - "surprise/index.tsx"
Cohesion: 0.08
Nodes (51): Mode, SaveShareRow(), WebHomeMark(), shuffle, useLegs(), Evening, EveningPage(), shareText() (+43 more)

### Community 120 - "brand-assets.mjs"
Cohesion: 0.20
Nodes (4): canvas(), inner(), require, require

### Community 121 - "live.tsx"
Cohesion: 0.08
Nodes (54): Chip(), CancelledLine(), DecisionLine(), DetailEyebrow(), heroOf(), Segmented(), SheetModal(), Sheet() (+46 more)

### Community 122 - "useNear"
Cohesion: 0.18
Nodes (16): wasNear(), Code, Data, Hints, Nochmal?, Open, Privacy, The question (+8 more)

### Community 123 - "Venue dashboard screens ("Mein Place")"
Cohesion: 0.27
Nodes (7): Form kit (`@/components/form`), Routes (`src/app/manage/**` = thin files, screens live here), Screen pattern, Strings and errors, Venue dashboard screens ("Mein Place"), formatEuro(), parseEuro()

### Community 124 - "filters.ts"
Cohesion: 0.07
Nodes (60): FeedRange, MapControl(), LocateButton(), setCity(), useCity(), DayBar(), FeedSkeleton(), dayOf() (+52 more)

### Community 125 - "env"
Cohesion: 0.05
Nodes (36): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+28 more)

### Community 126 - "guest.ts"
Cohesion: 0.10
Nodes (22): expo-secure-store@~58.0.3, expo-sqlite@~58.0.18, expo-secure-store, expo-sqlite, device, Birth, birthYears(), parseBirth() (+14 more)

### Community 127 - "convex_generated_server_queryctx"
Cohesion: 0.19
Nodes (13): MAX_MANY, MAX_WALK_S, Near, NEAR_M, nearby(), oneToManyUrl(), Spot, a (+5 more)

### Community 128 - "plan-tray.ts"
Cohesion: 0.16
Nodes (16): TabsLayout(), unstable_settings, WebTabs(), addToPlan(), useAddToPlan(), byKind(), listeners, places (+8 more)

### Community 129 - "api-diff.test.mjs"
Cohesion: 0.22
Nodes (9): accepts(), diffApi(), diffArgs(), same(), args(), check(), fn(), num (+1 more)

### Community 130 - "useStackScreenOptions"
Cohesion: 0.13
Nodes (15): 4. Client performance (React Native and web), Low, Medium, Components — one of each, Feedback: one rule per outcome, Native adoptions (iOS), Sheet, Component map (+7 more)

### Community 131 - "Error reports (GlitchTip)"
Cohesion: 0.33
Nodes (5): Error reports (GlitchTip), Not covered, Setting it up, Source maps (open), What a report holds, and what never does

### Community 132 - "utils/seo.ts"
Cohesion: 0.15
Nodes (16): EveningRoute(), generateMetadata(), generateMetadata(), InviteRoute(), generateMetadata(), ListRoute(), ShareRoute(), generateMetadata() (+8 more)

### Community 133 - "en.ts"
Cohesion: 0.16
Nodes (11): en, Strings, en, de, en, de, en, de (+3 more)

### Community 134 - "convex/card.tsx"
Cohesion: 0.18
Nodes (14): day, og, PAGES, photo(), Poster(), ready, render, require (+6 more)

### Community 135 - "site-shot.mjs"
Cohesion: 0.17
Nodes (8): connect(), launchChrome(), lock, [path = 'hallo', out = 'shot.png', ...rest], profile, [w, h, y, wait], dir, PATHS

### Community 136 - "Ranking: what gets to whom"
Cohesion: 0.29
Nodes (7): Admin, Measuring it, Not built yet, Principle, Ranking: what gets to whom, Several days, Where it runs

### Community 137 - "scripts"
Cohesion: 0.18
Nodes (11): scripts, android, api:check, api:save, deploy:backend, ios, kill:expo, lint (+3 more)

### Community 138 - "version-check.mjs"
Cohesion: 0.26
Nodes (9): isExpoServer(), mine, servers, git(), isSemver(), main(), SHIPS, ships() (+1 more)

### Community 139 - "social/index.ts"
Cohesion: 0.17
Nodes (8): de, en, de, en, de, en, de, en

### Community 140 - "convex/stock.ts"
Cohesion: 0.11
Nodes (27): IMAGE_TYPES, imageType(), MAX_IMAGE_BYTES, own(), storageUrl(), WithImage, fromCommons(), Meta (+19 more)

### Community 141 - "Platforms — iOS, Android, Web"
Cohesion: 0.33
Nodes (6): Liquid Glass rules, Material 3 Expressive rules (Android), Navigation structure, Platform targets, Platforms — iOS, Android, Web, Web rules

### Community 143 - "System Integration"
Cohesion: 0.15
Nodes (13): get, leaveAt(), toHeimwegState(), Build mode, MVP: baseline, MVP: home-screen widgets, MVP: Live Activities (iOS) / Live Updates (Android), Permissions etiquette (+5 more)

### Community 144 - "entry.ts"
Cohesion: 0.40
Nodes (5): Geo, DEFAULT_CITY, savedCity(), cityName(), mapsQuery()

### Community 145 - "round-core.ts"
Cohesion: 0.13
Nodes (23): LIVE_NAME, liveEndsAt(), liveWindow(), parseRoundPush(), roundLivePayload(), RoundLiveState, safe(), state (+15 more)

### Community 146 - "1. Android"
Cohesion: 0.17
Nodes (11): 1.2 Major, 1.3 Minor, 1.4 Polish and possible, 1. Android, 2.1 Blockers, 2.2 Major, 2.3 Minor, 2.4 Polish and possible (+3 more)

### Community 147 - "i18n/index.ts"
Cohesion: 0.06
Nodes (75): Motion vocabulary, expo-glass-effect, expo-web-browser, WithAppBanner(), AwarenessList(), SectionHeader(), ActionBar(), DetailMissing() (+67 more)

### Community 148 - "round-live.android.ts"
Cohesion: 0.27
Nodes (12): parseRoundData(), ROUND_STORE_KEY, RoundSaved, endRoundLive(), handleRoundPush(), hasSlot(), post(), roundLiveShown() (+4 more)

### Community 149 - "Motion & Haptics"
Cohesion: 0.17
Nodes (12): 1. Should it animate?, 2. Tokens, 3. Transitions, 4. Press & gesture feedback, 6. Reduced motion & accessibility, 7. Performance rules, Delight moments, Motion & Haptics (+4 more)

### Community 150 - "UI consistency: what is still open (2026-11-26)"
Cohesion: 0.33
Nodes (6): Layering, Look or behaviour that changed as a side effect (decide: keep or restore), Needs a look on a real device (iOS 26, an older iOS, Android, web; light and dark), Spec still ahead of the code, Tokens still missing, UI consistency: what is still open (2026-11-26)

### Community 152 - "program.tsx"
Cohesion: 0.29
Nodes (6): groupProgram(), isLive(), ProgramDay, Slot, slotEnd(), slots

### Community 153 - "Design System — Index & Rules"
Cohesion: 0.22
Nodes (9): Design System — Index & Rules, Named anti-patterns (reject in review), Owner decisions (2026-11-25), Owner decisions (2026-11-26), Owner decisions (2026-11-27), Personality, Review checklist (before calling a screen done), The golden rules (+1 more)

### Community 154 - "updates"
Cohesion: 0.18
Nodes (10): patterns, expo, interval, updates, directory, groups, open-pull-requests-limit, package-ecosystem (+2 more)

### Community 155 - "components/hours.tsx"
Cohesion: 0.09
Nodes (43): Clock, clock, formatExceptions(), formatRanges(), Hours, HoursState, hoursState(), minuteOf() (+35 more)

### Community 156 - "Search and link previews"
Cohesion: 0.25
Nodes (7): Preview pictures, Search and link previews, Shortcuts and open points, Sitemap and robots, Structured data, What is indexed, JsonLd()

### Community 157 - "convex/transit.ts"
Cohesion: 0.07
Nodes (64): attachLiveActivity, check, create, drop, expire, forgetActivity, latLng, liveIos() (+56 more)

### Community 158 - "add-to-calendar.tsx"
Cohesion: 0.43
Nodes (4): AddToCalendar(), Entry, useAddToCalendar(), addToCalendar()

### Community 159 - "error-reports.ts"
Cohesion: 0.13
Nodes (12): config, { getSentryExpoConfig }, waiting, @sentry/react-native@~8.28.1, @sentry/react-native, errorOptions, early, hold() (+4 more)

### Community 160 - "apns.ts"
Cohesion: 0.53
Nodes (4): b64url(), bearer(), liveActivity, post()

### Community 161 - "content/program.ts"
Cohesion: 0.53
Nodes (4): addDays(), TierProblem, tierProblems(), weekStartOf()

### Community 162 - "arrowFocus"
Cohesion: 0.47
Nodes (4): arrowFocus(), KeyEvent, keys, setup()

### Community 163 - "web-server.mjs"
Cohesion: 0.13
Nodes (16): RFC-9110, cacheControl(), COMPRESSIBLE, etagOf(), notModified(), pickEncoding(), brotli, client (+8 more)

### Community 164 - "api-check.mjs"
Cohesion: 0.18
Nodes (6): baseline, baselinePath, { breaking, info }, current, entries, root

### Community 165 - "api.d.ts"
Cohesion: 0.03
Nodes (182): approveAllFrom, approveRequest, cityEvents(), decide(), Get, ReviewKind, challenge, consume (+174 more)

### Community 166 - "haptics-android.ts"
Cohesion: 0.47
Nodes (4): AndroidHaptic, androidHaptic(), table, droid()

### Community 168 - "server.d.ts"
Cohesion: 0.25
Nodes (6): ActionCtx, DatabaseReader, DatabaseWriter, Env, MutationCtx, QueryCtx

### Community 170 - "finder.ts"
Cohesion: 0.12
Nodes (33): Element, gemini(), OSM_CATEGORY, overpass(), read, SCHEMA, sha(), source (+25 more)

### Community 171 - "MAIL.md"
Cohesion: 0.40
Nodes (4): Mail, One shape, The logo, The mails

### Community 172 - "AdminContent"
Cohesion: 0.60
Nodes (3): AdminContentRoute(), AdminPlaceRoute(), AdminContent()

### Community 173 - "Picks"
Cohesion: 0.17
Nodes (12): isAllAges(), Categorised, Pick, PICKS, SHELF, shelfOf(), shown(), stickersOf() (+4 more)

### Community 174 - "ManageEvent"
Cohesion: 0.60
Nodes (3): ManageEventRoute(), ManageEventNewRoute(), ManageEvent()

### Community 175 - "use-seen.ts"
Cohesion: 0.40
Nodes (5): Tracking opens, openedBefore, read(), sent, useSeen()

### Community 176 - "Age & alcohol"
Cohesion: 0.50
Nodes (4): Age & alcohol, Data, Open, Rules

### Community 177 - "alcohol.ts"
Cohesion: 0.50
Nodes (3): BEER_WINE, guessAgeMin(), SPIRITS

### Community 178 - "AGENTS.md"
Cohesion: 0.29
Nodes (6): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules, Link

### Community 180 - "liveActivityKit"
Cohesion: 0.16
Nodes (12): HeimwegLive, HeimwegLiveNative, expo@~58.1.0, expo-widgets@~58.0.30, expo, expo-widgets, liveActivityKit(), firstToken() (+4 more)

### Community 183 - "schema.ts"
Cohesion: 0.09
Nodes (20): DataModel, Doc, Id, TableNames, hintV, awarenessFields, entrance, fact (+12 more)

### Community 185 - "knip.json"
Cohesion: 0.50
Nodes (3): entry, project, $schema

### Community 188 - "trackPickOpen"
Cohesion: 0.67
Nodes (4): pickStep(), Pick counts, trackPickOpen(), trackPicksShown()

### Community 189 - "scrape-places.mjs"
Cohesion: 0.50
Nodes (3): MAP, out, seen

## Knowledge Gaps
- **12 isolated node(s):** `RFC-1918`, `RFC-5322`, `ActivityKit`, `SwiftUI`, `TipKit` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1364 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **23 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `convex` connect `api.d.ts` to `expo-router`, `shell.tsx`, `utils/seo.ts`, `convex/card.tsx`, `convex/rounds.ts`, `screens/manage/join.tsx`, `convex/stock.ts`, `components/motion.tsx`, `form.tsx`, `convex/visits.ts`, `i18n/index.ts`, `Section`, `components/hours.tsx`, `adminContent.ts`, `convex/transit.ts`, `finds.ts`, `package.json`, `apns.ts`, `Button`, `Appear`, `ScreenMessage`, `convex/series.ts`, `feed.ts`, `Building blocks`, `server.d.ts`, `categoryColor`, `finder.ts`, `use-seen.ts`, `schema.ts`, `screens/manage/admin/queue.tsx`, `t`, `convex/lists.ts`, `convex/changes.ts`, `convex/team.ts`, `redemptions.ts`, `load-test.mjs`, `plans.ts`, `convex/manage.ts`, `convex/hype.ts`, `use-city.ts`, `use-legs.ts`, `ThemedText`, `store`, `use-heimweg.ts`, `round-live-sync.tsx`, `mine.tsx`, `theme.ts`, `reminder.ts`, `app/_layout.tsx`, `convex/less.ts`, `site/index.tsx`, `share.ts`, `time.ts`, `surprise/index.tsx`, `live.tsx`, `useNear`, `filters.ts`?**
  _High betweenness centrality (0.146) - this node is a cross-community bridge._
- **What connects `RFC-1918`, `RFC-5322`, `ActivityKit` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `expo-router` be split into smaller, more focused modules?**
  _Cohesion score 0.04416839199447895 - nodes in this community are weakly interconnected._
- **Why does `t` connect `t` to `plan-tray.ts`, `shell.tsx`, `useStackScreenOptions`, `expo-router`, `utils/seo.ts`, `utils/tips.ts`, `screens/manage/join.tsx`, `components/motion.tsx`, `form.tsx`, `round-live.ios.ts`, `i18n/index.ts`, `round-live.android.ts`, `m`, `Section`, `near.tsx`, `components/hours.tsx`, `Building blocks`, `add-to-calendar.tsx`, `Button`, `Appear`, `ScreenMessage`, `categoryColor`, `AdminContent`, `Picks`, `ManageEvent`, `legal/index.tsx`, `PlaceDetail`, `screens/manage/admin/queue.tsx`, `use-city.ts`, `board.tsx`, `Foundations — Tokens & Brand Layer`, `ThemedText`, `heimweg.android.ts`, `use-heimweg.ts`, `round-live-sync.tsx`, `mine.tsx`, `theme.ts`, `app/_layout.tsx`, `site/index.tsx`, `pageMeta`, `use-near.ts`, `time.ts`, `surprise/index.tsx`, `live.tsx`, `filters.ts`?**
  _High betweenness centrality (0.081) - this node is a cross-community bridge._
- **Should `expo` be split into smaller, more focused modules?**
  _Cohesion score 0.045454545454545456 - nodes in this community are weakly interconnected._
- **Why does `Components — one of each` connect `useStackScreenOptions` to `expo-router`, `shell.tsx`, `SITE.md`, `Building blocks`?**
  _High betweenness centrality (0.045) - this node is a cross-community bridge._
- **Should `backend` be split into smaller, more focused modules?**
  _Cohesion score 0.08333333333333333 - nodes in this community are weakly interconnected._