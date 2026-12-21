# Code audit — 2026-12-21

> **Status (v1.84.1): most High and Medium findings fixed, Low and Nit open.** Still open among the severe ones:
> the rate limits that roll back (`redemptions`, `requests`, `outreach`, `plans.vote`: a returned error would break
> older builds), `adminContent.overview`, `maps.ts:350` `mapsAt`, `pulse.adminStats`, `surprise.build`, `taste.mine`,
> the thread preview reads, `redemptions.anonymize` for deleted 'ever' deals, `app/_layout.tsx` sync components on
> public pages, fonts and `srcset` on the site, `utils/format.ts` `'en'` locale, the refactors of god components.
> Mitigated with caps only: `crew` widget reads, `hype.recompute`, `inbox.list`, the redemption cap scan.
> **After the next backend deploy, run once:** `npx convex run rounds:backfillCity`. Written at v1.83.0. Successor of `2026-11-29-code-audit.md` (v1.7.1); its
> "Deliberately left" items are not repeated.

**How it was made.** Five parallel reviewers read the code: backend a–l, backend m–z plus `convex/lib`, guest screens,
manage/site/routes, shared code (components, hooks, utils, live, widgets, native modules, scripts). Nothing was run on a
device or profiled. About 45 findings were re-read by a second pass (all Highs, some Mediums); the rest rest on one
read. Read-limit findings assume Convex's default transaction limits and estimated row counts, not live data. Regex
timings are node on this machine. Line numbers are from the working tree of this day.

**Tooling on the same tree.** `tsc --noEmit`: clean. `npm test`: 968 pass. `expo lint`: **2 errors, 3 warnings**
(`account/index.tsx:140` and `site/curtain.tsx:58` setState in an effect; unused `web` in `plans/visit-card.tsx:54`,
unused `BrandMark` in `site/shell.tsx:9`, `require()` in `hooks/use-shake.ts:12`). Counts in non-test source: 38
`eslint-disable`, 30 `.collect()`, 11 `v.any()`, 4 `as any`, 9 empty `catch`, 137 `console.*`, 0 TODO/FIXME.

## 0. Start here

The ones that lose data, break silently for everyone, or are open to anyone:

1. **Follow news stops for good** after one failed flush (`convex/follows.ts:258`, `:148`).
2. **Rounds deleted while the event still runs**: `round.startsAt` is a stale copy (`convex/rounds.ts:402,996`).
3. **Morning visit job reads N cities × 10k docs in one transaction** (`convex/visits.ts:694`).
4. **Quadratic regexes on untrusted HTML**: inbound mail and fetched pages can pin an action or mutation for seconds
   (`convex/lib/reply.ts:107`, `lib/extract.ts:92`, `lib/links.ts:44`, `lib/mailHtml.ts:48`).
5. **Rate limits that roll back** because the function throws after `hit()` (`redemptions.ts:253`, `requests.ts:364`,
   `outreach.ts:110`, `plans.ts:473`).
6. **A manager can delete another venue's stored file** via `placePage.save` `logoId` (`convex/placePage.ts:159`).
7. **`seed:clear` wipes 15 live tables** and the docs still recommend it (`convex/seed.ts`).
8. **Admin inbox drops a decision silently** (`manage/admin/actions.tsx:28` with `inbox/cards.tsx:426`).
9. **Admin chat draft lost** when another venue writes (`manage/admin/talk.tsx:227`).
10. **Release gates with holes**: HTTP routes unguarded by `api:check`, flag baseline drifted
    (`scripts/api-check.mjs:63`, `scripts/flags-check.mjs:138`).
11. **React Compiler caches non-reactive reads**: tray kinds, saved name, clock labels
    (`plans/items.tsx:26`, `gather/page.tsx:92`, `phaseLabel`/`hoursLabel` callers).
12. **Public guide pages render nothing on the server** (`site/guides.tsx:152`).

Themes that repeat across the list:

- **Clocks.** `Date.now()` in queries, `now` frozen at mount, or a raw `now` as query arg: about 40 places.
  One shared ticking `queryClock` hook and a `now` arg on the server would close most of them.
- **Counters instead of scans.** Redemption caps, round seats, thread previews, admin counts and hype all re-read
  hundreds to thousands of rows to return one number.
- **"Newest 2000 of the whole table" as a lookup** (`lists`, `plans`): wrong silently once tables pass the cap.
- **Tables with no retention**: `notifications`, `pageHits`, `signScans`, `funnel`, `inboundMail`, `adminClaims`,
  `finds`, `placeVectors`, `invites`, `appUpdates`.
- **Helpers imported between function files** (real cycles) and `convex/lib` files that say "pure" but are not.

---

## 1. Backend, `convex/` a–l

### High

- `follows.ts:258` — `flush` calls `followedIds` (≤200 rows) per follower in sequence, on top of 2000 `follows` and 2000
  `users`. ~1000 followers pass the read limit; the `followNews` delete at `:233` rolls back, and `queue` (`:148-153`)
  only appends to the row with its past `at` and never schedules again. Fix: one `by_user` point lookup per follower in
  `Promise.all`; reschedule in `queue` when `row.at` is past.
- `crew.ts:665-686`, `:689-707` — `widgetStates` runs `othersOut` → `crewOf` for 50 users in one query, `widgetTargets`
  for up to 500. One `crewOf` reads ~650 docs; a few dozen people out pass the limit, `pushWidget` swallows it (`:720`)
  and every Crew widget goes stale. Fix: a crew membership table, or `CHUNK` ≈ 5 and paged targets.

### Medium

- `crew.ts:400` — `out` computes `crewOf(me)` three times and reads each `crewOut` row twice.
- `crew.ts:80,127,204,208,398,410` — `Date.now()` in queries again (partial B9 regression); nothing through `crewOf` caches.
- `crew.ts:421-446` — `setOut` has no rate limit and schedules `pushWidget` even when nothing changed.
- `crew.ts:95-110` — ids collected plans first, links last, cut at `CREW_MAX * 2`: QR-added people drop out first.
- `admin.ts:409-416` — `approveRequest` reads up to 4000 events and filters by place; `events.by_place_start` exists
  (`schema.ts:315`), the shortcut comment is stale.
- `admin.ts:679-686` — `organizers` reads 5000 `memberships` (no index) and 5000 places to count for 200 venues.
- `adminContent.ts:150-216` — `overview` reads ~10k docs; the caps are checked one by one, not their sum, and any write
  to five tables re-runs it. Fix: counts from the daily `pulse.snapshot`.
- `adminContent.ts:679-682` — `venue` reads `by_organizer_start` ascending with `take(1000)`: the newest events drop out.
- `changes.ts:52` — `audience` takes the newest 2000 `lists`; past that early users miss cancel/move notices.
- `cinema.ts:150-183` — `store` does one `.unique()` per film and showing in sequence and patches unchanged rows
  (~760 serial reads/writes hourly, each re-running open programme queries).
- `hype.ts:166` — `opens` read ascending with `take(CAP * 4)`; every other signal is newest first.
- `hype.ts:57-199` — summed caps of `recompute` exceed one transaction before any single cap; all labels freeze.
- `inbox.ts:141-148` — `list` loads up to 50 whole messages (20k chars each) per unread thread for a 140-char preview.
- `card.tsx:42-45` — `toPng` never frees the `Resvg` instance or image; `doorSign.tsx:104-109` does and says why.
- `gatherings.ts:197` — `mine` sorts ascending then cuts to 20: upcoming ones lost.
- `gatherings.ts:335-343` — `kick` records only the guest token, not `userId`; a kicked guest re-enters signed in.
- `inbound.ts:83-93` — if `inbound.file` throws the row stays `new` forever; the mail is lost silently.
- `learn.ts:18-23` — anonymous callers can post ~7200 outcome rows/hour per IP; the daily fit reads the newest 8000.
- `live.ts:72-81` — `deals` reads up to 500 redemptions per limited deal per view; past 500 "Fast weg" never shows.
- `live.ts:30-45` — `rounds` reads every round of 8 days in all cities plus host and members; any join re-runs it.
- `finds.ts:263-268` — `markGone` reads the first 2000 finds of a source each read; finds are never deleted.
- `finder.ts:457` — a read whose events all lie beyond 42 days is recorded as failure `'no events'` (hourly admin push).
- `finder.ts:221` + `finds.ts:270-275` — an event moved beyond 42 days becomes a "Verschwunden" question; a yes cancels it.
- `embed.ts:21` — `todo` reads 2000 places and 2000 `placeVectors` with vectors to compare hashes.
- `embed.ts:31-46` — `placeVectors` rows are never deleted; hidden places fill the 1000-row cap.
- `finds.ts:980` — `decide` matches the venue name over all places; `takeFact` (`:219`) only published ones.
- `finds.ts:157-160` — every new event schedules four jobs; 200 events schedule ~800 functions in one mutation.

### Low

- `crons.ts` — no retention for `notifications`, `pageHits`, `signScans`, `funnel`, `inboundMail`, `adminClaims`
  (`inbox.ts:76` reads the first 500 unindexed, so stale rows hide live claims), `finds`, `placeVectors`.
