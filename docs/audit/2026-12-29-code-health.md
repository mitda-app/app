# Code health review, 2026-12-29

Every source file of the app, the site, the backend and the scripts was read for code that is dead, longer than needed, slow, misnamed or wrong. 400 findings: 327 are fixed in 1.137.1 (11 of them named twice), one was not true, two were left on purpose, 70 are open. This file lists 65 of the open ones; five need the owner's word first and are not in the repo. Line numbers are from 1.136.0: look for the name.

**Checked before and after:** 23 pages of the web build at 390 and 1280 px, pixel by pixel: the same (the evening shuffler aside). Not seen: iOS, Android, everything behind a sign-in.

**Rules that came out of it**

- React Compiler skips a component or hook without a word when it finds `finally`, or `? :` inside a `try`. Shared hooks (`use-run.ts`) must compile: a skipped one makes new functions on every render of every caller.
- A label that depends on the time takes the clock as an argument (`busyLabel(item, now)`). `Date.now()` inside is cached by the compiler and freezes.
- A rate-limit window may be longer than a day: `rateLimits.until` says when a row can go.
- `npm run lint` covers `convex/` and `scripts/` too since this review.
- Comparing two web builds: export with `-c` and without a copied `.expo` folder, else the build silently loses its loaders.

## Big functions to split (look at the screen afterwards)

- **G1-8** `src/screens/feed/index.tsx:348` Feed is one 640-line component; the page order is a 100-line memo with two layouts in it. *Fix:* Move `flat` unchanged to a pure feedRows(input) in its own file with the Row type and `fold`, split at the existing early return into quietDay() and fullDay(), and add one test each. Let the three rails go through `shelf` with their own reason/onOpen props.
- **G1-9** `src/screens/plans/index.tsx:127` PlansScreen: 547 lines and 106 branches in one function. *Fix:* Take the "Demnächst" block (354 to 445, 571 to 605) and "Deins" (447 to 477) out as components that take their data; break `ready` over lines, one state per line. Leave the `byState` filters where they are, the comment at 205 says why.
- **G1-10** `src/screens/home/index.tsx:289` WayHome: 81 branches, two state variables for one moment and a seven-way nested ternary. *Fix:* Move `result` into an AnswerRow component with early returns per `a.kind`; fold `moment` and `mode` into one expression.
- **MP-18** `src/screens/manage/content/deal.tsx:206` `DealForm` is one function of 372 lines, 23 states and complexity 110. *Fix:* Two cuts along existing seams, no new abstraction: the tier sheet (lines 448-497) as `TierSheet({ tier, more, alcohol, isNew, set, onRemove, onClose })`, and the seeding of `tiers` (248-254) as one `tiersOf(source, tip, begun)` function that has a test.
- **AD-23** `src/screens/manage/admin/flags/edit.tsx:103` Flag Editor holds four screens in one 254-line function. *Fix:* Move each block to its own component in the file (Review, Plan, PickList, Edit); Editor keeps the draft, step and leave guard.
- **AD-24** `src/screens/manage/admin/inbox/finds.tsx:227` Ask decides five kinds of question by repeated conditions (68 branches). *Fix:* Take the 'new' question (picture, photos, SpotFacts, newCells, site link) into its own component as Duplicate already is; Ask keeps 'change' and 'gone'.
- **BF-25** `convex/finds.ts:994` decide is one 110-line handler for five different questions (complexity 94). *Fix:* One function per question returning the target, a placeOfFact(ctx, source, fact, places) used by both, and the tail in decide.
- **CS-33** `src/components/sheet.tsx:76` Sheet holds two unrelated layouts in one function (53 branches). *Fix:* Split the end into `NativeSheetBody` and `FramedSheet`, each with its own state, both getting `top`/`bottom`.
- **CS-10** `src/components/page-menu.android.tsx:34` The icon-button menu exists twice on Android and twice on the web. *Fix:* Give `ButtonMenu` optional `background`, `color` and (web) `align`, let both page menus render it, and keep `Bell` in one shared file. About 90 lines go.

## Speed, needs a schema field, a backfill, a native build or a measured page

