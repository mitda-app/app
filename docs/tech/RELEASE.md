# Releases and older app builds

The backend changes for everyone at once; the app does not. A phone can run a build from weeks ago, so every backend
deploy has to keep working for the builds people still have. Four pieces handle that.

## 1. The rule: compatible backend, deployed first

- **Order:** backend first (`npm run deploy:backend`), then the app (web build, update or store build). An app that
  ships first calls functions that do not exist yet ("Verbindung weg" for everyone).
- **Safe changes:** new functions, new *optional* args, new fields in what a function returns.
- **Breaking changes:** removing or renaming a public function, making it internal, a new required arg, an arg's type
  narrowed, an arg removed (Convex rejects fields it doesn't know), a returned field removed or changed in meaning.
- **Instead of breaking:** add the new function or arg next to the old one, move the app to it, and delete the old one
  once no supported build uses it (raise `MIN_API_LEVEL`, §2).

## 2. Minimum version: the update screen

`convex/lib/compat.ts` holds two numbers:

- `API_LEVEL`: the contract this code speaks. Every app build gets it baked in.
- `MIN_API_LEVEL`: the oldest client level the backend still serves.

`compat:check` (`convex/compat.ts`) returns `{ min }`. Its name, args and return shape are frozen: every build ever
shipped calls it. `UpdateGate` (`src/components/update-gate.tsx`, around the whole app in `src/app/_layout.tsx`) shows
"Zeit für ein Update" when `API_LEVEL < min`, and the app otherwise. It never delays startup. A screen that throws while
the answer is still out waits for it, so an old build that breaks on a changed function still gets the update screen.

The button: web reloads (the new bundle); native fetches the newest update and restarts; when there is none for this
binary (the fix needs a new store build) or it is a dev client, it opens the store. The store page is the build's
`EXPO_PUBLIC_*_STORE_URL`; a build made without it falls back to what it always knows (`src/utils/own-store.ts`): Play
by package id, and on iOS Apple's public lookup by bundle id, which finds the page once the app is listed. If no page
opens (an iOS app that is not listed, no network), the screen says "Öffne den App Store, such nach mitda …" and the
button keeps checking: it never does nothing.

**A change that cannot stay compatible:** in the same commit bump `API_LEVEL` and set `MIN_API_LEVEL` to it, then
release the app first (the update must exist before the gate sends people to it), then deploy the backend.

## 3. Updates and store builds, without Expo's services

Nothing here goes through Expo's servers: updates come from our own update server, store builds are made and uploaded by
GitHub Actions, the signing keys are GitHub secrets (docs/LAUNCH.md §2).

**Update server.** `expo-updates` is in the app with `runtimeVersion: { policy: "fingerprint" }`. `app.config.js` points
`updates.url` at `GET <EXPO_PUBLIC_CONVEX_SITE_URL>/updates` (`convex/http.ts`) and sends the build's channel
(`UPDATE_CHANNEL`: `production` or `preview`) in the `expo-channel-name` header. The route speaks the expo-updates
protocol v1 (`convex/lib/updates.ts`): the newest row of `appUpdates` for the build's channel, platform and fingerprint
comes back as a manifest whose files lie in Convex file storage (`appUpdateFiles`, once per content hash), or a 204.

**How it works:** a store build carries its JS bundle and a runtime version, a hash of its native code. Publishing
uploads a new JS bundle for one channel. On launch, a build asks for the newest bundle on its channel with the *same*
runtime version, downloads it in the background and runs it on the next cold start. An update never reaches a build with
other native code: the fingerprint differs, so it keeps its own bundle. The channel and the update URL are part of the
fingerprint: `scripts/publish-update.mjs` sets them as the build did.

**Releasing:**

| Changed | Do |
|---|---|
| Only `convex/` | `npm run deploy:backend` |
| JS/TS in `src/`, assets | `npm run deploy:backend` if `convex/` changed, then the **Update** workflow (Actions → Update: channel, platform, message) |
| Native (a new native module, config plugin, `app.json` native keys, Expo SDK) | `npm run deploy:backend`, then the **Release iOS** and **Release Android** workflows. Not sure? `npx expo-updates fingerprint:generate --platform ios` before and after: a different hash needs a build |

- **Release iOS** (`.github/workflows/release-ios.yml`): prebuild, archive with automatic signing through the App Store
  Connect API key, upload to App Store Connect. Pick the build for TestFlight or the version in App Store Connect.
- **Release Android** (`release-android.yml`): prebuild, an AAB signed with our upload key, sent to Play's internal
  track (promote it in the Play Console); the AAB is also kept as a workflow artifact for 14 days.
- Build numbers are minutes since 2020, so they always grow, on both platforms, with nothing stored.
- The `EXPO_PUBLIC_*` come from the repo Variables; the GitHub environment named like the channel (Settings →
  Environments → `production`, `preview`) overrides them, as EAS environments did.

**Publishing in the workflow, not on a laptop:** the workflow bundles with the same `EXPO_PUBLIC_*` as the builds, and a
Linux checkout gives the fingerprint the builds have (a Windows checkout with CRLF files may not, and the update would
reach no one). The script refuses a bundle whose `EXPO_PUBLIC_CONVEX_URL` is not the backend it publishes to.

**TestFlight builds** are `preview` builds (Release iOS with channel `preview`); update them with the Update workflow on
`preview`. A production update does not reach them.

**Development is unchanged.** `npx expo start`, dev clients and the web never use updates: a dev client loads from
Metro, and the web serves the newest bundle on every load. To try an update before users get it: publish to `preview`,
open a preview build twice.

**Rolling back:** the Update workflow with `rollback` ticked. The update before the bad one goes out again under a new
id (a build only takes an update newer than what it runs); with none before it, builds that downloaded the bad one go
back to the bundle inside them. Rolling back again goes one further, through
the newest 10 updates per channel, platform and native code: older ones are deleted at each publish, and an hour later
the files no kept update names (`updates.cleanupFiles`). A bad update reaches people on their next cold
start, so keep updates small and check them on `preview` first.

**Builds from before 1.69.2** were made by EAS and still ask Expo's server (`u.expo.dev`) and register Expo push tokens.
Until none of them is in use: keep the Expo project and `eas.json`, the backend keeps sending Expo tokens through Expo's
push service, and a JS fix that must reach those builds also needs `eas update` as before. Then delete `eas.json` and
`extra.eas` from `app.json`.

## 4. Version numbers (semver)

One version, `version` in `app.json` and `package.json`, kept equal. Every change to what ships (app code, `convex/`,
assets, native config) bumps it in the same commit; docs, scripts and `graphify-out/` alone do not.

| Bump | When |
|---|---|
| MAJOR | Older builds stop working: `API_LEVEL` bumped and `MIN_API_LEVEL` raised (§2) |
| MINOR | Something new people can see or use: a feature, a screen, a new kind of content |
| PATCH | Fixes, polish, copy, performance, internal changes |

Several changes before a release: bump once per commit anyway; the release carries the highest. A JS-only release
(an update) does not change the version the stores show: that stays the one of the binary. The version and the build
number are not part of the native fingerprint, so a bump never cuts a build off from its updates. Build numbers count
up by themselves (§3).

Android builds exclude `expo-maps` from autolinking (`expo.autolinking` in `package.json`; Android draws its map with MapLibre). The manifest, favicon and notification icons come from `scripts/brand-assets.mjs`; `postinstall` copies `maplibre-gl.css` and the worker into `public/` for the web map.

`npm run deploy:backend` checks it first (`scripts/version-check.mjs`): both files agree, the version is semver, and
nothing that ships changed since the last bump without a new one (a bump not committed yet counts), and the version is in the changelog.

**The changelog** (owner, 2026-12-25): every version has an entry in `src/screens/site/changelog/releases.ts`, which is
the page `/changelog` ([SITE.md](SITE.md#changelog)). Without one the check fails in CI and before a backend deploy, and
the Stop hook in `.claude/settings.json` hands a Claude Code turn back once.

- **What a person notices**, in one or two sentences, German and English. Not what was built, no file, no tool, no names of ours for things.
- **One entry in `changes` is one bullet point** (owner, 2026-12-29): two things that have nothing to do with each other are two entries, never one with "Und …".
- `for`: `guests` or `places` (Places and organizers). `kind`: `new`, `better`, `fixed`.
- `quiet: true`, and nothing more, when nobody notices anything: internal and admin changes, closed security holes (the file and the page are public), and features behind a switch that is off. When the switch goes on, the next version tells it.

## 5. The API check

`npm run api:check` (`scripts/api-check.mjs`, rules in `scripts/api-diff.mjs`, tests in `scripts/api-diff.test.mjs`)
bundles `convex/` locally, lists every public function with its args and compares with `convex/api-baseline.json`, the
API of the last release. Breaking changes fail it (exit 1); new functions and optional args are only listed. When
`MIN_API_LEVEL` was raised above the baseline's, breaking changes are allowed: older builds get the update screen.

- Admin-only modules (`admin`, `adminContent`, `ai`, `inbox`, `adminSearch`, `digest`, `replies`) may break: only admins call them and admins update. The check lists such changes as "(admin only)". A function anyone else can call never goes into one of these files.
- `npm run deploy:backend` runs the check before `npx convex deploy`.
- After each app release (store build or update to production): `npm run api:save` and commit the baseline. Until
  then the baseline is what the oldest supported build may call.
- Not checked yet: return values. Removing a returned field is still on you.