- `cinema.ts:197-219` — `cleanup` leaves the `showing` event of a deleted showing; no reschedule at 1000 rows.
- `cinema.ts:184-188` — a short feed read deletes showings; the re-insert has no `eventId` → a second event per showing.
- `cinema.ts:252-255,404` — films and places fetched one at a time.
- `admin.ts:103-107`, `adminContent.ts:581` — pending series found by scanning 500 active series; add `by_review`.
- `admin.ts:1027-1034` — `auditLog` by actor scans the newest 1000 rows; add `by_actor`.
- `admin.ts:662-664` — `approveAllFrom` decides up to 1000 events in one transaction.
- `adminContent.ts:623-657` — ~5 queries per venue for up to 1000 venues; places read twice.
- `adminContent.ts:758-767,845-866` — one component query per member/user for the email.
- `adminSearch.ts:27-41` — each search text reads ~5000 docs as its own subscription.
- `alerts.ts:30` — caps sum to 40k rows; under pressure the job throws.
- `announcements.ts:99-100` — `reach` runs a membership query per account (1000).
- `digest.ts:86-90` — venues awaited one at a time; city fetched per venue.
- `digest.ts:20`, `adminContent.ts:157,580`, `inbox.ts:34` — "what waits" computed four times with different caps.
- `drop.ts:190-194` — the picker reads the first 200 published places only.
- `descriptions.ts:57-64` — a failed translation is only logged, never retried.
- `descriptions.ts:87-105` — `draft` takes unbounded strings and arrays.
- `crew.ts:608-621` — `old.length >= 250` tests the sum of two 250-row reads.
- `follows.ts:84-90` — `crew` reads up to 4000 followers to intersect with 50.
- `finds.ts:426-430` — "newest first" orders by the OSM key string.
- `finds.ts:510-524` — `sweep` re-reads the city per place (N²).
- `finder.ts:488-496` — `ingestSpots` fuzzy-matches every find against every place daily.
- `finder.ts:493` — the new place is fetched as "the newest row of `places`".
- `finder.ts:68` — a source that keeps failing is still read hourly.
- `finds.ts:757,786`, `gatherings.ts:83`, `live.ts:27` — `Date.now()` in a query.
- `flags.ts:300-322` — `reach`/`audienceOptions` read 5000 `installs` reactively; every app start patches one.
- `flags.ts:344-352` — 180 index ranges in sequence.
- `finds.ts:819-825` — 100 waiting venue events hide every found one.
- `finds.ts:641-663` — `decideDates` does not dedupe ids.
- `finds.ts:1140-1167` — `saveSource` validates against arg `kind`/`cityId`, ignoring the stored ones on edit.
- `evenings.ts:101` — `get` requires `now` and ignores it: a distinct cache key per viewer.
- `email.ts:54-63` — the mail provider key travels as an argument of every scheduled `deliver` (stored in the jobs table).
- `email.ts:136-148` — a retry has no idempotency key (two sign-in mails).
- `email.ts:121` — `redeemCode` answers `expired` vs `wrong` depending on whether a code is pending.
- `feedback.ts:36-39` — limit keyed on a self-chosen guest token, global cap 20/day: one script closes feedback.
- `funnel.ts:38-42` — unbounded `.collect()` over 30 days.
- `gatherings.ts:443-449` — address cleanup takes 200 with no continuation.
- `gatherings.ts:350-362` — `open` takes 60 across all cities, then filters by city.
- `gatherings.ts:279` — moving the start without the end drops the stored end.
- `gatherings.ts:96-98,220` — `publishRequest` still applies after a decline.
- `hype.ts:217,123` — `homeReminders` and `lists` scanned without range, missing from the `capped` check.
- `inbox.ts:301` — lane counts stop at 100 with no "more" flag.
- `inbound.ts:98-109,155` — up to 200 component queries per mail though `signIns.by_email` exists.
- `inbound.ts:163,184` — a thread per forged sender with no global cap; only `dmarc === 'fail'` refused.
- `inbound.ts:254-264`, `card.tsx:248` — size limits checked after download; stored files orphaned on a later throw.
- `inbound.ts:202-213` — a mail whose body fetch failed can only be dismissed.
- `http.ts:32-41` — two IP derivations feed rate limits (rightmost hop here, first hop in `lib/rateLimit.ts`).
- `http.ts:41,46-48` — bodies of any size parsed; non-`ConvexError`s swallowed unlogged.
- `http.ts:68,129` — `viewerOf` unguarded on `/vote` and `/report`, unlike `/pulse:108` (throw not confirmed).
- `http.ts:254` — `/updates` serves any channel named in the header, preview included.
- `attestNode.ts:57`, `auth.ts:134` — user id taken without the ban check (B14 pattern).
- `auth.ts:287-300,150-226` — key refreshers are public with a read-then-write throttle; token verification unlimited.
- `homeReminders.ts:177-186` — `saved` can write a stale answer after `follow` reset the reminder (double push).
- `hours.ts:30-60` — Overpass batches serial in one action.
- `links.ts:150` — `adminList` says newest first but sorts by `inFeed`.
- `links.ts:244` — `savePreview` can create a duplicate URL.
- `learn.ts:42` — places read with no index.
- `less.ts:59` — the undo throws at 40 interests.

### Nit

- Cycles between function files: `admin` ↔ `manage`, `crew` ↔ `rounds`, `finder` ↔ `cinema`; one-way: `adminContent` →
  `admin`/`finds`/`users`, `facts` → seven modules, `feed.ts` helpers used by 11 modules, `inbox`, `changes`.
- God files/functions: `finds.ts` (1216 lines, six one-off migrations), `admin.ts:305-461` `approveRequest`,
  `admin.ts:782-876` `patchPlace`, `inbox.ts:34-308` one handler, `hype.ts:57-199`, `crew.ts`, `card.tsx`.
- `adminContent.ts:66` local `matches` beside `matchesAll`; `cities.ts:57-68` a `WeakMap` duplicating `lib/cache.ts`.
- `cinema.ts:266-275,406-411` "cinemas with discountDay" twice; `AFTER` (`:366`) a magic list in a handler.
- Literal `'Europe/Berlin'` in `adminSearch.ts:68`; `CITY_TZ` hard-wired at `finder.ts:66,194,214,245`,
  `finds.ts:231,492`, `home.ts:20`.
- Non-null `!`: `admin.ts:265`, `adminContent.ts:516`, `alerts.ts:38`, `cities.ts:67,100`, `digest.ts:59`,
  `crew.ts:519`, `follows.ts:31,100,174-186,249`, `finds.ts:238,433,437,783,976,1078`, `evenings.ts:74,157`,
  `feed.ts:311,382`.
- Casts: `adminContent.ts:493,603,793`, `inbox.ts:360,368,384`, `auth.ts:35,73,133`.
- `v.any()`: `announcements.ts:171`, `apns.ts:80`, `homeReminders.ts:134,179,283`, `auth.ts:314`; `finder.ts:303`
  `v.record` for four known keys.
- Sequential awaits: `crew.ts:82-92,575-598`, `drop.ts:114`, `guides.ts:50,97,127,215`, `lists.ts:165`,
  `events.ts:65-70`, `follows.ts:242`, `adminContent.ts:604`.
- Unused exports: `flags.ts:52` `variantOf`, `finds.ts:290-291`, `card.tsx:52,217,459,462`, `doorSign.tsx:39,51`.
- Stale comments: `embed.ts:15`, `flags.ts:235`, `lib/span.ts:11` (`LAST_DAYS` holds ms).
- `flags.ts:149,196` — `set` deletes only the first 50 schedules; no cap per flag.
- `guides.ts:147-162` — `freeSlug` loops unbounded; `houseAuthor` reads 240 authors to find one.
- `gatherings.ts:298` push uses the raw title; `:107` a 300-char nested ternary; `:210` needs decoding.
- `inbound.ts:54` an action named `fetch`; `:168` overwrites `adminUnread` with a stale value.
- `home.ts:53` `homeRow` read twice.
- `auth.ts:56,179,236,308` hard-coded bundle id, `10 * 60_000` twice, Apple-named helpers serving Google.
- `attestNode.ts:15-22,54` token cache keyed by scope only; `nonce`/`keyId` unbounded.
- `learn.ts:53,77` same delete loop twice.
- `hours.ts:9`, `card.tsx:19` backend imports from `../src/utils`.
- `events.ts:33-34` magic `30 * DAY`, `40`; `evenings.ts:143` array cut to 20 only after arrival.
- Long one-liners: `adminContent.ts:335`, `announcements.ts:49`, `cinema.ts:155`.

---

## 2. Backend, `convex/` m–z and `convex/lib`

### High

- `lib/reply.ts:107-118` (via `inbound.ts:88` on uncapped `mail.html`) — four quadratic regexes in `textOf`; 100k spaces
  took 9.2 s. Fix: slice the input and make the steps linear.
- `lib/extract.ts:92-94,124-128,175,238`, `lib/links.ts:44,89` — tag-stripping regexes quadratic on unclosed openers, on
  HTML up to 2 MB; `'<a style '.repeat(40000)` took 14.8 s. Fix: `indexOf` scanning or bounded classes.
- `visits.ts:694-705` + `:532-656` — `morning` runs `collect` for every due city in one mutation, each re-reading the
  same global sources (N × 10k docs). Fix: one scheduled mutation per city.
- `visits.ts:572,578,649-655` — plans and lists found as "newest 2000 in the table"; older saves stop producing
  "Wie war's?" cards.
- `recap.ts:63-69` — `forOrganizer` reads up to 5000 plans and 20,000 votes of all cities and filters in memory; re-runs
  on any vote anywhere, and `take` keeps the oldest.
- `rounds.ts:402,996` (also `:341,844,915`) — `round.startsAt` is a copy only `merge.ts:86` updates; `cleanup` deletes
  by it. Day 2 of a festival, or a postponed event, loses its rounds.

### Medium

Rate limits and auth

- `redemptions.ts:253,260` — `hit('activate:…')`, then `'too far'` throws and rolls the counter back.
- Same at `requests.ts:364-374,392-395`, `outreach.ts:110-112`, `plans.ts:473-480`. Fix: return an error value.
- `placePage.ts:159,174,192` — `save` accepts any `_storage` id as `logoId`, then deletes the old one.
- `lib/send.ts:79-80` — `mailTo` passes the provider key as an argument to a scheduled function.
- `lib/socials.ts:29` — `hostOf` stops at `:`; `https://instagram.com:x@evil.example` is labelled Instagram.
- `threads.ts:65-79,87-91` — `aboutCard` reads any event/place by id without status or owner check.
- `users.ts:288-325` — deletion misses `invites`, `securityEvents.userId`, `reports.aboutId`, `crewOut.joined`,
  others' `crewSeen`.
- `visits.ts:710-716` — `removeUserVisits` is an uncapped `.collect()` inside the deletion transaction.
- `redemptions.ts:410-427` — `anonymize` skips `'ever'` deals; rows keep `userId`/`deviceKey` for 3 years.
- `seed.ts:7-19` — `seed:clear` deletes all rows of 15 live tables; `docs/tech/ARCHITECTURE.md:49` recommends it.

