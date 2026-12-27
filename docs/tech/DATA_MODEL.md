# Data Model (proposal)

Product context: [../PRODUCT.md](../PRODUCT.md). Self-hosted Convex. The schema lives in `convex/schema.ts` (camelCase tables/fields there; names below are indicative). Implemented so far: `cities`, `places`, `events`, `deals` (tiers stored inline as an array instead of a `deal_tier` table). Access rules are enforced in query functions.

## Core entities

| Entity | Key fields | Notes |
|---|---|---|
| `city` | id, name, slug, center (geo), timezone | A region: the city and the towns around it ([below](#regions)). Only Chemnitz at launch |
| `town` | city_id, name (as in addresses, e.g. `Frankenberg/Sa.`), slug, center (geo) | Towns around a region's city ([below](#regions)) |
| `place` | id, city_id, town_id? (unset = in the city itself), name, description? + description_alt? ([DESCRIPTIONS.md](DESCRIPTIONS.md)), location (geo), radius_m?, entrances[]? ([below](#big-sites)), address, category[], hours ([below](#opening-hours)), **setting** (`indoor`/`outdoor`/`mixed`), price_level (1–3), tags[] (e.g. `alcohol_free_friendly`, `student`, `free`), verified_at, status | Permanent venues/spots |
| `event` | id, city_id, place_id?, title, subtitle? (the second line: "Die 2010er Party" under "Good Feeling"; typed by hand or cut from a source's title, [FINDS.md](FINDS.md#title-and-subtitle-convexlibsubtitlets-tested)), description? + description_alt? ([DESCRIPTIONS.md](DESCRIPTIONS.md)), starts_at, ends_at, category[], **setting**, price_min/max, is_free, age_min, age_max, ticket_url, program[]? ([below](#programme)), source, source_url, verified_at, status (`draft`/`published`/`cancelled`/`hidden`) | Date-bound. Longer than 24 h: listed on every day it runs ([RANKING.md](RANKING.md#several-days)) |
| `organizers`, `memberships`, `invites`, `requests`, `event_series`, `audit_log` | see [MANAGE.md](MANAGE.md#data) | Venue dashboard: who owns and may edit what, join/claim requests, repeating events. Schema built |
| `deal` | see below | Group deals |
| `redemption` | id, deal_id, place_id, organizer_id, user_id, group_size, perk + condition (snapshot), alcohol_free, night, claimed_until, activated_at?, show_until? | A claim until activated in front of staff ([MANAGE.md](MANAGE.md#redemption-claim-then-activate-in-front-of-staff)). Only activated rows count. Run-out claims deleted daily; user and device key cleared after 90 days unless the per-guest limit is 'ever' (`redemptions.anonymize`); the rest after 3 years (daily `plans.cleanup`). No position stored |
| `statement` | id, organizer_id, month, venue, timezone, groups, people, rows | A venue's month, fixed on the 10th of the next one; never changed or deleted ([MANAGE.md](MANAGE.md#the-frozen-month-2026-12-27)) |
| `plan` | id, city_id, share_token, event_ids + place_ids? (inline, together the 1–5 options), at? (when the group would go: set whenever there is a place, which has no time of its own; the planner moves it with `plans.setAt` until the first answer), status (`open`/`locked`), creator_id?, creator_guest? (the device that made it: its planner without an account, never sent to clients), creator_name? (the planner's first name on the vote page: given at `plans.create`, else the account's first name, else the name of the planner's first vote; changed with `plans.setName`), winner_id? or winner_place_id? (the event or the place that won; set by `plans.lock`, never changes) | Created by the compose flow. Built: `convex/plans.ts`. Options are events and places, mixed ([SHARING.md](SHARING.md#places-in-a-plan-2026-11-27)); a plan of events only has no place_ids and no at, like every plan from before places. Since 1.45 also: stops? (a yes/no on one built evening, whose first stop is the one option), ends_at (the plan's evening, for cleanup), manage_hashes? and managers? (the planner's own link), see [SHARING.md](SHARING.md#145-2026-12-07). Deleted with its votes 90 days after its evening (`ends_at`). Later: title, deal/text options |
| `vote` | id, plan_id, event_id? or place_id? (never both), guest_token, display_name, user_id? | One row per guest token and option they'd come to (several per plan), changeable. A row **without** an option (no `event_id`, no `place_id`) is "Ich kann diesmal nicht": the person answered and comes to none (at most one per guest and plan, never beside picks). It counts as an answer (`answered`, the 50-people cap) but never as a vote for an option or in the bars' denominator. Guests vote by device token ([SHARING.md](SHARING.md#guest-voting)); `user_id` is set when the guest signs up |
| `users` | id, name?, less? (categories, place ids, series ids) | App users. Identities (email, Apple, Google) live in the Convex Auth components ([AUTH.md](AUTH.md)). `less` is "Weniger davon" ([RANKING.md](RANKING.md)): what the person turned down on a pick, written by `convex/less.ts`, gone with the user row |
| `rounds`, `round_members`, `follows`, `lists` | see [SOCIAL.md](SOCIAL.md#data) | Open rounds, followed places and organizers (`follows`: user_id plus exactly one of place_id / organizer_id), saved lists. Built. Also there: `users.crew_visible` / `crew_removed`, `events.solo` |
| `authors`, `guides` | see [GUIDES.md](GUIDES.md#data-convexschemats) | Curated lists ("Listen") and who writes them; `places.tip` / `events.tip` hold the tip line |
| `guideIdeas` | cityId, key (its theme), title, intro, reason, items `[{ kind, id, fact?, from, out? }]`, status (`open` / `taken` / `dismissed`), guideId? | A list suggested from our data ([GUIDES.md](GUIDES.md#suggestions)). A decided one stays: its theme is not proposed again |
| `audienceRuns` | cityId, at, change?, lines | The last "Testpublikum" run ([RANKING.md](RANKING.md#test-audience)), one per region. Made-up people only |
| `rate_limits` | key (purpose + salted IP hash + plan), window_start, count | Fixed-window counters for the vote endpoint; stale rows removed daily |
| `installs` | key (own salted hash of the install id), platform, version, city?, account (yes/no), firstSeen, lastSeen | One row per app install, signed in or not; gone after 90 days unseen ([NUMBERS.md](NUMBERS.md)) |
| `funnel` | day (`YYYY-MM-DD`, UTC), step (`open`/`tap`/`name`/`voted`/`out`/`account`/`store`/`details`/`share`), count | Vote page funnel and the feed's pick counts (`pick_shown_<kind>` / `pick_open_<kind>`, [CONVERSION.md](CONVERSION.md)): how often each step happened per day, one row per day and step. **No token, no user, no IP** (only the usual salted-hash `rate_limits` row, 60 per 10 min). Written by `POST /funnel` (`convex/funnel.ts`); read with `npx convex run funnel:report` (last 30 days) |
| `signScans` | placeId, source (`door`/`table`), day (`YYYY-MM-DD`, UTC), count | Scans of a Place's printed sign ([MANAGE.md](MANAGE.md#the-sign-2026-12-07)): one row per Place, sign and day. **No user, no device, no IP, no time of day** (only salted-hash `rate_limits` rows: 60 per 10 min, and one per visitor, sign and day so a reload is one scan). Written by `POST /scan` (`convex/scans.ts`), bots and link previews left out. The sign's address is `places.signCode`, made once and never changed |
| `reports` | kind (`event`/`place`), targetId, reason, note?, email? (DSA notices only), userId?, status (`open`/`done`), resolvedBy?, resolvedAt? | "Stimmt was nicht?" ([LEGAL.md](LEGAL.md#reports)). Built: `convex/reports.ts`. Email cleared on close; closed rows deleted after 6 months |
| `loginCodes` | email (lower case), code, token (the link's code), tries, expiresAt | The typed alternative to the emailed sign-in link ([AUTH.md](AUTH.md) "Email code"). One row per address; deleted on use, after 5 wrong tries or after 10 minutes |
| `links` | cityId, url, platform (`instagram`/`tiktok`/`web`), pending?, title?, customTitle?, source, imageUrl? (never sent to clients), imageCopyId?, imageHidden?, eventId? / placeId? (neither = the city), inFeed? | "Presse & Posts" ([LINKS.md](LINKS.md)). Built: `convex/links.ts`. Deleted with their event |
| `sources`, `finds` | see [FINDS.md](FINDS.md) | Where new events and places are found, and one row per thing a source lists, tied to our entry for it (the memory against duplicates); `ask` set = a question in the admin queue. `gate`, `twin`, `category`: what the model judged of it ([AI.md](AI.md#judgements)) |
| `aiDays`, `aiSettings` | see [AI.md](AI.md#cost) | What the model's asks came to per day, task and model (micro-dollars, no content; gone after 400 days), and the one row with the daily cap and the switches |
| `aiJobs` | see [AI.md](AI.md#batches) | A background job whose asks to the model are out in a batch: what to run again, a file with what it read (`tape`), what it may cost (`hold`, counts towards the cap). Gone when the job is through, at most a few hours |
| `moderations` | kind, targetId, part, of, waiting?, look? | What the model is to look at, or has said about, an invitation that asks to be public or a Place's text or picture ([AI.md](AI.md#moderation)). Gone once a person has decided or the thing is gone |
| `aiCorrections`, `aiRules`, `aiWritten` | see [AI.md](AI.md#memory) | What the machine said beside what a person made of it (source, Place, title, fields, who; gone after a year), the rules learned or written from it (a deleted one stays, marked), a Place's own lines among them (task `profile`, `key`), and what the model wrote into a form not saved yet (gone after a day). Nothing about guests |
| `placeDrafts` | placeId, by, source, at, reading?, error?, settled, from, opened, was, the facts read (hours?, categories?, description?, pictures?, picture?, events?, eventsUrl?) | A Place's page being drafted from its own website or Instagram ([MANAGE.md](MANAGE.md#the-page-in-one-go)): one per Place, gone once taken over, or after 90 days. For its people only |
| `postTexts` | eventId, placeId?, hash, texts (per chips: post, story, whatsapp), used? | An event's texts to post ([MANAGE.md](MANAGE.md#a-text-to-post)), written anew when its facts change; gone after 90 days |
| `dealTips` | placeId, weekday, deal, answer (`taken`/`day`/`deal`), size?, by | What a Place answered to a deal tip ([MANAGE.md](MANAGE.md#deal-tip)) |
| `weatherForecast` | cityId, hour, temp, precipProbability, gust, condition, icon? (the sky of the hour, for the feed's weather word), alert, fetchedAt | Filled by a job ([WEATHER.md](WEATHER.md)) |
| `user_profile` | user_id, display_name, filters (json), birth_year, birth_month ([AGE.md](AGE.md)) | **Never store a precise home address** |
| `homeReminders` | push_token, platform, from {lat,lng}, home {lat,lng} rounded to 3 decimals (~100 m), after, title, target (app path), answer, checked_at, done steps, reminded, changed, activity_token? (iOS), job ids | "Heimweg begleiten" ([TRANSIT.md](TRANSIT.md#night-reminder-server)). Belongs to a device's push token, works for guests. **No address or home name**; deleted when switched off and 3 h after the night. The home otherwise lives only on the device |
| `visits` | user_id, event_id? and/or place_id? (an event's row also names its place), series_id?, day (the night, `YYYY-MM-DD`, 06:00 cut), hint (`redeem`/`near`/`round`/`plan`/`home`/`calendar`/`saved`: the strongest sign that they were there), rating? (`super`/`okay`/`no`/`absent`) | "Wie war's?" ([VISITS.md](VISITS.md)). Built: `convex/visits.ts`. One row per person, thing and night, written by the morning job or by the client's calendar / location hint; stands alone once the plan or round is gone. **No position stored.** Deleted with the account and after 3 years |

Later: `comment`, `sponsorship`, `stamp_set` / `stamp` (Chemnitz-Pass), `drop` (Wochenend-Drop issue).

## Regions

Decided 2026-11-28 ([PRODUCT.md §14](../PRODUCT.md#14-open-decisions-owner)). A `cities` row is a **region**: one city and the towns around it. Every entity is scoped by its region (`cityId`), so the feed, hype ("relative to the city"), the Drop and the weather all work per region. A town (`towns`, `convex/cities.ts`) is a label and a filter inside it, not a scope of its own.

- **Town of a place:** taken from the locality after the postcode in its address (`convex/lib/town.ts`, "Markt 1, 09669 Frankenberg/Sa." → Frankenberg/Sa.), set on every write of the address. No match = the city itself (`townId` unset), so places in Chemnitz cost nothing extra. After adding towns: `npx convex run cities:reassignTowns '{"cityId": "…"}'`. The towns around Chemnitz: `npx convex run cities:seedChemnitzTowns`.
- **Shown:** cards and pages name the town next to the place only when it has one; maps searches use the town, else the city's name.
- **Filter:** `town` (and `towns` for a distance step) on `feed.list`, `feed.places`, `search.find`, `search.ideas`: unset = the whole region, `null` = the city only, an id = that town. The filter sheet offers it only in a region that has towns.
- **The viewer's region** (`src/hooks/use-city.ts`): on the device only. Chosen in Konto (shown with 2+ regions); before that the nearest region (to its city or any of its towns) to the position or home stop, once known, remembered so it never flips; before that Chemnitz. The feed never waits for it.
- **No silent default:** every function that takes a region throws without one (no "first city" fallback), so nothing lands in the wrong region.
- **Time zone:** one per region (`timezone`, returned by `cities.list`). Entdecken's day strip, titles, time groups and the hours on its cards use the region's (`src/screens/feed/filters.ts`, `hoursLabel`); everything else still formats in Europe/Berlin (`src/utils/format.ts` and the other users of `CITY_TZ`), which every German region shares. Give those the region's before a region abroad.
- **Weather and holidays:** the forecast is fetched and stored per region ([WEATHER.md](WEATHER.md)). The holiday calendar is Saxony's for every region ([below](#public-holidays)): a region in another state needs its state on `cities`.

## Deal

Venues define tiers freely (PRODUCT §3 P1). Model it as flexibly as possible and don't hardcode perk types.

```
deal
  id, place_id, title, description
  valid_weekdays int[]          -- e.g. {2,3} for Tue/Wed
  valid_from_time, valid_to_time
  valid_from_date, valid_to_date
  per_guest? {count, period}    -- day/week/month/ever; unset = once a night
  cap? {count, period}          -- total for everyone, day/week/month (old: max_redemptions_per_day)
  rules? []                     -- perTable, notCombinable, reservation, dineIn
  fine_print?                   -- venue's own terms, ≤ 300 chars
  age_min? (16/18)              -- alcohol: 16 beer/wine, 18 spirits; unset = none (AGE.md)
  title_alcohol_free?           -- set = has an alcohol-free variant
  status (draft/active/paused)  -- venue can pause itself
  resume_at?                    -- "Pause bis morgen": a paused deal switches itself back on then
deal_tier
  id, deal_id
  min_group_size int            -- 2, 4, 8, ...
  perk text                     -- free text, written by the venue ("Runde Shots aufs Haus")
  perk_alcohol_free?            -- this tier in the alcohol-free variant
  condition?                    -- "bei Kauf von 4 Cocktails"
```

When a deal runs, which of a place's deals guests get and when it ends: [MANAGE.md](MANAGE.md#deals-in-time-2026-12-07). A redemption by the venue's own team carries `trial` and counts nowhere. A place's `bookingUrl` and `phone` (set by the Place or an admin, never imported) are the "Reservieren" action of a deal with the rule `reservation`. A place's `dealBlock` is the pause after an activation ([MANAGE.md](MANAGE.md) "Blocker").

Redemption flow: claim (group size, holds a spot) → activate on the guest's phone in front of staff, at the venue → live screen with the sign of the night. See [MANAGE.md](MANAGE.md#redemption-claim-then-activate-in-front-of-staff).

## Opening hours

`places.hours` (optional; unset = unknown, shown as "Zeiten unbekannt"). Logic: `convex/lib/hours.ts` (pure, tested); wording: `src/components/hours.tsx`.

```
hours
  week        7 days, Mon … Sun; each a list of { from, to }   -- [] = closed that day
  unset?      weekdays (0 = Mon) nobody has answered            -- their week entry is []; not "closed", missing
  eventsOnly? true: no regular hours, open for its events only -- all seven days are in unset
  exceptions? [{ date 'YYYY-MM-DD', ranges }]                  -- replaces that date's weekday; [] = closed
  source?     'osm'                                            -- imported and not edited since
```

- `from` / `to` are minutes of the day in the **city's local time**. `to <= from` means the range ends the next day (Fri 18:00–03:00 is stored on Friday); 0–0 is all day.
- Clients get the raw hours on every place row and word them with their own clock ("Offen bis 2" / "Öffnet 18 Uhr" / "Heute geschlossen"), so queries stay cacheable. The place page also shows the week, a link that looks the place up in the phone's maps app (without hours it says so and is the section's whole answer; tapping it also files a `noHours` report, see [LEGAL.md](LEGAL.md#reports)), and "Zeiten: OpenStreetMap" while `source` is `osm`.
- "Jetzt offen" (Entdecken filter) narrows places only (`feed.places` / `feed.placePage`, `openNow` + `now`); unknown hours don't count as open.
- An unanswered weekday (`unset`) counts as closed in the arithmetic, but nobody says so: the place page's week says "keine Angabe", and a card says "Zeiten unbekannt" instead of "Heute geschlossen" on such a day. The venue and the admins see it as a profile gap ([MANAGE.md](MANAGE.md#profile-gaps)). Builds before 1.12 read it as closed.
- **Only open for events** (`eventsOnly`, 1.113.0; `EVENTS_ONLY` in `convex/lib/hours.ts`): the Place has no regular hours, on purpose. It says "Nur bei Events offen" on every day (public holidays too), is no profile gap, never counts as "Jetzt offen", is never drawn as closed on the map, and Überrasch mich does not pick it as a Place. A special day still counts. Set by the switch in the hours editor, by "Aus Text übernehmen" and by the website read ([FINDS.md](FINDS.md)); nothing imported overwrites it.
- **Price level** (`places.priceLevel`): 1–3, or 0 = none, where there is nothing to pay (a park; 1.121.0). With 0 no € is shown anywhere, the filters "€" to "€€€" leave the place out ("Kostenlos" goes by the tag `free`), it fits every budget in Überrasch mich, and it teaches the ranking nothing about prices. 2 shows no € either (the usual).
- **Never closes** (a park; 1.120.0): no field of its own, every weekday is 0–0 (`ALWAYS_WEEK`, `isAlways` in `convex/lib/hours.ts`). It says "Durchgehend offen", on public holidays too: only a special day changes it. Set by its own switch in the hours editor; its events are listed as anywhere. Not to be mixed up with `eventsOnly`, which means closed without an event.
- Editing: the venue's place form (`manage.updatePlace`), also for admins acting as the venue. Hours go live at once, no review. A save that touches them drops `source`.
- **OpenStreetMap import** (`convex/hours.ts`, admin button under Inhalte → Places): for every place without hours, one [Overpass](https://overpass-api.de) query (no key, 50 places per request, 40 s timeout) for objects with `opening_hours` within 50 m; the nearest one whose name matches loosely wins. `convex/lib/osmHours.ts` reads only the common syntax (day ranges and lists, several time ranges, `off`, past midnight, `24/7`; `PH off` is dropped) and skips everything else, so a place stays unknown rather than wrong. Never overwrites existing hours. Data is ODbL: credited in the Impressum ("Quellen") and on the place page.

### Public holidays

Decided 2026-12-07 (mock-up `docs/design/mockups/v145-entdecken.html`, the holiday phones). There is no holiday table: `convex/lib/holidays.ts` (pure, tested) knows Saxony's public holidays by rule (the fixed dates, the ones counted from Easter, Buß- und Bettag) plus Heiligabend and Silvester, which are no holidays but when no place keeps its usual hours.

- **A place that entered hours for the day** (a dated exception) reads as always: "Offen bis 2".
- **A place that did not** (and does close at times: one that is open around the clock stays open) has no confirmed hours for that day (`unconfirmed` in `convex/lib/hours.ts`; the day is yesterday while that night still runs). Its cards say no hours and carry "Zeiten können abweichen" on the caption line; `hoursLabel` returns that text wherever hours are worded (place page lead, dashboard), and the place page's hours row carries it under "Heute 18–1".
- **The context row of Entdecken** names the day once: "1°, bedeckt · 1. Weihnachtstag" (the holiday of the day picked on the strip).
- **"Jetzt offen"** on such a day keeps every place whose usual week says open (an empty list on every holiday would help nobody), but the ones that confirmed the day come first (`openRank`: unconfirmed ranks with "unknown") and the others say "Zeiten können abweichen" instead of "Offen bis". **Überrasch mich** treats unconfirmed hours as unknown (`confirmedHours`), so it prefers places that are known to be open.
- **Another day's page** (owner's look pass, 2026-12-07): on Entdecken with a day other than today picked, a place's hours line speaks about that day and names it, "Sa. 18–1" or "Sa. zu" (`hoursLabel` with `day`, `dayRanges` in `convex/lib/hours.ts`), because "Offen bis 23" and "Öffnet morgen" are about now. It says nothing where that day is unanswered or a holiday nobody confirmed. Today's wording is unchanged.
- Not built: the opening time of a long-running exhibition on a holiday is its usual one.
- Limits: the arithmetic is on wall-clock minutes, so a range crossing a DST switch is off by an hour on two nights a year. No public-holiday calendar; holidays are entered as exceptions. Exceptions are not listed on the place page (they only change that day's line).

## Big sites

A bar is a point. A festival ground or a park is not, so a `place` can carry two optional fields (owner, 2026-11-27). Both unset = a point, as before. Admins set them next to the pin (Inhalte → Places; `admin.updatePlace`, `adminContent.createPlace`); venues can't, like the pin itself.

| Field | Meaning |
|---|---|
| `radiusM` | How far the site reaches from the pin, in metres (1–3000; 0 clears it) |
| `entrances` | Its ways in: up to 12 points, each with an optional name ("Eingang Nord"), at most 500 m outside the radius (`checkSite` in `convex/lib/manage.ts`) |

What they change (all in `src/utils/near.ts`, pure and tested; the server sends them with every place: `siteOf` in `convex/feed.ts`):

- **Distance** (`metersTo`): 0 on the site, else to the nearest entrance, else to the site's edge. Cards, pages, "In der Nähe" sorting and the ranking's distance factor all use it. On the site the label is "Du bist da" (`onSite`; not when measured from the home stop).
- **Route** (`entranceFor`, `useRoute` in `src/screens/event`): the maps app opens at the entrance nearest to the viewer (the first one without a position) instead of searching the address. A place page lists its entrances from two on.
- **Deal activation** (`nearVenue` in `convex/lib/redeem.ts`): the phone may be the radius plus the usual 150 m from the pin.
- **Map:** the area is drawn under the pin in the pin's colour (`EventMap`; `circleRing` in `src/utils/map-pins.ts` for MapLibre).

Not changed: "Wie komm ich heim?" still starts at the pin, Überrasch mich measures stop to stop from pin to pin, and the OpenStreetMap hours import still looks within 50 m of the pin. Stages have no position. A drawn outline (polygon) is not built: a radius is enough at this scale.

## Linked dates

`events.dates` (optional, index `by_dates` with `startsAt`): the link of a found event that runs on several dates, one event per date, same source + title + place (`convex/lib/dates.ts`). Set by the finder; what it does in the inbox and the lists: [FINDS.md](FINDS.md#several-dates-convexlibdatests-tested).

## Programme

`events.program` (optional, unset when empty): the line-up, an array of `{ title, startsAt, endsAt?, stage? }` sorted by start. `stage` is a name only. Checked by `checkProgram` (`convex/lib/manage.ts`): at most 150 acts, an act starts while the event runs (an event without an end: within 24 h of its start), names up to 80 and stages up to 40 characters. Display logic is pure (`convex/lib/program.ts`): by night (to 06:00), then by stage in the order the stages first play; an act without an end counts as on for an hour, or until the next act on its stage.

- Event page: "Programm" after the facts (`src/screens/event/program.tsx`), with a day switch over several nights and "Läuft gerade" on the acts on stage.
- Search matches acts and stage names, and returns the event.
- Editing: the venue's event form ([MANAGE.md](MANAGE.md#programm-event-form)). Series dates have none.
- Acts are not events: no saving, voting, hype or pushes per act. A programme change sends no push.

## Images

A `place` and an `event` each carry these optional fields (`imageFields` in `convex/schema.ts`):

| Field | Meaning |
|---|---|
| `imageId` | An uploaded file in Convex storage (`_storage`). JPG, PNG or WebP, 5 MB at most; checked in `convex/manage.ts` when the entry is saved. The form also measures the picked picture (`imageQuality`, `src/utils/photo-fit.ts`): a short side under 400 px is refused, under 720 px it is taken with a note. In the form only; a pasted link is not measured |
| `imageUrl` | A pasted link. Must be `https`, 500 characters at most (`cleanImageUrl` in `convex/lib/images.ts`). Kept as the source; clients never get it |
| `imageCopyId` | Our copy of `imageUrl` in storage (below). Cleared, and the file deleted, when the link changes |
| `imageHidden` | The owner switched pictures off for this entry |
| `imageCrop` | How the owner framed the own picture: `x`, `y` = the point (0..1 of the photo) that stays in view, `zoom` 1..3 over filling the frame, `fit` `fill` / `whole` (unset: per frame by shape, `showsWhole`). Non-destructive, one framing for every frame shape. Clamped by `cleanCrop`. A form sends it always (null clears); unset (older builds) keeps it while the picture stays; a new upload or link starts unframed. Sent to clients as `crop` with the picture it belongs to (an inherited picture brings its place's), never with a stock photo. Editor: `src/screens/manage/photo-crop.tsx`; drawn by `Photo` in `src/components/media.tsx` |
| `stockImage` | A free photo found for an entry without its own picture (below). Link plus credit: title, author, licence, links, plus `storageId`, our copy of the link (shared by every entry that picked the same photo, so never deleted with one) |

What clients get (`imageFor` in `convex/lib/images.ts`), in this order:

1. `imageHidden` wins: no picture and no media area at all, also no inherited one.
2. The entry's own picture: the upload, else the copy of the link.
3. An event without its own picture shows its place's (unless the place hides its picture).
4. Otherwise the copy of the stock photo (the event's, else its place's), returned with `credit`.
5. Otherwise nothing: the client draws the brand fallback. Also while a copy is pending, or when it failed.

### Own copies (privacy)

Clients only ever get Convex storage URLs. A picture loaded from someone else's host (a venue's CDN, `upload.wikimedia.org`) would hand that host the user's IP address and device data, which under GDPR we would have to disclose and justify; a copy on our own server avoids that. So whenever an entry gets a pasted link or a stock photo (venue form, admin, stock search, seed, new series dates), `mirrorImages` schedules `convex/mirror.ts`, which fetches the picture once on the server and stores it:

- Only `https` on the default port, host names only: no IP literals, `localhost`, single-label, `.local` / `.internal` names (`fetchableUrl`). Redirects are followed by hand, at most 3, each hop checked the same way. DNS rebinding is not covered (see the `shortcut:` there).
- JPG, PNG or WebP by `Content-Type` (`imageType`, same list as uploads), 5 MB at most, read with a cap. 15 s timeout.
- The copy is saved only if the entry still points at the same URL; a failed copy is not retried (the entry shows the brand fallback; saving the link again retries).

Existing rows: run the one-off migration `npx convex run mirror:backfill` once (pages through all places, then all events; safe to rerun). The venue and admin forms still preview a freshly pasted link straight from its host, in the browser of the person who pasted it.

### Stock photos

Nothing is generated. `convex/stock.ts` searches [Wikimedia Commons](https://commons.wikimedia.org) (no key) **once, when a place or event is created**, if it has no picture of its own and pictures aren't switched off. An event whose place has its own picture is skipped. The query is an English term for the first known category (`termFor` in `convex/lib/stock.ts`); one photo of the top 20 wide ones is picked per entry, stable by id, so cards of one category differ. Every date of a series shares one photo: new dates copy it from the latest date.

- Licences: only CC0, public domain and CC BY (they allow cropping and commercial use). No share-alike, no no-derivatives. Filtered in the search (structured data) and checked again on the file's metadata.
- Size: Commons' 1024 px thumbnail, copied into our storage (Own copies, above), never hotlinked.
- Not Openverse: its Cloudflare bot-challenges requests from the Convex server's hosting IP.
- Credit (CC BY requires it): a small "Foto: author · licence" tag on the photo (`Media`), and the full credit with links to the photo page and the licence on the detail page (`PhotoCredit` in `src/components/media.tsx`). Square thumbnails (feed rows, plan tray and sheets, vote options, evening stops) have no room for the tag, so a stock photo (credit with a `license`) is replaced by the category art there; a picture taken from the venue's own page (credit with an empty `license`, our courtesy rule, not a licence term) shows, its credit stays on the card and the detail page (owner, 2026-12-13).
- A failed search is not retried. Backfill existing entries with `npx convex run stock:fill` (the seed does this itself).
- No new search when categories change. An entry created with its own picture gets no stock photo; if the venue removes the picture later, the brand fallback shows until the next backfill.

Venues set link, upload and switch in the dashboard ([MANAGE.md](MANAGE.md)). A stored file belongs to one entry: it is deleted when the entry gets another upload, loses its upload or is deleted. Series dates have no picture of their own; they inherit the place's.

**Pictures off** (`places.picturesOff`, [OUTREACH.md](OUTREACH.md#backend)): the Place's people said no to the picture release or took it back. `imageFor` then skips every own picture of the Place and of its events (upload, copied link, picture from a source) and falls through to a free stock photo or the brand fallback. Cleared when the Place gets its own account.

**`outreach`**: one row per Place we approach before launch: its page's code, when and how we asked, the answer to the release (who, when, which text version), our notes and a short log. `email` (index `by_email`): the address we write to; the `threads` row with the same `email` is the Place's mail.

## Awareness signals

A fixed list of keys, no free text (`AWARENESS` in `convex/lib/awareness.ts`, copy in `src/i18n/awareness.ts`): `awareness_team`, `awareness_concept`, `queer_friendly`, `approachable`, `free_water`, `quiet_room`. They are not `tags`: tags are not checked by an admin, these are.

| Field | On | Meaning |
|---|---|---|
| `awareness` | places, events | The signals guests see. An event shows its own plus its place's. Unset when empty. |
| `awarenessPending` | places, events | Signals a venue claimed that wait for an admin. Never public. Unset when empty (the index `events.by_awareness_pending` relies on it). |
| `awarenessNote` | places, events | The admin's reason for the last rejection; cleared by the venue's next save. |
| `awarenessApproved` | organizers | Signals approved on one of the venue's events; its later events need no new check for them. |

Cards get one boolean (`awareness` in `feed.eventRow` / `placeRow`) for the badge and the Extras filter; the detail queries return the keys. Approval rule: [MANAGE.md](MANAGE.md#awareness-signals).

## Visibility rules

Product rule: no ghost-town numbers ([../PRODUCT.md §4](../PRODUCT.md#4-social-proof-without-the-ghost-town-effect)).

- Counts (votes on public items, "going", likes) are returned by the API **only if `count >= PUBLIC_COUNT_THRESHOLD`** (config, default 20). Below that, the API returns `null` and the UI shows qualitative labels or nothing. Enforce this server-side (view or function), not just in the UI.
- Votes **inside a plan** are always visible to the plan's participants. That's a private context, so there's no threshold.
- Labels (`Gerade angesagt`, `Beliebt`, `Geheimtipp`, `Neu`): `hype` on events and places is computed hourly, `hypeOverride` is the admin's; `opens` holds the per-day open counters. One label per card, built by `proofOf`. See [HYPE.md](HYPE.md).
- Live signals ([HYPE.md](HYPE.md#live-signals)): `tonightUntil` on events and places (epoch ms) = "Heute was los" until then, written by the same hourly job; a value in the past means nothing and is never cleared. Rows return it as is and the client compares it with its clock. Everything else is derived at read time from fields that exist (deal window and `cap`, `hours`, `startsAt` / `endsAt`, `rounds`): no status field anywhere.
- **Ranking fields** ([RANKING.md](RANKING.md)): `place.tier` and `event.tier` (`highlight` / `normal` / `listed`; unset = normal on places, "like its place" on events) and `event.fitAgeMin` / `fitAgeMax` (the ages it suits best; soft, unlike `ageMin` / `ageMax`). Admin-only, never shown to venues or users. They change prominence, never visibility.

## Origins

`places.origins` and `events.origins` (optional, fact name → string) say who set a fact: `venue`, `admin`, `source` (OpenStreetMap, a page's markup, iCal), `ai` (the model wrote or read it), `stock` (a stand-in picture) or `default` (a rule filled it: price level 2, "ab 16" at a bar). For a fact that is not there, `none:source` or `none:ai` says that a source or the model was asked and had nothing. Fact names are `PLACE_FACTS` / `EVENT_FACTS` in `convex/lib/facts.ts`. Every writer goes through `noteOrigins` (it marks the facts whose value changed, and notes a person's change of an `ai` one as a correction, [AI.md](AI.md#memory)); rows from before are inferred by `placeFacts` / `eventFacts` from what they carry (`hours.source`, `imageCredit`, `stockImage`, `events.source`, the source's `fact`, `finds.edits`). Shown in the dashboard's fact cells ([ADMIN.md](ADMIN.md), "The fact contract").
