# Graph Report - chems  (2026-11-30)

## Corpus Check
- 816 files · ~622,185 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: (none) 5, .podspec 2, .example 1)

## Summary
- 5739 nodes · 24511 edges · 206 communities (173 shown, 33 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 635 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `fa2a4ff7`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- setup/index.tsx
- convex/series.ts
- expo
- backend
- Product Brief — "Chems" (working title)
- t
- site/motion.tsx
- convex/threads.ts
- tsconfig.json
- build5.py
- homeReminders.ts
- Welcome to your Expo app 👋
- event.tsx
- series.tsx
- convex/visits.ts
- TipAnchorModule.kt
- CLAUDE.md
- row.tsx
- site/index.tsx
- SITE.md
- Auth & Accounts
- convex/alerts.ts
- SKILL.md
- appMeta
- Appear
- build4.py
- convex/requests.ts
- dependencies
- feed.ts
- match.ts
- lib/surprise.ts
- utils/tips.ts
- screens/manage/admin/finds.tsx
- Brand — mitda
- share/index.tsx
- plan-tray.ts
- hero.tsx
- Button
- build7.py
- DealForm
- categoryColor
- Logo — mitda
- Transit — "Wie komm ich heim?"
- Architecture (proposal)
- TipAnchorView
- Weather-aware Suggestions
- HeimwegLiveModule.kt
- build6.py
- crew/index.tsx
- screens.tsx
- with
- with
- mine.tsx
- event-card.tsx
- use-seen.ts
- feed/index.tsx
- TipAnchorView
- utils/seo.ts
- { signOut, refreshSession, isAuthenticated }
- town.ts
- app-store.web.ts
- Product Marketing Context — mitda
- convex/admin.ts
- The public site: start page, about, venues
- api-check.mjs
- redemptions.ts
- load-test.mjs
- plans.ts
- manage/place.tsx
- welcome/index.tsx
- legal/index.tsx
- build2.py
- build3.py
- Context
- round-live-sync.tsx
- de.ts
- cut_saxony.py
- time.ts
- Testing on real devices (no developer accounts)
- Android and web: design and UX audit, what is still open (2026-11-29)
- HeimwegNotifier.kt
- site-shot.mjs
- manage/index.ts
- ref_node_assert
- timetable
- devDependencies
- convex/transit.ts
- TipAnchorModule.swift
- place/index.tsx
- heimweg.android.ts
- use-heimweg.ts
- Legal texts
- Foundations — Tokens & Brand Layer
- convex/rounds.ts
- +middleware.ts
- convex/card.tsx
- package.json
- map/index.tsx
- structured-data.ts
- .mcp.json
- ux-drive.mjs
- Admin area v3: inbox, venues, conversations
- run.sh
- board.tsx
- ics.ts
- lib/journey.ts
- auth.ts
- Launch checklist — mitda
- Search and link previews
- round-live.ios.ts
- plans/index.tsx
- +html.tsx
- use-near.ts
- convex
- liveActivityKit
- guest.ts
- entry.ts
- brand-assets.mjs
- legal/index.tsx
- model.ts
- extract.ts
- filters.ts
- env
- theme.ts
- convex_generated_server_queryctx
- p/[id].tsx
- api-diff.test.mjs
- queryClock
- Error reports (GlitchTip)
- way-home.test.ts
- Building blocks
- rank.ts
- merge.ts
- lib/links.ts
- scripts
- version-check.mjs
- social/index.ts
- utils/funnel.ts
- Motion & Haptics
- convex/team.ts
- System Integration
- Surprise
- round-core.ts
- lib/hours.ts
- expo-calendar
- finder.ts
- app/_layout.tsx
- lib/stock.ts
- Social
- Visits: "Wie war's?"
- Ranking: what gets to whom
- updates
- manage/hours.tsx
- round-live.ios.ts
- Presse & Posts — articles and Instagram/TikTok posts
- Design System — Index & Rules
- error-reports.ts
- pick-image.ts
- Venue & Admin Dashboard ("Mein Place")
- MAIL.md
- web-server.mjs
- Releases and older app builds
- ThemedText
- document-title.tsx
- i18n/less.ts
- server.d.ts
- i18n/links.ts
- convex/admin.ts
- Funde — new events and places, found automatically
- error.ts
- manage/team.ts
- i18n/site.ts
- i18n/tips.ts
- Age & alcohol
- Technical Documentation — Index
- AGENTS.md
- icon-glyphs.web.ts
- MoneyField
- i18n/visits.ts
- dataModel.d.ts
- manage/awareness.tsx
- lib/program.ts
- knip.json
- next-step.tsx
- glyphs
- kill-expo.mjs
- content/program.ts
- age/index.tsx
- android
- UI consistency: what is still open (2026-11-26)
- ManageSeries
- Platforms — iOS, Android, Web
- expo-haptics
- deal.tsx
- expo-localization
- expo-quick-actions
- expo-splash-screen@~58.0.15
- expo-system-ui
- i18n-js
- @react-native-masked-view/masked-view
- near

## God Nodes (most connected - your core abstractions)
1. `t` - 737 edges
2. `ThemedText()` - 301 edges
3. `Button()` - 237 edges
4. `convex` - 202 edges
5. `react` - 197 edges
6. `expo-router` - 181 edges
7. `react-native` - 178 edges
8. `Appear()` - 177 edges
9. `Section()` - 176 edges
10. `space` - 152 edges

## Surprising Connections (you probably didn't know these)
- `Open` --references--> `audience()`  [INFERRED]
  docs/tech/SECURITY.md → convex/changes.ts
- `Crew` --references--> `crewOf()`  [INFERRED]
  docs/tech/SOCIAL.md → convex/crew.ts
- `Awareness signals` --references--> `eventRow()`  [INFERRED]
  docs/tech/DATA_MODEL.md → convex/feed.ts
- `What admins hear` --references--> `tellAdmins()`  [INFERRED]
  docs/tech/FINDS.md → convex/finds.ts
- `Duplicates (`convex/lib/match.ts`, tested)` --references--> `flagDuplicate()`  [INFERRED]
  docs/tech/FINDS.md → convex/finds.ts

## Import Cycles
- 2-file cycle: `convex/admin.ts -> convex/manage.ts -> convex/admin.ts`
- 2-file cycle: `convex/crew.ts -> convex/visits.ts -> convex/crew.ts`
- 2-file cycle: `src/screens/manage/admin/panes.tsx -> src/screens/manage/admin/search/bar.tsx -> src/screens/manage/admin/panes.tsx`
- 2-file cycle: `src/screens/manage/admin/panes.tsx -> src/screens/manage/admin/search/frame.tsx -> src/screens/manage/admin/panes.tsx`
- 3-file cycle: `src/screens/manage/admin/panes.tsx -> src/screens/manage/admin/search/frame.tsx -> src/screens/manage/admin/search/results.tsx -> src/screens/manage/admin/panes.tsx`
- 3-file cycle: `convex/admin.ts -> convex/manage.ts -> convex/finds.ts -> convex/admin.ts`

## Communities (206 total, 33 thin omitted)

### Community 0 - "setup/index.tsx"
Cohesion: 0.12
Nodes (35): generateMetadata(), categoryIcons, TitledScreen(), useTitleScroll(), BrandInput(), marquee, usePoster, firstName() (+27 more)

### Community 1 - "convex/series.ts"
Cohesion: 0.11
Nodes (39): marksUnseen(), needsReview(), addDays(), fromDay(), isDate(), isTime, nthWeekday(), occurrences() (+31 more)

### Community 3 - "expo"
Cohesion: 0.04
Nodes (45): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, blockedPermissions, intentFilters, package (+37 more)

### Community 4 - "backend"
Cohesion: 0.08
Nodes (23): condition, environment, healthcheck, image, ports, stop_grace_period, stop_signal, volumes (+15 more)

### Community 5 - "Product Brief — "Chems" (working title)"
Cohesion: 0.09
Nodes (23): 10. Weak spots & risks, 11. Metrics & gates (no monetisation before gates), 12. Monetisation (after gates), 13. Growth, 14. Open decisions (owner), 15. Research notes (2026-11-25), 1. One-liner, 2. Competitive landscape (+15 more)

### Community 6 - "t"
Cohesion: 0.04
Nodes (100): RedeemRoute(), generateMetadata(), ReportRoute(), AccountTabLayout(), FeedTabLayout(), MapTabLayout(), PlansTabLayout(), SearchTabLayout() (+92 more)

### Community 7 - "site/motion.tsx"
Cohesion: 0.10
Nodes (25): brandSurface, categoryColors, CategoryFamily, siteMotion, sitePhase, sitePhone, sitePoster, stickerTilt (+17 more)

### Community 8 - "convex/threads.ts"
Cohesion: 0.06
Nodes (58): accept, Attachment, attachments, fail, fetch, file, get, keep (+50 more)

### Community 9 - "tsconfig.json"
Cohesion: 0.20
Nodes (9): expo/tsconfig.base, compilerOptions, allowImportingTsExtensions, paths, strict, extends, include, @/assets/* (+1 more)

### Community 10 - "build5.py"
Cohesion: 0.12
Nodes (22): add(), ang(), cap(), finger(), hand(), left_n(), lerp(), mark() (+14 more)

### Community 11 - "homeReminders.ts"
Cohesion: 0.12
Nodes (31): create, saved, scheduleNext(), Change, changeCopy(), changeOf(), cleanupAt(), connection (+23 more)

### Community 12 - "Welcome to your Expo app 👋"
Cohesion: 0.29
Nodes (6): Get a fresh project, Get started, Join the community, Learn more, Other setup steps, Welcome to your Expo app 👋

### Community 13 - "event.tsx"
Cohesion: 0.18
Nodes (20): ManageEventRoute(), ManageEventNewRoute(), FormScreen(), useLeaveGuard(), AwarenessSection(), EventData, EventForm(), ManageEvent() (+12 more)

### Community 14 - "series.tsx"
Cohesion: 0.12
Nodes (32): ChoiceChips(), FREQS, hours, nthKey(), NTHS, Rule, ruleText(), SeriesData (+24 more)

### Community 15 - "convex/visits.ts"
Cohesion: 0.06
Nodes (69): noteMates(), checkReport(), EMAIL_MAX, NO_HOURS, NOT_HELD, NOTE_MAX, ONLY, Reason (+61 more)

### Community 16 - "TipAnchorModule.kt"
Cohesion: 0.07
Nodes (3): RichTooltip(), TipAnchorModule, TipSpecRecord

### Community 17 - "CLAUDE.md"
Cohesion: 0.29
Nodes (6): Backend changes, Design, graphify, Ownership, Product, Versioning

### Community 18 - "row.tsx"
Cohesion: 0.11
Nodes (33): AdminInboxRoute(), SwipeAction(), CardKeys, drop(), dropKey(), Entry, EntryOf, Inbox (+25 more)

### Community 19 - "site/index.tsx"
Cohesion: 0.10
Nodes (61): Screens, Pages, expo-image, generateMetadata(), NotFound(), generateMetadata(), Result, WaitlistRoute() (+53 more)

### Community 20 - "SITE.md"
Cohesion: 0.30
Nodes (4): Components — one of each, Feedback: one rule per outcome, Native adoptions (iOS), Sheet

### Community 21 - "Auth & Accounts"
Cohesion: 0.18
Nodes (11): Account deletion, Auth & Accounts, Backend requirement, Buttons per platform, Deployment env vars (`npx convex env set …`), Email limits, Flows, Nudge (+3 more)

### Community 22 - "convex/alerts.ts"
Cohesion: 0.11
Nodes (32): activations(), check, cleanup, perPlace(), placeName(), Activation, Alert, atLimit() (+24 more)

### Community 24 - "appMeta"
Cohesion: 0.05
Nodes (47): BannedRoute(), generateMetadata(), generateMetadata(), ErrorBoundary(), generateMetadata(), FollowRoute(), generateMetadata(), generateMetadata() (+39 more)

### Community 25 - "Appear"
Cohesion: 0.05
Nodes (94): Motion vocabulary, Motion vocabulary, AdminNumbersRoute(), ManageClaimRoute(), JoinMessagesRoute(), ManageEventsRoute(), ManageGuideRoute(), ManageHomeRoute() (+86 more)

### Community 26 - "build4.py"
Cohesion: 0.11
Nodes (30): bounds(), curve(), D(), ellipse(), from_d(), grow(), line(), roundoff() (+22 more)

### Community 27 - "convex/requests.ts"
Cohesion: 0.04
Nodes (122): challenge, consume, enabled(), record, removeUserCrew(), blocked, ipHit, register (+114 more)

### Community 28 - "dependencies"
Cohesion: 0.06
Nodes (35): dependencies, convex@^1.51.0, @convex-dev/auth@^2.1.0, expo-apple-authentication@~58.0.3, expo-constants@~58.0.16, expo-glass-effect@~58.0.6, expo-image@~58.0.19, expo-linking@~58.0.17 (+27 more)

### Community 29 - "feed.ts"
Cohesion: 0.05
Nodes (95): assignTowns(), CHEMNITZ_TOWNS, list, reassignTowns, seedChemnitzTowns, townName(), townNames, townsOf() (+87 more)

### Community 30 - "match.ts"
Cohesion: 0.10
Nodes (26): importOsm, Fact, Range, CLOSE_MS, EventLike, Field, FIELDS, NEARBY_M (+18 more)

### Community 31 - "lib/surprise.ts"
Cohesion: 0.06
Nodes (41): now, build(), buildEvening(), Candidate, Evening, Leg, legBetween(), meters() (+33 more)

### Community 32 - "utils/tips.ts"
Cohesion: 0.15
Nodes (24): High, native, TipAnchor(), TipAnchorProps, TipSpec, TipSpot(), PlanBar(), WelcomeCard() (+16 more)

### Community 33 - "screens/manage/admin/finds.tsx"
Cohesion: 0.06
Nodes (76): AdminSourceRoute(), Caption(), DateTimeField(), Field(), showLocal(), switchLabel(), SwitchRow(), LatLng (+68 more)

### Community 34 - "Brand — mitda"
Cohesion: 0.18
Nodes (11): Brand — mitda, Category colours (owner, 2026-11-27), Colour, Full-screen brand moments (2026-11-26), Mail (2026-11-28), Name & line, Open, Personality (+3 more)

### Community 35 - "share/index.tsx"
Cohesion: 0.16
Nodes (19): daysAhead(), expo-notifications, ShareRoute(), FollowSwitch(), useFollow(), aligned, NotifyMeButton(), Plan (+11 more)

### Community 36 - "plan-tray.ts"
Cohesion: 0.16
Nodes (16): TabsLayout(), unstable_settings, WebTabs(), addToPlan(), useAddToPlan(), byKind(), listeners, places (+8 more)

### Community 37 - "hero.tsx"
Cohesion: 0.11
Nodes (22): isAllAges(), brandBody, siteCity, siteHero, siteType, aspect, fit, Hero() (+14 more)

### Community 38 - "Button"
Cohesion: 0.04
Nodes (163): api, fill(), Component map, AdminContentRoute(), AdminDropRoute(), AdminLinksRoute(), AdminLogRoute(), AdminOrganizerRoute() (+155 more)

### Community 39 - "build7.py"
Cohesion: 0.11
Nodes (15): save(), svg(), word(), wordmark(), ymax(), board(), fills(), glyph() (+7 more)

### Community 40 - "DealForm"
Cohesion: 0.20
Nodes (16): EVENT_MS, localIso(), DealForm(), endOfDay(), fromHHMM(), fromYmd(), isoWeekday(), nextSlotStart() (+8 more)

### Community 41 - "categoryColor"
Cohesion: 0.10
Nodes (49): expo-maps, maplibre-gl, EventMap(), AREA_ALPHA, EventMap(), EventMapProps, EventMap(), none (+41 more)

### Community 42 - "Logo — mitda"
Cohesion: 0.18
Nodes (10): Anatomy, Decided, Editing the logo, Files, Logo — mitda, Parked (backup), Rejected, Rules for the hand (owner feedback) (+2 more)

### Community 43 - "Transit — "Wie komm ich heim?""
Cohesion: 0.15
Nodes (13): Algorithm: "last connection home", Caching and ids, Data, Engine: self-hosted MOTIS, First release, Keeping answers correct (freshness), Later, Measured 2026-11-26 (MOTIS v2.11.4, Docker, Saxony cut + Saxony OSM) (+5 more)

### Community 44 - "Architecture (proposal)"
Cohesion: 0.20
Nodes (10): Organizer, Architecture (proposal), Auth model, Background job rules, Compliance checklist (must exist before public launch), Components, Local development, Location (+2 more)

### Community 46 - "Weather-aware Suggestions"
Cohesion: 0.25
Nodes (8): Classification per time window, Data requirement, Data source, Failure behaviour, Implementation (v1, 2026-11-26), Pipeline, Ranking effect, Weather-aware Suggestions

### Community 48 - "build6.py"
Cohesion: 0.19
Nodes (14): board(), both(), clearance(), seg(), flat(), icon(), in_tile(), in_word() (+6 more)

### Community 49 - "crew/index.tsx"
Cohesion: 0.07
Nodes (57): Shared layer: gaps found during migration, MagicLinkRoute(), SaveRoute(), AvatarStack(), pictureFor(), pictures, SectionHeader(), Names (+49 more)

### Community 50 - "screens.tsx"
Cohesion: 0.10
Nodes (23): sitePicks, stickerFloat, FeedItem, bobs, cluster, Categorised, Pick, PICKS (+15 more)

### Community 51 - "with"
Cohesion: 0.06
Nodes (34): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+26 more)

### Community 52 - "with"
Cohesion: 0.08
Nodes (25): env, runs-on, steps, timeout-minutes, EXPO_PUBLIC_CONVEX_HTTP_URL, EXPO_PUBLIC_CONVEX_SITE_URL, EXPO_PUBLIC_CONVEX_URL, EXPO_PUBLIC_WEB_URL (+17 more)

### Community 53 - "mine.tsx"
Cohesion: 0.24
Nodes (15): segment, SettingsScreen(), CrewVisibleSwitch(), setHapticsEnabled(), Appearance, applyAppearance(), hapticsOn(), Language (+7 more)

### Community 54 - "event-card.tsx"
Cohesion: 0.18
Nodes (38): fitsAge(), EventMeta(), stubLine(), stubOf(), Teaser, useLargeText(), linkMenu(), useCardMenu() (+30 more)

### Community 55 - "use-seen.ts"
Cohesion: 0.17
Nodes (12): Admin, Deals, Deliberately not built, Heute was los, How "hyped" is decided, Hype: social proof without numbers, Live signals, Not built (+4 more)

### Community 56 - "feed/index.tsx"
Cohesion: 0.08
Nodes (40): LESS, PICK_MIN, pickRail(), rank(), Rankable, Ranked, Reason, seenKey() (+32 more)

### Community 58 - "utils/seo.ts"
Cohesion: 0.12
Nodes (18): generateMetadata(), InviteRoute(), generateMetadata(), ListRoute(), RoundRoute(), generateMetadata(), plannerOf(), VoteRoute() (+10 more)

### Community 60 - "town.ts"
Cohesion: 0.20
Nodes (12): core(), localityOf(), metersApart, metersToRegion(), nearestRegion(), Point, towns, townOf() (+4 more)

### Community 62 - "Product Marketing Context — mitda"
Cohesion: 0.12
Nodes (17): Age & alcohol in marketing, Brand Voice, Changelog, Competitive Landscape, Customer Language, Differentiation, Goals, Learnings (+9 more)

### Community 63 - "convex/admin.ts"
Cohesion: 0.03
Nodes (198): approveAllFrom, approvedEdit(), approveRequest, decide(), Get, hide, hideItem(), HideKind (+190 more)

### Community 64 - "The public site: start page, about, venues"
Cohesion: 0.17
Nodes (12): Before launch, Counting, Layout and tokens, Motion, Poster by the clock, Proof without numbers we don't have, Rules for the copy, The public site: start page, about, venues (+4 more)

### Community 65 - "api-check.mjs"
Cohesion: 0.20
Nodes (6): baseline, baselinePath, { breaking, info }, current, entries, root

### Community 66 - "redemptions.ts"
Cohesion: 0.08
Nodes (61): dealAgeMin(), deviceStatus(), activated(), checkId(), CLAIM_MS, dealCap(), DealRules, Fix (+53 more)

### Community 67 - "load-test.mjs"
Cohesion: 0.08
Nodes (37): b64url(), decodePlay(), googleToken(), verify, AAGUID_DEV, AAGUID_PROD, cbor(), checkPlayVerdict() (+29 more)

### Community 68 - "plans.ts"
Cohesion: 0.06
Nodes (69): viewer, byToken(), cleanup, coordsOf(), get, Item, itemOf(), mine (+61 more)

### Community 69 - "manage/place.tsx"
Cohesion: 0.12
Nodes (19): ManagePlaceRoute(), gapHint(), ImageState, PageState(), CATEGORIES, ManagePlace(), options(), Place (+11 more)

### Community 70 - "welcome/index.tsx"
Cohesion: 0.12
Nodes (24): generateMetadata(), NudgeRoute(), generateMetadata(), WelcomeRoute(), BrandMark(), marks, Poster(), oauth() (+16 more)

### Community 71 - "legal/index.tsx"
Cohesion: 0.15
Nodes (17): generateMetadata(), Block, contactHref(), CONTACTS, CREDITS, CreditsScreen(), IMPRINT, ImprintScreen() (+9 more)

### Community 72 - "build2.py"
Cohesion: 0.29
Nodes (7): face(), lockup(), m_path(), save(), stickers(), svg(), wordmark_units()

### Community 73 - "build3.py"
Cohesion: 0.29
Nodes (5): card(), save(), svg(), symbol(), word()

### Community 75 - "round-live-sync.tsx"
Cohesion: 0.30
Nodes (13): endRoundLive(), onRoundActivityToken(), roundLiveSaved(), roundLiveShown(), roundLiveSupported(), startRoundLive(), queue, RoundLiveSync() (+5 more)

### Community 76 - "de.ts"
Cohesion: 0.10
Nodes (26): de, en, de, en, de, en, de, en (+18 more)

### Community 77 - "cut_saxony.py"
Cohesion: 0.26
Nodes (8): cut(), stop_times(), fields(), inside(), rows(), write(), CutSaxony, table()

### Community 78 - "time.ts"
Cohesion: 0.05
Nodes (78): coverageOf(), audience(), flush, isPublic(), stateOf(), cleanup, save, crewsOf() (+70 more)

### Community 79 - "Testing on real devices (no developer accounts)"
Cohesion: 0.29
Nodes (6): Android: GitHub Actions, Android: local build on Windows, Checking the standalone (Release) app without a phone, Daily loop (both platforms), iOS: GitHub Actions + Feather, Testing on real devices (no developer accounts)

### Community 80 - "Android and web: design and UX audit, what is still open (2026-11-29)"
Cohesion: 0.33
Nodes (5): Android and web: design and UX audit, what is still open (2026-11-29), Known and not fixed, Not checked on a device yet (Android), Not covered by the audit at all, Owner decisions

### Community 82 - "site-shot.mjs"
Cohesion: 0.16
Nodes (8): connect(), launchChrome(), lock, [path = 'hallo', out = 'shot.png', ...rest], profile, [w, h, y, wait, scale], dir, PATHS

### Community 83 - "manage/index.ts"
Cohesion: 0.06
Nodes (22): de, en, de, en, de, en, de, en (+14 more)

### Community 84 - "ref_node_assert"
Cohesion: 0.06
Nodes (21): appReturnUrl(), known, T, D, NotifyKind, KINDS, manager, owner (+13 more)

### Community 85 - "timetable"
Cohesion: 0.12
Nodes (16): sn, geocoding, osm, osr_footpath, reverse_geocoding, url, path, rt (+8 more)

### Community 86 - "devDependencies"
Cohesion: 0.13
Nodes (15): { defineConfig }, expoConfig, devDependencies, esbuild@^0.27.0, eslint@^9.0.0, eslint-config-expo@~58.0.4, @types/node@^26.6.10, @types/react@~19.3.0 (+7 more)

### Community 87 - "convex/transit.ts"
Cohesion: 0.10
Nodes (43): round3(), start, BOX, connection(), direct(), geocodeUrl(), GeoHit, inArea() (+35 more)

### Community 88 - "TipAnchorModule.swift"
Cohesion: 0.10
Nodes (9): ActivityKit, ExpoModulesCore, HeimwegLiveModule, AnchorTip, TipAnchorModule, TipSpecRecord, SwiftUI, TipKit (+1 more)

### Community 89 - "place/index.tsx"
Cohesion: 0.15
Nodes (38): dealFor(), AwarenessList(), CrewSignal(), ActionBar(), DecisionLine(), DetailEyebrow(), DetailFooter(), DetailMissing() (+30 more)

### Community 90 - "heimweg.android.ts"
Cohesion: 0.09
Nodes (43): accentHex, Baked, BAKED_PLACEHOLDER, HeimwegLayout(), HeimwegProps, activeHeimweg(), endHeimweg(), post() (+35 more)

### Community 91 - "use-heimweg.ts"
Cohesion: 0.26
Nodes (14): get, toHeimwegState(), canRemind(), connectionOf(), load(), Ref, saveRef(), useHeimweg() (+6 more)

### Community 92 - "Legal texts"
Cohesion: 0.40
Nodes (5): Decisions (owner, 2026-11-26), Legal texts, Open before launch, Reports, What the texts cover, and why

### Community 93 - "Foundations — Tokens & Brand Layer"
Cohesion: 0.13
Nodes (15): Brand colors (hook-only: `useBrand()`), Brand display font, Brand layer: where "playful" lives, Color, Elevation, Foundations — Tokens & Brand Layer, Icons, Imagery (+7 more)

### Community 94 - "convex/rounds.ts"
Cohesion: 0.05
Nodes (112): again, crewOf(), eventLine(), joinOut, list, matesOf(), namesOf(), notifyPlan (+104 more)

### Community 95 - "+middleware.ts"
Cohesion: 0.29
Nodes (10): middleware(), MOVED, sitemap(), unstable_settings, day(), robotsTxt(), sitemapXml(), STATIC_PATHS (+2 more)

### Community 96 - "convex/card.tsx"
Cohesion: 0.19
Nodes (12): day, og, PAGES, photo(), Poster(), ready, render, require (+4 more)

### Community 97 - "package.json"
Cohesion: 0.06
Nodes (30): @expo/app-integrity@^58.0.2, expo-clipboard@~58.0.4, expo-dev-client@~58.0.22, expo-font@~58.0.12, expo-location@~58.0.23, expo-server@~58.1.0, expo-sharing@~58.0.24, expo-symbols@~58.0.5 (+22 more)

### Community 98 - "map/index.tsx"
Cohesion: 0.33
Nodes (12): MapControl(), LocateButton(), NearHint(), PlacesHeader(), Floating(), useNear(), useTabFocused(), DayBar() (+4 more)

### Community 99 - "structured-data.ts"
Cohesion: 0.21
Nodes (13): euroText(), priceText(), address(), eventLd(), EventLike, geo(), placeLd(), PlaceLike (+5 more)

### Community 101 - "ux-drive.mjs"
Cohesion: 0.13
Nodes (13): AI personas (UX), Load (backend), Simulated users: AI personas and load, arg, dir, evaluate(), look(), [session, cmd, ...rest] (+5 more)

### Community 102 - "Admin area v3: inbox, venues, conversations"
Cohesion: 0.18
Nodes (11): Admin area v3: inbox, venues, conversations, As built (2026-11-29), Conversations, Data, Digest, Inbox, Known limits, Rework of 2026-11-30 (owner: "edit everything natively, fewer jumps") (+3 more)

### Community 103 - "run.sh"
Cohesion: 0.83
Nodes (3): serve(), run.sh script, update()

### Community 104 - "board.tsx"
Cohesion: 0.21
Nodes (15): siteBoard, Board(), flaps(), head, line, quiet, Row(), boardList() (+7 more)

### Community 105 - "ics.ts"
Cohesion: 0.14
Nodes (15): RFC-5545, 6. Dead code and dependencies, AddToCalendar(), Entry, useAddToCalendar(), addToCalendar(), addToCalendar(), CalendarEntry (+7 more)

### Community 106 - "lib/journey.ts"
Cohesion: 0.15
Nodes (15): profileDone(), Stage, stageOf(), STAGES, base, full, Venue, Gap (+7 more)

### Community 108 - "auth.ts"
Cohesion: 0.08
Nodes (25): allowedRedirectOrigins, appleKeysFetchedAt, appleNative, auth, Bindable, completeSignInWithApple, completeSignInWithGoogle, NativeCtx (+17 more)

### Community 109 - "Launch checklist — mitda"
Cohesion: 0.17
Nodes (12): 0. Order, 1. What to buy, 2. Free accounts and registrations, 3. Legal, 4. Production server, 5. App and repo changes for production, 6. Store listings, 7. Content (+4 more)

### Community 110 - "Search and link previews"
Cohesion: 0.33
Nodes (6): Preview pictures, Search and link previews, Shortcuts and open points, Sitemap and robots, Structured data, What is indexed

### Community 111 - "round-live.ios.ts"
Cohesion: 0.27
Nodes (12): parseRoundData(), ROUND_STORE_KEY, RoundSaved, endRoundLive(), handleRoundPush(), hasSlot(), post(), roundLiveShown() (+4 more)

### Community 112 - "plans/index.tsx"
Cohesion: 0.09
Nodes (41): isOver(), isTonight(), nextUp(), planState(), Deep links (mitda.de), Guest voting, Measuring, Option A — vote link (+33 more)

### Community 113 - "+html.tsx"
Cohesion: 0.20
Nodes (9): @expo-google-fonts/dm-sans@^0.4.2, @expo-google-fonts/unbounded@^0.4.1, @expo-google-fonts/dm-sans, @expo-google-fonts/unbounded, FONT_CSS, FONTS, has(), Root() (+1 more)

### Community 114 - "use-near.ts"
Cohesion: 0.16
Nodes (19): Big sites, enable(), initial, read(), refresh(), State, state, byNearest() (+11 more)

### Community 116 - "convex"
Cohesion: 0.03
Nodes (106): offer, b64url(), bearer(), liveActivity, post(), check, crons, count (+98 more)

### Community 117 - "liveActivityKit"
Cohesion: 0.19
Nodes (10): HeimwegLive, HeimwegLiveNative, expo@~58.1.0, expo-widgets@~58.0.30, expo, expo-widgets, liveActivityKit(), getFactory() (+2 more)

### Community 118 - "guest.ts"
Cohesion: 0.09
Nodes (26): expo-secure-store, useLookUp(), device, answers, device, UNKNOWN, useHomeStop(), useWayHome() (+18 more)

### Community 119 - "entry.ts"
Cohesion: 0.31
Nodes (8): Geo, DEFAULT_CITY, savedCity(), mapsTo(), convex, cityName(), mapsQuery(), openPlaceInMaps()

### Community 120 - "brand-assets.mjs"
Cohesion: 0.20
Nodes (4): canvas(), inner(), require, require

### Community 121 - "legal/index.tsx"
Cohesion: 0.22
Nodes (13): Metadata, generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata(), generateMetadata() (+5 more)

### Community 122 - "model.ts"
Cohesion: 0.29
Nodes (9): About, ABOUT_KINDS, aboutPath(), byDay(), dayName(), mergeMessages(), one(), parseAbout() (+1 more)

### Community 123 - "extract.ts"
Cohesion: 0.17
Nodes (29): abs(), attr(), backed(), cents(), clean(), dataEvents(), decode(), detailFacts() (+21 more)

### Community 124 - "filters.ts"
Cohesion: 0.07
Nodes (53): EVENING_H, FeedRange, nightOffset(), generateMetadata(), generateMetadata(), Region, chips, FilterSheet() (+45 more)

### Community 125 - "env"
Cohesion: 0.05
Nodes (36): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+28 more)

### Community 126 - "theme.ts"
Cohesion: 0.04
Nodes (175): expo-glass-effect, expo-router, react, react-native, react-native-gesture-handler, react-native-reanimated, react-native-safe-area-context, AppAuthReturn() (+167 more)

### Community 127 - "convex_generated_server_queryctx"
Cohesion: 0.14
Nodes (20): lookup(), MAX_MANY, MAX_WALK_S, Near, NEAR_M, nearby(), oneToManyUrl(), Spot (+12 more)

### Community 128 - "p/[id].tsx"
Cohesion: 0.29
Nodes (8): EventRoute(), generateMetadata(), generateMetadata(), PlaceRoute(), DEFAULT_CITY_NAME, indexLive, quick(), eventLine()

### Community 129 - "api-diff.test.mjs"
Cohesion: 0.22
Nodes (9): accepts(), diffApi(), diffArgs(), same(), args(), check(), fn(), num (+1 more)

### Community 130 - "queryClock"
Cohesion: 0.16
Nodes (18): ALMOST_GONE_MAX, ALMOST_GONE_SHARE, almostGone(), CLOSING_SOON_MIN, commitments(), dealLeft(), eventPhase(), STARTING_SOON (+10 more)

### Community 131 - "Error reports (GlitchTip)"
Cohesion: 0.33
Nodes (5): Error reports (GlitchTip), Not covered, Setting it up, Source maps (open), What a report holds, and what never does

### Community 132 - "way-home.test.ts"
Cohesion: 0.25
Nodes (8): Connection, SwipeAway(), leave(), HomeCheck, homeCheck(), LEAVE_BUFFER_MS, last, NOW

### Community 133 - "Building blocks"
Cohesion: 0.16
Nodes (21): Client UI and hooks, Building blocks, react-native-worklets, DayStrip(), DayStrip(), DayStripProps, hoursLabel(), ColumnRail() (+13 more)

### Community 134 - "rank.ts"
Cohesion: 0.13
Nodes (22): again(), AHEAD, Candidate, Liked, LikedPlace, MAX, night(), Option (+14 more)

### Community 135 - "merge.ts"
Cohesion: 0.47
Nodes (8): isClaimable(), MAX_VOTE_ROWS, gaps(), mergeEvents(), mergePlaces(), moveFinds(), moveInLists(), moveInPlans()

### Community 136 - "lib/links.ts"
Cohesion: 0.21
Nodes (16): overpass(), cleanLink(), decodeEntities(), ENTITIES, handleOf(), hostOf(), MAX_LINKS, MAX_PAGE_BYTES (+8 more)

### Community 137 - "scripts"
Cohesion: 0.18
Nodes (11): scripts, android, api:check, api:save, deploy:backend, ios, kill:expo, lint (+3 more)

### Community 138 - "version-check.mjs"
Cohesion: 0.50
Nodes (6): git(), isSemver(), main(), SHIPS, ships(), versionOf()

### Community 139 - "social/index.ts"
Cohesion: 0.17
Nodes (8): de, en, de, en, de, en, de, en

### Community 140 - "utils/funnel.ts"
Cohesion: 0.12
Nodes (20): PICK_KINDS, PICK_STEPS, PickKind, pickReport(), pickStep(), FUNNEL_STEPS, After the answer: the offer, Android: the plan rides through Play (+12 more)

### Community 141 - "Motion & Haptics"
Cohesion: 0.15
Nodes (13): 1. Should it animate?, 2. Tokens, 3. Transitions, 4. Press & gesture feedback, 5. Haptics, 6. Reduced motion & accessibility, 7. Performance rules, Delight moments (+5 more)

### Community 142 - "convex/team.ts"
Cohesion: 0.10
Nodes (32): membershipOf(), requireRole(), roleCovers(), INVITE_TTL, isLastOwner(), isToken(), hintV, awarenessFields (+24 more)

### Community 143 - "System Integration"
Cohesion: 0.25
Nodes (8): Build mode, MVP: baseline, MVP: home-screen widgets, Permissions etiquette, Post-MVP (documented, not built), Quick actions (built 2026-11-27), System Integration, Share

### Community 144 - "Surprise"
Cohesion: 0.07
Nodes (48): Mode, EveningRoute(), generateMetadata(), SaveShareRow(), duration, shuffle, answers, Ask (+40 more)

### Community 145 - "round-core.ts"
Cohesion: 0.14
Nodes (22): LIVE_NAME, liveEndsAt(), liveWindow(), parseRoundPush(), roundLivePayload(), RoundLiveState, safe(), state (+14 more)

### Community 146 - "lib/hours.ts"
Cohesion: 0.19
Nodes (17): Clock, clock, covers(), formatRanges(), HoursState, hoursState(), isUnset(), minuteOf() (+9 more)

### Community 148 - "finder.ts"
Cohesion: 0.10
Nodes (29): BROWSER, BUSY_WAITS, detail, DETAIL_SCHEMA, Element, failed, gemini(), htmlOf() (+21 more)

### Community 149 - "app/_layout.tsx"
Cohesion: 0.08
Nodes (30): app, Devices, expo-application@~58.1.2, @convex-dev/auth, expo-application, expo-status-bar, ErrorBoundary(), RootLayout() (+22 more)

### Community 150 - "lib/stock.ts"
Cohesion: 0.17
Nodes (16): fromCommons(), Meta, Page, pickStock(), plain(), searchUrl(), Stock, termFor() (+8 more)

### Community 151 - "Social"
Cohesion: 0.08
Nodes (24): Awareness signals, Core entities, Data Model (proposal), Deal, Opening hours, Programme, Regions, Visibility rules (+16 more)

### Community 152 - "Visits: "Wie war's?""
Cohesion: 0.25
Nodes (8): Data, Hints, Nochmal?, Open, Privacy, The question, Visits: "Wie war's?", What an answer does

### Community 153 - "Ranking: what gets to whom"
Cohesion: 0.29
Nodes (7): Admin, Measuring it, Not built yet, Principle, Ranking: what gets to whom, What the user sees (Entdecken), Where it runs

### Community 154 - "updates"
Cohesion: 0.18
Nodes (10): patterns, expo, interval, updates, directory, groups, open-pull-requests-limit, package-ecosystem (+2 more)

### Community 155 - "manage/hours.tsx"
Cohesion: 0.20
Nodes (16): Hours, byDate(), copyDay(), dateLabel(), datesBetween(), defaultRanges(), Exceptions, fromHours() (+8 more)

### Community 156 - "round-live.ios.ts"
Cohesion: 0.15
Nodes (18): ROUND_BAKED_PLACEHOLDER, RoundBaked, RoundLayout(), RoundProps, RoundLabels, roundLabels(), roundLiveSaved(), endRoundLive() (+10 more)

### Community 157 - "Presse & Posts — articles and Instagram/TikTok posts"
Cohesion: 0.33
Nodes (6): How the preview is read (no key), Not built, Presse & Posts — articles and Instagram/TikTok posts, Risks, What people see, Who adds links

### Community 158 - "Design System — Index & Rules"
Cohesion: 0.22
Nodes (9): Design System — Index & Rules, Named anti-patterns (reject in review), Owner decisions (2026-11-25), Owner decisions (2026-11-26), Owner decisions (2026-11-27), Personality, Review checklist (before calling a screen done), The golden rules (+1 more)

### Community 159 - "error-reports.ts"
Cohesion: 0.13
Nodes (12): config, { getSentryExpoConfig }, waiting, @sentry/react-native@~8.28.1, @sentry/react-native, errorOptions, early, hold() (+4 more)

### Community 160 - "pick-image.ts"
Cohesion: 0.33
Nodes (6): expo-file-system@~58.0.15, expo-image-picker@~58.0.10, expo-file-system, expo-image-picker, pickImage(), storageId()

### Community 161 - "Venue & Admin Dashboard ("Mein Place")"
Cohesion: 0.08
Nodes (25): A request that waits (2026-11-29), Admin screens, Assumptions to validate, Awareness signals, Data, Deal form, House organizer, Join (+17 more)

### Community 162 - "MAIL.md"
Cohesion: 0.50
Nodes (4): Mail, One shape, The logo, The mails

### Community 163 - "web-server.mjs"
Cohesion: 0.13
Nodes (16): RFC-9110, cacheControl(), COMPRESSIBLE, etagOf(), notModified(), pickEncoding(), brotli, client (+8 more)

### Community 164 - "Releases and older app builds"
Cohesion: 0.33
Nodes (6): 1. The rule: compatible backend, deployed first, 2. Minimum version: the update screen, 3. EAS Update: JS fixes without the store, 4. Version numbers (semver), 5. The API check, Releases and older app builds

### Community 165 - "ThemedText"
Cohesion: 0.04
Nodes (117): Badge(), CardFrame(), DealLine(), CardAction, ChipProps, DealTicket(), DealTiers(), ask() (+109 more)

### Community 166 - "document-title.tsx"
Cohesion: 0.40
Nodes (5): DocumentTitle(), focusRestored(), Ref, titleOf(), SheetModal()

### Community 168 - "server.d.ts"
Cohesion: 0.25
Nodes (6): ActionCtx, DatabaseReader, DatabaseWriter, Env, MutationCtx, QueryCtx

### Community 170 - "convex/admin.ts"
Cohesion: 0.05
Nodes (95): allPlaces(), auditLog, cityEvents(), dealOut(), EVENT_STATUSES, eventOut(), nameOf(), organizerText() (+87 more)

### Community 171 - "Funde — new events and places, found automatically"
Cohesion: 0.12
Nodes (17): setDetail, nightAge(), Details: the event's own page, Discarding a find (`finds.discard`), Duplicates (`convex/lib/match.ts`, tested), Filling in and adding by hand (`finds.saveEvent`), Funde — new events and places, found automatically, Limits and shortcuts (+9 more)

### Community 176 - "Age & alcohol"
Cohesion: 0.50
Nodes (4): Age & alcohol, Data, Open, Rules

### Community 178 - "AGENTS.md"
Cohesion: 0.29
Nodes (6): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules, Link

### Community 180 - "MoneyField"
Cohesion: 0.60
Nodes (4): MoneyField(), Strings and errors, formatEuro(), parseEuro()

### Community 182 - "dataModel.d.ts"
Cohesion: 0.40
Nodes (4): DataModel, Doc, Id, TableNames

### Community 183 - "manage/awareness.tsx"
Cohesion: 0.50
Nodes (4): AWARENESS, AwarenessKey, label(), OPTIONS

### Community 184 - "lib/program.ts"
Cohesion: 0.29
Nodes (6): groupProgram(), isLive(), ProgramDay, Slot, slotEnd(), slots

### Community 185 - "knip.json"
Cohesion: 0.50
Nodes (3): entry, project, $schema

### Community 186 - "next-step.tsx"
Cohesion: 0.08
Nodes (49): Where tokens live, expo-linking, BlockedRoute(), generateMetadata(), keyFor(), snooze(), Strip(), WebBanner() (+41 more)

### Community 188 - "kill-expo.mjs"
Cohesion: 0.50
Nodes (3): isExpoServer(), mine, servers

### Community 189 - "content/program.ts"
Cohesion: 0.53
Nodes (4): addDays(), TierProblem, tierProblems(), weekStartOf()

### Community 190 - "age/index.tsx"
Cohesion: 0.15
Nodes (16): ageAt(), Code, @expo/ui, AgeRoute(), generateMetadata(), PosterCard(), SegmentedProps, useAge() (+8 more)

### Community 191 - "android"
Cohesion: 0.50
Nodes (4): exclude, android, expo, autolinking

### Community 192 - "UI consistency: what is still open (2026-11-26)"
Cohesion: 0.33
Nodes (6): Layering, Look or behaviour that changed as a side effect (decide: keep or restore), Needs a look on a real device (iOS 26, an older iOS, Android, web; light and dark), Spec still ahead of the code, Tokens still missing, UI consistency: what is still open (2026-11-26)

### Community 193 - "ManageSeries"
Cohesion: 0.60
Nodes (3): ManageSeriesRoute(), ManageSeriesNewRoute(), ManageSeries()

### Community 194 - "Platforms — iOS, Android, Web"
Cohesion: 0.33
Nodes (6): Liquid Glass rules, Material 3 Expressive rules (Android), Navigation structure, Platform targets, Platforms — iOS, Android, Web, Web rules

### Community 196 - "deal.tsx"
Cohesion: 0.09
Nodes (23): 4. Client performance (React Native and web), Low, Medium, ManageDealRoute(), ManageDealNewRoute(), BEER_WINE, guessAgeMin(), SPIRITS (+15 more)

## Knowledge Gaps
- **13 isolated node(s):** `RFC-1918`, `RFC-5322`, `RFC-3834`, `ActivityKit`, `SwiftUI` (+8 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1491 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **33 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `convex` connect `convex` to `setup/index.tsx`, `convex/series.ts`, `queryClock`, `t`, `merge.ts`, `convex/threads.ts`, `homeReminders.ts`, `event.tsx`, `convex/team.ts`, `convex/visits.ts`, `Surprise`, `series.tsx`, `row.tsx`, `site/index.tsx`, `finder.ts`, `app/_layout.tsx`, `Appear`, `convex/requests.ts`, `dependencies`, `feed.ts`, `screens/manage/admin/finds.tsx`, `share/index.tsx`, `ThemedText`, `Button`, `server.d.ts`, `categoryColor`, `convex/admin.ts`, `crew/index.tsx`, `mine.tsx`, `dataModel.d.ts`, `event-card.tsx`, `feed/index.tsx`, `next-step.tsx`, `utils/seo.ts`, `convex/admin.ts`, `redemptions.ts`, `load-test.mjs`, `plans.ts`, `deal.tsx`, `welcome/index.tsx`, `manage/place.tsx`, `round-live-sync.tsx`, `time.ts`, `convex/transit.ts`, `place/index.tsx`, `use-heimweg.ts`, `convex/rounds.ts`, `convex/card.tsx`, `package.json`, `auth.ts`, `plans/index.tsx`, `guest.ts`, `entry.ts`, `filters.ts`, `theme.ts`, `convex_generated_server_queryctx`?**
  _High betweenness centrality (0.140) - this node is a cross-community bridge._
- **What connects `RFC-1918`, `RFC-5322`, `RFC-3834` to the rest of the system?**
  _13 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `setup/index.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.1207897793263647 - nodes in this community are weakly interconnected._
- **Why does `t` connect `t` to `p/[id].tsx`, `setup/index.tsx`, `queryClock`, `Building blocks`, `site/motion.tsx`, `event.tsx`, `series.tsx`, `Surprise`, `row.tsx`, `site/index.tsx`, `app/_layout.tsx`, `appMeta`, `Appear`, `round-live.ios.ts`, `utils/tips.ts`, `screens/manage/admin/finds.tsx`, `share/index.tsx`, `plan-tray.ts`, `ThemedText`, `Button`, `hero.tsx`, `DealForm`, `categoryColor`, `crew/index.tsx`, `screens.tsx`, `MoneyField`, `mine.tsx`, `event-card.tsx`, `manage/awareness.tsx`, `feed/index.tsx`, `utils/seo.ts`, `next-step.tsx`, `town.ts`, `age/index.tsx`, `ManageSeries`, `deal.tsx`, `manage/place.tsx`, `welcome/index.tsx`, `legal/index.tsx`, `de.ts`, `place/index.tsx`, `heimweg.android.ts`, `map/index.tsx`, `board.tsx`, `ics.ts`, `round-live.ios.ts`, `plans/index.tsx`, `use-near.ts`, `legal/index.tsx`, `filters.ts`, `theme.ts`?**
  _High betweenness centrality (0.079) - this node is a cross-community bridge._
- **Should `convex/series.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.11414141414141414 - nodes in this community are weakly interconnected._
- **Why does `Components — one of each` connect `SITE.md` to `Appear`, `site/index.tsx`, `Building blocks`?**
  _High betweenness centrality (0.022) - this node is a cross-community bridge._
- **Should `expo` be split into smaller, more focused modules?**
  _Cohesion score 0.043478260869565216 - nodes in this community are weakly interconnected._