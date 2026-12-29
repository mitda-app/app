# Code audit — 2026-11-29

> **Status (v1.7.1): fixed.** Owner decisions: an event with no end lasts 2 h (`EVENT_MS`/`endOf`, `convex/lib/time.ts`);
> unknown opening hours count as closed. Copy-paste went from 57 clones (0.7 %) to 16 (0.14 %).
>
> - **Deliberately left:**
>   - `devices.register` and `users.me` still see banned accounts: the ban spreads and the banned screen shows.
>   - `eventsIn` still looks back 7 days: no index makes "started earlier, still on" a single range.
>   - `roundUrl` keeps `/e/…?round=` until older builds are cut off.
>   - `approveAllFrom` still sends one notice per item: a summary needs a notice kind older builds can't show.
>   - The cafe in `placeStopType` is an evening-stop rule, not an age rule.
>   - The i18n locales still load eagerly: Metro can't split bundles.
> - `reports:backfillOrganizer` was a one-off for reports from before this audit; it is gone since 2026-12-29.

Scope: all of `convex/`, `src/`, `modules/` (TS side) and `scripts/`, about 57k lines, audited as they are on disk (including uncommitted work). Read-only. Six parallel reviewers each took one area, and one of them looked only for same-purpose code across the whole repo. The tools listed below ran first. Each finding has a `file:line`, and the four worst were re-checked by hand. Nothing was measured on a device, so the performance impact comes from reading the code and the caps in it (`take(n)`).

## 0. How to audit (repeatable)

| What | Command | Result today |
|---|---|---|
| Types | `npx tsc --noEmit` | clean |
| Lint | `npx eslint src convex scripts` | **3 errors**, 9 warnings (see §7) |
| Copy-paste | `npx jscpd@4 src convex scripts modules --min-tokens 50 --ignore "**/_generated/**,**/*.test.ts"` | 57 clones, 515 lines, **0.7 %** (low) |
| Dead code and deps | `npx knip@5` | 30 unused exports, 33 unused types, 1 unused dep, 5 unlisted deps (some false positives, see §6) |
| Convex indexes | match each `schema.ts` index against every `withIndex(` call | 1 unused, 3 that are prefixes of others |
| React re-renders | React DevTools profiler, tap + on the feed | not run (do it before and after §4.1) |

Copy-paste is low. What the codebase does have is **same-purpose code written differently**: the 06:00 night cut written 15 or more ways, 4 distance formulas, 3 euro formats, 19 copies of `'Europe/Berlin'`. Clone tools can't find these, so it took a targeted hunt (§5). Worth adding to CI: `jscpd --threshold 1`, `knip` (once its false positives are configured), and a script that flags any `'Europe/Berlin'`, `86_400_000` or `3_600_000` outside `convex/lib/time.ts`.

---

## 1. Correctness bugs (fix first)

| # | Where | Bug |
|---|---|---|
| B1 | `convex/adminContent.ts:166-169` | The overview reads published events from the start of time with `.take(2000)`, then counts the next 7 days in memory. Once a city has more than 2000 published events, the 7-day coverage silently becomes 0. **Fix:** range the index `.gte(starts[0]).lt(starts[7])`. *(verified)* |
| B2 | `convex/live.ts:59` | `ctx.db.query('deals').take(500)` reads the whole table with no index and no city filter. Past 500 deals, the "Fast weg" label disappears. **Fix:** an index on `deals.by_status` / city. *(verified)* |
| B3 | `src/screens/site/join-bar.tsx:33-49`, `:21-25` | `document` is used in `useEffect` before the `if (!web) return null`, and `jumpTo` has no guard. `/for-places` has a native header and `lost.tsx` links to it, so it likely crashes on native. **Fix:** `if (!web) return;` in the effect and in `jumpTo`. *(verified the code; not reproduced on a device)* |
| B4 | `src/hooks/use-seen.ts:10` | `KEEP = 200` ids is about 7 KB in SecureStore, which has a limit of about 2 KB (`guest.ts:106` caps at 40 for exactly this reason). `secure.set` swallows the error, so "seen" ranking may have silently stopped saving. **Fix:** about 50 ids, or move it to `appStore`. *(verified)* |
| B5 | `src/screens/vote/next-step.tsx:56-66` | Reimplements `EmailSignIn.send` (`components/sign-in.tsx:213-234`) without the `OURS` map, so banned, disposable-email and rate-limited users see "errorGeneric". **Fix:** export `magicLinkError(r)` and use it in both. |
| B6 | `convex/drop.ts:190-195` | `places.by_city.take(200)` and then a filter to published, so hidden places use up the cap. **Fix:** `by_city_status`. |
| B7 | `convex/adminContent.ts:385-396` | Reads the newest 1000 deals from the whole table, then filters by organizer, so an organizer's older deals never show. **Fix:** `places.by_organizer` then `deals.by_place_status`. |
| B8 | `convex/hype.ts:72` | `memberships.take(2000)` has no index. Past 2000 rows, a venue's own staff count toward its hype. **Fix:** look up through `by_organizer`. |
| B9 | `convex/crew.ts:183,220` | `tonight()` uses `Date.now()` inside a query, so the cached result can show last night's "unterwegs". The timezone is hardcoded. **Fix:** take `now` from the client. |
| B10 | `convex/redemptions.ts:319,295,304` | `Date.now()` inside `staffLive` and other queries, so results are cached on args only. |
| B11 | `convex/rounds.ts:36-41` | `membersOf` takes 50 rows mixing pending and accepted. With more than 50 pending, the count and the full check are wrong. |
| B12 | `convex/links.ts:133-135` | `forEditor` takes the newest 200 city links and then drops item links, so city links fall out of the window. |
| B13 | `convex/users.ts:228-237` | Account deletion doesn't clear `evenings.creatorId/creatorName`. |
| B14 | `convex/devices.ts:18`, `http.ts:43,90`, `users.ts:67` | They call `getAuthUserId` directly, skipping the ban check in `authUserId`, so a banned account counts as signed in and can register devices. |
| B15 | `src/screens/manage/pin.tsx:24-39` | `Typed` is seeded once from `useState(value)`. After a map tap, typing sends the stale other coordinate and the pin jumps back. |
| B16 | `src/components/avatar-stack.tsx:43` | `key={i}`, so the wrong bubble fades when someone leaves. Key by name. |
| B17 | `src/screens/manage/admin/index.tsx:144-151` | On wide web, an empty "Bereiche" card renders and the links row is lost. |
| B18 | `src/screens/manage/content/events.tsx:156-162` | The week swipe uses raw touch events and checks only dx, so a vertical scroll can flip the week. Use a pan gesture like `picks.tsx`. |
| B19 | `src/components/preview.tsx:164-234` | `DealPreview` still shows the old flat design, not the `DealBox` ticket, so the dashboard preview no longer matches what guests see. |

