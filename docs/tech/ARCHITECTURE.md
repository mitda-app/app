# Architecture (proposal)

Product context: [../PRODUCT.md §9](../PRODUCT.md#9-platforms--architecture). Status: stack confirmed by owner 2026-11-25 (self-hosted Convex instead of Supabase).

## Stack

| Layer | Choice | Why |
|---|---|---|
| Client (iOS, Android, Web) | **Expo (React Native) + Expo Router**, TypeScript | One codebase for all three targets. File-based routes map to shareable URLs. |
| Web rendering | Expo Router static/server rendering for public pages (event, place, vote page) | SEO + instant open from WhatsApp links |
| Backend | **Self-hosted Convex** (open-source backend, Docker) on an EU/German VPS: database, reactive queries, functions, file storage, cron | Owner choice. EU hosting by placement. Typed TS end to end, live updates for vote results |
| Geo queries | Bounding-box filter on lat/lng while there is one city; `@convex-dev/geospatial` component when "near me" needs it | "Near me", walking distance between stops |
| Share images | Server-rendered images (Convex HTTP action or Expo API route, OG-image style) | Identical cards on every platform ([SHARING.md](SHARING.md)) |
| Push | Expo Notifications | Wochenend-Drop, plan results |
| Transit routing | Self-hosted MOTIS on the EU server, daily GTFS import + GTFS-RT | See [TRANSIT.md](TRANSIT.md) |
| Weather | Bright Sky API (DWD open data) | See [WEATHER.md](WEATHER.md) |
| Analytics | Privacy-friendly, EU-hosted, no third-party trackers without consent | GDPR |

## Components

```
Expo app (iOS/Android/Web)
  ├─ Public web pages: /e/:id (event), /p/:id (place), /v/:token (vote page)
  └─ Logged-in app: feed, compose, deals, Überrasch mich, profile
        │
Convex (self-hosted)
  ├─ Tables + queries/mutations      ← source of truth, see DATA_MODEL.md (convex/schema.ts)
  ├─ Auth (Convex Auth: email magic link, Apple, Google)
  ├─ File storage (images)
  └─ Actions / HTTP actions
       ├─ share-card renderer
       ├─ surprise-me planner
       ├─ transit proxy (cache in front of the routing engine)
       └─ admin moderation actions
Scheduled jobs (convex/crons.ts)
  ├─ weather-sync     every hour           → weather_forecast table
  ├─ gtfs-check       weekly               → re-import if the VMS feed changed (only when self-hosting)
  ├─ event-cleanup    daily                → archive past events, flag unverified places
  └─ drop-publisher   Thu 17:00            → publish Wochenend-Drop + push
```

## Local development

Current dev backend (since 2026-11-25): a remote self-hosted test instance. Its URL and admin key live only in `.env.local`; then start at step 3. The Docker setup below stays as the offline option.

1. Start Docker Desktop, then `docker compose up -d` (official self-hosted compose file, backend on :3210, dashboard on :6791).
2. `docker compose exec backend ./generate_admin_key.sh` → copy `.env.example` to `.env.local` and paste the key.
3. `npx convex dev` (pushes functions, regenerates `convex/_generated`).
4. `npx convex run cities:seedChemnitzTowns` creates the launch region (Chemnitz and its towns; every admin screen fails with "no city" without it). Otherwise the app starts empty: venues add their own places and events (or the finder does). `npx convex run seed:clear` wipes leftovers from older seeds.
5. `npx expo start`. After changing `.env.local`, or if the web app shows outdated code, restart with `npx expo start --clear` (env is read at start; split route bundles can go stale).

Tests: `npm test` runs every test file (`convex/**/*.test.ts`, `src/**/*.test.ts`, `scripts/**/*.test.mjs`). CI (`.github/workflows/ci.yml`) runs it on every push to `main` and every pull request, with `npx tsc --noEmit`, `npm run lint`, `design:check`, `api:check`, `flags:check` and the version check.

## Web hosting

The web app (start page, feed, vote and share pages) runs on Coolify from the root `Dockerfile` (base directory `/`, port 3000). The image runs `npx expo export -p web` and then `scripts/web-server.mjs`, which sends files from `dist/client` itself and passes every other request to expo-server. That includes `src/app/+middleware.ts`, which redirects a new visitor's `/` to the start page. A static host can't run that middleware. The server compresses text files itself (brotli, else gzip, kept in memory), answers with `ETag` / `Last-Modified` and 304, sends hashed assets (`/_expo/static/`, `/assets/`) as `immutable` for a year, and answers an expo-server failure with a static 500 page (rules in `scripts/lib/serve.mjs`).

- Set every `EXPO_PUBLIC_*` from `.env.example` as a **build variable** in Coolify. The browser bundle gets them at build time and server rendering reads them at runtime (a page returns 500 without them). The Dockerfile copies them from build to runtime.
- `.dockerignore` keeps `.env.local` (which holds the Convex admin key) out of the image.
- Locally: `npx expo export -p web && node --env-file=.env.local scripts/web-server.mjs`, then open http://localhost:3000.

## Location

Distance labels, "In der Nähe" and the map's locate button (`src/hooks/use-near.ts`, `src/components/near.tsx`, `src/utils/near.ts`).

- **Asked only on a tap:** "In der Nähe" next to Entdecken's places, or the locate button on the map. Never at launch. When-in-use only, low accuracy.
- **The position stays on the device.** It is held in memory, never stored and never sent to Convex: distances are computed on the client from the `lat`/`lng` the queries already return. Only the answer is remembered (`mitda.near`), so later launches read the position again without asking (at start and whenever the app comes back to the front).
- **Label:** up to 2 km "12 Min. zu Fuß" (straight line × 1.3 at 5 km/h, no routing), beyond that straight-line "4,5 km". A big site is measured to its nearest entrance or its edge and says "Du bist da" on it ([DATA_MODEL.md](DATA_MODEL.md#big-sites)).
- **No location:** the home stop is the origin if one is set ([TRANSIT.md](TRANSIT.md)) and the label says "von zu Hause". With neither, there is no label.
- **Sorting:** Entdecken's places are open first (open, opening later today, hours unknown, closed: `openRank`, convex/lib/hours.ts), and within that nearest first (except the Regenplan, which stays indoor first). The event timeline stays by time, search results keep their order.
- **A "no"** gets one inline line with a way into the system settings, in that session only. After it the feed stops offering "In der Nähe"; the map's button still asks.
- **Soft geofence:** located more than 25 km from our pins (today: the city centre), the same inline line says "Hier gibt’s uns noch nicht. Wir arbeiten dran." Nothing is blocked.
- **Map:** the position is drawn by the map itself (Apple Maps, MapLibre's puck; on the web MapLibre's location dot).
- The one exception is older: "Meinen Standort verwenden" in the home sheet sends the position to our MOTIS proxy once to name it ([TRANSIT.md](TRANSIT.md#privacy-where-the-home-stop-lives)).

## Map

The Karte tab (`src/screens/map`, `src/components/event-map*.tsx`; design: mock-up `docs/design/mockups/v145-suche-karte.html`, group "Karte"; 1.45).

- **Every Place is on the map.** `map.places` (`convex/map.ts`) is one light, bounded read for the whole region: id, name, position, a big site's radius, categories, and whether the Place is closed at the client's (rounded) clock in the region's time zone. It takes the feed's `town` / `towns`, so the picked town or distance narrows it too. What is on that day still comes from the feed's query the map shares with Entdecken (`useFeed`), so both tabs cannot disagree: the day's events, and the feed's Places that have a deal for the viewer that day without an event (`withDeals`; Entdecken's "Mit Gruppen-Deal"), each a pin with the deal mark. `withQuiet` (`src/utils/map-pins.ts`) merges the two reads: a Place with something on keeps its full category pin, every other one is a quiet dot, dimmed while closed (only when the picked day is today). Never one query per pin.
- **Clusters (owner, 1.45: with the number).** Only quiet Places gather: below `mapQuiet.zoom`, those closer than `mapCluster.reach` points become a neutral raised disc with their number (Places, never people: PRODUCT §4), and a quiet one that stands free only shows from that zoom on. A day's pin is never gathered: what is on keeps its named pin at every zoom. The disc has a thin ring (`mapPalette.raisedLine`), which is what makes it read on the dark map; the map's round controls have the same hairline. Android and web: the quiet Places in MapLibre's clustered GeoJSON source (`quietSource`), the day's pins in a source of their own on top (`pinLayers` in `map-layers.ts`); a tap asks the source for the zoom at which the cluster opens. iOS: expo-maps exposes no clustering for Apple Maps, so `clusterPins` applies the same rules in JS to the camera the map last reported (it re-clusters when a move ends), and draws discs and quiet dots as annotation pictures (`assets/images/map`); a tap zooms in `mapCluster.step` levels.
- **Preview.** A tap on a pin stays on the map: `map.place` (one read for the one selected Place: hours, position with entrances, the deal for the picked day (`dealIn` over the day's window, as the feed's Place rows read it, so pin, card and preview agree), up to two of that day's events and their `total`) fills `PlacePreview` (`src/screens/map/preview.tsx`); the deal is the first tier as a `DealTiers` row, as on the Place page and in the claim sheet. iOS and Android: the sheet route `/map-place` with `sheetLargestUndimmedDetentIndex: 'last'`, so the map stays live above it. Web: a card over the map (a modal sheet would lock the map), docked over the tab bar on a phone (the map's credit and controls move up over it), at the day bar's starting edge on a wide window. The selection lives in `src/screens/map/selection.ts` (the route cannot take props); the map moves the selected pin into the room the preview leaves (`EventMap` `cover`). Offline the last pins stay and the preview shows what the pin knows (name, distance, both actions).

## Background job rules

- Jobs are idempotent and safe to rerun.
- If an external API fails, keep the last good data and mark it stale. Never wipe it.
- Log the job outcome to a `job_runs` table so the admin can see failures.

## Auth model

- **Guests** can browse and vote via link without an account ([SHARING.md](SHARING.md#guest-voting)).
- **Registered users** can create plans, redeem deals and get push notifications.
- Access rules (who may read/write what, and the public count threshold) are enforced inside Convex query/mutation functions, never only in the UI.
- **Organizers/venues** have a role on their own `Place`/`Organizer` records. They submit content, but an admin publishes it.
- **Admin** role for curation and moderation.

## Compliance checklist (must exist before public launch)

- Impressum + privacy policy + terms (web and in-app): `/legal/imprint`, `/legal/privacy`, `/legal/terms` in `src/screens/legal`, linked from Konto → Rechtliches & Kontakt (`/legal`). Drafts: the operator details are placeholders («…») and the texts need a lawyer's check
- Account deletion in-app (an App Store requirement too)
- "Anzeige/Gesponsert" label component for any paid placement
- Age gate for alcohol deals and 18+ events
- Attribution screen: VMS (GTFS, CC BY 4.0), Deutscher Wetterdienst (via Bright Sky), OpenStreetMap if maps use it
- Report/notice mechanism before any UGC (comments) ships (DSA)
