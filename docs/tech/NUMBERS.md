# Numbers: how many use mitda, who is online, what they do

Decided with the owner on 2026-11-30. Product: [../PRODUCT.md §11](../PRODUCT.md#11-metrics--gates-no-monetisation-before-gates). Shown under **Zahlen** in the admin area (`/manage/admin/numbers`, [ADMIN.md](ADMIN.md)).

**Rules.** Most people use mitda without an account, so everything counts installs, not accounts. No third-party tool, no event stream, no record of what one device did: the site promises "Keine Tracker, keine Analyse-Tools". The only row per device is `installs`; everything else is a count per day. Nothing here needs consent ([LEGAL.md](LEGAL.md)), and every device can switch it off ([below](#the-off-switch)).

## The beat: one row per install

`<Pulse />` (`src/components/pulse.tsx`, in the root layout, all platforms) posts `POST /pulse` (`src/utils/pulse.ts`) on app start, on every return to the foreground and while the app stays there, at most every 10 minutes, and right away when someone signs in or out. Body: install id, platform, app version, the region's slug; the access token only tells the server "an account is signed in".

`pulse.beat` (`convex/pulse.ts`) keeps one `installs` row:

| Field | |
|---|---|
| `key` | Its own salted hash of the install id (`'install:' + id`), not `devices.key`, so the two tables do not join by key. Not anonymous: someone holding the whole database could still match a signed-in install to its `devices` row by platform and near-equal `lastSeen` |
| `platform`, `version`, `city` | `ios` / `android` / `web`; the city only when it is a known slug |
| `account`, `accountDay` | Someone was signed in on the last beat (never who), and the last day that counted as `p_account`. A token the server cannot check (run out while the app slept) leaves `account` as it was |
| `firstSeen`, `lastSeen` | |

Limits per IP hash and hour: 3000 beats (over it: 429, the app ignores it) and 200 new installs (dropped silently). No counter per install: it would tie install and IP together for a day. The version is kept only when it looks like one (`1.2.3`). Rows go after 90 days unseen (`pulse.snapshot`).

The limits count on the real client IP, which Traefik hands on by default ([SECURITY.md](SECURITY.md) "Server").

Each beat compares the row's old `lastSeen` with now and bumps counters in `funnel` (`beatCounts` in `convex/lib/pulse.ts`, pure, tested):

| Step | `day` | Counted when |
|---|---|---|
| `p_day`, `p_day_<platform>` | the UTC day | first beat of the day |
| `p_account` | the UTC day | first beat with an account that day (`accountDay`), once |
| `p_new` | the UTC day | the row is new |
| `p_week` | that week's Monday | first beat of the calendar week |
| `p_month` | the 1st | first beat of the calendar month |
| `p_back1`, `p_back7`, `p_back28` | Monday of the week it was first seen | first beat 1 / 7 / 28 or more days after the first one |

So history is exact and survives the 90-day deletion: retention of a week = `p_backN` / that week's `p_new`.

**Online** = installs whose `lastSeen` is within 15 minutes. Not a live connection count.

## What people make

`pulse.snapshot` (daily, 00:10 UTC) counts the new rows of the last two days per table (two, so a deal claimed before midnight and activated after it still counts, and a missed run is made up) and stores them as `a_<key>`: `accounts` (users), `plans`, `votes`, `rounds`, `follows`, `redemptions` (activated only), `visits`, `evenings`, `reports`, `push` (push tokens), `opens` (sum of the day's open counters, [HYPE.md](HYPE.md)), and `a_planners` (different people who made a plan). It exists because rounds, plans and evenings are deleted later. Today's values are counted live. No existing mutation was touched.

## What people use

Things that write nothing are counted through the existing `POST /funnel` as `use_<step>` (`USE_STEPS` in `convex/lib/pulse.ts`), `use_<step>@<city>` with a known region. `trackUse(step)` (`src/utils/funnel.ts`) sends each step at most once per app session, so a count reads as "sessions that did this".

| Step | Where |
|---|---|
| `tabFeed` … `tabAccount` | `useTabUse` in each tab's screen, on real focus |
| `search` | a query became active |
| `filter` | `setFilters` (feed) |
| `mapPin` | a pin was opened |
| `shareItem` | `shareLink` (events, places, lists, evenings). A plan counts on its own, see below |
| `calendar` | `useAddToCalendar` |
| `route` | `openDirections` / `openInMaps` (every way into the maps app) |
| `surprise` | "Überrasch mich" opened |
| `dealOpen` | the redeem sheet opened with an offer |
| `shareStory` | "In deine Story" handed an event or round to Instagram (`shareStory`) |
| `storyOpen` | an event or round page opened from a link with `?src=story` ([SHARING.md](SHARING.md#story-an-event-or-an-open-round-in-an-instagram-story-2026-12-01)) |
| `reviewAsk` | the store's review sheet was asked for ([REVIEWS.md](REVIEWS.md)); the store decides whether it shows |
| `rateRow` | Konto's "mitda bewerten" opened |
| `feedback` | Konto's "Feedback an uns" opened |

A new step: add it to `USE_STEPS`, call `trackUse`, add its label (`manage.admin.pulse` in `src/i18n/manage/admin.ts`).

A plan sent to the group is not a `use_` step: `planLink` and `planImage` (`SHARE_STEPS`) count every send, through the same `POST /funnel` ([SHARING.md](SHARING.md#measuring)).

The sign-in sheet is counted per reason, and the first start's poster (`ASK_STEPS`; [AUTH.md](AUTH.md#counting-the-ask)): the page shows them under "Nach dem Konto gefragt" (`asks`, `first`, 30 days).

## The off switch

Konto → App → "Nutzung mitzählen" (1.45) is the objection under Art. 21 GDPR, with no reason asked and no account needed. It lives on the device (`mitda.counting`, `src/utils/counting.ts`).

- **Off, the device sends no counting call at all.** The three ways out all ask `countingOn()`: the beat (`pulse` in `src/utils/pulse.ts`), every `POST /funnel` count (`track` in `src/utils/funnel.ts`: the `use_` steps, the picks, the vote page's steps, experiment exposures and goals) the open counter (`useSeen` → `hype.seen`) and the feed's outcome rows (`POST /learn`, `src/utils/learn.ts`, 1.63: [RANKING.md](RANKING.md) "Learning"). A new way to count must ask it too.
- **The server deletes the install's row:** switching off posts `POST /pulse` with `off: true` (`pulse.forget`). Until the server has answered once (offline, say), the state is `leaving` and each would-be beat tries again; then it is `off` and nothing is sent.
- **What stays:** the day counts the install already added (numbers, nothing of the device in them), and requests that are not counting: flags are still fetched with the install id (nothing of it is stored, [FLAGS.md](FLAGS.md)), with experiments simply not counted.
- **On again:** the next beat makes a new row; the install counts as new.
- **Limit:** the switch is forgotten with the app's data. After a reinstall (or cleared site data) counting is on again, while the install id on Android and iOS is the same as before; the privacy text § 2 says so. The switch is not synced to an account on purpose: the row knows no account.
- Builds before 1.45 have no switch.

## The page

Two queries, admins only, added up on the page (`addHistory`, `convex/lib/pulse.ts`): `pulse.adminPast({ day })`, the counter rows of the closed days, read once a day; and `pulse.adminStats({ now })`, what moves: today, the beats' own `p_` rows (they count on a past Monday or 1st), and live numbers from one scan of `installs` (newest 5000; beyond that `truncated` and the page says "lower bound"), history from the counter rows (30 days, 8 weeks, 6 months). The page sends a clock that ticks every 2 minutes, so "online" stays the last 15 minutes while the page is open. A week's return share shows a dash until its last new install has had the 1 / 7 / 28 days.

"Teilen und abstimmen" on the page comes from the same counter rows, so the queries read nothing more: `shares` (a plan sent as a link, as picture and text) and `funnel` (the vote page's `open → voted → offer → signin → account → store`, [CONVERSION.md](CONVERSION.md#funnel)), each over 7 and 30 days; a funnel row also says its share of the step before it over 30 days, a dash when that step is 0.

## Limits, known

- Builds from before 1.25.0 send no beat: numbers undercount until people update.
- The web counts browsers, including visitors of the public site; clearing site data makes a new install. Read the platform split.
- `planners` per week is the sum of the daily counts: someone planning on two days counts twice.
- A region is always sent (the default when none was chosen).
- Counter rows are one per step and day; many concurrent first beats conflict and are retried (`bump` in `convex/funnel.ts`).
- Numbers can be inflated: 200 made-up installs an hour per IP get through, and counters are never corrected afterwards. Good enough to steer by, not proof for a contract.
- An objection by mail cannot be met from our side: we cannot find a row from a name or mail address. The answer to such a mail is the [off switch](#the-off-switch). Open with the lawyer: whether reading the install id for counting is "unbedingt erforderlich" (§ 25 TDDDG), and whether a switch that a reinstall resets is enough for Art. 21.