Correctness

- `lib/links.ts:59,77` — unguarded `new URL()` on `og:url`; a relative one fails the whole source read every run.
- `lib/extract.ts:203,258,292,495` — JSON-LD/iCal facts keyed by `url`/`UID`: three dates ingested once.
- `lib/extract.ts:50-53,189` — `cents('')` is 0: an empty price reads "kostenlos".
- `lib/hours.ts:59-63` — `unconfirmed` picks yesterday for merged spans (24 h place on a holiday says "Offen").
- `lib/reply.ts:80-83` — a line starting "Am"/"On" is taken as an attribution and cuts the real answer.
- `lib/mailHtml.ts:26,30-35` — `\bclass\s*=` matches inside attribute values.
- `mirror.ts:87,95-101` — one storage id shared by every entry with the same link; deleters assume sole ownership.
- `merge.ts:38-58,108-149` — a merge leaves plan stops, evenings, gatherings, the outreach row, handle and page fields
  on the hidden loser.
- `maps.ts:104-108` — one failed search of 17 ends the day's chain.
- `rounds.ts:46,99-103,497,555` — pending members read 50 at a time with no cap (rest of B11).
- `reports.ts:199` — an upheld report ignores stored `report.organizerId` once the item is gone.
- `requests.ts:198` vs `:361` — `start` accepts 2 chars for `where`, `update` requires 5.
- `series.ts:88-93,242` — `get` uses `Date.now()` via `clock()`.
- `series.ts:301-304` — `materializeAll` takes the first 500 active series; later ones stop getting dates.
- `threads.ts:398` — `adminList` takes the 200 newest-created, then sorts by `lastAt`.

Performance

- `maps.ts:350` — every panel read patches `mapsAt` on the place (250/day), re-running `map.places` for all.
- `pulse.ts:146-163` — `adminStats` reads 5000 installs, 8 weeks of `funnel` and 10 tables reactively.
- `redemptions.ts:131-137,288` — `capRows` reads up to 2000 redemptions per deal box; past that it oversells.
- `series.ts:180-185` — `retire` still reads the newest 1000 plans and lists (open since the last audit).
- `seo.ts:20-41` — caps per city, one global slice; sequential reads.
- `search.ts:55-60,91-108` — `find` loads ~5000 docs per query and rebuilds fields in the typo pass.
- `search.ts:46-47,75` — `labelHits`/`labelTypos` have no length cap.
- `rounds.ts:882-885` — `around` takes the next 100 rounds of all cities, then filters.
- `rounds.ts:224-243` — `forEvent` runs `membersOf` for 50 rounds, also for guests.
- `rounds.ts:473-476` — `meetPlaces` takes the first 500 places by creation.
- `recap.ts:23-27,30-36` — 1000 organizers and 5000 follows per dashboard for two numbers.
- `threads.ts:402-424` — five reads per thread for 200 threads, reactive.
- `surprise.ts:72-79` — each `build` reads 1000 places, all deals of all cities, the whole walk matrix.
- `lib/surprise.ts:219-224,293,308` — the `values` WeakMap misses (fresh wrapper per candidate), `deal()` re-runs.
- `taste.ts:29-107` — `taste.mine` subscribes widely; an hourly hype patch re-runs it for every follower.
- `visits.ts:665-675` — `ask` reads every city's visits of the day and runs `about` row by row.
- `lib/mailHtml.ts:48-49` — lazy patterns inside the `inbound.file` mutation (5.1 s on a crafted input).
- `lib/reply.ts:72` — a quadratic per-line pattern in the same mutation.
- `lib/extract.ts:359,369,426`, `lib/description.ts:35-39`, `lib/reader.ts:161` — the page re-folded per event.
- `lib/feed.ts:25-31`, `lib/deals.ts:79-100,114-120` — `formatToParts` up to 48 times per deal.
- `lib/search.ts:43,70-73,88-106` — the query re-folded and haystacks rebuilt per item.
- `lib/instagram.ts:52-53,60-61` — body buffered before the size check; ~120 pictures in memory in parallel.

### Low

Auth, privacy, security

- `outreach.ts:145`, `lib/outreach.ts:61` — the claim code uses `Math.random` though it must not be guessable.
- `maps.ts:471,411` — host test matches `google.evil.com`; plain `fetch` with redirects (admin only).
- `users.ts:143,220` — `getAuthUserId` directly (B14 pattern).
- `users.ts:98` — provider name stored with `slice(0,30)` only, skipping `checkPersonName`.
- `rounds.ts:687-700` — `report` needs no membership; the error leaks whether a user is in the round.
- `lib/env.ts:10`, `lib/rateLimit.ts:59` — `IP_HASH_SALT` defaults to `''` silently.
- `lib/appleToken.ts:17-38` — Apple tokens checked without nonce or `iat` age.
- `manage.ts:142-150,176` — upload ownership is freshness only; unsaved uploads never cleaned (known shortcut).
- `myData.ts:81` — says home location is device-only; `homeReminders` stores it rounded.
- `lib/mailHtml.ts:22`, `lib/reply.ts:114`, `lib/stock.ts:28` — object lookups hit prototype keys.
- `lib/instagram.ts:56,67` — MIME type unchecked; `esc` misses `"` in `href`.
- `lib/images.ts:42-46` — the DNS-rebinding shortcut said "revisit once self-hosted"; it now is.
- `pushNative.ts:61,63-66` — no fetch timeout; every FCM request at once.
- `lib/fetchChecked.ts:13-15` — a redirect's body is never cancelled.

Correctness

- `manage.ts:634` — every non-draft deal goes to review; a paused deal edited for a typo loses its pause.
- `manage.ts:277-280` — `checklist.hasUpcoming` counts cancelled and draft events.
- `merge.ts:100` — merging into a cancelled winner hides both.
- `merge.ts:27,39,116` — newest 2000 lists / 1000 plans scanned; the "still resolves" comment is false for plans.
- `maps.ts:451` — an address with no digits passes whenever the page contains "x".
- `maps.ts:101-103` — `count` double-counts a bar found under two searches.
- `maps.ts:171`, `lib/story.ts:23` — `CITY_TZ` instead of the city's timezone.
- `myData.ts:54,58-60,63` — five reads lack `.order('desc')`: the export holds the oldest rows.
- `placePage.ts:224-239` — `take` never checks the item exists but messages and audits.
- `plans.ts:266` vs `map.ts:41` — unknown hours "closed" on a plan option, "not closed" on the pin.
- `requests.ts:373-377` — `start` lacks the `'already requested'` check.
- `recap.ts:21` — `Number(env.FEES_ANNOUNCED_AT)` unchecked.
- `recap.ts:56-59,78` — 500 events of any status, then filtered to published.
- `recap.ts:93` — `months` cuts at 5000 with no `truncated` flag.
- `redemptions.ts:394-398,414-417` — cleanup batches with no continuation.
- `redemptions.ts:435-442` — `mine` takes 20, then drops run-out claims.
- `rounds.ts:390-394` — the one-round-per-event check reads 50 `by_host` rows.
- `rounds.ts:243` — `hasRounds` counts the other age pool.
- `rounds.ts:728` vs `:551` — `adminClose` pushes to pending requesters, `leave` does not.
- `series.ts:263-267` — the 20-series cap counted in the oldest 200 rows; ended series never deleted.
- `series.ts:352-355` — `skipDates` grows unbounded.
- `series.ts:148,22` — `have` built from 200 future rows; a date can be created twice.
- `series.ts:214` — `syncEvents` writes `verifiedAt` on unchanged dates.
- `reports.ts:100` — dedupe sees the newest 200 and runs before the rate limit.
- `reports.ts:160`, `visits.ts:339-347`, `threads.ts:290` — `.catch(() => null)` hides every error.
- `replies.ts:16-18,45-46` — unindexed `take(500)`, no save cap; `remove` audits a no-op.
- `visits.ts:168-175` — `pending` takes the first 200 ascending, losing the newest nights.
- `visits.ts:120-126` — `rowOf` reads 50 rows of a night; past that duplicates.
- `visits.ts:370` — `tryHit` spent before the `open` check.
- `threads.ts:352` — sender check is a substring test.
- `threads.ts:431-440` — `deliver` only calls `fanOut`; a failed fan-out shows as success.
- `stock.ts:62-68,110` — backfill has no cursor; 200 unfillable entries block the rest.
- `updates.ts:35-65` — nothing deletes `appUpdates`, `appUpdateFiles` or their bundles.
- `transit.ts:202-219` — one hit for three route plans.
- `team.ts:129-132` — an owner opening their own invite burns it.
- `mirror.ts:95-99,136` — a failed copy is never retried; `backfill` skips `links`.
- `lib/card.ts:23` — `cardDay` uses `ms − 6 h`, wrong on DST nights (D6 regression).
- `lib/time.ts:127` — Monday before 06:00 `weekend` jumps to next Friday.
- `lib/extract.ts:417` — `end += DAY` an hour off on DST nights.
- `lib/extract.ts:365` — code-point index passed to a UTF-16 `cut`.
- `lib/extract.ts:374,394,442,444` — `\bmar`, `free\b`, `hof\b`, `garten`, `cancel` match Markt, gluten-free, Bahnhof…
- `lib/extract.ts:99` — `attr` matches inside quoted values.
- `lib/extract.ts:62,304` — `+01` offset rejected; iCal `TZID` ignored.
- `lib/extract.ts:252-253` — relative `url` never resolved.
- `lib/announce.ts:53,86-91` — `decodeURIComponent` can throw; `countdown.to` unchecked.
- `lib/flags.ts:197-204` — `compare` returns `z: NaN`.
- `lib/learn.ts:86` — no `Number.isFinite` check on weights.
- `lib/cinema.ts:77-103` — a wrong-typed feed field throws a TypeError, not "cinema feed changed".
- `lib/links.ts:45` — matches `data-name`.
- `lib/mail.ts:61` — `linkify` on escaped text puts `&quot` in hrefs.
- `lib/names.ts:32-36,87-88` — `nameProblem('Hotel****')` returns `rude`.
- `lib/reader.ts:125,158-159` — unguarded `JSON.parse` of the model answer.
- `lib/thread.ts:63-72` — `moveTo` moves 500 messages then deletes the source thread.
- `lib/placePage.ts:108-109` — `suggestHandle('Crêperie')` gives `cre-perie`.
- `lib/maps.ts:12-17` — "Golfclub" → `club`, "Snackbar" → `bar`.
- `lib/scans.ts:28` — `/bot/i` matches "CUBOT" phones.
- `lib/rank.ts:247-253,264-265` — `fits` counts the pick the explore card replaced.
- `lib/manage.ts:142-143` — event start/end unbounded integers.
- `lib/notify.ts:226,347` — a missing arg gives ". Nur für die Crew.".

