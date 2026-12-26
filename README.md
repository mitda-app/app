# mitda

Going out in Chemnitz, built for groups: find something to do, get a group deal, get home again. One codebase for **iOS, Android and the web**, plus the dashboard for venues and the admin area.

New here? Do [Setup](#setup), read [How it works](#how-it-works), then [docs/PRODUCT.md](docs/PRODUCT.md) (what we build and why). The app's texts are German first, code and docs are English.

## Setup

You need **Node 22**, **Docker** and git. This gives you the web app on your own empty backend; phones come [after that](#on-a-phone).

> [!WARNING]
> **Never develop against the live backend.** `npx convex dev` pushes your code to whatever `CONVEX_SELF_HOSTED_URL` in `.env.local` names. If someone hands you their `.env.local`, check that line first: for development it is `http://127.0.0.1:3210`.

```bash
npm install
docker compose up -d                                   # backend on :3210, its dashboard on :6791
docker compose exec backend ./generate_admin_key.sh    # prints the admin key
cp .env.example .env.local                             # paste the key as CONVEX_SELF_HOSTED_ADMIN_KEY
```

The backend refuses a push until its own variables are set. Placeholders are enough (what each is for: [AUTH.md](docs/tech/AUTH.md), `convex/convex.config.ts`). In bash or Git Bash:

```bash
for k in RESEND_API_KEY AUTH_APPLE_CLIENT_ID AUTH_APPLE_TEAM_ID AUTH_APPLE_KEY_ID AUTH_APPLE_PRIVATE_KEY AUTH_GOOGLE_CLIENT_ID AUTH_GOOGLE_CLIENT_SECRET; do npx convex env set $k not-configured; done
npx convex env set SITE_URL http://localhost:8081
npx convex env set IP_HASH_SALT any-random-text
```

Then two terminals:

```bash
npx convex dev      # pushes convex/ on every save; leave it running
```

```bash
npx convex run cities:seedChemnitzTowns    # once: the region, without it admin screens fail with "no city"
npm run web                                # http://localhost:8081
```

**The app starts empty**, there is no seed data. To add places and events, sign in and make yourself an admin:

1. Sign in by email. No mail arrives with the placeholder key; read the 6-digit code with `npx convex data loginCodes` (valid for 10 minutes).
2. `npx convex data users` shows your `_id`; then `npx convex run users:setAdmin '{"userId":"<_id>","isAdmin":true}'`.
3. Open `/manage/admin`.

### On a phone

Expo Go does not work (native modules): you need a development build, see [DEVICE_TESTING.md](docs/tech/DEVICE_TESTING.md). The local backend listens on this machine only. For Android, forward it with `adb reverse tcp:3210 tcp:3210` and `adb reverse tcp:3211 tcp:3211`.

## Commands

| Command | Does |
|---|---|
| `npm run web` / `npm start` | Dev server: web / for a development build on a phone |
| `npm run check` | Types, lint, tests, design rules, API and flag checks. **Run it before you push**; CI runs the same plus the version check |
| `npm test` | Unit tests only (`*.test.ts` next to the code, Node's own test runner) |
| `npm run design:check` | The design rules as code |
| `npm run api:check` | Would this backend break app builds already in use? |
| `npm run deploy:backend` | Checks, then deploys `convex/` **to the backend in `.env.local`** |
| `npm run kill:expo` | Stops every Expo dev server on this machine |

The other scripts are rare; each file in `scripts/` says at the top what it is for.

## How it works

```
src/ (Expo app: iOS, Android, web)  ──live queries, mutations──▶  convex/ (self-hosted Convex: database, functions, files, jobs)
                                                                    ├─ transit/  MOTIS, the last connection home
                                                                    ├─ maps/     a browser that reads Google Maps
                                                                    └─ Claude, Resend, APNs, FCM, weather
```

- **Queries are live.** `useQuery(api.feed…)` re-renders when the data changes: no REST layer, no cache to clear.
- **A function in `convex/` is the API.** `query`/`mutation`/`action` are public, `internal…` ones are not. Who may do what is checked inside the function, never only in the UI (`convex/lib/access.ts`).
- **Pure logic lives in `convex/lib/` and `src/utils/`**, with its test beside it.
- **Missing keys switch a feature off**, they don't break the app (no transit, no AI, no push).

| Folder | What is in it |
|---|---|
| `src/app/` | Routes only (Expo Router): one file per address, mostly one line that shows a screen |
| `src/screens/` | The screens. `site/` is the public website, `manage/` the venue dashboard, `manage/admin/` the admin area |
| `src/components/`, `src/hooks/`, `src/utils/` | Shared parts. Look in [COMPONENTS.md](docs/design/COMPONENTS.md) before you build a new one |
| `src/constants/theme.ts` | Every colour, size and spring. No raw values in screens |
| `src/i18n/` | All texts, German and English |
| `src/live/`, `src/widgets/` | Live Activities and home-screen widgets |
| `convex/` | Backend. `schema.ts` = tables, `crons.ts` = jobs, `http.ts` = HTTP routes, `_generated/` = never edit |
| `modules/` | Our own native modules (Swift, Kotlin) |
| `scripts/` | Checks, release and asset tools |
| `assets/`, `public/` | Pictures in the app / files served by the website |
| `store/`, `social/`, `.maestro/` | Store pictures, short films, the UI tour on the iOS simulator |
| `docs/` | Product, tech, design, audits. `docs/design/mockups/` are HTML mock-ups: open them in a browser |
| `graphify-out/` | Generated map of the code for AI assistants. Never edit; ignore it in reviews |
| `ios/`, `android/` | Generated and not in git. Change native settings in `app.json` |

Files ending in `.ios.tsx`, `.android.tsx` or `.web.tsx` replace the plain file on that platform.

## Making a change

1. Find the doc of the feature in [docs/tech/README.md](docs/tech/README.md). For UI, read [docs/design/README.md](docs/design/README.md) first.
2. Build it, with a test for new logic. Update the doc in the same change.
3. **Backend:** older app builds stay in use, so don't remove or rename public functions or change their arguments without reading [RELEASE.md](docs/tech/RELEASE.md) §1.
4. **Anything that ships** (`src/`, `convex/`, `assets/`, native config) needs a new version in `app.json` *and* `package.json`, plus an entry in `src/screens/site/changelog/releases.ts`. Rules: [RELEASE.md](docs/tech/RELEASE.md) §4.
5. `npm run check`.

Releasing: backend first, then the app, by GitHub Actions ([RELEASE.md](docs/tech/RELEASE.md) §3). What is left before launch: [LAUNCH.md](docs/LAUNCH.md).

There is no Prettier: don't reformat whole files. Working with an AI assistant: `CLAUDE.md` and `AGENTS.md` hold its rules. The hooks in `.claude/` use [graphify](https://docs.graphify.com) if it is installed and do nothing without it.

## When something is off

| You see | Do |
|---|---|
| `Environment variable … is declared as required` | Set the backend's variables (Setup) |
| The web app shows old code, or a changed `.env.local` has no effect | `npx expo start --web --clear` |
| Type errors about `transitionProperty` or `@/global.css` | `expo-env.d.ts` is missing: run `npm install` |
| `no city` in the admin area | `npx convex run cities:seedChemnitzTowns` |
| Port 8081 is taken | `npm run kill:expo` |
| Start over with an empty database | `docker compose down -v` deletes **all local data**, then Setup again |