- **BG-3** `convex/feed.ts:71` Every list reads all published events of the last 7 days to keep the few still running. *Fix:* Split the read: events of the running night (from its 06:00) by start, plus the runs of 1 to 7 days through a stored mark. Extending longUntil to runs over a day would need every reader of by_city_status_long checked and a backfill; a mark of its own is safer.
- **BG-14** `convex/crew.ts:273` crew.planned walks people from shared plans one by one. *Fix:* Load the people in batches of PLANNED_MAX with Promise.all and keep a counter; cap the votes read per plan to a lower number here (MAX_VOTERS people is enough, not every option row).
- **BF-8** `convex/admin.ts:55` allPlaces stops at 1000 places of a city without a word, and the finder matches against it. *Fix:* Give the matching callers a read without the silent cap (paginate or a higher take) that throws or warns when full, before the region passes about 800 places.
- **BF-10** `convex/judge.ts:246` judge.run has no guard against running twice, so the same places and pairs are paid for twice. *Fix:* Keep a claim (a row or timestamp of the run in progress) for fitPlaces and the pairs, or debounce the scheduled runs of one tick into one.
- **BF-11** `convex/judge.ts:317` Hourly look for places to sort reads every find of every place source. *Fix:* Return early when no find is newer than `since`, or read by an index on what is undecided once a region has thousands.
- **BP-9** `convex/campaigns.ts:175` The campaign list reads every redemption of every campaign. *Fix:* Keep `given` as a number on the deal, written where roundGiven is already called and where a dispute is opened or answered; read it here, in adminGet, offers, setThere and report.
- **BP-10** `convex/pulse.ts:146` The numbers page is one live query whose caps add up to the transaction limit. *Fix:* Split it: history from the funnel (closed days never change) and the live part (installs, today) as two queries; in history build one Map per step instead of filtering the list 36 times.
- **BP-14** `convex/announcements.ts:65` A venue announcement asks for the membership of every single account. *Fix:* For venues page over memberships (deduplicated by user) instead of users.
- **BP-16** `convex/flags.ts:313` The switch pages keep 5,000 installs under a live query. *Fix:* Ask once per open (a one-time query on the client) or take a `now` argument rounded to the hour; share the install read in one helper.
- **G1-7** `convex/lists.ts:89` `lists.mine` loads up to 6 previews per list and its readers use one. *Fix:* Keep the field, but fill it only until enough upcoming items are found across the lists (or PREVIEW = 2 for the first lists), and correct the comment. Belongs with the backend area.
- **MP-15** `src/screens/manage/redemptions.tsx:46` The 30-second code poll goes on while "Heute" is not on screen. *Fix:* Only set the timer while `useIsFocused()` and refresh the slot on focus. The last answer stays through useKept.
- **CS-5** `src/hooks/use-color-scheme.web.ts:9` Web in dark mode: every component that reads the scheme first renders light, then dark. *Fix:* Keep the fact once per page load: `let hydrated = false;` at module level, `useState(hydrated)`, and set it in the effect. ThemedView needs the hook on Android only.
- **CS-6** `src/app/+html.tsx:24` Every web page preloads a 1.45 MB icon font for 160 icons. *Fix:* Subset both fonts to the code points of `icons` with the fonttools script the repo already uses for DM Sans and the mail fonts (scripts/build-fonts.py, brand-assets.mjs:149) and write the small name-to-code-point table with it. Add a test that every icon name has a glyph.
- **CS-7** `src/widgets/feed.ts:351` iOS fetches everything for the home-screen widgets even when none is placed. *Fix:* Expose WidgetKit's `WidgetCenter.shared.getCurrentConfigurations` from one of our Swift modules (as `HeimwegLive.enabled`) and use it as `placed` in target.ios.ts; it is asynchronous, so `placed` may return a promise and syncWidgets awaits it. Keep syncing when the function is missing (older builds).
- **WS-1** `src/i18n/index.ts:10` Every website visitor downloads all texts of the app, the admin and both languages. *Fix:* Load the manage namespace with the manage area (i18n.store({de:{manage},en:{manage}}) from its layout, i18n-js supports it) and keep what guest code uses (manage.error and the in-app controls) in the base. Second step: on the web only the page language.
- **WS-2** `src/screens/site/motion.tsx:25` Css writes the same stylesheet into the page once per instance. *Fix:* React 19: give Css an href (a short name per sheet) and precedence, so one copy is hoisted and kept. Or move the sheet up one level where that is not wanted: Unfold's into Faq and Changelog, Story's second copy behind a prop.
- **WS-4** `src/screens/site/story/scroll.ts:68` The scroll handler reads and writes layout in turns, several forced style passes per frame. *Fix:* Collect the elements once per follow() (re-query only when a child is gone), read all rects first, then write. Skip writes whose value has not changed.
- **WS-5** `src/screens/site/story/css.ts:17` One 68 KB stylesheet serves nine different pages. *Fix:* Move the /press and /about rules into a sheet beside those pages, the way hub/css.ts already does it.
- **WS-18** `src/screens/site/changelog/frame.web.tsx:32` The changelog measures every version on every scroll event. *Fix:* An IntersectionObserver on the version nodes, or walk from the last known version instead of all. At the least one requestAnimationFrame per frame as in scroll.ts.

