# Releases and older app builds

The backend changes for everyone at once; the app does not. A phone can run a build from weeks ago, so every backend
deploy has to keep working for the builds people still have. Four pieces handle that.

## 1. The rule: compatible backend, deployed first

- **Order:** backend first (`npm run deploy:backend`), then the app (web build, EAS Update or store build). An app that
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

The button: web reloads (the new bundle); native fetches the newest EAS Update and restarts; when there is none for this
binary (the fix needs a new store build) or it is a dev client, it opens the store. The store page is the build's
`EXPO_PUBLIC_*_STORE_URL`; a build made without it falls back to what it always knows (`src/utils/own-store.ts`): Play
by package id, and on iOS Apple's public lookup by bundle id, which finds the page once the app is listed. If no page
opens (an iOS app that is not listed, no network), the screen says "Öffne den App Store, such nach mitda …" and the
button keeps checking: it never does nothing.

**A change that cannot stay compatible:** in the same commit bump `API_LEVEL` and set `MIN_API_LEVEL` to it, then
release the app first (the update must exist before the gate sends people to it), then deploy the backend.

## 3. EAS Update: JS fixes without the store

`expo-updates` is in the app. `app.json` has `updates.url` and `runtimeVersion: { policy: "fingerprint" }`; each
`eas.json` build profile has a channel (`development`, `preview`, `production`).

**How it works:** a store build carries its JS bundle and a runtime version, a hash of its native code. `eas update`
uploads a new JS bundle for one channel. On launch, a build asks the update server for the newest bundle on its channel
with the *same* runtime version, downloads it in the background and runs it on the next cold start. An update never
reaches a build with other native code: the fingerprint differs, so it keeps its own bundle.

**Releasing:**

| Changed | Do |
|---|---|
| Only `convex/` | `npm run deploy:backend` |
| JS/TS in `src/`, assets | `npm run deploy:backend` if `convex/` changed, then `eas update --channel production --environment production --message "…"` |
| Native (a new native module, config plugin, `app.json` native keys, Expo SDK) | `npm run deploy:backend`, then `eas build --profile production` + `eas submit`. Not sure? `eas fingerprint:compare` against the last build: a different fingerprint needs a build |

**TestFlight builds** use the `testflight` profile, which is on the `preview` channel with the `preview` environment.
To update them: `eas update --channel preview --environment preview --platform ios --message "…"`. A production
update does not reach them.

`--environment production` matters: an update is bundled on your machine or EAS with the `EXPO_PUBLIC_*` vars of that
environment (the prod Convex URL), exactly like a build.

**Development is unchanged.** `npx expo start`, dev clients and the web never use EAS Update: a dev client loads from
Metro, and the web serves the newest bundle on every load. Updates only reach `preview` and `production` builds. To
try an update before users get it: `eas update --channel preview`, open a preview build twice.

**Rolling back:** `eas update:rollback`, or publish the previous commit again. A bad update reaches people on their next
cold start, so keep updates small and check them on the preview channel first.

## 4. Version numbers (semver)

One version, `version` in `app.json` and `package.json`, kept equal. Every change to what ships (app code, `convex/`,
assets, native config) bumps it in the same commit; docs, scripts and `graphify-out/` alone do not.

| Bump | When |
|---|---|
| MAJOR | Older builds stop working: `API_LEVEL` bumped and `MIN_API_LEVEL` raised (§2) |
| MINOR | Something new people can see or use: a feature, a screen, a new kind of content |
| PATCH | Fixes, polish, copy, performance, internal changes |

Several changes before a release: bump once per commit anyway; the release carries the highest. A JS-only release
(EAS Update) does not change the version the stores show: that stays the one of the binary. The version is not part of
the native fingerprint, so a bump never cuts a build off from its updates. Build numbers count up by themselves
(`appVersionSource: remote` in `eas.json`).

Android builds exclude `expo-maps` from autolinking (`expo.autolinking` in `package.json`; Android draws its map with MapLibre). The manifest, favicon and notification icons come from `scripts/brand-assets.mjs`; `postinstall` copies `maplibre-gl.css` and the worker into `public/` for the web map.

`npm run deploy:backend` checks it first (`scripts/version-check.mjs`): both files agree, the version is semver, and
nothing that ships changed since the last bump without a new one (a bump not committed yet counts).

## 5. The API check

`npm run api:check` (`scripts/api-check.mjs`, rules in `scripts/api-diff.mjs`, tests in `scripts/api-diff.test.mjs`)
bundles `convex/` locally, lists every public function with its args and compares with `convex/api-baseline.json`, the
API of the last release. Breaking changes fail it (exit 1); new functions and optional args are only listed. When
`MIN_API_LEVEL` was raised above the baseline's, breaking changes are allowed: older builds get the update screen.

- Admin-only modules (`admin`, `adminContent`, `inbox`, `adminSearch`, `digest`, `replies`) may break: only admins call them and admins update. The check lists such changes as "(admin only)". A function anyone else can call never goes into one of these files.
- `npm run deploy:backend` runs the check before `npx convex deploy`.
- After each app release (store build or EAS Update to production): `npm run api:save` and commit the baseline. Until
  then the baseline is what the oldest supported build may call.
- Not checked yet: return values. Removing a returned field is still on you.