## 2. Behaviour drift: same question, different answers (latent bugs)

| # | Topic | Drift | Fix |
|---|---|---|---|
| D1 | "What's on" | `feed.ts:42 eventsIn` includes multi-day events that are still running. `surprise.ts:60`, `drop.ts:199`, `hype.ts:63,189` and `again.ts:40` only see events that start inside the window, so a festival shows in the feed but not in Surprise, Drop or hype. | Route all of them through `eventsIn`. |
| D2 | Age-unsafe categories | `site/hero-proofs.ts:11,20` drops an event if *any* category is adult. `site/picks-filter.ts:10,14` keeps it if *any* category is non-adult. `lib/surprise.ts:339` has a third set (bar, beergarden, **cafe**). | One `ADULT_CATEGORIES` and one `isAllAges()` in `convex/lib/age.ts`. |
| D3 | Euro | `utils/format.ts:22` gives "6,50 €". `structured-data.ts:12` and `convex/card.tsx:32` give **"6,5 €"** (visible on share cards and in SEO). `money.ts:8 formatEuro` used for display (`deal-box.tsx:183,187`, `preview.tsx:174`) gives "6,00 €". "Free" is spelled `t('feed.free')` in one place and `'kostenlos'` (`card.tsx:61`) in another. | One pure `euroText(cents)` in `convex/lib`. Keep `formatEuro` for input fields only. |
| D4 | Walk minutes | `utils/near.ts:43`: 83.3 m/min, rounded. `lib/surprise.ts:132`: 80 m/min, rounded up. | One `WALK_M_PER_MIN` and one rounding rule. |
| D5 | Event end when unknown | 3 h (`lib/weather.ts:13` `DEFAULT_EVENT_MS`, live, feed, hype), 6 h (`lib/drop.ts:36`, `lib/visits.ts:105`, `lib/plan.ts:66`), 2 h (`lib/surprise.ts:213`), 1 day (`lib/manage.ts:89`, `utils/manage-dates.ts:66`), and 3 h inline (`manage/content/event.tsx:242`). The pattern `endsAt ?? startsAt + X` is inlined 8 times. | `endOf(e)` in `lib/time.ts`, with a named constant for each deliberate variant. **Needs a product decision.** |
| D6 | 06:00 night cut | 15+ implementations: `lib/redeem.ts:53 nightOf` (string) and `lib/evening.ts:53 nightOf` (object) share a name. `lib/plan.ts:7,114 isTonight`, `lib/again.ts:35`, `lib/visits.ts:50`, `lib/time.ts:58,73,82,97`, `manage.ts:211`, `weather.ts:50`, `feed/filters.ts:30,59,66`, `site/board.tsx:229`, `surprise/start.ts:14`, `plans/index.tsx:225`, `manage/home.tsx:29`, `evening/index.tsx:130` and `vote/index.tsx:90` (the last two use the locale-fragile `formatLong().split(',')[0]`). The wall-clock style (`h<6`) and the `ms-6h` style **disagree on DST nights**. | One `nightOf(ms,tz)` in `lib/time.ts`. Rename evening's to `nightClock`. |
| D7 | Time strings in push and email | "9:00" (`lib/hours.ts:75`, `lib/changes.ts:28`, plus its own `WEEKDAYS` "Sa") vs "09:00" (`lib/reminder.ts:106`, `lib/deals.ts:19`) vs "Sa., 20:00" (`plans.ts:270`, `card.tsx:31`, `rounds.ts:511`). | `deTime` / `deWhen` in `lib/time.ts`. |
| D8 | Today/tomorrow labels | `feed/filters.ts dayOptions` shifts before 06:00. `share/index.tsx:109` uses the calendar day, so at 01:00 the two say "Heute" for different days. | Shared `nightName(offset, now)`. |
| D9 | Email check | `lib/report.ts:22` accepts a 1-char TLD. `lib/waitlist.ts:5` requires 2 or more. `reports.ts:65` lowercases inline instead of using `normalEmail`. | One `isEmail` and `normalEmail`. |
| D10 | Unknown opening hours | Counted as closed in `feed.ts:240`, open in `plans.ts:142` and open in `lib/again.ts:51`. | Confirm the intent and name the rule. **Needs a product decision.** |
| D11 | Image link | `manage/admin/place.tsx:51` uses `startsWith('https://')`, while `manage/image.tsx:46` uses the `isImageLink` regex. | `isImageLink` in both. |
| D12 | Text fold | `lib/osmHours.ts:57 norm` drops "ß" instead of mapping it to "ss", so "Weißes Haus" ≠ "Weisses Haus". Other copies: `lib/search.ts:5 fold` (canonical), `lib/requests.ts:5 plain`, `lib/town.ts:4 core`, `feed/place-sheet.tsx:21`. | Build all of them on `fold`. |
| D13 | Salt default | `lib/device.ts:9` uses `?? ''`; `lib/bans.ts:10` and `rateLimit.ts:43` pass a possibly undefined salt. | One `saltedHash`. |
| D14 | Push token | `live/round-live-sync.tsx:22-28 grantedToken` reimplements `utils/push.ts:19-25 expoToken` but **skips creating the Android `default` channel**. | Export `grantedPushToken()`. |
| D15 | Round URL | `convex/rounds.ts:34 roundUrl` builds `/e/<event>?round=`, while the client says every round lands on `/r/<id>`. | One `paths.ts` used by both sides. |

## 3. Backend performance (Convex)