## Old code to delete once the live data or the release rule allows it

- **BA-13** `convex/requests.ts:122` Five public functions without a caller: requests.apply, manage.updatePlace, admin.stale, reports.open, bin.of. *Fix:* If no build with them is out yet (the app is not released), remove them with the api baseline as docs/tech/RELEASE.md describes; otherwise note from which version they can go.
- **BA-27** `convex/inbox.ts:47` inbox.list has eight optional switches that its only client always sets the same way. *Fix:* Before the first release, or once the minimum API level allows it: keep `now` only and delete the branches.
- **BF-20** `convex/finds.ts:883` newEvents and the "found event" half of the quick form are left over. *Fix:* Remove newEvents, the event prop with its branches, and the eventId and publish args with the update half of saveEvent.
- **BF-21** `convex/finder.ts:246` sources.notes and sources.skip can no longer hold anything. *Fix:* Confirm on the live data that no source has them, then remove those places and the two schema fields. Keep the notes parameter of readPage: Instagram and reader-check use it.
- **BF-22** `convex/finds.ts:607` Migrations for rows that no longer exist. *Fix:* Delete them with their lines in FINDS.md (95, 171, 192) and DATA_MODEL.md (183). Keep rewebsite, redetail, reread and regate: they are reused after changes to a read.
- **BF-23** `convex/maps.ts:211` planLookups still repairs cards from builds before 1.67.3. *Fix:* Delete lines 211-212.
- **BF-24** `convex/lib/sourceProblem.ts:45` Branch for "gemini 429" rows that are gone. *Fix:* Drop `kind === 'gemini'` in both files, the test line and the notes.
- **BG-18** `convex/transit.ts:184` Public functions no client calls: transit.leg and weather.tonight; feed.places only by the load test. *Fix:* Owner decision before the first release: remove leg and tonight (with skipping the baseline once, docs/tech/RELEASE.md), move the load test and the type to feed.placePage.
- **BG-19** `convex/rounds.ts:1015` Three one-off migrations are still in the code. *Fix:* Check on the live backend that rounds without cityId and long runs without longUntil are gone, then delete all three and their comments.
- **BP-23** `convex/auth.ts:200` Four identical "delete this row if it is still there" functions. *Fix:* One internal mutation with id: v.union of the four table ids, used by all four schedulers. Keep the old names for one deploy: jobs already planned call them.
- **BP-30** `convex/schema.ts:458` Old-row fields and one-off migrations although the data was wiped on 2026-12-25. *Fix:* Look in the database once for rows that still have the three fields; then drop the fields, dealCap/dealAgeMin fallbacks, the trust branch, TARGET_TABLES and both backfills.
- **BP-32** `convex/flags.ts:52` Everything for experiments is built, no experiment exists. *Fix:* Ask the owner: keep it for the first test after launch, or take it out until then. At least drop variantOf.
- **BP-34** `convex/schema.ts:1285` Fields that are written and never read. *Fix:* Drop resolvedBy and reviewedBy, or show them on the card. publishedAt may stay as proof of when a text went online.
- **BP-52** `convex/drop.ts:245` An optional argument that is required. *Fix:* v.string(), by the rules of RELEASE.md (admins only), or work out the slot on the client with lib/drop.ts nextSlot, which is pure, and need no query.

## What it should do is a decision