Performance

- `map.ts:32-44`, `places.ts:84-88` — full place docs for pins or one number.
- `maps.ts:151-154,161` — `planLookups` reads 5000 finds + 1000 places; `:161` a pre-1.67.3 migration still daily.
- `maps.ts:341-343` — each panel loads all city places + 2000 finds, 250×/day.
- `maps.ts:371-389` — `reread` reads 10,000 finds in one transaction (a shipped one-off).
- `myData.ts:49-75` — ~14,000 rows in one mutation.
- `outreach.ts:164-190` — three reads per place for 1000 places.
- Sequential independent reads: `places.ts:32-63`, `recap.ts:47-59,76-77`, `redemptions.ts:107-127`,
  `updates.ts:56-61`, `lib/access.ts:102-104`, `lib/bans.ts:59-62`, `lib/findStats.ts:73`.
- `program.ts:14,37` — 500 events per status per week, cut silently.
- `pulse.ts:126-135` — `snapshot` recomputes both days on every reschedule.
- `recap.ts:147-153` — organizers walked one at a time; `take(5).find(published)` misses some venues.
- `redemptions.ts:452-456` + `recap.ts:49-53` — two subscriptions over the same range.
- `redemptions.ts:360-372` — `staffLive` recomputes the sign for 50 places every 30 s.
- `requests.ts:322-329` — public `lookup` scans 1000 places per keystroke.
- `rounds.ts:91,643,675` — one say found by reading 50 rows.
- `rounds.ts:628-649` — `say` reads members three times.
- `rounds.ts:789-791` — one node action per iOS device per state change.
- `reports.ts:166,193,199` — `targetOf` per row for 200 rows.
- `search.ts:87,115,117` — deals re-queried for 60 results.
- `visits.ts:156-183` — up to 250 votes for each of 20 plans.
- `visits.ts:469-488,497-523,624-639,646-647` — sequential gets.
- `threads.ts:104-108,483` — author names one at a time.
- `walks.ts:16-28` — 100 cities × 2000 full place docs for three fields.
- `lib/learn.ts:136-152` — `nearest` is O(n² × vector length).
- `lib/hours.ts:108-115` — `spans` twice per place per feed read.
- `lib/match.ts:69-75`, `lib/pulse.ts:163-167`, `lib/flags.ts:213-216` — per-row re-folding.
- `lib/deals.ts:52`, `lib/hype.ts:74,112`, `lib/dates.ts:60`, `search.ts:66` — `[...(map.get(k) ?? []), x]` quadratic.
- `lib/send.ts:21-26` — native pushes in one unchunked `runAction`.

Duplication that came back (last audit §5)

- `newToken` third copy (`lib/thread.ts:16-19`).
- Time constants spelled out: `lib/holidays.ts:34`, `lib/facts.ts:300`, `lib/gathering.ts:108`, `lib/loginCode.ts:2`,
  `lib/outreach.ts:31`, `lib/requests.ts:16`, `lib/time.ts:65`.
- Trim-and-collapse by hand: `lib/drop.ts:23,66`, `lib/guides.ts:12-18`, `lib/announce.ts:58`, `lib/findStats.ts:25`,
  `lib/dates.ts:9`, `lib/social.ts:125-126`, `lib/placePage.ts:42,50`.
- Zero-padding: `lib/maps.ts:86`, `lib/recapCsv.ts:42`, `lib/recap.ts:15`.
- Night cut: `lib/again.ts:34-38`, `lib/evening.ts:52-56`, `lib/deals.ts:89`; literal `6`/`17` at
  `lib/time.ts:122-136`, `lib/visits.ts:53`.
- Own email shape `lib/signIns.ts:18`; `fold(x).replace(...)` at `lib/osmHours.ts:58`, `lib/requests.ts:6`,
  `lib/match.ts:57,70`.
- Five HTML entity tables (`lib/extract.ts:74-86`, `lib/links.ts:32-39`, `lib/mailHtml.ts:14-24`,
  `lib/reply.ts:113-117`, `lib/stock.ts:62-71`); cinema `aboutOf` has none, so teasers show `&amp;`.
- `requests.ts:348-382` copies `apply` (`:92-133`), which has no caller in `src/`.

### Nit

- God files: `rounds.ts` (1001), `manage.ts` (726), `threads.ts` (488); `lib/surprise.ts:188-366` `build`;
  `plans.ts:233-334` `view`.
- Layering: `maps.ts:15`, `outreach.ts:8`, `program.ts:5`, `series.ts:7,15-19` import from function files;
  `lib/bans.ts:6` imports `../rounds`; eight lib files import `../../src/utils/near.ts` while headed "Pure";
  `lib/facts.ts:2,174-180` patches via `ctx`; `lib/access.ts:150-175` posts notices; `lib/send.ts:2` imports
  `internal`; `weather.ts:12` holds the feed validator.
- `v.any()`: `maps.ts:286`, `users.ts:27`, `updates.ts:52`. `as any`: `myData.ts:46`, `users.ts:335,338`.
- Other casts: `placePage.ts:52,173,178,236`, `rounds.ts:123,790`, `seo.ts:40`, `lib/facts.ts:175`, `lib/send.ts:21`.
- Non-null `!`: `manage.ts:72`, `maps.ts:164-165,330-361`, `pushNative.ts:45`, `redemptions.ts:141,247,312,319,442`,
  `requests.ts:30,375`, `reports.ts:170`, `series.ts:68,212,214,248`, `rounds.ts:132,209,790`,
  `visits.ts:76,289,596,605`, `surprise.ts:183,186`, `threads.ts:235`, `lib/extract.ts:399`, `lib/flags.ts:171-174`,
  `lib/thread.ts:31`, `lib/surprise.ts` (`c.start!` ×4).
- One-off migrations still exported: `reports.ts:227`, `rounds.ts:970`, `users.ts:447-467`, `maps.ts:371`.
- Dead exports: `lib/gathering.ts` `isAnswer`, `lib/plan.ts:30` `optionIds`, `lib/scans.ts:5` `SIGN_SOURCES`,
  `lib/social.ts:76` `MeetSpot`, `lib/pulse.ts:41` `AskStep`, `lib/outreach.ts:17` `Channel`, `myData.ts:13`
  `DeviceData`; ~50 more exported but used only in their own file.
- Same name, different meaning: `NEAR_M` is 150, 200 and 2000; `MAX_IMAGE_BYTES` 4 MB and 5 MB; `duringEvent`,
  `monthOf`, `tally`, `checkDescription`, `picture`, `Viewer`, `Audience` each exist twice.
- Typed several times: the code alphabet (`lib/plan.ts:59`, `lib/outreach.ts:58`, `lib/scans.ts:8`), `esc`, the URL
  regex (×4), `MAX_WALK_S`, `Lang`, `Copy`, `by(lang,de,en)`, `SCAN = 5000`, `usersOf` (`rounds.ts:50-57`).
- Stale comments: `lib/plan.ts:10,168`, `lib/reader.ts:85-88`, `lib/town.ts:28`, `program.ts:15`, `users.ts:372-380`,
  `myData.ts:48`, `plans.ts:57`.
- Magic numbers: `notify.ts:147` (20 vs 10 tokens), `rounds.ts:449`, `transit.ts` `400 * DAY` ×3, `lib/manage.ts:227`,
  `lib/plan.ts:137,139`, `lib/surprise.ts:149,277,362-363`.
- Small: `manage.ts:715` `END_PAGE` after use; `placePage.ts:87`; `rounds.ts:222` unused `now`; `rounds.ts:696` wrong
  error text; `reports.ts:113`; `threads.ts:85` "0 Fotos"; `threads.ts:24,31` `kind` as `v.string()`;
  `waitlist.ts:21,55`; `weather.ts:62`; `walks.ts:37,96`; `surprise.ts:42-43,116`; `lib/loginCode.ts:20` code in plain
  text; `lib/placePage.ts` plain `Error`; German strings in `reports.ts:24-25`, `rounds.ts:705`, `lib/trust.ts:38-42`.
- `visits.ts` is formatter-styled, unlike every other file.

---

## 3. Guest screens, `src/screens/` (without manage, site, legal, desk)

"(compiled)" = confirmed in React Compiler output.

### High

- `plans/items.tsx:26` — `new Set(planKinds().placeIds)` cached once per instance (compiled). A Place added later counts
  as an event: its row opens `/e/<placeId>`, and undo re-adds it as an event. Fix: kinds from `usePlanTray()`'s snapshot.
- `gather/page.tsx:92` — `firstName(me?.name) || savedName()` cached on `me?.name` only (compiled). A guest who typed
  their name gets the name sheet again on every answer. Fix: read `savedName()` inside `answer()`.

### Medium

Render performance

- `feed/index.tsx:232,234` — `links` and `openOnes` not in `useKept`: rails vanish and jump back on refresh.
- The compiler silently skips these components (nothing memoised): `surprise/index.tsx:77`, `home/index.tsx:52,192,285`,
  `vote/index.tsx:53`, `account/index.tsx:215`, `setup/index.tsx:290`, `share/index.tsx:156`, `redeem/live.tsx:209`,
  `redeem/near-card.tsx:26`, `kino/evening.tsx:61`, `plans/visit-card.tsx:140`, `round/action.ts:15`,
  `vote/manage-link.tsx:27,55`, `plans/coin.tsx:67,163`, `confirm/index.tsx:9`, `feed/why-sheet.tsx:46`. Fix: remove
  the causes (try/finally, eslint-disables, computed destructure) and add `eslint-plugin-react-compiler` to CI.