### High
- **`feed.ts:42-53` `eventsIn`** (the hottest public query) also reads up to 1000 rows from the previous 7 days, just to find a few multi-day events. **Fix:** an `endsAt` index such as `by_city_status_end`, or a small table of long-running events. Halves the reads on every feed run.
- **`feed.ts:251-257` `feed.places`** runs `activeDeal` for up to 1000 places before cutting to 30, and subscribes to all of them. **Fix:** store `activeDealId`/`hasDeal` on the place, or rank first. About 1000 queries become about 30.
- **`places.ts:438`** the place page reads every city event in the next 14 days and keeps only this place's, so it re-runs on any event change in the city. **Fix:** an `events.by_place_start` index.
- **`surprise.ts:69-72`** runs `activeDeal` for each of 200 places, plus `walksOf` per place (`walks.ts:383`): about 400 reads per build.
- **`lib/surprise.ts:208-324`, the evening engine:** `top()` re-runs `f(m)` on every comparison. `value → deal()` loops over quarter hours, calling `dealValidAt → wallClock` (Intl `formatToParts`) each time. `classify` filters all forecast rows on every call (`surprise.ts:130`). `key()` sorts categories inside an O(n²) loop. **Fix:** cache `value` per candidate, compute `f` once, precompute the category key, cache `classify`.
- **`weather.ts:58-62`** deletes and re-inserts about 72 rows per city every hour, so the feed, `weather.tonight` and `surprise.build` all re-run every hour. **Fix:** upsert by `(cityId, hour)`, skipping unchanged rows (as `walks.save` already does).
- **`notify.ts:98-104` `unread`** filters `readAt === undefined` after `by_user`, so it scans the user's whole history. **Fix:** an index `['userId','readAt']`.
- **`crew.ts:54-81` `crewOf`** awaits `votesOf` for up to 60 plans one at a time. It's used by 8 functions. **Fix:** `Promise.all`, and compute it once per mutation.
- **`crew.ts:133-156` `signals`, `:316-348` `upcoming`, `follows.ts:80-86`** loop over 50 members one at a time with several queries each. `upcoming` re-reads the same plan once per member (`:331`). **Fix:** `Promise.all`, a plan `Map`, and one `follows.by_place` read intersected with the crew.
- **`admin.ts:38-49` `allPlaces`** (used by 5 admin queries) reads 1000 places and filters `pendingChange`/`awarenessPending`/stale in memory. The hourly hype patches to places make every admin view re-run. **Fix:** indexes for `pendingChange`/`awarenessPending`, and `by_city_status`.

### Medium
- `cities.ts:14-38` (public `cities.list`) reads 1000 places per city just for the town `listed` flags, and re-runs hourly. Precompute the flags.
- `admin.ts:455-488` `organizers`: 400 queries and about 40k docs just for counts.
- `changes.ts:42-71` `audience`: one sequential `votes`/`roundMembers` query per plan or round.
- `hype.ts:174-179` reads every `homeReminders` row hourly plus one `pushTokens` lookup each; store `userId`. `hype.ts:107-111,217-223` run sequential per-round `collect()`s. `:185-192` re-reads places and events already read at `:60-65`. `:213` loops over votes per plan; group them once.
- `live.ts:33-43` `rounds`: no upper time bound, and sequential host and member reads per round.
- `feed.ts:193-198` returns 1000+ full rows for `week`, and `townName` runs a `db.get` per row with no cache (`:91,104`).
- `reports.ts:117`: every venue dashboard subscribes to 200 open reports and runs `targetOf` on each. Store `organizerId`.
- `series.ts:203-211` `retire` reads 1000 plans and 1000 lists, plus one `rounds.by_event` query per event in a loop. `series.ts:174-176` runs `eventOn` per date; use a Set. `:229-233` runs `eventChanged` sequentially.
- `redemptions.ts:351-356` `cleanupClaims` re-reads the same 1000 rows every day (no lower bound). `:375-379` does one `db.get(deal)` per row; reuse `byId` (`:43`). `:320-329` `staffLive` reads 5000 rows to find the few live ones.
- `rounds.ts:278` `get` → `stateOf` re-reads the event, members, says and names it already loaded. `visibleIds` (`:86-88`) loads users that are read again at `:170,178,230-234,656`. `:595-598` sends one `runAction(apns)` per target, sequentially.
- `plans.ts:220-248` `mine`: the city is re-read per plan, `own`/`voted` are read one after the other, and `lock` reads the votes twice (`:263` and `:112`).
- `admin.ts:276-287` and `adminContent.ts:105-111` (duplicates of each other) query one status at a time.
- `admin.ts:418-452` `approveAllFrom` runs `decide()` per item, so the venue gets N activity rows and N notices, and it takes from the global first 200.
- `taste.ts:195-207`: sequential `db.get` calls. `lib/bans.ts:70-79` reads 3000 rows for unban. `walks.ts:56-60` runs one `runMutation` per place. `stock.ts:52-60` re-reads docs it already has.

### Low
- More awaits that should be `Promise.all`: `alerts.ts:70-72,81-88,96`, `events.ts:22-23`, `hype.ts:146-155`, `attest.ts:36-38`, `rounds.ts:635-642`, `lib/device.ts:14-23`, `redemptions.ts:65-66`, `users.ts:175-191`, `reports.ts:28-31`.
- `crew.ts:377-380` `again` runs `matesOf` 3 times; one `by_pair` read is enough.
- Unbounded `.collect()`: `plans.ts:323,404`, `users.ts:197,203`, `lib/notify.ts:39`, `weather.ts:68`, `walks.ts:17-21`.
- `.filter` + `take(n)` after an index, which scans until it finds n matches: `notify.ts:70`, `requests.ts:36`, `lib/access.ts:92`.
- O(n²) map build `[...(map.get(k) ?? []), r]` at `lib/alerts.ts:49` and `lib/plan.ts:39`.
- `lib/hours.ts:23` builds a `Date` and calls `toISOString` per day on every call.
- Index hygiene: `securityEvents.by_kind_at` (`schema.ts:599`) is **unused**. Prefix-redundant: `places.by_city` (`:109`, 7 callers → `by_city_status`), `devices.by_key`, `redemptions.by_user`.
- `adminContent.ts:146,313` re-collects cities. `admin.ts:93` re-reads a place. `manage.ts:380,513` loads 50 places or re-reads one for a single name.
- `plans.ts:392-421` plan `cleanup` also purges rateLimits, auditLog and redemptions; split that into a `retention` cron.

## 4. Client performance (React Native and web)

