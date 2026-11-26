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
4. `npx convex run seed:run` loads real Chemnitz venues scraped from OpenStreetMap (`node scripts/scrape-places.mjs` refreshes the data file).
5. `npx expo start`. After changing `.env.local`, or if the web app shows outdated code, restart with `npx expo start --clear` (env is read at start; split route bundles can go stale).

Tests: `node --test convex/lib/*.test.ts`.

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

- Impressum + privacy policy + terms (web and in-app): `/legal/imprint`, `/legal/privacy`, `/legal/terms` in `src/screens/legal`, linked from Einstellungen. Drafts: the operator details are placeholders («…») and the texts need a lawyer's check
- Account deletion in-app (an App Store requirement too)
- "Anzeige/Gesponsert" label component for any paid placement
- Age gate for alcohol deals and 18+ events
- Attribution screen: VMS (GTFS, CC BY 4.0), Deutscher Wetterdienst (via Bright Sky), OpenStreetMap if maps use it
- Report/notice mechanism before any UGC (comments) ships (DSA)