- `redeem/live.tsx:362-366` — `redemptions.get` takes raw `useNow(MIN)`: resubscribes at mount and every minute.
- `search/index.tsx:127-133` — `typed` lives in `Search`: every keystroke re-renders the screen.
- `gather/sheet.tsx:107` — place search per keystroke, no debounce, no `useKept`.
- `feed/index.tsx:875` (and `search/index.tsx:200`) — `itemLayoutAnimation` on the whole virtualised list.
- `plans/index.tsx:139` — `useNow(60_000)` at the top of a 620-line component with 12 queries.
- `plans/index.tsx:240-251` — "tonight" picks fetch the whole night a second time with different args, ranked without
  the feed's viewer (can show "Weniger davon" items).
- `evening/index.tsx:80-85` — raw `Date.now()` as query arg.

Correctness

- `feed/event-card.tsx:601`, `event/index.tsx:246`, `place/index.tsx:201`, `place-link/index.tsx:121`,
  `map/preview.tsx:55`, `feed/compact-row.tsx:76`, `plans/cards.tsx:292` — `phaseLabel`/`hoursLabel`/`busyLabel` read
  the clock in render and are cached on the item (compiled): "Gleich los" stays after the start.
- `setup/index.tsx:190-198` — cascade `setTimeout`s never cleared; back during it still jumps to "done".
- `vote/options.tsx:111,119-120` — `tapped` never cleared; a vote from another device never shows.
- `share/index.tsx:242-254` — `shareB` has no busy guard.

Design

- `feed/index.tsx:192-949` — `Feed` is one 760-line function.
- `event/index.tsx:188-218` vs `place/index.tsx:226-253` — the bar, `ages`, `proof`, double-tap and follow tile copied.
- `share/index.tsx:119-148`, `gather/sheet.tsx:202-205,254-267`, `home/index.tsx:242-246` — three "seven days + time"
  pickers, already differing in timezone.

### Low

Render performance

- `list/index.tsx:428-441` — up to 50 full `EventCard`s in a ScrollView, each with `layout`.
- `place/index.tsx:91-131` — an unfolded programme maps every row with its own `StaggerIn`.
- `feed/event-card.tsx:189` — `PlanToggle` calls `useWindowDimensions()` for `fontScale`.
- `feed/event-card.tsx:134-140` — `hoursLabel` twice per place row.
- `feed/use-feed.ts:39-43` — the `rested` timer runs when not covered.
- `surprise/index.tsx:99` — minute tick though `now` moves each quarter.
- `plans/index.tsx:182`, `vote/index.tsx:69` — `useWindowDimensions()` at the top for one threshold.
- `plans/index.tsx:225` — two `JSON.stringify` per render.
- `place/index.tsx:160` — `requests.claimState` subscribed for every visitor.
- `surprise/index.tsx:207`, `plans/coin.tsx:76` — shared values read on the JS thread.
- `gather/sheet.tsx:223-337` — all four steps built every render.

Correctness

- `list/index.tsx:130` — bookmark tap while lists load returns silently.
- `home/index.tsx:75-77` — a network failure reads "Keine Treffer".
- `home/index.tsx:99` — `getCurrentPositionAsync` with no timeout.
- `redeem/live.tsx:280-289` — `release` has no busy flag.
- `setup/index.tsx:318-319,342-347` — `busy` is state; two taps in one frame pass.
- `setup/index.tsx:308` — guest interests copied once with `.catch(() => {})`, never retried.
- `crew/index.tsx:216` — retry on any error, also "rate limited".
- `share/index.tsx:67` — no `ok` check; an error response shared as `mitda.png`.
- `round/page.tsx:139` — `router.back()` with no history on a cold web open.
- `gather/page.tsx:82`, `vote/index.tsx:65` — `now` fixed at mount; "Bin dabei" after the start.
- `account/mine.tsx:200`, `account/edit.tsx` — `savedLanguage()` cached once (compiled; remount not checked).

Design

- `plans/index.tsx:231` — `saved` built to 8, only `saved[0]?.title` used.
- `plans/cards.tsx:287` — `RailPoster` exported, unused.
- `plans/index.tsx:326` — `CrewTonight` always gets `upcoming={[]}`.
- `search/index.tsx:320` — `autoFocus` contradicts the comment at `:112`.
- `confirm/index.tsx:11-17`, `feed/why-sheet.tsx:55-62`, `plans/coin.tsx:165-176` — same bootstrap ×3 with eslint-disable.
- "error → toast" effect ×5: `round/page.tsx:104`, `round/index.tsx:105`, `crew/index.tsx:115`, `plans/mates.tsx:30`,
  `plans/visit-card.tsx:232`.
- `plans/visit-card.tsx:151-159` — repeats the tab's re-read of `rememberedPlans`.
- `crew/index.tsx:102-111` — recomputes "my event tonight" like `plans/index.tsx:194-216`.
- `search/index.tsx:46`, `feed/index.tsx:138` — two `fold`s.
- `list/index.tsx:51-83` — local `errorText` shadows `utils/manage-error`.
- `place-link/index.tsx:50-53` — second copy of the funnel POST.
- `setup/index.tsx:106`, `gather/sheet.tsx:23-25` — shared parts live in screen files.
- `list/index.tsx` — five units in one file.
- `feed/event-card.tsx:232-359` — `EventCard` and `PlaceCard` near copies.
- `account/index.tsx:53` — `DAY_MS` again.
- `surprise/index.tsx`, `plans/index.tsx`, `vote/*`, `share/index.tsx:15` — `CITY_TZ` hard-coded.

### Nit

- Non-null `!`: `feed/index.tsx:707`, `feed/event-card.tsx:157,301,420,601`, `feed/filters.ts:46,53`,
  `plans/index.tsx:466-467,570,600`, `plans/visit-card.tsx:302`, `surprise/index.tsx:380`, `home/index.tsx:300,417`,
  `event/index.tsx:246,262,266,344`, `place/index.tsx:298`, `account/index.tsx:332`, `gather/page.tsx:160-161,233-234`,
  `gather/sheet.tsx:118`, `vote/options.tsx:448`, `share/index.tsx:170`, `crew/index.tsx:91`, `round/help.tsx:47`.
- Eight `(item as FeedPlace)` casts: `feed/event-card.tsx:401-446,585-638`, `feed/compact-row.tsx:76,96`.
- Other casts: `feed/index.tsx:519`, `vote/manage-link.tsx:36` (`as never`), `list/index.tsx:96`, `gather/page.tsx:163`,
  `plans/items.tsx:33,40`, `plans/sheet.tsx:148`, `crew/follow.tsx:47-48`, `place-link/index.tsx:130-133`,
  `search/index.tsx:227`, `surprise/index.tsx:384,423`, `home/index.tsx:421`, `account/index.tsx:70`,
  `plans/night.tsx:24`, ~60 `'/route' as Href`.
- Nested ternaries: `vote/options.tsx:77-92` (nine levels), `home/index.tsx:365-407`, `plans/index.tsx:266-280`,
  `account/index.tsx:238,256`, `round/page.tsx:65,157-192`, `gather/page.tsx:132-153`, `vote/index.tsx:117-124`,
  `event/index.tsx:246,260-284`, `feed/event-card.tsx:69-78`, `list/index.tsx:55-63`.
- `home/index.tsx:98,105` — a translated string as error discriminator. `:93` a handler named `useMyLocation`.
- `feed/event-card.tsx:344` — `.map((age) => …)` shadows the prop.
- `plans/visit-card.tsx` — formatter-styled; indentation broken at `:246-384`; also `plans/index.tsx:692-739`,
  `home/index.tsx:435-464`, `vote/index.tsx:143-277`, `share/index.tsx:257-320`, `account/index.tsx:240-276`,
  `vote/options.tsx:381-390`.
- Magic numbers: `redeem/live.tsx:411,415,416`, `account/index.tsx:312-313`, `search/index.tsx:75,76,283`,
  `setup/index.tsx:125`, `home/index.tsx:78`, `gather/sheet.tsx:130`, name `maxLength={30}` ×4.
- Date arithmetic in components: `plans/visit-card.tsx:268`, `event/program.tsx:38`.
- Hand-built query strings: `round/page.tsx:117` (`about` unencoded), `place/index.tsx:313`, `guide/index.tsx:42`.
- `plans/index.tsx:733,738` — `GatherStart` rendered twice behind inverse platform checks.
- `feed/filters.ts:67-72` — day and filters share one listener set. `:76` a module-level `AppState` listener.
- `home/index.tsx:238` — `picked` never cleared.
- `feed/welcome-card.tsx:22-27` — scroll reaction runs after dismissal.
- `feed/index.tsx:227,233` — `feedWindow` twice; `:658,717,817` `some(labelled)` per card.
- `redeem/live.tsx:44` — relative module import. `vote/index.tsx:141`, `plans/index.tsx:212` — redundant aliases.
- `account/index.tsx:232` — `useState(Date.now)` in a tab mounted for days.

Not read line by line: ~60 smaller files (`age`, `drop`, `guide`, `kino/*`, `map`, `nudge`, `round/edit|new|help`,
`welcome`, `start`, most of `account/mine|edit`, `crew/tonight|follow`).

---

## 4. Manage, site, legal, desk, routes

### High

- `manage/admin/actions.tsx:28` (callers `inbox/cards.tsx:426-427,689-690`, `inbox/finds.tsx:158-159`) — `useRowAction`
  returns `false` silently while busy, but cards call `onDecided()` first: the second decision is never sent.
- `manage/admin/talk.tsx:227,283` — the open chat falls back to `shown[0]` and is keyed by it; a new message from
  another venue remounts it and the draft and photos are gone.
