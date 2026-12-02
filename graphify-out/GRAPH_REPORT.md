# Graph Report - chems  (2026-12-01)

## Corpus Check
- 966 files · ~935,007 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 15 file(s) not represented in the graph (top: (none) 5, .podspec 4, .xml 3)

## Summary
- 7139 nodes · 29713 edges · 220 communities (188 shown, 32 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 941 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `17032b32`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- extract.ts
- Usage cards: which component, when
- expo
- backend
- Product Brief — "Chems" (working title)
- index.ios.ts
- feed.ts
- lib/live.ts
- tsconfig.json
- build5.py
- time.ts
- Welcome to your Expo app 👋
- convex/requests.ts
- content/event.tsx
- convex/visits.ts
- TipAnchorModule.kt
- CLAUDE.md
- guest.ts
- venue.tsx
- useStackScreenOptions
- Auth & Accounts
- convex/alerts.ts
- SKILL.md
- convex/series.ts
- convex/card.tsx
- build4.py
- sign-in.tsx
- package.json
- High (28)
- requireAdmin
- plan.ts
- lib/facts.ts
- Idea (29)
- Brand — mitda
- deTime
- Venue & Admin Dashboard ("Mein Place")
- reader-check.mjs
- lib/hours.ts
- build7.py
- redemptions.ts
- event-map.web.tsx
- Logo — mitda
- Transit — "Wie komm ich heim?"
- reminder.ts
- TipAnchorView
- Weather-aware Suggestions
- HeimwegLiveModule.kt
- build6.py
- Appear
- picks-filter.ts
- with
- with
- ref_node_assert
- round-live.ios.ts
- lib/surprise.ts
- count
- TipAnchorView
- schema.ts
- { signOut, refreshSession, isAuthenticated }
- rank.ts
- app-store.web.ts
- Product Marketing Context — mitda
- convex
- finder.ts
- facts/event.tsx
- report-sheet.tsx
- load-test.mjs
- Settings and sign-in
- AdminStack
- lib/transit.ts
- design-check.mjs
- build2.py
- build3.py
- Context
- t
- de.ts
- cut_saxony.py
- Karte, Pläne, Konto, Suche
- Testing on real devices (no developer accounts)
- Filter, place sheet, place list
- HeimwegNotifier.kt
- fold
- manage/index.ts
- manage/hours.tsx
- timetable
- devDependencies
- convex/walks.ts
- TipAnchorModule.swift
- theme.ts
- heimweg.android.ts
- components/hours.tsx
- Legal texts
- map-style.ts
- convex/rounds.ts
- Motion & Haptics
- Karte, Pläne, Konto, Suche
- use-say-home.ts
- attestNode.ts
- use-heimweg.ts
- .mcp.json
- ux-drive.mjs
- mine.tsx
- run.sh
- convex/admin.ts
- ics.ts
- Event and place detail, offline states
- Sheet
- Launch checklist — mitda
- convex/links.ts
- Social
- Sheets, report, Überrasch mich, Drop
- store
- Entdecken (feed)
- auth.ts
- liveActivityKit
- store-review.ts
- app/_layout.tsx
- Filter, place sheet, place list
- Site pages inside the app
- use-visit-hint.ts
- i18n/index.ts
- Funde — new events and places, found automatically
- env
- Visits: "Wie war's?"
- FollowButton
- +middleware.ts
- api-diff.test.mjs
- use-near.ts
- Error reports (GlitchTip)
- drop.test.ts
- PopoverDelegate
- time.ts
- Legal pages and fallbacks
- ref_node_fs
- reader.ts
- version-check.mjs
- social/index.ts
- Entdecken (feed)
- Gemerkt, Crew, Folge ich, fallbacks, venue gate
- System Integration
- Store reviews
- Legal pages and fallbacks
- use-legs.ts
- Sheets, report, Überrasch mich, Drop
- round-live-sync.tsx
- surprise/index.tsx
- lib/journey.ts
- ThemedText
- Gemerkt, Crew, Folge ich, fallbacks, venue gate
- Event and place detail, offline states
- updates
- Site pages inside the app
- share.ts
- Settings and sign-in
- use-city.ts
- error-reports.web.ts
- Hype: social proof without numbers
- scripts
- Settings and sign-in
- web-server.mjs
- The public site: start page, about, venues
- picks.tsx
- ScrollEdgeView
- lib/program.test.ts
- server.d.ts
- Search and link previews
- TipAnchorModule.swift
- feed/index.tsx
- palette.test.ts
- admin/index.tsx
- admin/place.tsx
- board.tsx
- Releases and older app builds
- Sharing & Voting
- Legal pages and fallbacks
- icon-glyphs.web.ts
- UI consistency: what is still open (2026-11-26)
- Data Model (proposal)
- Platforms — iOS, Android, Web
- Presse & Posts — articles and Instagram/TikTok posts
- Architecture (proposal)
- knip.json
- Ranking: what gets to whom
- glyphs
- inbox/cards.tsx
- convex/links.ts
- description.ts
- Color
- clamp
- Foundations — Tokens & Brand Layer
- android
- build.py
- site/get.tsx
- i18n/evening.ts
- i18n/less.ts
- guide.ts
- Medium (113)
- Android and web: design and UX audit, what is still open (2026-11-29)
- i18n/hours.ts
- i18n/links.ts
- panes.tsx
- manage/awareness.ts
- error.ts
- lib/again.ts
- lib/age.ts
- venue/shell.tsx
- frame.ts
- StoryShareModule
- manage/program.ts
- venues.ts
- i18n/site.ts
- Technical Documentation — Index
- MAIL.md

## God Nodes (most connected - your core abstractions)
1. `t` - 898 edges
2. `ThemedText()` - 349 edges
3. `Button()` - 280 edges
4. `react` - 235 edges
5. `convex` - 230 edges
6. `Section()` - 211 edges
7. `expo-router` - 209 edges
8. `react-native` - 204 edges
9. `Appear()` - 170 edges
10. `space` - 167 edges

## Surprising Connections (you probably didn't know these)
- `Convex data access` --references--> `Input`  [INFERRED]
  docs/audit/2026-11-29-code-audit.md → convex/series.ts
- `Photo credit on the hero: unreadable, cut off, and hidden behind the deal sticker` --references--> `heroOf()`  [INFERRED]
  docs/design/UI_REVIEW.md → src/components/detail.tsx
- `Stock photo shows a different, named venue` --references--> `heroOf()`  [INFERRED]
  docs/design/UI_REVIEW.md → src/components/detail.tsx
- `Structured data` --references--> `JsonLd()`  [INFERRED]
  docs/tech/SEO.md → src/components/json-ld.tsx
- `Reports` --references--> `reportItem()`  [INFERRED]
  docs/tech/LEGAL.md → src/components/legal.tsx

## Import Cycles
- 2-file cycle: `src/screens/manage/admin/panes.tsx -> src/screens/manage/admin/search/frame.tsx -> src/screens/manage/admin/panes.tsx`
- 2-file cycle: `convex/admin.ts -> convex/manage.ts -> convex/admin.ts`
- 2-file cycle: `convex/crew.ts -> convex/visits.ts -> convex/crew.ts`
- 2-file cycle: `src/screens/manage/facts/place.tsx -> src/screens/manage/place.tsx -> src/screens/manage/facts/place.tsx`
- 3-file cycle: `convex/admin.ts -> convex/manage.ts -> convex/finds.ts -> convex/admin.ts`
- 3-file cycle: `src/screens/manage/facts/controls.tsx -> src/screens/manage/place.tsx -> src/screens/manage/facts/place.tsx -> src/screens/manage/facts/controls.tsx`
- 3-file cycle: `src/screens/manage/admin/panes.tsx -> src/screens/manage/admin/search/frame.tsx -> src/screens/manage/admin/search/results.tsx -> src/screens/manage/admin/panes.tsx`

## Communities (220 total, 32 thin omitted)

### Community 0 - "extract.ts"
Cohesion: 0.15
Nodes (37): website, abs(), attr(), backed(), cents(), clean(), dataEvents(), decode() (+29 more)

### Community 1 - "Usage cards: which component, when"
Cohesion: 0.04
Nodes (179): High, Screens, Usage cards: which component, when, TipAnchor(), expo-web-browser, PlaceRoute(), AboutText(), descriptionFor() (+171 more)

### Community 3 - "expo"
Cohesion: 0.04
Nodes (46): backgroundColor, backgroundImage, foregroundImage, monochromeImage, adaptiveIcon, blockedPermissions, intentFilters, package (+38 more)

### Community 4 - "backend"
Cohesion: 0.08
Nodes (23): condition, environment, healthcheck, image, ports, stop_grace_period, stop_signal, volumes (+15 more)

### Community 5 - "Product Brief — "Chems" (working title)"
Cohesion: 0.09
Nodes (23): 10. Weak spots & risks, 11. Metrics & gates (no monetisation before gates), 12. Monetisation (after gates), 13. Growth, 14. Open decisions (owner), 15. Research notes (2026-11-25), 1. One-liner, 2. Competitive landscape (+15 more)

### Community 6 - "index.ios.ts"
Cohesion: 0.09
Nodes (39): FeedRange, widgetPaint, convex, CardLayout, Paint, WidgetProps, Card, card() (+31 more)

### Community 7 - "feed.ts"
Cohesion: 0.05
Nodes (111): offer, assignTowns(), CHEMNITZ_TOWNS, list, reassignTowns, seedChemnitzTowns, townName(), townNames (+103 more)

### Community 8 - "lib/live.ts"
Cohesion: 0.18
Nodes (15): ALMOST_GONE_MAX, ALMOST_GONE_SHARE, almostGone(), CLOSING_SOON_MIN, commitments(), dealLeft(), eventPhase(), STARTING_SOON (+7 more)

### Community 9 - "tsconfig.json"
Cohesion: 0.20
Nodes (9): expo/tsconfig.base, compilerOptions, allowImportingTsExtensions, paths, strict, extends, include, @/assets/* (+1 more)

### Community 10 - "build5.py"
Cohesion: 0.12
Nodes (22): add(), ang(), cap(), finger(), hand(), left_n(), lerp(), mark() (+14 more)

### Community 11 - "time.ts"
Cohesion: 0.08
Nodes (56): cityEvents(), EVENT_STATUSES, pendingChanges(), pendingQueue(), stale, STALE_AFTER, stalePlaces(), cityArgs (+48 more)

### Community 12 - "Welcome to your Expo app 👋"
Cohesion: 0.29
Nodes (6): Get a fresh project, Get started, Join the community, Learn more, Other setup steps, Welcome to your Expo app 👋

### Community 13 - "convex/requests.ts"
Cohesion: 0.05
Nodes (76): blocked, ipHit, register, viewer, deliver, dropCode, redeemCode, send (+68 more)

### Community 14 - "content/event.tsx"
Cohesion: 0.04
Nodes (147): HYPE, Hype, HypeOverride, IMAGE_TYPES, Tier, EVENT_MS, Hairline inside the card runs to the right edge but starts inset, Admin screens (+139 more)

### Community 15 - "convex/visits.ts"
Cohesion: 0.10
Nodes (49): noteMates(), addDays(), askable(), asks(), AWAY_M, awayWindow(), byEvidence(), COLLECT_HOURS (+41 more)

### Community 16 - "TipAnchorModule.kt"
Cohesion: 0.07
Nodes (3): RichTooltip(), TipAnchorModule, TipSpecRecord

### Community 17 - "CLAUDE.md"
Cohesion: 0.29
Nodes (6): Backend changes, Design, graphify, Ownership, Product, Versioning

### Community 18 - "guest.ts"
Cohesion: 0.11
Nodes (22): NudgeRoute(), device, Nudge(), Birth, birthYears(), parseBirth(), serializeBirth(), forgetEvening() (+14 more)

### Community 19 - "venue.tsx"
Cohesion: 0.12
Nodes (26): Filter, JOURNEY, JourneyKey, marks(), nextStep(), PlaceBrief, reachOf(), Reviewable (+18 more)

### Community 20 - "useStackScreenOptions"
Cohesion: 0.08
Nodes (25): 4. Client performance (React Native and web), Low, Medium, Components — one of each, Feedback: one rule per outcome, Native adoptions (iOS), Sheet, 3. Transitions (+17 more)

### Community 21 - "Auth & Accounts"
Cohesion: 0.18
Nodes (11): Account deletion, Auth & Accounts, Backend requirement, Buttons per platform, Deployment env vars (`npx convex env set …`), Email limits, Flows, Nudge (+3 more)

### Community 22 - "convex/alerts.ts"
Cohesion: 0.05
Nodes (63): activations(), check, cleanup, perPlace(), placeName(), audience(), flush, isPublic() (+55 more)

### Community 24 - "convex/series.ts"
Cohesion: 0.12
Nodes (35): fromDay(), isDate(), isTime, nthWeekday(), occurrences(), Rule, startMs(), toDay() (+27 more)

### Community 25 - "convex/card.tsx"
Cohesion: 0.14
Nodes (20): Crop, day, focus(), og, PAGES, photo(), Poster(), ready (+12 more)

### Community 26 - "build4.py"
Cohesion: 0.12
Nodes (28): bounds(), curve(), D(), from_d(), grow(), line(), roundoff(), shrink() (+20 more)

### Community 27 - "sign-in.tsx"
Cohesion: 0.07
Nodes (50): ScrollEdge(), expo-status-bar, AgeRoute(), HoursThanksRoute(), marks, Poster(), PosterCard(), BrandInput() (+42 more)

### Community 28 - "package.json"
Cohesion: 0.03
Nodes (88): dependencies, convex@^1.51.0, @expo/app-integrity@^58.0.2, expo-apple-authentication@~58.0.3, expo-application@~58.1.2, expo-calendar@~58.0.8, expo-clipboard@~58.0.4, expo-dev-client@~58.0.22 (+80 more)

### Community 29 - "High (28)"
Cohesion: 0.08
Nodes (26): Content runs unprotected under the status bar, Content scrolls under the status bar with no protection, Event and place detail, offline states, Feed content bleeds through the glass sheet, Filter, place sheet, place list, Follow sheet without an event is a title, one line and nothing else, Gemerkt, Crew, Folge ich, fallbacks, venue gate, Google mark is one colour (+18 more)

### Community 30 - "requireAdmin"
Cohesion: 0.03
Nodes (192): approveAllFrom, approvedEdit(), approveRequest, auditLog, dealOut(), decide(), eventOut(), Get (+184 more)

### Community 31 - "plan.ts"
Cohesion: 0.04
Nodes (97): byToken(), cleanup, coordsOf(), create, get, Item, itemOf(), mine (+89 more)

### Community 32 - "lib/facts.ts"
Cohesion: 0.07
Nodes (35): canon(), cell(), EVENT_FIELDS, EventCard, eventFacts(), EventRow, FactInfo, FactSaid (+27 more)

### Community 33 - "Idea (29)"
Cohesion: 0.07
Nodes (27): A guest who is not a venue owner gets no way out except back, All-caps source title in the display font, Category chips are all grey, Category chips: last row leaves a hole, Empty multiline field is a big blank block, Entdecken (feed), Event and place detail, offline states, Every row is its own card (+19 more)

### Community 34 - "Brand — mitda"
Cohesion: 0.18
Nodes (11): Brand — mitda, Category colours (owner, 2026-11-27), Colour, Full-screen brand moments (2026-11-26), Mail (2026-11-28), Name & line, Open, Personality (+3 more)

### Community 35 - "deTime"
Cohesion: 0.13
Nodes (21): Change, DEBOUNCE_MS, Known, known, T, whenLabel(), missingFor(), seatsWord() (+13 more)

### Community 36 - "Venue & Admin Dashboard ("Mein Place")"
Cohesion: 0.08
Nodes (24): A request that waits (2026-11-29), Assumptions to validate, Awareness signals, Data, Deal form, Flows, House organizer, Join (+16 more)

### Community 37 - "reader-check.mjs"
Cohesion: 0.15
Nodes (16): dir, euros(), FIELDS, fieldsOf(), fromLabel(), JOBS, local(), [model, thinkingLevel, only, asJson] (+8 more)

### Community 38 - "lib/hours.ts"
Cohesion: 0.13
Nodes (23): now, Clock, clock, covers(), formatRanges(), HoursState, hoursState(), isUnset() (+15 more)

### Community 39 - "build7.py"
Cohesion: 0.15
Nodes (12): rot(), board(), fills(), glyph(), hand(), icon(), in_tile(), in_word() (+4 more)

### Community 40 - "redemptions.ts"
Cohesion: 0.05
Nodes (90): cleanup, crewsOf(), recompute, seen, tonight(), dealAgeMin(), Entry, FLOOR (+82 more)

### Community 41 - "event-map.web.tsx"
Cohesion: 0.10
Nodes (46): maplibre-gl, EventMap(), AREA_ALPHA, EventMap(), EventMapProps, EventMap(), none, noop() (+38 more)

### Community 42 - "Logo — mitda"
Cohesion: 0.18
Nodes (10): Anatomy, Decided, Editing the logo, Files, Logo — mitda, Parked (backup), Rejected, Rules for the hand (owner feedback) (+2 more)

### Community 43 - "Transit — "Wie komm ich heim?""
Cohesion: 0.14
Nodes (14): Arrival nudge: "Gut heimgekommen?", Caching and ids, Data, Engine: self-hosted MOTIS, Failure behaviour, First release, Keeping answers correct (freshness), Later (+6 more)

### Community 44 - "reminder.ts"
Cohesion: 0.11
Nodes (34): check, create, get, liveIos(), saved, scheduleNext(), Change, changeCopy() (+26 more)

### Community 46 - "Weather-aware Suggestions"
Cohesion: 0.25
Nodes (8): Classification per time window, Data requirement, Data source, Failure behaviour, Implementation (v1, 2026-11-26), Pipeline, Ranking effect, Weather-aware Suggestions

### Community 48 - "build6.py"
Cohesion: 0.19
Nodes (14): board(), both(), clearance(), seg(), flat(), icon(), in_tile(), in_word() (+6 more)

### Community 49 - "Appear"
Cohesion: 0.03
Nodes (216): pickStep(), isTonight(), UseStep, Reason, Building blocks, Motion vocabulary, Motion vocabulary, Component map (+208 more)

### Community 50 - "picks-filter.ts"
Cohesion: 0.11
Nodes (18): isAllAges(), Ask, ASKS, Event, heroProofs(), Proof, got(), Categorised (+10 more)

### Community 51 - "with"
Cohesion: 0.06
Nodes (34): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+26 more)

### Community 52 - "with"
Cohesion: 0.05
Nodes (39): env, runs-on, steps, strategy, timeout-minutes, EXPO_PUBLIC_CONVEX_HTTP_URL, EXPO_PUBLIC_CONVEX_SITE_URL, EXPO_PUBLIC_CONVEX_URL (+31 more)

### Community 53 - "ref_node_assert"
Cohesion: 0.05
Nodes (29): appReturnUrl(), D, MAX_ZOOM, NotifyKind, KINDS, state, manager, owner (+21 more)

### Community 54 - "round-live.ios.ts"
Cohesion: 0.08
Nodes (48): LIVE_NAME, liveEndsAt(), parseRoundPush(), RoundLiveState, safe(), ROUND_BAKED_PLACEHOLDER, RoundBaked, RoundLayout() (+40 more)

### Community 55 - "lib/surprise.ts"
Cohesion: 0.06
Nodes (39): build(), buildEvening(), Evening, Leg, legBetween(), meters(), Options, pick() (+31 more)

### Community 56 - "count"
Cohesion: 0.29
Nodes (8): Bars(), count(), Daily(), dayText(), Figures(), Spans(), versus(), Week()

### Community 58 - "schema.ts"
Cohesion: 0.08
Nodes (38): DataModel, Doc, Id, TableNames, membershipOf(), requireRole(), homeAnswerV, roleCovers() (+30 more)

### Community 60 - "rank.ts"
Cohesion: 0.16
Nodes (16): hypeLevel(), hypeWeight(), LESS, PICK_MIN, pickRail(), rank(), Rankable, Ranked (+8 more)

### Community 62 - "Product Marketing Context — mitda"
Cohesion: 0.12
Nodes (17): Age & alcohol in marketing, Brand Voice, Changelog, Competitive Landscape, Customer Language, Differentiation, Goals, Learnings (+9 more)

### Community 63 - "convex"
Cohesion: 0.03
Nodes (110): b64url(), bearer(), liveActivity, post(), challenge, consume, enabled(), record (+102 more)

### Community 64 - "finder.ts"
Cohesion: 0.10
Nodes (32): BROWSER, by(), detail, DETAIL_SCHEMA, Element, htmlOf(), OSM_CATEGORY, page() (+24 more)

### Community 65 - "facts/event.tsx"
Cohesion: 0.05
Nodes (69): EVENT_FACTS, EventFact, expectOf(), PLACE_FACTS, PlaceFact, FactRoute(), AddressField(), parse() (+61 more)

### Community 66 - "report-sheet.tsx"
Cohesion: 0.20
Nodes (15): checkReport(), EMAIL_MAX, NO_HOURS, NOT_HELD, NOTE_MAX, ONLY, Reason, REASONS (+7 more)

### Community 67 - "load-test.mjs"
Cohesion: 0.12
Nodes (23): all, argv, CITY, errors, fail(), flag(), guest(), ipOf() (+15 more)

### Community 68 - "Settings and sign-in"
Cohesion: 0.09
Nodes (23): "Andere Optionen" floats alone, Body text ends on a one-word line, Chevron on "Mein Standort verwenden", Chips inside a card inside a sheet, Headline touches the right margin, Icons of the two provider buttons do not line up, Mail icon in the button is too small and thin, "Mitteilungen in den Handy-Einstellungen" wraps to two bold lines (+15 more)

### Community 69 - "AdminStack"
Cohesion: 0.12
Nodes (11): unstable_settings, unstable_settings, unstable_settings, unstable_settings, unstable_settings, AdminStack(), gapHint(), Form kit (`@/components/form`) (+3 more)

### Community 70 - "lib/transit.ts"
Cohesion: 0.08
Nodes (39): BOX, connection(), direct(), geocodeUrl(), GeoHit, HomeAnswer, inArea(), Itinerary (+31 more)

### Community 71 - "design-check.mjs"
Cohesion: 0.09
Nodes (34): allowedOn(), BANNED_IMPORTS, BANNED_MODULES, baseOf(), CANVAS_LABELS, cards(), catalogue(), check() (+26 more)

### Community 72 - "build2.py"
Cohesion: 0.29
Nodes (7): face(), lockup(), m_path(), save(), stickers(), svg(), wordmark_units()

### Community 73 - "build3.py"
Cohesion: 0.29
Nodes (5): card(), save(), svg(), symbol(), word()

### Community 75 - "t"
Cohesion: 0.02
Nodes (182): Metadata, EveningRoute(), generateMetadata(), generateMetadata(), generateMetadata(), AppAuthReturn(), BannedRoute(), generateMetadata() (+174 more)

### Community 76 - "de.ts"
Cohesion: 0.09
Nodes (28): de, en, de, en, de, en, de, en (+20 more)

### Community 77 - "cut_saxony.py"
Cohesion: 0.26
Nodes (8): cut(), stop_times(), fields(), inside(), rows(), write(), CutSaxony, table()

### Community 78 - "Karte, Pläne, Konto, Suche"
Cohesion: 0.09
Nodes (22): "aaltra" in lowercase heads the list, Apple and Google buttons differ in weight, Apple Maps legal line sits tight on the tab bar, Body text leaves a widow, Collapsed bar shows a Konto icon next to the search field, Day labels differ between Entdecken and Karte, "du" and "euren" in one sentence, "Du hast einen Place? Trag ihn ein" nearly fills the row (+14 more)

### Community 79 - "Testing on real devices (no developer accounts)"
Cohesion: 0.29
Nodes (6): Android: GitHub Actions, Android: local build on Windows, Checking the standalone (Release) app without a phone, Daily loop (both platforms), iOS: GitHub Actions + Feather, Testing on real devices (no developer accounts)

### Community 80 - "Filter, place sheet, place list"
Cohesion: 0.10
Nodes (21): A wall of the same orange tile, Deal line cut off: "1 große Portion Nachos…", "Diese Orte gehen trotzdem." is followed by an ad for your age, not by places, Disabled "Zurücksetzen" is almost invisible in dark, and looks like a link in light, Filter, place sheet, place list, Glass sheet lets the feed's shapes read straight through, Grey box behind the bed illustration, "Heute geschlossen" for a place that was open today (+13 more)

### Community 81 - "HeimwegNotifier.kt"
Cohesion: 0.12
Nodes (3): HeimwegReceiver, StoryFileProvider, StoryShareModule

### Community 82 - "fold"
Cohesion: 0.10
Nodes (26): importOsm, Fact, CLOSE_MS, EventLike, eventMatch(), Field, FIELDS, NEARBY_M (+18 more)

### Community 83 - "manage/index.ts"
Cohesion: 0.06
Nodes (22): de, en, de, en, de, en, de, en (+14 more)

### Community 84 - "manage/hours.tsx"
Cohesion: 0.17
Nodes (25): Hours, Range, HoursControl(), DAYS, Draft, byDate(), copyDay(), dateLabel() (+17 more)

### Community 85 - "timetable"
Cohesion: 0.12
Nodes (16): sn, geocoding, osm, osr_footpath, reverse_geocoding, url, path, rt (+8 more)

### Community 86 - "devDependencies"
Cohesion: 0.13
Nodes (15): { defineConfig }, expoConfig, devDependencies, esbuild@^0.27.0, eslint@^9.0.0, eslint-config-expo@~58.0.4, @types/node@^26.6.10, @types/react@~19.3.0 (+7 more)

### Community 87 - "convex/walks.ts"
Cohesion: 0.19
Nodes (13): MAX_MANY, MAX_WALK_S, Near, NEAR_M, nearby(), oneToManyUrl(), Spot, a (+5 more)

### Community 88 - "TipAnchorModule.swift"
Cohesion: 0.17
Nodes (4): ActivityKit, HeimwegLiveModule, ScrollEdgeModule, TipAnchorModule

### Community 89 - "theme.ts"
Cohesion: 0.03
Nodes (155): expo-glass-effect, expo-symbols, react-native, react-native-gesture-handler, react-native-reanimated, react-native-safe-area-context, react-native-worklets, Alt (+147 more)

### Community 90 - "heimweg.android.ts"
Cohesion: 0.08
Nodes (46): Visibility rules, Shortcuts and open points, Where it lives (grouping), accentHex, Baked, BAKED_PLACEHOLDER, HeimwegLayout(), HeimwegProps (+38 more)

### Community 91 - "components/hours.tsx"
Cohesion: 0.25
Nodes (15): rowIndent, HoursLookUpRow(), HoursPlace, hoursShort(), span(), time(), todayHours(), useHoursRows() (+7 more)

### Community 92 - "Legal texts"
Cohesion: 0.40
Nodes (5): Decisions (owner, 2026-11-26), Legal texts, Open before launch, Reports, What the texts cover, and why

### Community 93 - "map-style.ts"
Cohesion: 0.13
Nodes (18): BOLD, buildMapStyle(), byRank(), CASING, cls, fill(), ITALIC, Palette (+10 more)

### Community 94 - "convex/rounds.ts"
Cohesion: 0.05
Nodes (135): acceptInvite, again, byCrewToken(), crewOf(), crewWith(), eventLine(), homeLeads(), homeRow() (+127 more)

### Community 95 - "Motion & Haptics"
Cohesion: 0.17
Nodes (12): 1. Should it animate?, 2. Tokens, 4. Press & gesture feedback, 5. Haptics, 6. Reduced motion & accessibility, 7. Performance rules, Delight moments, Motion & Haptics (+4 more)

### Community 96 - "Karte, Pläne, Konto, Suche"
Cohesion: 0.10
Nodes (21): Chips offer only event categories, Day row is cut mid-word behind a chevron, Display title looks washed out at the top, Empty hint is a two-line pill with weak text over the map, Karte, Pläne, Konto, Suche, Legal note: small, low contrast, bad break, "Lieber per E-Mail-Link" looks disabled, "Läuft gerade 23:00" and "Heute Abend" after midnight (+13 more)

### Community 97 - "use-say-home.ts"
Cohesion: 0.33
Nodes (9): saidHome(), shareHome(), useSayHome(), HomeNudge(), listeners, Plan, planHomeNudge(), read() (+1 more)

### Community 98 - "attestNode.ts"
Cohesion: 0.27
Nodes (11): verify, AAGUID_DEV, AAGUID_PROD, cbor(), checkPlayVerdict(), NONCE_EXT, PlayVerdict, sha256() (+3 more)

### Community 99 - "use-heimweg.ts"
Cohesion: 0.15
Nodes (24): expo-constants@~58.0.16, expo-notifications@~58.1.10, expo-constants, expo-notifications, useDropOptIn(), canRemind(), connectionOf(), load() (+16 more)

### Community 101 - "ux-drive.mjs"
Cohesion: 0.08
Nodes (21): AI personas (UX), Load (backend), Simulated users: AI personas and load, connect(), launchChrome(), lock, [path = 'hallo', out = 'shot.png', ...rest], profile (+13 more)

### Community 102 - "mine.tsx"
Cohesion: 0.22
Nodes (16): CONTACT, SettingsScreen(), CrewVisibleSwitch(), setHapticsEnabled(), Appearance, applyAppearance(), hapticsOn(), Language (+8 more)

### Community 103 - "run.sh"
Cohesion: 0.83
Nodes (3): serve(), run.sh script, update()

### Community 104 - "convex/admin.ts"
Cohesion: 0.03
Nodes (171): allPlaces(), imageLink(), patchPlace(), placeText(), createPlace, eventChanged(), townIdFor(), translateLater() (+163 more)

### Community 105 - "ics.ts"
Cohesion: 0.24
Nodes (10): RFC-5545, addToCalendar(), addToCalendar(), CalendarEntry, icsFor(), notesFor(), entry, stamp (+2 more)

### Community 106 - "Event and place detail, offline states"
Cohesion: 0.10
Nodes (20): Day strip: half a word behind the chevron, Deciding line has no price; badge spacing, Event and place detail, offline states, Filled row icons here, outlined on the detail pages, Floating back/menu buttons sit on the first row, "Folge ich" as a row title, Footer credits: three underlined lines, licence orphaned, Glass bar picks up fragments of the content behind (+12 more)

### Community 108 - "Sheet"
Cohesion: 0.04
Nodes (75): MEET_LEAD_DEFAULT, MEET_LEADS, ROUND_TAGS, ROUND_TAGS_MAX, SAYS, SIGNS, Day strip: last label is cut mid-letter under the chevron, Scroll hints sit on top of half-cut words (+67 more)

### Community 109 - "Launch checklist — mitda"
Cohesion: 0.17
Nodes (12): 0. Order, 1. What to buy, 2. Free accounts and registrations, 3. Legal, 4. Production server, 5. App and repo changes for production, 6. Store listings, 7. Content (+4 more)

### Community 110 - "convex/links.ts"
Cohesion: 0.18
Nodes (19): OVERPASS, overpass(), fetchableUrl(), cleanLink(), decodeEntities(), ENTITIES, handleOf(), hostOf() (+11 more)

### Community 111 - "Social"
Cohesion: 0.17
Nodes (12): Changes to events, Code, Data, Friend signals, Listen, Look, Offene Runde, Open (+4 more)

### Community 112 - "Sheets, report, Überrasch mich, Drop"
Cohesion: 0.11
Nodes (19): About 75 pt of empty glass under "Zurücksetzen", Card gap is wider than the feed's, Clock illustration: grey crescent shadow, Empty-state line breaks mid-sentence, "Keine Lust zu suchen?" row: faint icon, not aligned with the list below, "Lust auf" is half a sentence, Message body wraps to a one-word line, "Ort" pill and "Deal ab 4" sticker: two sizes, two heights on one picture (+11 more)

### Community 113 - "store"
Cohesion: 0.15
Nodes (15): app, Devices, @convex-dev/auth@^2.1.0, @convex-dev/auth, DeviceSync(), Pulse(), savedCity(), landedOf() (+7 more)

### Community 114 - "Entdecken (feed)"
Cohesion: 0.15
Nodes (13): Content reads through the gaps and the glass of the pinned bar, Day strip is 4 pt lower than the round buttons, "Diese Orte gehen trotzdem." points at the age card, not at places, Entdecken (feed), "Heute Nacht" next to "Heute" is confusing, and the long label leaves only 2.5 days visible, "Keine Lust zu suchen?" row: tiny grey icon, wrong column, same glyph as the tab, Light: the bed illustration has a grey slab behind it, "Orte, die immer gehen" lists places that are "Heute geschlossen" (+5 more)

### Community 116 - "auth.ts"
Cohesion: 0.08
Nodes (25): allowedRedirectOrigins, appleKeysFetchedAt, appleNative, auth, Bindable, completeSignInWithApple, completeSignInWithGoogle, NativeCtx (+17 more)

### Community 117 - "liveActivityKit"
Cohesion: 0.14
Nodes (13): HeimwegLive, HeimwegLiveNative, native, TipAnchorProps, TipSpec, expo@~58.1.0, expo-widgets@~58.0.30, expo (+5 more)

### Community 118 - "store-review.ts"
Cohesion: 0.20
Nodes (17): appStore, asked(), canAsk(), ENOUGH, Moment, noted(), opened(), POINTS (+9 more)

### Community 119 - "app/_layout.tsx"
Cohesion: 0.11
Nodes (22): ErrorBoundary(), RootLayout(), unstable_settings, DocumentTitle(), focusRestored(), Ref, titleOf(), ResumeInvite() (+14 more)

### Community 120 - "Filter, place sheet, place list"
Cohesion: 0.12
Nodes (16): A microphone for "Club", "Deal ab 4" says four of what?, Feed text sliver under the sheet, Filter, place sheet, place list, Group headers are indented 4 pt against everything else, Header "Orte, die immer gehen" wraps to two lines beside "In der Nähe", Place button icon reads as a needle, Search field is hard to see in light and has no search glyph (+8 more)

### Community 121 - "Site pages inside the app"
Cohesion: 0.12
Nodes (16): About goals: small icon in a big circle, items run together, About: the "why" statement is five lines of display type, Canvas stripe between the hero poster and the pink welcome card, Chairs illustration has boxy shadow plates, Footer legal links are small and close together, For-places headline: "leer." alone on its own line, Hero pill icon is a thin pin that reads as a needle, Phone mock shows the Android look inside the iOS app (+8 more)

### Community 122 - "use-visit-hint.ts"
Cohesion: 0.38
Nodes (8): wasAway(), wasNear(), TonightHint(), noted, quarter(), useNearHint(), useTonightHint(), useVisitHint()

### Community 123 - "i18n/index.ts"
Cohesion: 0.03
Nodes (185): api, In the app, Pages, expo-image, expo-linking, expo-router, react, Result (+177 more)

### Community 124 - "Funde — new events and places, found automatically"
Cohesion: 0.13
Nodes (15): Discarding a find (`finds.discard`), Duplicates (`convex/lib/match.ts`, tested), Filling in and adding by hand (`finds.saveEvent`), Funde — new events and places, found automatically, Merging (`convex/merge.ts`), Pictures, Places, Publishing without review (+7 more)

### Community 125 - "env"
Cohesion: 0.05
Nodes (36): env, runs-on, steps, timeout-minutes, default, options, type, CONFIG (+28 more)

### Community 126 - "Visits: "Wie war's?""
Cohesion: 0.25
Nodes (8): Data, Hints, Nochmal?, Open, Privacy, The question, Visits: "Wie war's?", What an answer does

### Community 127 - "FollowButton"
Cohesion: 0.25
Nodes (9): FollowRoute(), Bell(), EventFollowButton(), FollowButton(), FollowEither(), FollowRow(), FollowSheet(), FollowSwitch() (+1 more)

### Community 128 - "+middleware.ts"
Cohesion: 0.25
Nodes (11): middleware(), MOVED, sitemap(), unstable_settings, day(), robotsTxt(), sitemapXml(), STATIC_PATHS (+3 more)

### Community 129 - "api-diff.test.mjs"
Cohesion: 0.11
Nodes (15): baseline, baselinePath, { breaking, info }, current, entries, root, accepts(), diffApi() (+7 more)

### Community 130 - "use-near.ts"
Cohesion: 0.14
Nodes (26): nextDoor(), Client UI and hooks, Geo, Big sites, enable(), initial, read(), refresh() (+18 more)

### Community 131 - "Error reports (GlitchTip)"
Cohesion: 0.33
Nodes (5): Error reports (GlitchTip), Not covered, Setting it up, Source maps (open), What a report holds, and what never does

### Community 132 - "drop.test.ts"
Cohesion: 0.33
Nodes (5): DropItem, nextSlot(), code(), ok, slot()

### Community 134 - "time.ts"
Cohesion: 0.08
Nodes (36): coverageOf(), nightClock(), atOn(), daysAhead(), fmt(), fromWallClock(), localDate(), NIGHT_CUT_H (+28 more)

### Community 135 - "Legal pages and fallbacks"
Cohesion: 0.33
Nodes (6): Back button and "Zur Startseite" do the same thing here, Credits page: half the screen empty, and it is the one legal page that could carry some brand, Legal pages and fallbacks, No bar title after the display title has scrolled away, Sentences starting with lowercase "mitda", Title is a plain 17 pt headline; the block sits slightly high

### Community 136 - "ref_node_fs"
Cohesion: 0.20
Nodes (4): canvas(), inner(), require, require

### Community 137 - "reader.ts"
Cohesion: 0.17
Nodes (11): EVENT_CATEGORIES, Read, BUSY_WAITS, MAX_MARKUP, Model, PAGE_NOTE, PageRead, SCHEMA (+3 more)

### Community 138 - "version-check.mjs"
Cohesion: 0.26
Nodes (9): isExpoServer(), mine, servers, git(), isSemver(), main(), SHIPS, ships() (+1 more)

### Community 139 - "social/index.ts"
Cohesion: 0.13
Nodes (10): de, en, de, en, de, en, de, en (+2 more)

### Community 140 - "Entdecken (feed)"
Cohesion: 0.13
Nodes (14): Age card: caption beside the button, and a widow in the title, Deal lines: "1 Eintritt gratis" and a cut-off deal, Entdecken (feed), "In der Nähe" does not line up with the right edge, and squeezes the header onto two lines, iOS UI review, 2026-12-01, Lead card title in capitals, Low (147), Maroon Bar and Satir appear twice on one screen (+6 more)

### Community 142 - "Gemerkt, Crew, Folge ich, fallbacks, venue gate"
Cohesion: 0.13
Nodes (15): Blue smear from the feed's button shows through the glass behind the sheet text, Crew says the same thing three times, Empty states hang in the top half, the bottom half of the screen is empty, "Folge ich" empty state has a small icon where its siblings have an illustration, "Folge ich" is printed twice, Gemerkt, Crew, Folge ich, fallbacks, venue gate, Google button uses a one-colour "G", "Lieber per E-Mail-Link" does not look tappable (+7 more)

### Community 143 - "System Integration"
Cohesion: 0.22
Nodes (9): Build mode, Home-screen widgets, MVP: baseline, MVP: Live Activities (iOS) / Live Updates (Android), Permissions etiquette, Post-MVP (documented, not built), Quick actions (built 2026-11-27), System Integration (+1 more)

### Community 144 - "Store reviews"
Cohesion: 0.25
Nodes (7): Konto, Not built, Points per install, Replying to reviews, Store reviews, The system sheet only, When the sheet is asked for

### Community 145 - "Legal pages and fallbacks"
Cohesion: 0.25
Nodes (8): "Danke an" is a dangling title, and "Stand: November 2026" under it reads oddly, Display title has three different sizes across the five legal pages, Grey box behind the bed illustration in light mode, Legal pages and fallbacks, Privacy text describes a proxy in front of the server, Section headings barely stand out from the body, "§" stranded at a line end, separated from its number, The one action is a quiet grey button

### Community 146 - "use-legs.ts"
Cohesion: 0.11
Nodes (19): LegAnswer, answers, Ask, carried(), keyOf(), LegAsk, LegOptions, minute() (+11 more)

### Community 147 - "Sheets, report, Überrasch mich, Drop"
Cohesion: 0.14
Nodes (14): Feed bleeds through the glass sheet as coloured blobs, Illustrations carry a flat grey shadow that looks dirty on the light canvas, Large gap between the form card and the button, then an empty lower third, "Melden" is filled and active with nothing picked, "Neu mischen" covers the next card's picture and credit, "Regionen" with one chip that is already picked, Section labels are indented 4 pt against the title and the chips, Sheets, report, Überrasch mich, Drop (+6 more)

### Community 148 - "round-live-sync.tsx"
Cohesion: 0.26
Nodes (15): liveWindow(), endRoundLive(), handleRoundPush(), onRoundActivityToken(), roundLiveSaved(), roundLiveShown(), roundLiveSupported(), startRoundLive() (+7 more)

### Community 149 - "surprise/index.tsx"
Cohesion: 0.07
Nodes (47): BrandMark(), SaveShareRow(), WebHomeMark(), pop, shuffle, useLegs(), Evening, EveningPage() (+39 more)

### Community 150 - "lib/journey.ts"
Cohesion: 0.10
Nodes (23): profileDone(), Stage, stageOf(), STAGES, base, full, Venue, Gap (+15 more)

### Community 151 - "ThemedText"
Cohesion: 0.05
Nodes (96): expo-location, TabsLayout(), unstable_settings, Badge(), againFmt, Deal, DealClaim, DealMark() (+88 more)

### Community 152 - "Gemerkt, Crew, Folge ich, fallbacks, venue gate"
Cohesion: 0.15
Nodes (13): "Account" on one page, "Konto" on the next, Baked ground shadow of the illustrations looks dirty on the light canvas, Disabled "Liste anlegen" is hard to read, Faint lighter patch around the back button in light mode, Gemerkt, Crew, Folge ich, fallbacks, venue gate, Headline punctuation differs between the three, Page titles: "Deine Crew." has a full stop, "Gemerkt" and "Folge ich" do not, "Places", "Location", "Orte": three names for a venue (+5 more)

### Community 153 - "Event and place detail, offline states"
Cohesion: 0.15
Nodes (13): Back and menu buttons nearly invisible on the bright photo, "Deal ansehen" is a grey button on flamingo, Deal box: plum fades to near black right at the perforation, Empty "Demnächst hier" takes the prime spot above the facts, Event and place detail, offline states, "Folgen" does not say whom, and floats alone, "Offene Runden" has no rounds; the row is a slogan, Offline message hangs in the top third (+5 more)

### Community 154 - "updates"
Cohesion: 0.18
Nodes (10): patterns, expo, interval, updates, directory, groups, open-pull-requests-limit, package-ecosystem (+2 more)

### Community 155 - "Site pages inside the app"
Cohesion: 0.33
Nodes (6): Dark mode: posters stay day-pink, so pages alternate black and bright flamingo, Empty canvas strip above every page (white in light, black in dark) before the first band starts, Site pages inside the app, Status bar unreadable while scrolled over fixed-colour content, TestFlight intro runs under the status bar: dots and "Überspringen" collide with clock and battery, Web nav and web footer shown inside the app, next to the native back button

### Community 156 - "share.ts"
Cohesion: 0.08
Nodes (38): Where tokens live, Limits, known, Numbers: how many use mitda, who is online, what they do, The beat: one row per install, The page, What people make, What people use, Story: an event or an open round in an Instagram story (2026-12-01) (+30 more)

### Community 157 - "Settings and sign-in"
Cohesion: 0.17
Nodes (12): A picker with one option, Chevrons on rows that do not open a page, "Danke an" is half a sentence, Disabled "Passt" is see-through, Empty band at the bottom of every sheet, Field and row have different shapes and opposite tones, Grammar: "Mein Standort verwenden", Haptik row uses a different type scale than every other row (+4 more)

### Community 158 - "use-city.ts"
Cohesion: 0.13
Nodes (30): core(), localityOf(), metersApart, metersToRegion(), nearestRegion(), Point, towns, townOf() (+22 more)

### Community 159 - "error-reports.web.ts"
Cohesion: 0.13
Nodes (12): config, { getSentryExpoConfig }, waiting, @sentry/react-native@~8.28.1, @sentry/react-native, errorOptions, early, hold() (+4 more)

### Community 160 - "Hype: social proof without numbers"
Cohesion: 0.17
Nodes (12): Admin, Deals, Deliberately not built, Heute was los, How "hyped" is decided, Hype: social proof without numbers, Live signals, Not built (+4 more)

### Community 161 - "scripts"
Cohesion: 0.14
Nodes (14): scripts, android, api:check, api:save, deploy:backend, design:check, design:test, ios (+6 more)

### Community 162 - "Settings and sign-in"
Cohesion: 0.33
Nodes (6): Hand appears twice within 120 pt, "Monat" / "Jahr" as wheel entries between real values, No visible action, Separators start at the icon, not at the text, Settings and sign-in, The switch is system green

### Community 163 - "web-server.mjs"
Cohesion: 0.13
Nodes (16): RFC-9110, cacheControl(), COMPRESSIBLE, etagOf(), notModified(), pickEncoding(), brotli, client (+8 more)

### Community 164 - "The public site: start page, about, venues"
Cohesion: 0.18
Nodes (11): Before launch, Counting, Motion, Poster by the clock, Proof without numbers we don't have, Rules for the copy, The public site: start page, about, venues, The start page, top to bottom (+3 more)

### Community 165 - "picks.tsx"
Cohesion: 0.19
Nodes (13): categoryIcons, stickerFloat, stickerTilt, bobs, cluster, hidden, labelOf(), markOf() (+5 more)

### Community 167 - "lib/program.test.ts"
Cohesion: 0.29
Nodes (6): groupProgram(), isLive(), ProgramDay, Slot, slotEnd(), slots

### Community 168 - "server.d.ts"
Cohesion: 0.25
Nodes (6): ActionCtx, DatabaseReader, DatabaseWriter, Env, MutationCtx, QueryCtx

### Community 169 - "Search and link previews"
Cohesion: 0.33
Nodes (6): Preview pictures, Search and link previews, Shortcuts and open points, Sitemap and robots, Structured data, What is indexed

### Community 170 - "TipAnchorModule.swift"
Cohesion: 0.18
Nodes (6): ExpoModulesCore, AnchorTip, TipSpecRecord, SwiftUI, TipKit, UIKit

### Community 171 - "feed/index.tsx"
Cohesion: 0.07
Nodes (43): EVENING_H, After midnight the strip reads "Heute Nacht · Heute · Wochenende · Morgen", Entdecken (feed), First screen has no content: welcome card + empty note + age card push everything 2.5 screens down, Status bar collides with scrolled content, FilterSheet(), Group(), dayOptions() (+35 more)

### Community 172 - "palette.test.ts"
Cohesion: 0.15
Nodes (17): FONT_CSS, FONTS, has(), Root(), SITE_LD, brandPalette, canvas, pairings (+9 more)

### Community 173 - "admin/index.tsx"
Cohesion: 0.06
Nodes (74): AdminInboxAcceptRoute(), AdminInboxRoute(), AdminInboxItemRoute(), AdminInboxThreadRoute(), KINDS, useNow(), accepted(), ASKS (+66 more)

### Community 174 - "admin/place.tsx"
Cohesion: 0.05
Nodes (57): MAX_TITLE, AdminEventRoute(), AdminEventRankRoute(), AdminProgramRoute(), VIEWS, AdminPlaceSiteRoute(), openLink(), sourceText() (+49 more)

### Community 175 - "board.tsx"
Cohesion: 0.17
Nodes (18): feedWindow(), nightOffset(), siteBoard, dayOf(), Board(), flaps(), head, line (+10 more)

### Community 176 - "Releases and older app builds"
Cohesion: 0.33
Nodes (6): 1. The rule: compatible backend, deployed first, 2. Minimum version: the update screen, 3. EAS Update: JS fixes without the store, 4. Version numbers (semver), 5. The API check, Releases and older app builds

### Community 177 - "Sharing & Voting"
Cohesion: 0.25
Nodes (8): Deep links (mitda.de), Guest voting, Measuring, Option A — vote link, Option B — image & text, Share sheet: two options, clear hierarchy, Sharing & Voting, Voting (v3, 2026-11-27)

### Community 178 - "Legal pages and fallbacks"
Cohesion: 0.12
Nodes (16): Building with EAS, Commands, Expo has changed — do not trust your training data, Navigation & Routing, Rules, Link, Body text of long legal pages is full-strength ink at 17/22: dense, Copy: "(mehr)" in brackets (+8 more)

### Community 180 - "UI consistency: what is still open (2026-11-26)"
Cohesion: 0.29
Nodes (7): Layering, Look or behaviour that changed as a side effect (decide: keep or restore), Needs a look on a real device (iOS 26, an older iOS, Android, web; light and dark), Shared layer: gaps found during migration, Spec still ahead of the code, Tokens still missing, UI consistency: what is still open (2026-11-26)

### Community 181 - "Data Model (proposal)"
Cohesion: 0.29
Nodes (7): Awareness signals, Core entities, Data Model (proposal), Deal, Opening hours, Programme, Regions

### Community 182 - "Platforms — iOS, Android, Web"
Cohesion: 0.33
Nodes (6): Liquid Glass rules, Material 3 Expressive rules (Android), Navigation structure, Platform targets, Platforms — iOS, Android, Web, Web rules

### Community 183 - "Presse & Posts — articles and Instagram/TikTok posts"
Cohesion: 0.40
Nodes (5): Not built, Presse & Posts — articles and Instagram/TikTok posts, Risks, What people see, Who adds links

### Community 184 - "Architecture (proposal)"
Cohesion: 0.20
Nodes (10): Organizer, Architecture (proposal), Auth model, Background job rules, Compliance checklist (must exist before public launch), Components, Local development, Location (+2 more)

### Community 185 - "knip.json"
Cohesion: 0.50
Nodes (3): entry, project, $schema

### Community 186 - "Ranking: what gets to whom"
Cohesion: 0.33
Nodes (6): Admin, Measuring it, Not built yet, Principle, Ranking: what gets to whom, Where it runs

### Community 188 - "inbox/cards.tsx"
Cohesion: 0.05
Nodes (119): fill(), SheetHost(), DiscardSheet(), ReasonForm(), ReasonSheet(), useRowAction(), ages(), AttachSheet() (+111 more)

### Community 189 - "convex/links.ts"
Cohesion: 0.06
Nodes (59): Crop, imageType(), MAX_IMAGE_BYTES, own(), storageUrl(), WithImage, fromCommons(), Meta (+51 more)

### Community 190 - "description.ts"
Cohesion: 0.19
Nodes (12): copiedFrom(), DESCRIPTION_LANGS, MAX_DESCRIPTION, words(), Data, Decisions (owner, 2026-11-30), Descriptions, Imports (+4 more)

### Community 191 - "Color"
Cohesion: 0.40
Nodes (5): Brand colors (hook-only: `useBrand()`), Color, Pairings: which colour on which, Semantic colors (static-safe), tint()

### Community 192 - "clamp"
Cohesion: 0.40
Nodes (5): Brand display font, Roles, Typography, Layout and tokens, clamp()

### Community 193 - "Foundations — Tokens & Brand Layer"
Cohesion: 0.25
Nodes (8): Brand layer: where "playful" lives, Elevation, Foundations — Tokens & Brand Layer, Icons, Imagery, Shape, Spacing, Widgets

### Community 194 - "android"
Cohesion: 0.50
Nodes (4): exclude, android, expo, autolinking

### Community 197 - "build.py"
Cohesion: 0.25
Nodes (5): save(), svg(), word(), wordmark(), ymax()

### Community 200 - "site/get.tsx"
Cohesion: 0.14
Nodes (18): After the answer: the offer, Android: the plan rides through Play, App banner: the rest of the web app, Conversion: from the vote link to the app, Funnel, `/get`: the smart link, Link preview and smart banner, Store links: two env vars (+10 more)

### Community 208 - "Medium (113)"
Cohesion: 0.29
Nodes (7): "Bald als App", waitlist and "Hol dir mitda" shown to someone who is in the app, Display headlines: word spaces collapse ("Abendin", "Chemnitzist", "nichttot", "Holdir"), Medium (113), "Place eintragen" button stops 10 pt short of the column edge, Site pages inside the app, TestFlight intro: bottom button has no bottom safe-area inset, Waitlist error page: footer floats mid-screen, half the screen is empty

### Community 209 - "Android and web: design and UX audit, what is still open (2026-11-29)"
Cohesion: 0.25
Nodes (7): Android and web: design and UX audit, what is still open (2026-11-29), Known and not fixed, Not checked on a device yet (Android), Not covered by the audit at all, Owner decisions, Age card: big empty band, lonely last word, titleBreak()

### Community 212 - "panes.tsx"
Cohesion: 0.04
Nodes (108): Rework v4: tiles, four destinations, one page per thing (decided with the owner on 2026-11-30), Routes and who owns what (the parallel build of 2026-11-30), Two rules for every screen (owner, 2026-12-01, after using the first build), AdminLayout(), unstable_settings, AdminDropRoute(), AdminDropsRoute(), AdminLogRoute() (+100 more)

### Community 215 - "lib/again.ts"
Cohesion: 0.13
Nodes (22): again(), AHEAD, Candidate, Liked, LikedPlace, MAX, night(), Option (+14 more)

### Community 217 - "lib/age.ts"
Cohesion: 0.29
Nodes (9): ADULT_CATEGORIES, ageAt(), dealFor(), fitsAge(), Age & alcohol, Code, Data, Open (+1 more)

### Community 218 - "venue/shell.tsx"
Cohesion: 0.04
Nodes (92): ManageClaimRoute(), JoinMessagesRoute(), unstable_settings, VenueLayoutRoute(), unstable_settings, VenueMessagesLayout(), ManageMessagesRoute(), ManageGuideRoute() (+84 more)

### Community 232 - "MAIL.md"
Cohesion: 0.40
Nodes (4): Mail, One shape, The logo, The mails

## Knowledge Gaps
- **12 isolated node(s):** `RFC-1918`, `RFC-5545`, `RFC-5322`, `RFC-9110`, `pendingConfirm` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 2056 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **32 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `convex` connect `convex` to `Usage cards: which component, when`, `index.ios.ts`, `feed.ts`, `lib/live.ts`, `time.ts`, `convex/requests.ts`, `content/event.tsx`, `convex/visits.ts`, `use-legs.ts`, `venue.tsx`, `round-live-sync.tsx`, `surprise/index.tsx`, `convex/alerts.ts`, `ThemedText`, `convex/series.ts`, `convex/card.tsx`, `guest.ts`, `sign-in.tsx`, `package.json`, `share.ts`, `requireAdmin`, `plan.ts`, `use-city.ts`, `server.d.ts`, `redemptions.ts`, `event-map.web.tsx`, `reminder.ts`, `admin/index.tsx`, `admin/place.tsx`, `Appear`, `schema.ts`, `inbox/cards.tsx`, `convex/links.ts`, `description.ts`, `finder.ts`, `facts/event.tsx`, `report-sheet.tsx`, `load-test.mjs`, `lib/transit.ts`, `t`, `panes.tsx`, `theme.ts`, `venue/shell.tsx`, `convex/rounds.ts`, `use-say-home.ts`, `use-heimweg.ts`, `mine.tsx`, `convex/admin.ts`, `Sheet`, `store`, `auth.ts`, `app/_layout.tsx`, `use-visit-hint.ts`, `i18n/index.ts`?**
  _High betweenness centrality (0.134) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `Button()` (e.g. with `Usage cards: which component, when` and `Component map`) actually correct?**
  _`Button()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `RFC-1918`, `RFC-5545`, `RFC-5322` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `extract.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.14750290360046459 - nodes in this community are weakly interconnected._
- **Why does `t` connect `t` to `Usage cards: which component, when`, `use-near.ts`, `time.ts`, `index.ios.ts`, `lib/live.ts`, `content/event.tsx`, `guest.ts`, `venue.tsx`, `useStackScreenOptions`, `surprise/index.tsx`, `lib/journey.ts`, `ThemedText`, `sign-in.tsx`, `share.ts`, `use-city.ts`, `picks.tsx`, `lib/hours.ts`, `event-map.web.tsx`, `feed/index.tsx`, `admin/index.tsx`, `admin/place.tsx`, `board.tsx`, `Appear`, `picks-filter.ts`, `round-live.ios.ts`, `count`, `inbox/cards.tsx`, `facts/event.tsx`, `report-sheet.tsx`, `AdminStack`, `Filter, place sheet, place list`, `panes.tsx`, `manage/hours.tsx`, `theme.ts`, `venue/shell.tsx`, `components/hours.tsx`, `heimweg.android.ts`, `use-say-home.ts`, `use-heimweg.ts`, `mine.tsx`, `Sheet`, `app/_layout.tsx`, `i18n/index.ts`, `FollowButton`?**
  _High betweenness centrality (0.121) - this node is a cross-community bridge._
- **Should `Usage cards: which component, when` be split into smaller, more focused modules?**
  _Cohesion score 0.03747705978943301 - nodes in this community are weakly interconnected._
- **Why does `Components — one of each` connect `useStackScreenOptions` to `Appear`, `SITE.md`, `Usage cards: which component, when`?**
  _High betweenness centrality (0.040) - this node is a cross-community bridge._