- **BA-2** `convex/admin.ts:1034` Hiding an event that a source or an admin put in costs the venue a trust level. *Fix:* Let hideItem also return whether the event is the venue's own (source === "organizer") and call demote only then. In reports.resolve skip demote for an event whose source is not "organizer".
- **BA-11** `convex/merge.ts:179` A merge drops fields only the loser had, though the file and FINDS.md promise they are taken over. *Fix:* Extend both gaps() lists. Move an uploaded picture only by unsetting it on the loser (one owner per file), as is done for pageLogoId.
- **MP-8** `src/screens/manage/content/event.tsx:97` Picking "Aus früherem Event" throws away what was typed, without asking. *Fix:* Ask with `confirm` when the form is dirty (pass `dirty` into Templates), or hide Templates once something was typed.
- **AD-41** `src/screens/manage/admin/search/hits.ts:17` "A deal has none" is no longer true: deals have an admin panel. *Fix:* Return `/manage/admin/thing?at=…` for a deal and `/manage/admin/flags?id=…` for a flag, delete the shortcut, update hits.test.ts.
- **G1-31** `src/screens/feed/filters.ts:76` A feed left open in front never moves its clock. *Fix:* Tick it too, for example every 10 minutes while active, keeping the last answer (useKept already does).
- **G2-13** `src/screens/place-link/index.tsx:118` 'followed' also counts people who already followed. *Fix:* Count from the follow itself (the mutation's `true`), e.g. an `onFollowed` prop on `FollowButton`, and drop the `was` ref and effect.
- **WS-23** `src/screens/site/story/lead.tsx:60` An organizer's request is counted as venueJoin. *Fix:* Decide whether organizers and brands get their own funnel step (convex/lib/plan.ts line 19 holds the names).
- **BP-11** `convex/updates.ts:35` Nothing ever deletes old app updates or their bundles. *Fix:* A cleanup after publish: keep the newest 10 rows per channel, platform and runtimeVersion, drop files no kept manifest names.
- **BP-53** `docker-compose.yml:12` The database runs on whatever image is newest. *Fix:* Pin both to the release in use and raise it on purpose. Check first which file production really uses.
- **BP-51** `convex/campaigns.ts:232` A replaced campaign logo stays in storage for ever. *Fix:* Delete old.logoId after the deals are patched, when the id changed.
- **BP-5** `convex/campaigns.ts:20` A campaign with more than 200 venues or a share above 2,000 is counted wrong. *Fix:* Own constant for the deals of a campaign and refuse more venues than it in addPlace; limit perPlace to below SCAN in checkCampaign.
- **CS-25** `src/utils/guest.ts:123` Three copies of a remembered token list, and invitations are kept elsewhere. *Fix:* One `tokenList(key)` returning the three functions; decide whether gatherings belong in IDENTITY (then move the old value) or correct the comment.

## Small, for when somebody is in the file anyway

- **AD-44** `src/screens/manage/admin/flags/index.tsx:76` "from one subscription" is two. *Fix:* Correct the comment, and take the city names from useCities() if it lists every city.
- **BA-38** `convex/manage.ts:767` The forms' args accept internal fields that are then ignored. *Fix:* Add 'binnedAt' (and 'announcedAt' for the series) to the omit lists.
- **BG-33** `convex/visits.ts:1` visits.ts is the one backend file run through a formatter. *Fix:* Bring it to the house style once, in a commit of its own.
- **CS-38** `src/components/poster.tsx:1` Three files are in Prettier style. *Fix:* Bring them back to the house style by hand.
- **CS-40** `src/components/form.tsx:938` useAnimatedKeyboard is deprecated in the installed Reanimated 4.7. *Fix:* Nothing now; note it for the next Reanimated major, and wrap the Android-only lift in one shared hook so a later swap is one file.
- **G1-30** `src/screens/plans/index.tsx:177` Open rounds are kept across a region switch. *Fix:* Pass slug as the key; `ready` needs `open !== undefined`, so accept the short skeleton or read `open` outside ready.
- **MP-38** `src/screens/manage/redemptions.tsx:29` Pieces shared by both dashboards live in admin/. *Fix:* Move useRowAction to src/hooks (it is the toast twin of use-run) and useShown, MoreRow, StaggerRow, SearchField to a file beside page.tsx.
- **WS-21** `src/screens/site/hub/load.ts:27` Counts on hub pages stop at 300 Places. *Fix:* Read rows until the page is complete, or note the limit as a `// shortcut:` with when to act.
- **WS-22** `src/screens/site/hub/core.ts:113` Unsafe cast for `also`, which the type could give. *Fix:* Read `r.also ?? []` once feed.list types it as optional, or narrow without the cast.
- **WS-28** `src/i18n/de.ts:1` One German text, several English ones. *Fix:* Pick one English wording per pair; let report.badEmail and site.venues.start.errors.email read auth.errorEmail. Key sets of both languages match (8718 each).
- **WS-29** `src/i18n/en.ts:1` Straight and curly apostrophes mixed in English. *Fix:* Replace straight apostrophes inside English texts with ’.

## Found while checking

- **X-1** Web: React reports a hydration mismatch (#418) on pages without a server loader (`/hello`, `/about`, `/map`, the feed, ...), also before this review. The server's HTML is then thrown away and drawn again, so the first paint costs twice. `/help`, `/changelog` and `/get` do not have it. *Fix:* find the first differing node with a development build.