- `manage/admin/drop.tsx:73-80` — `swap(dropId)` only after the follow-up step: a refused publish, then a retry, creates
  a second drop.
- `site/curtain.tsx:56` (+ `components/waving-wordmark.tsx:69`, `site/motion.tsx:100,105`) — under Reduce Motion
  `data-splash` is never removed; the home wordmark stays hidden for the visit.
- `site/guides.tsx:152-153,238,261,370,380` — /lists pages render only after a client query; the server HTML is an empty
  band. `app/lists/[slug].tsx:21` already fetches the guide on the server and discards it. Fix: a route `loader`.

### Medium

Routes and root

- `app/_layout.tsx:90-126` — every route, public pages included, mounts auth, `UpdateGate`, `Flags` and ~12 sync
  components (cost not measured).
- `desk/index.tsx:52-64` — `first` set once; the pane shows an entry no longer in the list.

Admin

- `manage/thread/view.tsx:640-643` — `setText('')` after a send wipes what was typed during the upload.
- `admin/thread.tsx:103`, `messages.tsx:76` + `thread/view.tsx:87,493,508` — draft lives in the chat; every keystroke
  re-renders every message, nothing virtualised.
- `admin/panes.tsx:287` — `Dock` re-pins in a deps-less layout effect; new `options` to `Stack.Screen` each render.
- `admin/panes.tsx:118` — `useSelection().open` new each render, defeating memo on cards and tiles.
- `now` frozen at mount: `admin/thread.tsx:93,207`, `talk.tsx:219`, `messages.tsx:74`, `inbox/cards.tsx:570`,
  `announcements.tsx:594,614`, `organizers.tsx:64`, `program/days.tsx:217`, `numbers.tsx:238`, `more.tsx:28`,
  `search/results.tsx:24`, `flags/index.tsx:98`, `venues/venue.tsx:257`, `inbox/decide.ts:45-48`.
- `admin/outreach.tsx:26`, `panes.tsx:82`, `index.tsx:116` — the "shared" minute clock is per mount: three subscriptions.
- No leave guard: `admin/announcements.tsx:451-562`, `drop.tsx:35-90`, `sources.tsx:233-254`, `quick-event.tsx:65-108`,
  `flags/edit.tsx:103`.
- `admin/drop.tsx:206` — the editor's key includes the status; a scheduled publish remounts it mid-edit.
- `admin/announcements.tsx:341-350,458,471` — module-level `builder` set per keystroke, never cleared.
- `admin/guides.tsx:238` — `AuthorEditor` stays dirty after saving a portrait.
- `admin/quick-event.tsx:36-43` — `PlacePicker` subscribes per keystroke; city filter after the server cap.
- `admin/flags/edit.tsx:114` — unguarded `JSON.parse` in render.
- `admin/talk.tsx:222` — a second `adminList` subscription only for a count.
- `admin/program/index.tsx:47-49` + `lists.tsx:169-180` — `status` not reset when the view comes from the URL (unverified).
- `admin/program/days.tsx:220-224` — `day` read only in initialisers (unverified).
- `messages.tsx:75,84-86` — `?about=` read once; read-marking without a focus check (unverified).

Venue owner

- `manage/home.tsx:262`, `content/events.tsx:79`, `redemptions.tsx:36`, `join.tsx:226` — `now` frozen at mount.
- `content/event.tsx:282-285` — "Wiederholt sich" drops description, categories, price, picture without a prompt.
- `description.tsx:51-55` — the draft result overwrites what was typed meanwhile.
- `photo-crop.tsx:40,65` + `content/event.tsx:128-129` — every drag move sets state on the whole form.
- `content/events.tsx:254-263` — up to 100 unmemoised rows.
- `place.tsx:107,172-173` → `facts/place.tsx:306`, `links.tsx:131` — three-level query waterfall.
- `redemptions.tsx:39-47` + `home.tsx:271,294` — the 30 s ticker re-renders the dashboard; `nightOf` twice per event.
- `content/deal.tsx:91-465`, `event.tsx:100-331`, `series.tsx:117-297` — three god forms; `JSON.stringify` of the whole
  state per keystroke; the scaffold copied three times and already different.
- `reports.tsx:30-123`, `place.tsx:47-97` — `AdminReports` and `usePlaceFields` have no caller (~150 lines).

Public site

- `site/curtain.tsx:63-72` — `data-splash` cleared only inside the timeout.
- `app/+html.tsx:22-28,66-68` — ~2.85 MB of TTFs, two preloaded (compression unverified). Fix: subsetted woff2.
- `site/join-bar.tsx:43-49` + `waitlist.tsx:41-53` — the pill jumps to an element that unmounted.
- `site/city.tsx:24` — the /about hero photo (672 KB) is `loading="lazy"`.
- `site/img.tsx:12-23` — no `srcset`/`sizes`.
- `site/index.tsx:46` — the start page subscribes to a whole week of `feed.list` for ~30 rows.
- `site/waitlist-confirm.tsx:35-38` — no catch: a failed unsubscribe reads "confirmed".
- `site/index.tsx:16-23` — `Board`, `Picks`, `ListsBand` imported eagerly.

### Low

Routes, desk, legal

- `app/_layout.tsx:79,86` — a font that fails keeps the splash forever.
- `app/auth/link.tsx:32-33` — `ASKED` read, never cleared here. `:56` `Linking.openURL` unhandled.
- `app/a/[token].tsx:15` — `now: Date.now()` in `generateMetadata`.
- `app/banned.tsx:7`, `blocked.tsx:7` — pull in the site shell for `CONTACT`; `legal/index.tsx:19` holds it again.
- Logic in route files: `app/v/[token].tsx:18-23,55-69`, `[handle].tsx:33-41`, `s/[code].tsx:18-31`,
  `manage/admin/(inbox)/thread.tsx:6-11`, `(program)/program.tsx:5`.
- `desk/index.tsx:17` — `useDesk` subscribes to dimensions before the platform check. `:89` provider value new each
  render. `:61-62` subtree `MutationObserver` with `querySelector` per change.
- `legal/index.tsx:220,258` — the privacy text names a push processor that the direct senders
  (`convex/pushNative.ts:62`, `convex/apns.ts:57`) no longer use; check which is live and align the text.
- `legal/index.tsx:24` — one `UPDATED` date for four texts, apart from `USER_TERMS`.

Admin

- `inbox/cards.tsx:760-769` + `actions.tsx:86` — ban sheet submits an empty reason; server rejects.
- `talk.tsx:286` — `open` defaults to `true` for a row not in the list.
- `thread/view.tsx:656` stale `photos` spread; `:670,657` keyed by `uri`; `:252` trailing punctuation in links;
  `:211,238,263` `openURL` uncaught (also `venues/venue.tsx:110-118`, `venues/create.tsx:60-62`); `:630-638` orphaned
  uploads; `:589,509` no scroll hold on prepend; `:78-83,97` each older page a live subscription.
- `inbox/decide.ts:59,65` 400 rows delivered, 50 used; `:85` server time vs device clock; `:159-186` client-only lock.
- `actions.tsx:122-124` — `finds.discard` not optimistic.
- `messages.tsx:69,77` — missing `?request=` sent as `''`.
- `announcements.tsx:598` id cast; `:416` "0" while loading; `:150-151` 90 days loaded to show 8.
- `chat-sheet.tsx:118` — only 6 saved replies reachable on iOS (known).
- `more.tsx:29-34` — five list subscriptions for subtitles.
- `numbers.tsx:244-248` — re-subscribes `pulse.adminStats` whether focused or not.
- `users.tsx:93-129` — buttons shown that the server refuses; `:161-162,32-34` account opens only if in the 50 rows.
- `sources.tsx:60-67,92,98,120-122,179,255-259,264-266` — `Date.now()` in render, hard-coded cron minute, `problem()`
  recomputed, `removeAll` says "entfernt" when capped.
- `place.tsx:295` vs `:317` — same place subscribed twice; `:79` fallback `lat: 0, lng: 0`.
- `flags/index.tsx:76-89` no in-flight guard; `flags/edit.tsx:143-146`, `venues/step.tsx:85-88` mutations in a loop;
  `flags/edit.tsx:127` `reachNow` on every step.
- `venues/program.tsx:25,35-42` — one row action for all buttons; deal switch exists twice.
- `pin.tsx:61` — failed address search swallowed.
- `log.tsx:117,166`, `program/lists.tsx:143` — lists stop at 100/200.
- `picks.tsx:84-91` — not memoised despite the comment; 200 places for 12.
- `index.tsx:170-184` — keydown listener re-added every render.
- `outreach-model.ts:19` — `places.find` per id. `outreach.tsx:40-43,51` — mutation from an effect.
- `search/frame.tsx:88` — timer id overwritten.

Venue owner

- `link-page.tsx:175` — "move up" shows `chevronDown`. `:185-223` no leave guard; `:201` per-keystroke subscription;
  `:209-218` copies the upload flow without the quality check.
- `place.tsx:224-248` chips not optimistic; `:108` `useState(id)`.
- `home.tsx:410-446` no in-flight guard; `:338-343` `facts.place` after six queries; `:124,133,338` duplicate sort.
- `costs.tsx:31`, `team-sheets.tsx:67`, `content/event.tsx:78` — repeated queries with their own `Date.now()`.
- `redemptions.tsx:40-43,116-118` — timer re-arm; haptic on another screen.
- `recap.tsx:79-88` no in-flight guard; `:168-174` dot grid caps groups.
- `door-sign.tsx:75-77,94` — a failed `ensureCode` leaves the skeleton forever.
- `activity.tsx:120,126-133` — rejections swallowed.
- `facts/kit.tsx:104-105` — undo patches without `expect`.
- `facts/place.tsx:306-310,69-77`, `facts/event.tsx:266-270` — state mirrored up through effects.
- `facts/place.tsx:244-297` — admin-only code in the venue file; `:275` `as unknown as PlaceCard`.
- Circular import `content/shared.tsx:18`, `facts/controls.tsx:18`, `facts/place.tsx:23` ↔ `place.tsx:22`.
- Venue screens import from `admin/**`: `join.tsx:26`, `place.tsx:26`, `links.tsx:18`, `team.tsx:21`,
  `redemptions.tsx:21`, `activity.tsx:20`, `facts/place.tsx:20`, `facts/event.tsx:19`.