React Compiler is on (`app.json:135`), so missing `useMemo`/`useCallback` mostly doesn't matter. **The exception is about 10 functions that disable `react-hooks/exhaustive-deps`: the compiler skips those** (`use-home.ts`, `use-legs.ts`, `day-strip*.tsx` and others).

### High
1. **Plan tray re-renders every card.** `usePlanTray()` (`utils/plan-tray.ts:42`) returns the whole array. Every card (`feed/event-card.tsx:138,273,336,405,470,542`) and `Feed` (`feed/index.tsx:102`) subscribe to it, so one tap on + re-renders every mounted card about twice. **Fix:** `useInPlan(id)` via `useSyncExternalStore(sub, () => tray.includes(id))`, and give `Feed` just an "is open" boolean.
2. **Feed `FlatList`** (`feed/index.tsx:301-516`): `renderItem`, `keyExtractor` and `contentContainerStyle` are inline, `FeedRow`/`PickCard`/`LeadCard` aren't memoized, and `windowSize` and `initialNumToRender` aren't set. **Fix:** `memo(FeedRow)` (its props are already stable) and set the list props.
3. **Each card runs about 15 hooks:** `useCity()` (a query, an effect, `useNear`, `useHomeStop`) just for an iOS long-press "Maps" label, plus `useNearText`, `useLiveLabel` and `useDealState`. Convex shares the subscriptions, so the cost is hook and render work, not network. **Fix:** read the city lazily in `mapsTo` from the store snapshot, and lift the live and deal maps into `Feed` context. Also, `use-tonight.ts:32` freezes the hour per card at mount, so cards end up with different query args.
4. **Tips read the keychain on every render.** `utils/tips.ts:158-162,207-212` `useTip` → `learned()` → `SecureStore.getItem` (synchronous) runs per card (`event-card.tsx:539`) and per `TipSpot`, and `claim`/`release` re-run every subscriber. **Fix:** a module `Map` that writes through on change.

