# Code health review, 2026-12-29

Every source file of the app, the site, the backend and the scripts was read for code that is dead, longer than needed, slow, misnamed or wrong. 400 findings; worked in with 1.137.1 (327) and 1.137.2 (the rest). One was not true, two were left on purpose.

**Checked before and after:** 23 pages of the web build and 26 admin and Mein Place screens (made-up data), phone and desk, pixel by pixel. Not seen: iOS, Android, real data behind a sign-in.

**Rules that came out of it**

- React Compiler skips a component or hook without a word when it finds `finally`, or `? :` inside a `try`. Shared hooks (`use-run.ts`) must compile: a skipped one makes new functions on every render of every caller.
- A label that depends on the time takes the clock as an argument (`busyLabel(item, now)`). `Date.now()` inside is cached by the compiler and freezes.
- A rate-limit window may be longer than a day: `rateLimits.until` says when a row can go.
- `npm run lint` covers `convex/` and `scripts/` too since this review.
- Comparing two web builds: export with `-c` and without a copied `.expo` folder, else the build silently loses its loaders.
- A web build ships an asset only when code that runs in the browser really uses it: `require` in `+html.tsx` or in an unused export is dropped, and the page then asks for a file that is not there. No test sees it; look at the built page.
- Markup that differs under Reduce Motion asks `useStill()` (`src/components/motion.tsx`), not `useReducedMotion()`: the server knows no setting, and other elements make React draw the page anew.
- Before a split or a rework, build the web before and after and compare the pictures: the guest and site pages, and `scripts/admin-tour` for the dashboards.

## Still open

- **BP-53** `docker-compose.yml` The database runs on whatever image is newest, on the server too. Pin both images to the release in use; which one that is can only be read on the server.
- **WS-21** `src/screens/site/hub/load.ts` Counts on hub pages stop at 300 Places (`// shortcut:` in the code). Act before a region has that many.
- **CS-7** `modules/heimweg-live/ios/HeimwegLiveModule.swift` `widgetsPlaced` is written but not compiled: look at the next iOS build.
- **Bundle** `__common.js` is about 5 MB (1.5 MB gzipped) on every web page. `"experiments": { "chunking": { "mode": "granular" } }` in `app.json` splits it per route in a test build; not tried running.
- **Two schema fields** `organizers.trusted`, `reports.resolvedBy` have no code any more, but one live row each still holds them: unset them there, then drop the fields. `requests.reviewedBy` goes the same way.
- **Shims for one deploy** `auth.dropNonce`, `auth.dropLink`, `email.dropCode`, `database.expire`, `threads.deliver`: jobs planned before the deploy call them. Delete them with the next one.

## After the deploy of 1.137.2

1. Backend first, then the web at once: an open admin page of the old web build cannot read the inbox in between.
2. Once: `npx convex run feed:backfillRuns` (marks events of several days; until then the lists read as before).
3. Once: `node --env-file=.env.local scripts/legal-propose.mjs` (four sentences on how long we keep things, for the editor under Rechtstexte), then empty the file.