- `content/events.tsx:119-126` — device-local grouping vs `CITY_TZ` "Heute".
- `content/event.tsx:92` — a template remounts the form. `content/deal.tsx:218-221` — two mutations for one save.
- `join.tsx:239,281,106-107`; `claim.tsx:21,30`; `page.tsx:37-38`; `content/lineup.tsx:62-64`; `guide.tsx:31-38`.

Public site

- `hero.tsx:169,172` button enters twice; `shell.tsx:330` art column with `art={null}`; `testflight.tsx:37-41,46-49`.
- `hero.tsx:181` + `index.tsx:120` two `Waitlist` instances; `venue-start.tsx:58-59` old rows under a new search.
- `board.tsx:158,228` mount-time `now`; `motion.tsx:68-70` infinite animations off-screen; `phone.tsx:40` blur.
- `about.tsx:146`, `features.tsx:61`, `lost.tsx:39` — `expo-image`, absent from server HTML.
- "Links" without `href`: `shell.tsx:462`, `index.tsx:106`, `get.tsx:71`, `city.tsx:27`.
- `openURL` unhandled: `testflight.tsx:42`, `get.tsx:43,49`, `creator.tsx:46`, `city.tsx:27`.
- `guides.tsx:203` — unknown hours detected by translated text.
- One `<style>` per instance: `venue-search.tsx:39`, `waitlist.tsx:56`, `week.tsx:47`.
- `claim.tsx:224-254,304-345,401-430` vs `venue-start.tsx:218-246,252-322,325-363` — near copies.
- `waitlist.tsx:55,59-77,90-94` vs `venue-search.tsx:21-51` — the pill rebuilt.
- `motion.tsx:59,63,65,71,84,88` — dead CSS. `shell.tsx:422` — `faq-${i}` ids collide.

### Nit

- God files: `admin/inbox/cards.tsx` (998), `thread/view.tsx` (736), `admin/announcements.tsx` (651), `home.tsx` (606),
  `admin/panes.tsx` (575), `site/shell.tsx` (558), `legal/index.tsx` (521), `admin/flags/index.tsx` (482),
  `site/claim.tsx` (462), `site/guides.tsx` (429); `flags/edit.tsx:103-360`; `hours.tsx:83-246`.
- `app/_layout.tsx:247-256,263` the same header options ×11; `:171,173,185,186`; `:108-114`; `:89-93`.
- Route duplication: `e/[id].tsx:30-32` = `r/[id].tsx:13-15`; `manage/[org]/**` repeat `VenueMenu`;
  `claim/[code].tsx:9`; `(tabs)/_layout.tsx:22-28`.
- Duplicated code: `cards.tsx:568-593` vs `admin/thread.tsx:30,205-232`; `quiet`/`c`; `clean`; `HIDE_REASONS`; `Logged`
  parse; `STEPS`; `ROLE_OPTIONS`; "no numbers yet" card; QR card; `const web` in 14 site files.
- Dead/over-exported: `replies.tsx:38`, `venues/venue.tsx:53`, `program/event.tsx:3`, `flags/model.ts:136,155`,
  `page.tsx:266`, `gaps.ts:10`, `facts/kit.tsx:197,200`, props `whole`/`wait`.
- Stale comments: `cards.tsx:255`, `announcements-model.ts:4`, `actions.tsx:50`, `content/rank.tsx:65-66`,
  `content/shared.tsx:161-162`, `team.tsx:26`, `pin.tsx:52-53`, `site/shell.tsx:128,180-183`,
  `site/venue-screens.tsx:107`.
- Module-level mutable state as wiring: `announcements.tsx:341,352`, `chat-sheet.tsx:31`, `decide.ts:45,89`,
  `cards.tsx:596-600`.
- Server limits copied by hand in ~15 client files (`view.tsx:58`, `chat-sheet.tsx:20,99`, `deal.tsx:284-285,348,363,447`…).
- Magic numbers past the theme: `borderWidth: 1` in ~10 files; percentages; timings; z-indexes.
- Casts and `!`: `as unknown as Href` ×5, `as object` (24 in `site/`), `facts/kit.tsx:61,195` two `any`,
  `chat-sheet.tsx:166` eslint-disable.
- Nested ternaries: `cards.tsx:694`, `site/claim.tsx:103`, `finds.tsx:171-198`, `announcements.tsx:230-262,525-532`,
  `panes.tsx:332`, `program/lists.tsx:184-234`, `home.tsx:45-54,400-408`, `event.tsx:314-328`, `desk/index.tsx:65`.
- Others: `actions.tsx:137` mode derived from translated labels; `hours.tsx:52` index keys; `costs.tsx:91` hard-coded
  names; `search/results.tsx:50,66` counter mutated in render; `drop.tsx:51-52`; `links.tsx:130`; physical
  `Left`/`Right` in `view.tsx`; misindented blocks.

No client-only gating found: every followed mutation checks admin or role on the server.

---

## 5. Shared code: components, hooks, utils, live, widgets, native modules, scripts

### High

- `scripts/flags-check.mjs:138-146` + `package.json` — nothing saves the flag baseline after a deploy;
  `convex/flags-baseline.json` holds only `dealClaims`, `googleSheet` is missing. A removed flag passes the gate.
- `scripts/api-check.mjs:63` — `fn.isHttp` is skipped: no route in `convex/http.ts` is guarded (`/updates`, `/vote`,
  `/auth/app`, `/scan`…). A renamed route passes and breaks released builds.

### Medium

Hooks, live, native

- `hooks/use-tonight.ts:65,31` — `now` fixed at mount for deal state and live label.
- `hooks/use-heimweg.ts:64-70` — `turnOff` forgets the ref before the server stop resolves; offline, the push still comes.
- `live/heimweg-sync.tsx:83-85,69` — activity id saved before `attach`; one blip leaves the Live Activity unattached all night.
- `hooks/use-near.ts:19,31` — `read()` always sets a new object; every app return re-renders all consumers.

Components

- `components/sign-in.tsx:224` — no in-flight guard on provider buttons.
- `components/link-card.tsx:110-121` — `found` comes from a param the effect clears; the rail reshuffles.
- `components/announcement.tsx:46,141-145` — `now` fixed per mount; never ticks without a countdown.
- `components/maplibre-web.ts:17` — a rejected import is cached; maps stay empty until reload.
- `components/event-map.web.tsx:163-219` — one DOM marker per pin (not profiled).
- `components/icon.tsx:30` — every `Icon` calls `useWindowDimensions()`; only Android needs it.
- `components/update-gate.tsx:38-47` — `Catch` renders `null` for any error until `compat` arrives.
- Dropped `openURL` promises: `touchable.tsx:53,120`, `deal-box.tsx:128`, `link-card.tsx:33-36,68`, `announcement.tsx:192`.
- `components/blob.tsx:103-106,262-275,300-313` — hooks in loops behind eight eslint-disables.
- `components/day-strip.android.tsx:47-60` — ignores `accessibilityLabel` and tab roles.
- `components/form.tsx` — 940 lines; also holds the app-wide `ListRow`, `Section`, manage-only `reviewBadge`.

Utils, widgets

- `widgets/feed.ts:83,126` — an oversized picture is downloaded, dropped, then swept: re-downloaded every sync.
- `widgets/sync.tsx:28` + `feed.ts:59-60,340-346` — full sync and write on every AppState change; no `placed()` gate on iOS.
- `utils/app-store.web.ts:3-6` — unguarded `localStorage` at import (not reproduced).
- `utils/scrub-url.ts:2` — only 16+ char segments scrubbed; an 8-char plan code reaches the error tracker.
- `utils/format.ts:12-25` — bare `'en'` gives US formats ("08:00 PM", "12/5").

Scripts

- `scripts/version-check.mjs:30`, `flags-check.mjs:162` — main guard compares unresolved paths; from a symlinked
  checkout both gates do nothing and exit 0.
- `scripts/api-check.mjs:90-95` — the baseline is only as fresh as the last manual save.
- `scripts/web-server.mjs:108` — `pipe` without error handling (fd leak, crash). `:71-110` no SIGTERM handling.
- `scripts/lib/chrome.mjs:24-38` — no close/error handling; the queue in `maps-browser.mjs:168-186` can block for good.
- `scripts/design-check.mjs:288-292,317-326` — `number()` sees only bare literals; `wide ? 12 : 8` passes.
- `scripts/version-check.mjs:9` — `SHIPS` omits production code in `scripts/`.
- `scripts/publish-update.mjs:60-83` — platforms publish in sequence with no rollback.

### Low

Hooks

- `hooks/use-now.ts:4` — one timer per caller (17 sites, three at the root). Fix: one shared ticker, paused in background.
- `hooks/use-near.ts:50-51` — permission read and listener at import.
- `hooks/use-home.ts:41-57` + `utils/ask-once.ts:10` — the `answers` map never evicts. `:36-85` same hook twice.
- `hooks/use-age.ts:35-36` — `pushedFor` set before the upload; failure swallowed.
- `hooks/use-legs.ts:44-47` — interval regardless of focus.
- `hooks/use-share-plan.ts:29` — guard is state, not a ref.
- `hooks/use-nudge.ts:47` — `gate` returns false silently while auth loads.
- `hooks/use-drop-opt-in.ts:18-24` vs `use-push-settings.ts:41-48` — same flow twice.
- `hooks/use-visit-hint.ts:19` — a failed hint swallowed after `noted` was set.

Live

