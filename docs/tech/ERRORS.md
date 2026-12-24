# Error reports (GlitchTip)

Crashes and errors from the app and the website go to our own **GlitchTip**, which speaks the Sentry protocol, so the app uses the Sentry SDK (`@sentry/react-native`, which also covers the web). The setup is in `src/utils/error-reports.ts` and wraps the root layout in `src/app/_layout.tsx`. The root `ErrorBoundary` reports what it catches, because a caught error never reaches the SDK on its own. On the web the SDK loads lazily once the page is idle (`src/utils/error-reports.web.ts`); errors before that wait and are sent then.

**Off without a DSN.** `EXPO_PUBLIC_SENTRY_DSN` unset (local dev, tests) means nothing is sent.

## Setting it up

1. Run GlitchTip on our server (`https://reporting.services.mitda.app`, project 1) (Coolify has a template). Set `GLITCHTIP_MAX_EVENT_LIFE_DAYS=90`: the privacy text (§ 2) promises reports are deleted after 90 days.
2. Create a project with platform **React-Native** (one project for app and web; `environment` tells dev from production).
3. Put its DSN in `EXPO_PUBLIC_SENTRY_DSN` (the DSN is public, it ships in every bundle): as the GitHub Variable `EXPO_PUBLIC_SENTRY_DSN` (the release and Update workflows read it and set `EXPO_PUBLIC_SENTRY_ENVIRONMENT` to the channel), and as a Coolify **build variable** for the web, like the other `EXPO_PUBLIC_*` (ARCHITECTURE.md → "Web hosting").
4. Dev app: Debug builds take their JS from Metro, so the DSN is also in `.env.local` (reports say `development`). Release sideload builds (`ios-dev-build.yml`) read the repo variable `EXPO_PUBLIC_SENTRY_DSN` and report as `sideload` (`EXPO_PUBLIC_SENTRY_ENVIRONMENT`). Never put that override in `.env.local`.
5. A store build is needed once: the SDK is a native module, and the fingerprint runtime keeps this JS away from older builds that lack it (RELEASE.md).

## What a report holds, and what never does

`sendDefaultPii: false`: no IP and no user. Share, vote and invite links carry tokens that open a plan, so screen-change and request breadcrumbs are dropped and the page URL keeps only its route (`src/utils/scrub-url.ts`: `/v/<token>` becomes `/v/:id`). Taps, console lines and app state stay as the trail before the error. Never log personal data to the console: it ends up in reports.

## Source maps (open)

Reports work without them, but Hermes and web stack traces stay minified. Bundles already carry debug ids (`getSentryExpoConfig` in `metro.config.js`); the upload is off (`"disableAutoUpload": true` on the plugin in `app.json`) until GlitchTip runs. To switch it on:

- **Store builds:** in `app.json` give the plugin `url` (`https://reporting.services.mitda.app/`), `organization` and `project`, remove `disableAutoUpload`, and pass `SENTRY_AUTH_TOKEN` (a GlitchTip API token) from a GitHub secret to the release workflows' build step.
- **Updates:** after `scripts/publish-update.mjs`, run `npx sentry-expo-upload-sourcemaps <its export folder>` with `SENTRY_URL`, `SENTRY_ORG`, `SENTRY_PROJECT` and `SENTRY_AUTH_TOKEN` set.

## The backend (2026-12-24)

A failed query or mutation cannot report itself: it has no network, and what it wrote is rolled back. So every two minutes `serverErrors.send` (`convex/serverErrors.ts`, pure part `convex/lib/serverErrors.ts`, tested) reads the backend's function log, the one `npx convex logs` shows (`/api/stream_function_logs`), and sends its errors to the same GlitchTip project, tagged `part: backend`, one event per function and message with how often it came.

- **Off** until both are set in the backend's environment (`npx convex env set`): `SENTRY_DSN` (the DSN from above) and `CONVEX_LOG_KEY` (the backend's admin key; the log answers to nothing less, so it lives in the backend's own environment and nowhere else).
- **Not sent:** a `ConvexError` ("rate limited", "bad price"): that is an answer the app words, not a fault.
- **What a report holds:** the first line of the error without quoted text, mail addresses, phone numbers and ids (`errorLine`), and the stack. Never the call's arguments, never who called.
- **GlitchTip down:** the job fails, the cursor (`errorLog`) stays, the next run sends it. The backend keeps its log in memory, so a restart in between loses what was not sent.
- Check after setting it: `npx convex run serverErrors:send`, then the job "Serverfehler melden" under Mehr → Abläufe has no error.

## Jobs (2026-12-24)

Every cron runs through `jobs.run` (`convex/jobs.ts`; `watched` in `convex/crons.ts`), which notes its last success or its error in `jobRuns`. `jobs.check` looks every five minutes and pushes to the admins once when something stands still, and once when it runs again.

- **Stands still** (`isBroken`, `convex/lib/jobs.ts`, tested): overdue by its rhythm plus a grace (10 minutes at least, two hours at most), or a daily one that failed.
- **A new cron** needs its line in `JOBS` (rhythm, German name); `jobs.test.ts` fails when the two lists differ.
- **Mehr → Abläufe** (`/manage/admin/jobs`) lists all of them, what stands still first.
- **`GET /health`** on the backend's HTTP address answers 200 while the watch and all jobs run, else 503. It is what an uptime monitor asks: a backend that is down cannot push. Right after the first deploy it says 503 until the first look (five minutes).
- Limits: a job runs as an action now, so one that the backend's restart cuts off is not retried by itself; it comes with its next turn. Moments set with the scheduler ("Pause bis morgen", "Später veröffentlichen") are not crons and are not watched.