### Medium
- `manage/content/shared.tsx:20-24` `usePlaces` subscribes to the whole `manage.home` (200 events and 50 deals per place) just for `.places`, for every event, deal and series form. **Fix:** an additive `manage.places` query.
- `manage/admin/place.tsx:221-231` loads 200 places to edit one, and anything past 200 shows "not found". **Fix:** `adminContent.place`.
- `manage/activity.tsx:84-85` subscribes to `manage.home` and `series.list` just to route notices. Set `targetKind` server-side.
- `manage/admin/content.tsx:331-345`, `users.tsx:52`, `organizers.tsx:267`: up to 200 rows via `.map()` in a ScrollView. Each row gets a `StaggerIn` (a shared value plus animated style) even past `stagger.max`.
- `components/touchable.tsx:22,33-39`: press feedback goes through `setState`, so every press re-renders the component (it's the base pressable everywhere). Move it to Reanimated on the UI thread.
- `components/event-map.web.tsx:81-122`: any change to the pins or focus rebuilds every marker and replays every pop-in. Diff by id.
- `app/_layout.tsx:23,25`: the native startup loads the invite screen (with `manage/page` and `sign-in`) and the web-only `site/lost` (the whole site shell, motion and expo-image). Move them into platform files or lazy-load them.
- Intl formatters built per call: `utils/near.ts:44` (per card render), `components/hours.tsx:41-42` (twice per row), `components/form.tsx:334-335`, `live/heimweg-store.ts:14-15` (same as `formatTime`), `manage/content/program.ts:24` (per row in `events.tsx:122`), `manage/content/series.tsx:55`, `site/week.tsx:40`.
- `manage/content/events.tsx:104-106` filters and sorts every event 8 times per render. `site/board.tsx:159` `boardList` runs on every render, including the per-minute tick, over 1000 events.
- `manage/organizers.tsx:107-108` loads all `adminStats` and 100 audit rows to show one line and 8 rows. `manage/home.tsx:131-133` loads a full place and 100 events for two booleans.

### Low
- `plans/index.tsx:155-211` runs `byState` 4 times per render, and the 60 s tick re-renders the whole tab.
- `feed/index.tsx:269` runs `firstEventRow` on every render. `day-bar.tsx:61` runs 8 date formats per render. `search/index.tsx:124` builds the header on every render. `redeem/live.tsx:108`: a 1 s tick re-renders the whole screen; isolate the clock.
- `constants/theme.ts:516-518` `useStackScreenOptions` creates a new object on every render under Reduce Motion.
- `i18n/index.ts:6-9` loads both locales eagerly, including about 105 KB of manage and site strings the consumer app never shows (small cost).

## 5. Duplication: one canonical helper per purpose

Each line below is one helper to create or keep. Callers that should move to it are listed with it.

### Time (`convex/lib/time.ts`, imported by both sides)
- **`CITY_TZ`**: `'Europe/Berlin'` appears in **19+ files**. Client: `utils/format.ts:5`, `components/hours.tsx:23`, `hooks/use-tonight.ts:17`, `hooks/use-share-plan.ts:16`, `crew/tonight.tsx:25`, `feed/filters.ts:17`, `plans/cards.tsx:36`, `plans/again.tsx:22`, `redeem/offer.ts:9`, `redeem/live.tsx:38`, `site/board.tsx:23`, `site/hero.tsx:29`, `site/motion.tsx:43`, `surprise/index.tsx:50`, `utils/structured-data.ts:3,92`, `utils/calendar.ts:17`, `live/heimweg-store.ts:14`, `manage/content/program.ts:23`. Server: `crew.ts:22`, `rounds.ts:24`, `transit.ts:35`, `seed.ts:17`, `card.tsx:31,97`, and the fallbacks at `changes.ts:91`, `manage.ts:208`, `plans.ts:270`. Better still: use `city.timezone`, which every city already has.
- **`MIN`/`HOUR`/`DAY`**: `DAY` is declared 18 times in 4 spellings and `HOUR` 18 times, plus 30+ inline `86_400_000`/`3_600_000` in rate limits and TTLs (`email.ts:33`, `crew.ts:173`, `transit.ts:89,145,166`, `funnel.ts:32`, `ago.ts:1-3`, `manage/drop.tsx:34`, `manage/home.tsx:29`, `hero-proofs`…).
- **`nightOf`**: see D6. **`endOf(e)`**: see D5. **`deTime`/`deWhen`**: see D7. **`addDays`**: `lib/redeem.ts:55` and `lib/series.ts:27`.
- **`hhmm`**: `lib/reminder.ts:105`, `lib/deals.ts:19`, `lib/changes.ts:28`. The HH:MM regex is at `lib/manage.ts:62` and `lib/series.ts:25`. Zero-padding is at `manage-dates.ts:3`, `form.tsx:329`, `lib/hours.ts:73`, `adminContent.ts:178`. `form.tsx:331 localIso` is the same as `toYmd + 'T' + toHHMM`.
- **`weekdayName(iso, style)`** in `utils/format.ts` (7 copies with 3 indexing conventions): `format.ts:27`, `hours.tsx:41`, `manage/content/series.tsx:55`, `site/week.tsx:40`, `lib/changes.ts:22`.
- **`localDate`** (`lib/series.ts:70`) is duplicated by `manage/content/program.ts:23 cityDate`. `visits.ts:383` filters a Berlin-night field with a UTC date.
- **`queryClock(step)`**: hour rounding is written 8 times (`app/+middleware.ts:15`, `app/p/[id].tsx:11`, `convex/card.tsx:173`, `round/parts.tsx:55`, `live/round-live-sync.tsx:48`, `crew/index.tsx:104`, `plans/index.tsx:127`, `hooks/use-tonight.ts:31`).
- **`useNow(stepMs)`**: a ticking clock is written 6 times (`components/deal-box.tsx:51`, `live/round-live-sync.tsx:39`, `event/program.tsx:26`, `plans/index.tsx:110-125`, `surprise/index.tsx:83-90`, `redeem/live.tsx:106`).
- `startsAt < now - 6*HOUR` is inlined at `lists.ts:162` and `rounds.ts:649`; call `isOver`.

### Geo
- **`metersBetween`** (`utils/near.ts:9`, already imported by convex): `lib/town.ts:32 metersApart` is an identical haversine. `lib/osmHours.ts:71 metres` and `lib/surprise.ts:122 meters` are the same equirectangular formula. `utils/map-pins.ts:38` defines its own `EARTH_M`.
- **`mapsQuery`**: the maps query is built 5 ways (`event-card.tsx:113-114` `mapsTo`, `plans/cards.tsx:72`, `place/index.tsx:50`, `hours.tsx:50`, `event/index.tsx:83`). `utils/share.ts:39-45 openTransitRoute` is a subset of `openRoute(...,'transit')` (`:49-56`, where `_toName` is unused).
- **`DEFAULT_CITY.name`**: the `'Chemnitz'` fallback appears 13 times, mixing `??` and `||` (`app/p/[id].tsx:16`, `feed/index.tsx:117`, `feed/event-card.tsx:114`, `home/index.tsx:129,251`, `manage/links.tsx:94`, `manage/admin/links.tsx:28`, `vote/about.tsx:42`, `site/get.tsx:57,63`, `app/get.tsx:6`, `convex/card.tsx:101,177`, `convex/cities.ts:82`).
- MapLibre loader guard: `event-map.android.tsx:15-17` and `pin-picker.android.tsx:110-112`.

### Money and age
- **`euroText`**: see D3. **`firstTier(deal)`**: `[...deal.tiers].sort()[0]` at `event/index.tsx:153` and `place/index.tsx:86`. `manage.ts:104-124 dealOut` re-sorts and re-caps, which `publicDeal` already did.
- **`ageOf`** (`lib/social.ts:10`) is inlined at `redemptions.ts:164-165`, `visits.ts:630-632` and `drop.ts:256`. The "no push under 16" rule is written 3 times (`drop.ts:256`, `follows.ts:163-166`, `visits.ts:632`). `>= 18` is inlined at `follows.ts:165` and `plans.ts:76`; use `isAdult`.
- **`ADULT_CATEGORIES`**: see D2.

### Auth and access (`convex/lib/access.ts`)
- **`optionalUser(ctx)` / `authUser()` returning the document**: `authUserId` + `db.get` reads the user twice in 13 places (`crew.ts:88,122,218,302`, `follows.ts:75`, `less.ts:65`, `live.ts:29`, `manage.ts:185`, `rounds.ts:140,208,632`, `plans.ts:65`). `users.ts:84-106` reads it 3 times.
- **`requireAdmin`** is spelled out by hand at `links.ts:57-58,150-151`.
- **`gateManager` + `limitCreates`**: `manage.ts:26-43` and `series.ts:65-84,279`.
- **`membershipOf(userId, orgId)` + a `by_user_organizer` index**: 5 copies (`lib/access.ts:89-93`, `requests.ts:207-211`, `team.ts:110-114,129-133,135-139`).
- **`owns`/`Viewer`** are identical in `evenings.ts:22,32` and `plans.ts:82,97-101`, and overlap `lib/visits.ts:98-100 wentAlong`.
- **`blocked(a,b)`** ("removed from crew either way") is written 5 times: `crew.ts:79,205,382,412`, `live.ts:17`.
- **`isLastOwner`**: `manage/team.tsx:73` reimplements `lib/team.ts`. Role literals are repeated in `manage/team.tsx:29`. `activity.tsx:83` and `home.tsx:172,179` use `role !== 'staff'` instead of `roleCovers`.
- **`revokeAllSessions`**: `users.ts:212-217` and `lib/bans.ts:43-48`.
- **`INVITE_TTL`**: `adminContent.ts:26` copies `team.ts:12`.

### Convex data access
- **`cityBySlug` / `requireCity`** (`lib/city.ts`): 13 inline `cities.by_slug` lookups (`adminContent.ts:32-43`, `drop.ts:26-37`, `evenings.ts:70`, `feed.ts:150,226`, `links.ts:77`, `cities.ts:81`, `requests.ts:64,107`, `search.ts`, `seed.ts`, `surprise.ts`, `weather.ts`, `reports.send`). The error codes drift: 'unknown city', 'no city', or null.
- **`dealAt(ctx, placeId, ms, tz)`**: `activeDeal` + `dealValidAt` is written about 12 times (`drop.ts:319`, `evenings.ts:137,140`, `events.ts:56`, `feed.ts:172`, `lists.ts:167`, `plans.ts:143,177`, `search.ts:75`, `surprise.ts:150,155`).
- **`publishedItem(ctx, {kind,id})`**: `drop.ts:40 resolve`, `evenings.ts:36 itemOf`, `lists.ts:33 checkItem`, `:41 previewItem`, `:153-163`.
- **`eventCard(ctx, event, city)`** (event + place + deal + `eventRow`): `drop.ts:313-320`, `evenings.ts:134-140`, `lists.ts:163-168` (which re-reads the city per event), `events.ts:22-25,56`, `feed.list`.
- **`cached()`** (`adminContent.ts:46`) should move to lib and be used by `admin.ts:33 nameOf` and `awareness.ts:27-31`.
- **`eventOut`/`dealOut`/`seriesOut`/`pendingQueue`/`eventFormFields`**: the clones are `admin.ts:114-120` = `adminContent.ts:351-357` = `manage.ts:77-87`, `admin.ts:131-140` = `adminContent.ts:398-407`, `admin.ts:158-174` = `adminContent.ts:454-470`, and `admin.ts:61-78,424-436` = `adminContent.ts:128-144`.
- `adminContent.ts:286-291,372-377,428-436`: repeated list-arg shapes; use a `listArgs(status)` builder.
- `checkPlaceFields`/`checkOrganizerFields`: `admin.ts:534-535` and `adminContent.ts:504-505,606-608,636-638`.
- `editableDrop`: `drop.ts:144-147,157-159,171-173`. `needActive`: `series.ts:350-356` and `372-378`. `legArgsOk`: `transit.ts:264` and `:285`. `reminderFields`: `homeReminders.ts:40-49` and `119-128`.
- Repeated index shapes worth a helper: `roundMembers.by_round` 6 times (`membersOf` exists, but `hype.ts:109,219`, `live.ts:39`, `changes.ts:65` and `visits.ts:559` inline it), `memberships.by_user` 9 times, `votes.by_plan_guest` 7 times, `plans.by_token` 3 times.
- Validators: `setting` is defined 4 times (`schema.ts:8`, `admin.ts:31`, `adminContent.ts:27`, `manage.ts:23`). `manage.ts:473-499 dealFields` duplicates `schema.ts:166-193`. `series.ts:26-65` re-declares fields and the `Input` type (use `Infer`). `weather.ts:15-22`, `stock.ts:13-20` (= `imageFields.stockImage`), `manage.ts:133 imageArgs` (pick from `imageFields`, which is the export knip flags). The `mode` union is at `transit.ts:137` and `schema.ts:675`. The `Mode` type is declared 3 times (`lib/transit.ts:158`, `lib/evening.ts:12`, `lib/surprise.ts:11`). `Vibe` is declared 3 times (`lib/surprise.ts:9`, `surprise.ts:39`, `screens/surprise/index.tsx:42`). Hype weights: `surprise.ts:22-25` and `lib/rank.ts:10`. `IMAGE_TYPES`: `utils/pick-image.ts:6` and `lib/images.ts:14`. Category lists: `manage/place.tsx:27` and `content/shared.tsx:173`, while the canonical one is `feed/filters.ts:107`. `SETTINGS`/`options()`: `content/shared.tsx:174,181` and `manage/place.tsx:28,32`.

### Text, tokens and mail
- **`newToken`**: `lib/plan.ts:47` and `lib/waitlist.ts:8` are identical. The client UUID fallback is copied in `utils/guest.ts:36` and `device.ts:17`. **`isToken`**: the regex is repeated at `plans.ts:241`, `visits.ts:88`, `lib/plan.ts:59`, `evenings.ts:161,167` and `team.ts:14`.
- **`text()`** (`lib/manage.ts:7`, trim, collapse and length) is redone at `lib/plan.ts:52`, `lib/social.ts:84`, `lib/drop.ts:23`, `users.ts:86-87` and `requests.ts:18`.
- **`firstName`**: `hooks/use-me.ts:14` and `lib/social.ts:7`.
- **`hashString`** (client): `components/media.tsx:35` and `avatar-stack.tsx:20-23`.
- **`mailTo`** (`requests.ts:132`) should move to `lib/mail`. The `scheduler.runAfter(email.deliver, …)` call is repeated at `notify.ts:208-223,245-254`, `reports.ts:49-67` and `waitlist.ts:16-42`.
- **`sendExpo`**: `homeReminders.ts:247-269` and `notify.ts:174-197` (the same loop, `Ticket`, `EXPO_PUSH_URL` and `CHUNK`). `EXPO_PUSH_URL` is also at `rounds.ts:25`, and the Expo token regex at `notify.ts:24` and `rounds.ts:549`.
- **`fetchChecked`**: `links.ts:257-279` and `mirror.ts:76-91`. `links.ts` **lacks the `res.url` re-check** that `mirror.ts` has.
- `drop.ts:14-17`: a stale `makeFunctionReference('notify:pushToUsers')`; use `pushTo`.
- **`http.ts` `postRoute()`**: the catch→status mapping is copied (`:43-52`, `:90-99`), there are 3 copied OPTIONS routes, and bad-JSON handling differs per route (`/report` returns 'bad json' for a bad `kind`, `:81`).

### Client UI and hooks
- **`errorCode(e)`** in `utils/manage-error.ts`: `e instanceof ConvexError && typeof e.data==='string'` is inlined 9 times (`redeem/offer.ts:58`, `round/action.ts:39`, `list/index.tsx:46`, `site/venue-form.tsx:76`, `site/waitlist.tsx:49`, `use-share-plan.ts:55`, `crew/index.tsx:211`, `home/index.tsx:210`, `sign-in.tsx:230`). The error-key mapping is at `manage-error.ts:6` and `round/action.ts:10`.
- **`useRun`** (it calls itself "the one way") is hand-rolled again in `sign-in.tsx:152-181,213-234`, `use-share-plan.ts:24-60`, `site/waitlist.tsx:21` and `site/venue-form.tsx:33-38`.
- **`useShareLink()`** (share, plus a toast if the link was copied) is written 8 times: `event/index.tsx:59`, `evening:141-144`, `list:311-314`, `plans/cards.tsx:133-136`, `vote/index.tsx:104-108`, `manage/place.tsx:78-84`, `manage/team.tsx:67-70`, `manage/organizers.tsx:64-81`. `share/index.tsx:197`, `event-card.tsx:119,126` and `cards.tsx:320` **drop the result, so on desktop web nothing says the link was copied**.
- **`useGoBack`** (= `useGoBack`, `components/sheet.tsx:14`): `canGoBack() ? back() : replace('/')` is written 7 times (`drop:90`, `evening:165`, `round/page:76`, `setup:377`, `surprise:336`, `vote:113`, `app/auth/app.tsx:16`).
- **`deviceValue<T>()`** store helper: `use-age.ts:11-30`, `use-home.ts:9-28`, `use-near.ts:118-127`, `use-city.ts:18-31`, `tips.ts`, `plan-tray.ts`. **`askOnce()`** session cache: `use-home.ts:31-79` and `use-legs.ts:94-165`. **`store.json(key, fallback)`** (8 copies: `use-heimweg.ts:23`, `use-seen.ts:13`, `plans/fixed.ts:9`, `guest.ts:56,66,79,96`). `guest.ts:107 notifiedNoHours` has **no try/catch**, so a corrupt value throws.
- **Storage roles:** UI keys (tips, near, city, appearance, language, haptics, opened, homeReminders, heimweg and round saves, noHours, nudge) live in the keychain (`guest.ts:27-30`), although `app-store.ts` (sqlite kv) exists for UI state. The web storage branch is duplicated in `guest.ts:27` and `app-store.web.ts`.
- **Detail page:** the hero `Media` ternary, `still`/`tint`, the sticker block and the cancelled eyebrow are copied across `event/index.tsx:122-229`, `round/page.tsx:156-192` and `place/index.tsx:74-129` (the biggest clone, 59 lines). Make `DetailHero`, `DetailStickers` and `CancelledLine` in `components/detail.tsx`. `DetailState`'s not-found back action is passed by hand 5 times.
- **Cards:** `plans/cards.tsx:291-325 RailPoster` is about the same as `feed/event-card.tsx:387-441 PickCard`, and `eventHref` is defined in both. Inside `event-card.tsx`: the meta line is at `302-309`, `510-517` and `preview.tsx:76-84`. The deal line is at `248-258` and `594-603`. The badge facts are at `312-321` and `364-370`. `categoryWords` is written 3 times (`event-card.tsx:94`, `event/index.tsx:70`, `preview.tsx:132`). **Make `EventMeta`, `DealLine` and `RailCard`.**
- **Deal ticket:** `DealTicket` and `DealTiers` should be extracted from `deal-box.tsx:105-252`. `preview.tsx:195-228` copies the tier rows.
- `SaveShareRow`: `surprise/index.tsx:409-420` and `evening/index.tsx:240-254`. `WebHomeMark` (`BrandMark size={112}` and the link block): `evening:189`, `list:248`, `vote:145`. The `interests` derivation: `feed/index.tsx:156` and `plans/index.tsx:190` (move it into `use-me`).
- **Manage forms:** `Submit` (`admin/panes.tsx:167-177`) is rebuilt 6 times (`rank.tsx:62-68`, `join.tsx:80-87`, `image.tsx:79-87`, `links.tsx:99-105`, `team.tsx:144-156`, `organizers.tsx:156-168`). `PlaceFields`: `place.tsx:109-128` and `admin/place.tsx:57-86`. `SegmentedRow` appears about 8 times. `SkipButton`: `events.tsx:123-131` and `series.tsx:229-237`. `VenueFilter` (MenuPill): `content.tsx:273-279`, `log.tsx:74-80`, `admin/place.tsx:134-140`. The list/detail wrapper: `content.tsx:366-377`, `organizers.tsx:292-303`, `drop.tsx:285-296`. Approve/reject: `queue.tsx:84-100` and `147-181`. `dots`: `content.tsx:59` and `queue.tsx:34`. Destructive button in a padded View: 4 times. `'99+'`: twice.
- **Site:** `SiteHero` is copied in `get.tsx:52-63`, `lost.tsx:30-42`, `venues.tsx:45-61` and `site/index.tsx:92-101`. `hero.tsx:344-349` reimplements `Cta`. `venue-screens.tsx:13` imports `StatTile` from `manage/page`; move it to `components`.
- **Components:** the `selectFade` style is copied 5 times (`chip.tsx:17`, `day-strip.tsx:94-98` inside the loop, `form.tsx:244`, `menu-pill.tsx:25`, `segmented.tsx:46`). `useRevealStrip`: `day-strip.tsx:42-105` and `day-strip.android.tsx:187-223`.
- **Live Activities:** `heimweg.ios.ts` and `round-live.ios.ts` share about 60 lines (loader, register/bake, factory, find, watch, supported, push-token wait), so make a `liveActivityKit<P>()`. Push data decoding is at `heimweg-core.ts:66-78` and `round-core.ts:53-63`. The round store load/save is copied in `round-live.ios.ts:23-24` and `round-live.android.ts:14-15`. (The `*-activity.tsx` clones are intended, because of the `'widget'` directive.)
- **Layering:** screens import shared things from other screens (`addToPlan`, `ShareButton`, `useRoute`, `categoryWords`, `entranceName`, `TZ`), and hooks and components import from screens (`use-me.ts:4`, `use-tonight.ts:12`, `preview.tsx:17 CardFrame`, `round-live-sync.tsx:9`). Move these down into `components`/`utils`.
- **Scripts:** `scripts/lib/chrome.mjs` for the Chrome/CDP boilerplate in `site-shot.mjs:18-53` and `ux-drive.mjs:28-89`. Only ux-drive sets the Berlin timezone and touch.

### i18n
- de and en have the same 2,388 keys. Probably unused (grep before deleting): `map.hero`, `event.venue`, `account.deleting`, `manage.admin.loading`, `manage.content.upcoming`, `manage.content.past`, `links.edit.hidden`.
- Duplicate values: the generic error text appears 5 times (`plans.actionError`, `manage.error.generic`, `social.rounds.error.generic`, `social.lists.error`, `site.wait.error`). `near.walk` = `live.walk` = `surprise.leg.walk`. `common.notFound` = `manage.error.notFound`. `manage.error.notSignedIn` = `signedOut`. `app/p/[id].tsx:13` hardcodes a German plural.

## 6. Dead code and dependencies

- **Delete:**
  - `components/near.tsx:23 Distance`.
  - `components/screen-title.tsx:18 useTitleInset`.
  - `feed/filters.ts:22,53-62 dateLabel` and `dateLine`.
  - `site/shell.tsx:323-360 Answers`.
  - `site/motion.tsx:127-168 Stickers` and `:201-251 Ticker`. This is the only Reanimated use in that file.
  - `onHeimwegPushToStartToken` and `heimwegPromoted`, in all three platform files.
  - The `SiteNav` `onBrand` param (`shell.tsx:237`).
  - `alerts.ts:34-37` `self.check`, and the stale by-name references in `alerts.ts` and `crons.ts:39-41`. Use `internal.alerts.*`.
  - `evenings.ts:114`: the `now` arg is unused.
  - `admin.ts:360`: a repeated `pendingChange` check.
  - `seed.ts:59`: `have` is unused.
- **Drop the `export` only** (used in their own file):
  - Screens: `event-card PEEK_AFTER/PlanToggle`, `share planText`, `surprise/timeline MODES`, `way-home MIN_EVENING_MS`, `HYPE_OPTIONS`, `REJECT_REASONS`, `OrganizerPane`.
  - Components and theme: `avatar-stack pictureFor`, theme `DISPLAY_FONT/BRAND_BODY_FONT(_BOLD)/categoryFamily/stackScreenOptions`.
  - Utils: `push pushPath`, `start SEEN_COOKIE`, `structured-data priceText`, `tips learned`, `clock CLOCK_STEP`.
  - Live: `round-core spotLine/hereLine/sayLine/ROUND_LABEL_KEYS`, `heimweg-core LABEL_KEYS/END_AFTER_MS`, `updateHeimweg` (Android uses it internally).
  - Schema: `schema.ts imageFields`, or better, use it (§5).
- **knip false positives (keep):** `mapPalette`, `mapPin`, `MAP_STYLE`, `icsFor`, `handleRoundPush`, `platformOf`, `EAGER_*`, `seenBefore`, `SHELF`, `LEAVE_BUFFER_MS` and `maplibre-gl` are all used by platform variants or tests. Teach knip about `.ios/.android/.web` entry points and `*.test.ts`.
- **Deps:** remove `expo-device` (it is not imported anywhere). Add the imported but unlisted `expo-file-system`, `expo-server` and `esbuild` to `package.json`.
- **Orphaned comments:** `event-card.tsx:111`, `feed/index.tsx:74-75`, `app/_layout.tsx:116`, `theme.ts:80-83`, `motion.tsx:40-43`, `sign-in.tsx:350` (documents a missing `fonts` prop).

## 7. Lint, theme, security and accessibility

- **ESLint errors:** `scripts/brand-assets.mjs:94` (`Buffer` is not defined) and `scripts/well-known.mjs:7` (destructuring `process.env`, ×2). Warnings: `site/city.tsx:13` (`onInk` is unused), `load-test.mjs:67,71`, `seed.ts:59`, and unused disable directives in `_generated`.
- **Security:** `/card` and `/og` (`http.ts:102-126`) render a PNG on every request with no per-IP limit, and `/card`'s `t` has no length cap. Add `ipHash` + `hit`, and slice `t`. Also see B14 (ban bypass).
- **Accessibility:**
  - `manage/home.tsx:291`: every deal switch is labelled "Aktiv". Put the title in the label.
  - `event-map.web.tsx:115`: pins react to Enter only, not Space.
  - The plan control's label differs between event (`plan.inPlan`) and place (`plan.remove`).
- **Theme rule ("all values from the theme") violations:**
  - `venue-screens.tsx:105-117`: hex-alpha string concatenation (`onDeal + 'CC'`).
  - Durations in `join-bar.tsx:15-17`.
  - Border widths of 1, 1.5 and 2 in `board.tsx:148`, `shell.tsx:397`, `motion.tsx:155`, `hero.tsx:191`, `media.tsx:162`.
  - `radius.xxl * 1.5`, in `city.tsx:22` and `features.tsx:46`.
  - Skeleton heights in `page.tsx:54-74`, `event-card.tsx:635-681` and `account/index.tsx:149`.
  - `aspect={1.6}` / `aspectRatio: 2` in `event-card.tsx:418,649,678`. The tokens `planCard.poster` and `detailArt` already exist.
  - Sizes for `BrandMark` 112 and `WavingHand` (56–160).
  - Map zoom 12.5/15, pin radius and stroke, `'Noto Sans Bold'` ×4.
  - Sticker tilts in `media.tsx:178,183` (`stickerTilt` exists).
  - `LIVE_TINT` (`heimweg-core.ts:27`) copies `brandPalette.accent`.
  - `minWidth: 64`, the touch target 44 in `app/auth/link.tsx:62` (use `touchTarget`), `maxFontSizeMultiplier={1.4}` ×3, and layout numbers in `admin/index.tsx:23-24`, `pin.tsx:15`, `panes.tsx:27-28`, `waitlist.tsx:24`.

## 8. Fix order

1. **Bugs B1–B5 and B14**, plus **drift D1, D2, D3 and D6**. These give wrong answers today.
2. **Hot-path performance:** plan tray / feed list (§4 items 1–4), `eventsIn`, `feed.places`, `places.ts:438`, `weather.store`, `notify.unread`, the crew loops.
3. **The `convex/lib/time.ts` bundle** (`CITY_TZ`, `MIN`/`HOUR`/`DAY`, `nightOf`, `endOf`, `deTime`) together with `euroText`, `metersBetween` and `isEmail`. One change removes about 100 duplicates.
4. **Backend helpers:** `cityBySlug`, `dealAt`, `optionalUser`, `membershipOf`, `gateManager`, `mailTo`/`sendExpo`, `publishedItem`/`eventCard`.
5. **Client helpers and components:** `errorCode`, `useNow`, `useShareLink`, `useGoBack`, `useInPlan`, `deviceValue`/`store.json`, then `DetailHero`, `EventMeta`, `DealTicket`, `Submit` and `SiteHero`.
6. Dead code, deps, lint and theme tokens.

Product decisions needed first: D5 (default event length) and D10 (are unknown hours open or closed?). Backend steps must stay compatible with older app builds (`docs/tech/RELEASE.md`). New queries and indexes are additive. Removing or renaming public functions is not.