- `live/round-live-sync.tsx:37,90` — storage read and a synchronous native call during render; `saved` not reactive.
- `live/heimweg.android.ts:55` — `registerTaskAsync(...).catch(() => {})`.
- `live/heimweg.android.ts:98-106`, `heimweg.ios.ts:46-57` — a getter with side effects.
- `live/activity-kit.ts:46-52` — a push-token listener per activity, never removed.
- Same queue/run ×3 (`deal-live-sync.tsx:20`, `heimweg-sync.tsx:24`, `round-live-sync.tsx:23`); `hasSlot` ×2.
- `live/deal-live-sync.tsx:47`, `round-live-sync.tsx:60` — "changed?" by `JSON.stringify` key order.
- `live/heimweg-activity.tsx:102,107`, `round-activity.tsx:91` — times in the device's zone, app uses `CITY_TZ`.
- `live/heimweg-store.ts:11` — `LIVE_URL` restates the scheme.

Native modules

- `modules/story-share/ios/StoryShareModule.swift:19-20` — PNGs read on the main queue.
- `modules/mitda-widgets/android/.../CardView.kt:88,117,276` + `CardWidget.kt:45` — prefs parsing and bitmap decode in
  composition. `CardView.kt:300-318` — `Photos` clears the whole cache at ten.
- `modules/tip-anchor/ios/TipAnchorModule.swift:91-92`, `android/.../TipAnchorModule.kt:105` — silent return, the JS slot
  stays claimed. `TipAnchorModule.kt:134` — `showAsDropDown` unguarded (crash on a finishing activity).
- `modules/heimweg-live/android/.../HeimwegNotifier.kt:138-140,171` — no try in the alarm receiver; `:59-64` channel
  rebuilt on every show.
- `modules/scroll-edge/ios/ScrollEdgeModule.swift:35-39,70-90` — a tree walk on every layout pass until found.
- `modules/scroll-edge/ios/TabBarGuideModule.swift:21-29` — shape reported only on own layout.
- `modules/heimweg-live/index.ts:4-16` — methods typed required that iOS lacks; `promoted()` unused.

Components

- `sign-in.tsx:405` — `send` ignores `pending` (two mails).
- `sheet.tsx:142-146` — deps-less effect re-adds a keyboard listener.
- `sheet-modal.web.tsx:10-11,16-24,44` — `focusout` listener at import; Reduce Motion comment vs behaviour.
- `form.tsx:177-180` — animates `left`/`width`. `:856` `useAnimatedKeyboard()` where unused.
- `detail.tsx:137` — storage write in a `useState` initializer.
- `motion.tsx:95-97,125-131,178-184` — web-only work before the branch; a builder per `Swap`.
- `touchable.tsx:79-99` — two shared values + a spring per `Touchable` on every platform.
- `time-ring.tsx:43-55` — per-frame animation for a 30-minute deadline.
- `blob.tsx:322-324,428`, `story-card.tsx:95` — decoration not hidden from VoiceOver.
- `blob.tsx:446-480` — `BlobMomentProvider`, `MomentContext`, `useBlobMoment` unused.
- Components importing from screens: `deal-box.tsx:26`, `link-frame.tsx:12`, `root-error.web.tsx:1`.
- `deal-box.tsx:81-109` — ternaries five and six deep.
- `app-banner.tsx:132,202` — `onPressIn` snoozes: a scroll starting on the strip hides it for 14 days.
- `hours.tsx:77-79` marked notified before the post; `:148` `todayHours` never ticks.
- `setup-gate.tsx:39` — unhandled `signOut()` rejection.
- `event-map.android.tsx:92-102`, `event-map.web.tsx:25-28,94,180` — uncaught cluster zoom.
- `message-bar.tsx:106-111` — Enter sends during IME composition.
- `near.tsx:34` — `Math.min(...[])` is `Infinity`.
- `map-layers.ts:13` — both styles built at import.
- Platform drift: `page-menu.{ios,android}.tsx` order, badge, `inline`; `card-menu.android.tsx:26-51`.
- Compose menu block ×4; web menu row ×2; `Bell` ×2.
- Map builders doubled: `pin-picker.{android,web}.tsx`, `event-map.{android,web}.tsx`.
- Fine-pointer hook ×3 (`rail.tsx:37,41`, `event-map.web.tsx:20-22`, one screen).
- Two registries for the same eight PNGs (`screen-state.tsx:24-41`, `story-card.tsx:19-50`); three unused pictures.
- Raw numbers past the theme: `pin-picker.tsx:30`, `event-map.tsx:46`, `map-layers.ts`, `menu-pill.ios.tsx:23,25`,
  `screen-state.tsx`, `story-card.tsx`, `media.tsx:237`, `motion.tsx:43,196`, `hold-to-confirm.tsx:107`, ~20 constants
  in `blob.tsx:256-315`, border `1` in five files.
- Mixed `.value` and `.get()/.set()`; `waving-wordmark.tsx:72` `runOnJS` where others use `scheduleOnRN`.

Utils, widgets, constants

- `utils/guest.ts:34-43` — the keychain migration never finishes (~15 sync reads per cold start). `:15-27` `secure.get`
  can mint a new guest id per call after a write failure. `:30` vs `:117-120` `IDENTITY` list.
- `utils/push.ts:93-97,53,88` — `forgetPushToken` no-op before the token resolved; channels re-ensured; warn only.
- `utils/format.ts:35-43` — 36 `Intl.DateTimeFormat` objects at import.
- `utils/learn.ts:21,46,57,65` — 8 KB rewritten per batch; eviction order; key mismatch.
- `utils/attest.ts:23` — a null challenge not cached.
- `utils/funnel.ts:62-63,86-89` — steps marked used before `countingOn()`.
- `utils/manage-dates.ts:25` — `nightDay` in device time, same name as the server's.
- `utils/structured-data.ts:38` — a hard-coded city name in structured data.
- `utils/print.web.ts:11-21` — a throw in `onload` leaves the promise pending.
- `utils/error-reports.web.ts:28` — a failed tracker chunk swallowed.
- `utils/plan-tray.ts:37,60-63` — `faces` never cleared.
- `widgets/sync.tsx:24-30` — deps miss a viewer key. `widgets/feed.ts:10-11` — imports component modules.
- `widgets/index.ts` vs `index.{ios,android}.ts` — different exports.
- `i18n/index.ts:19-22` — only the first locale checked.
- Same job twice: distance (`map-pins.ts` vs `near.ts`), three euro formatters, save/share file code, `pickImage(s)`,
  random-id fallback, two share-token validators.
- Time constants re-declared in eight files.
- Wrong direction: utils importing the toast, hooks or components (`add-to-plan.ts:1`, `place-route.ts:1`, `entry.ts:6`,
  `funnel.ts:5`, `pulse.ts:3`, `flags.tsx:9`, `theme.ts:13`…).
- Dead: `PLAN_MIN`, `byNearest`, `paletteFor` (tests only), `confirm.ts:9-10`, tokens `mapPin.dealScale`,
  `mapPin.focusScale`, `planCard.strip`, `brandSurface.dealGradient`, `sphere`, `sphereBlue`, `blobFoot`, `GuideCard`,
  `HoldAsk`, `awarenessIcon`, `Announced`.

Scripts

- `api-check.mjs:84-88` — `--save` writes without running the diff.
- `api-diff.mjs:51` — `ADMIN_ONLY` rests on an unchecked convention.
- `flags-check.mjs:139-144` — a missing baseline is only a warning.
- `version-check.mjs:22` — a lower version passes. `:17-18` and three other scripts use cwd-relative paths.
- `publish-update.mjs:45,47` — `shell: true` with an unquoted temp path (this project's path has a space); export folder
  never removed.
- `.github/workflows/update.yml:55` — the rollback's "why" recorded nowhere.
- `maps-browser.mjs:315` — `new URL` outside the try; `:168-186` unbounded queue.
- `site-shot.mjs:53-92,26-35` — failures still exit 0; lock not released on Ctrl+C.
- `ux-drive.mjs:43-48`, `kill-expo.mjs:5` — kills by a stale pid or a loose match.
- `design-check.mjs:408-419` — `catalogue()` parsed on every hook run; `:102,447-449` `design-ok:` excuses the next line.
- `well-known.mjs:9-10`, `brand-assets.mjs`, `load-test.mjs:53` — values re-declared from `app.json`/palette.
- Tab opening, hydration probe, screenshot decoding repeated in four scripts.
- `scripts/widget-icons.py` — the only Python file, unpinned dependency.

### Nit

- Double-quoted files: `hooks/use-visit-hint.ts`, `components/poster.tsx`.
- `eslint-disable` for effect deps: `use-color-scheme.web.ts:12`, `use-tab-focused.ts:21`, `live/home-nudge.tsx:78,87`,
  `heimweg-sync.tsx:61,88`, `round-live-sync.tsx:69,85,106`, `deal-live-sync.tsx:52`.
- Stale comments: `use-seen.ts:12`, `blob.tsx:62,394`, `deal-box.tsx:38`, `theme.ts:288,337-341,718`.
- `HeimwegNotifier.kt:27-35` slot names twice; `MitdaWidgetsModule.kt:31` `live` without `@Volatile`;
  `tip-anchor/index.ts:13`; `TabBarGuideModule.swift:57-71` capsule found by heuristic.
- `story-card.tsx:198,204-232`; `sign-in.tsx:92,237-238` casts; `report-sheet.tsx:34` name; `guide.tsx:46` `key={i}`.
- Symbols font name ×3; `../../modules/*` relative imports.
- `theme.ts:682` alias, `:1183` duplicate, `:326,658` CSS string `as number`.
- `utils/hash.ts:2` — a 32-bit hash names widget picture files. `deal-window.ts:5` shadows `Window`. `ics.ts:30` lone
  `\r`. `seo.ts:14` `undefined/og?…`. `haptics.ts:26-28,42-43`.
- Type escapes: `as object`, `as never` in the four map files, `@ts-expect-error` at `sheet-modal.web.tsx:66`,
  `as unknown as` at `utils/convex.ts:11`, `web-tabs.tsx:135`, `menu-pill.tsx:137`, `activity-kit.ts:34`.
- Functions over 120 lines: `BlobFigure`, `DetailPage`, `Sheet`, `TitledScreen`, `Field`, `check()` in design-check.
- `load-test.mjs:7,15-20`; `site-shot.mjs:20-72`; `web-server.mjs:19,21-28`; source art in `scripts/*.svg`.
