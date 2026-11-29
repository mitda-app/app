# Error reports (GlitchTip)

Crashes and errors from the app and the website go to our own **GlitchTip**, which speaks the Sentry protocol, so the app uses the Sentry SDK (`@sentry/react-native`, which also covers the web). The setup is in `src/utils/error-reports.ts` and wraps the root layout in `src/app/_layout.tsx`. The root `ErrorBoundary` reports what it catches, because a caught error never reaches the SDK on its own. On the web the SDK loads lazily once the page is idle (`src/utils/error-reports.web.ts`); errors before that wait and are sent then.

**Off without a DSN.** `EXPO_PUBLIC_SENTRY_DSN` unset (local dev, tests) means nothing is sent.

## Setting it up

1. Run GlitchTip on our server (`https://reporting.services.mitda.app`, project 1) (Coolify has a template). Set `GLITCHTIP_MAX_EVENT_LIFE_DAYS=90`: the privacy text (§ 2) promises reports are deleted after 90 days.
2. Create a project with platform **React-Native** (one project for app and web; `environment` tells dev from production).
3. Put its DSN in `EXPO_PUBLIC_SENTRY_DSN` (done for EAS `production` and `preview`, 2026-11-28; the DSN is public, it ships in every bundle): as an EAS environment variable for `production` and `preview` (builds and `eas update --environment production` both read it), and as a Coolify **build variable** for the web, like the other `EXPO_PUBLIC_*` (ARCHITECTURE.md → "Web hosting").
4. Dev app: Debug builds take their JS from Metro, so the DSN is also in `.env.local` (reports say `development`). Release sideload builds (`ios-dev-build.yml`) read the repo variable `EXPO_PUBLIC_SENTRY_DSN` and report as `sideload` (`EXPO_PUBLIC_SENTRY_ENVIRONMENT`). Never put that override in `.env.local`: a locally bundled `eas update` would read it.
5. A store build is needed once: the SDK is a native module, and the fingerprint runtime keeps this JS away from older builds that lack it (RELEASE.md).

## What a report holds, and what never does

`sendDefaultPii: false`: no IP and no user. Share, vote and invite links carry tokens that open a plan, so screen-change and request breadcrumbs are dropped and the page URL keeps only its route (`src/utils/scrub-url.ts`: `/v/<token>` becomes `/v/:id`). Taps, console lines and app state stay as the trail before the error. Never log personal data to the console: it ends up in reports.

## Source maps (open)

Reports work without them, but Hermes and web stack traces stay minified. Bundles already carry debug ids (`getSentryExpoConfig` in `metro.config.js`); the upload is off (`"disableAutoUpload": true` on the plugin in `app.json`) until GlitchTip runs. To switch it on:

- **Store builds:** in `app.json` give the plugin `url` (`https://reporting.services.mitda.app/`), `organization` and `project`, remove `disableAutoUpload`, and add `SENTRY_AUTH_TOKEN` (a GlitchTip API token) as an EAS secret.
- **EAS Update:** after `eas update`, run `npx sentry-expo-upload-sourcemaps dist` with `SENTRY_URL`, `SENTRY_ORG`, `SENTRY_PROJECT` and `SENTRY_AUTH_TOKEN` set.

## Not covered

Convex function errors stay in the backend's logs (`docker compose logs backend`); the self-hosted backend has no log streams to forward them.
