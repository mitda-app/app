# Transit — "Wie komm ich heim?"

Product context: [../PRODUCT.md §3 P3](../PRODUCT.md#p3--wie-komm-ich-heim-getting-there-and-back).
Goal: for any event/place, show **the last public-transport connection home**, fully automated with no manual timetable work, and kept correct when operators change their timetables.
Status: decided 2026-11-26. Built: MOTIS on Coolify (`transit/`), Convex actions (`convex/transit.ts`), the home-stop sheet (`/home`) and the "Wie komm ich heim?" section on event and place pages (`src/screens/home`). Built 2026-11-27: plans and Überrasch mich, "Fahrplan noch nicht veröffentlicht", the taxi row, the night reminder with re-checks and pushes (`convex/homeReminders.ts`), the Live Activity (iOS) and Live Update (Android). Needs a new dev build and APNs env vars before it runs on phones (see "Night reminder (server)"). Owner priority: best user experience first, then running cost (free where possible).

## What the user sees

- **Event and place pages** (reworked 2026-11-26 after owner review: "too cluttered"; again 2026-11-28: leave time first, two rows): a section "Wie komm ich heim?" with the home as a quiet button by the header (street and number, or the stop without its town; one line, truncated, at most half the row, flush right; opens `/home`) and one answer row: the **leave time** as a big stub (departure minus walk, a tram in front: it is a ride, not a walk home; owner 2026-11-28) with "Spätestens los" centred beside it, then "Letzte Verbindung 02:38 ab Treffurthstr", then "29 Min. zu Fuß zur Haltestelle". No lines, no arrival, no destination name in the row. If nothing runs tonight: "Keine Verbindung gefunden" with "Erste am Morgen 06:23 ab Südbahnhof" under it. The answer row itself opens the route in the system's maps app (Apple Maps on iOS, Google Maps elsewhere) with public transport selected: live times, delays and alternatives come from there; on iOS a long-press on the row (and a named screen-reader action) opens Google Maps instead. Stop names drop the leading city ("Chemnitz, Morgenleite" → "Morgenleite"). On event and place pages the data credit moves to the page's footer (`footerCredit={false}`), on the plan page it stays as the section footer. **Place pages** show the answer row alone (`compact`, no home button): it is "now", not the night out.
- **"Wann willst du los?" (1.45, 2026-12-07; mock-up `docs/design/mockups/v145-heimweg-mitteilungen-hilfe.html`):** between the header and the answer row the segmented switch **"Jetzt" · "Zum Ende" · "Uhrzeit"** (default "Zum Ende"); a place page, a plan that goes to a place and an event without an end time have "Jetzt" · "Uhrzeit" (default "Jetzt"). The row is the connection for that moment: the first one from now, the first one after the event ends, or the first one at or after the picked time ("Los 23:41 ab Zentralhaltestelle"), and under it always the night's last one as the deadline ("Letzte Verbindung heute 02:45"). When nothing runs after the moment, the row shows the last one before it and says so: "Letzte Verbindung 22:41 ab …" / "Fährt vor dem Schluss. Das Event geht bis 23:30." (a picked time: "Nach 23:30 fährt heute nichts mehr.") / "Die erste am Morgen fährt 05:12.", with the taxi row. "Letzte" stands in the row only then. "Uhrzeit": Android opens the system's time dialog at once; on iOS and the web the time field opens on the `/home` sheet (`?when=`), where the mock-up had the wheel open directly: iOS has no picker that opens by itself (a compact picker must be tapped, a wheel needs a surface) and input never sits inside a row, so the sheet is the one place left for it (owner may revisit); the third part shows the time from the first tap (an hour before the end, else in an hour) and every pick counts at once. To pick another time, tap another part and "Uhrzeit" again (the native controls report no tap on the part that is already picked). The reminder switch is hidden under "Jetzt". A page with a reminder opens on the moment it was set for. The answer stays while the next one loads and swaps in place.
- **The timetable does not answer** (off, slower than 3 s, an error, the caller limited; 1.45): "Bus & Bahn antwortet gerade nicht." with "Noch mal versuchen" and "In Karten nachschauen". No taxi and no reminder: it is not an answer, a train may well run. "Keine Verbindung gefunden" (with the taxi) is only said when the planner answered and knows no way.
- **Plans:** once fixed, the full section for the winning event on the plan page (`/v/<token>`), and one quiet line "Letzte Bahn heim 23:35" on the "Als Nächstes" card when a home is set.
- **On the night (opt-in, one switch under the answer, native only, also for guests; its label is the push time, "Erinnere mich um 01:39", and "Erinnerung um 01:39 / Und live auf dem Sperrbildschirm" when on; "Heimweg begleiten" with a hint only when no push is ahead):** asks for notifications, then a push 30 min before leaving, and within 8 h of the departure a Live Activity (iOS) / Live Update notification (Android) counting down to the leave time (`src/hooks/use-heimweg.ts`; started when the switch goes on or the page is opened later). If the connection changes or is cancelled, a push with the new answer ("Deine letzte Bahn fällt aus. Nächste: 00:41 ab …", with a taxi hint if nothing runs). **No push when nothing changed.**
- **Home is a walk** (2026-12-01): the same row shape, the minutes in the flamingo stub with a walker in front ("4 Min.", "Zu Fuß nach Hause" beside it), nothing under it. The row opens walking directions in the maps app (no Google long-press). No reminder switch: nothing to miss.
- **Nothing runs (gone or no data):** a "Taxi in der Nähe" row searching taxis around the venue in Apple/Google Maps. No phone numbers of our own.
- **Honest freshness text:** "Laut Fahrplan" or "Mit Echtzeit" as the section footer, when there is a connection. Live times and alternatives: the maps app the row opens.
- **Beyond the published timetable:** "Fahrplan ab 13.12. noch nicht veröffentlicht", never "Keine Verbindung" (that would look like a real answer).
- **A home picked from the stop search** is saved with `stop: true`; distances then read "… von deiner Haltestelle" instead of "… von zu Hause".
- **No home set:** one row, "Heimweg einrichten" ("Zeigt dir die letzte Bahn nach Hause."), opening the home sheet (`/home`): the **search field first** (street-address autofill, so iOS offers the person's own address over the keyboard; no autocorrect), with **"Meinen Standort verwenden"** under it until two letters are typed (location permission, then the nearest address names it); then results over **addresses, stops and towns**, addresses first, leaning toward the event or place the sheet was opened from, else the city's centre (MOTIS `place` bias: ranking only, nothing far is hidden; never the person's own position) (MOTIS geocoding on the Saxony OSM data; icons per kind, town as subtitle).
- In Überrasch mich: the evening plan ends before the last connection, or shows a warning ([SURPRISE_ME.md](SURPRISE_ME.md)).
- Between the stops of an Überrasch-mich evening (2026-11-28): `transit.leg` (walk / transit / car, arriving by the next stop, MOTIS `/api/v5/plan` with `arriveBy`; walk and car send an empty `transitModes`, a transit ask can answer with a walk when that is as quick) and a daily walk matrix between places within 2 km (`/api/v1/one-to-many`, mode WALK, `convex/walks.ts`). CAR uses the osr car profile that `street_routing: true` already builds. See [SURPRISE_ME.md](SURPRISE_ME.md#v2-2026-11-28). Since 1.3.0 the app asks `transit.legOptions` (all three modes at once, `leaveAfter`, street distance; [v3](SURPRISE_ME.md#v3-2026-11-28)); `transit.leg` stays for older builds.

## Data

| Source | Content | Licence | Use |
|---|---|---|---|
| **DELFI Germany-wide GTFS, cut to Saxony** ([gtfs.de free feed](https://gtfs.de/de/feeds/de_full/)) | All networks incl. every VMS bus/tram **and regional trains** (DB, MRB, Erzgebirgsbahn) | CC BY 4.0 (gtfs.de links CC BY 4.0; source "NeTEx Datensatz, DELFI e.V."), credit required | Main and only timetable. The free feed is refreshed **weekly** (last on a Saturday); we check daily and import when it changed |
| **Germany-wide GTFS-RT** ([gtfs.de realtime](https://gtfs.de/de/realtime/)) | Delays, cancellations | CC BY-SA 4.0 (credit; anything we pass on under the same licence) | Live data on the night, read by MOTIS |
| VMS GTFS ([vms.de downloads](https://www.vms.de/vms/service/downloads/)) | VMS buses, trams, Chemnitz-Bahn | CC BY 4.0, "VMS GmbH" | **Not needed:** DELFI contains all of it (measured below). Fallback only |
| VMS live data (ITCS) | Live positions for almost all VMS buses | Not public | Mostly reaches us already through the gtfs.de feed (measured below). Asking VMS directly is optional, for the remaining gaps |
| OpenStreetMap | Walking paths to stops | ODbL, attribution | Footpaths in MOTIS |

Checked 2026-11-26 in the VMS GTFS: 404 lines (387 bus, 11 tram, 1 cable car) from 12 operators, good small-town coverage (e.g. Annaberg 101 stops, Olbernhau 81, Oberwiesenthal 27). **But no regional trains except the Chemnitz-Bahn (C11–C15)**, so VMS alone misses the late train to Zwickau, Leipzig or Annaberg. Its calendar ended 2026-12-12 (timetable year change). No platform or wheelchair data.

## Engine: self-hosted MOTIS

| Option | Verdict |
|---|---|
| **MOTIS 2, self-hosted on our EU server (chosen)** | Reads GTFS + GTFS-RT + OSM, light on memory, open source, runs Transitous for all of Europe. Accuracy depends on the data, not the engine |
| Transitous public API | **Ruled out:** its usage policy forbids commercial use, requires open-source clients, asks for coordination above ~720 `/plan` calls a day, and may cut off any consumer. OK for a throwaway prototype only |
| OpenTripPlanner | Same data, so same accuracy, but heavier on RAM |
| VMS EFA endpoint | Unofficial and undocumented, **don't use** |

The client never calls MOTIS. Convex actions in `convex/transit.ts` call it (`way`: the answer for a chosen moment, `home`: last connection (older builds, plan cards), `search`: home-stop search) with a 3 s timeout, so the engine can be swapped by changing only that file. The rules live in `convex/lib/transit.ts` (tested in `transit.test.ts`). `TRANSIT_URL` points Convex at MOTIS; empty = transit lines hidden.

**Deployment:** the `transit/` folder is a Docker image (MOTIS 2.11.4 + Python) deployed on Coolify. On first start it downloads the feed and OSM, cuts Saxony (`cut_saxony.py`, tested at build), imports and serves (8.6 min, peak ~2.6 GB RAM, measured end to end). Every night at 02:xx UTC it re-downloads the feed and re-imports only if the file changed, while the old data keeps serving; then it swaps folders and restarts (6 s). OSM is refreshed every 30 days.
### Measured 2026-11-26 (MOTIS v2.11.4, Docker, Saxony cut + Saxony OSM)

| What | Result |
|---|---|
| Input | DELFI Germany GTFS 283 MB → Saxony cut 21 MB (136k trips, 1,928 lines incl. 163 rail); Saxony OSM 258 MB |
| DELFI vs VMS | Same small-town stops (Annaberg 101 = 101, Olbernhau 81 = 81) and trip for trip: Fri 27.11. 10,405 bus trips vs 10,301 in VMS, trams/Chemnitz-Bahn/cable car identical |
| Import | 0.6 min, **peak ~2.3 GB RAM** (sampled every 2 s, so the true peak may be a bit higher), **629 MB data on disk** |
| Server | **~340–365 MB RAM** while serving; route queries 100–900 ms; stop search for the home-stop picker works |
| Live feed | gtfs.de free GTFS-RT loads in ~1 s per minute; at Zentralhaltestelle on a Thursday evening 19/27 bus, 16/20 tram, 3/5 Chemnitz-Bahn departures had live times |
| Real answers (Fri night from Zentralhaltestelle) | Zwickau Hbf: last 23:21 RB30 → 00:18, next 04:00 · Mittweida: 23:26 C14 → 23:54 · Annaberg-Buchholz Süd: 22:15 C11 > RB80 → 23:48 · Olbernhau West: 21:56 C13 > RB81 → 23:09 |

**Sizing:** serving fits next to Convex on a small VPS. The weekly import needs ~2.5 GB free RAM for a minute, so either the VPS has ~4 GB total, or the import runs elsewhere (e.g. a CI job) and only the 629 MB `data` folder is copied over; `motis server` needs only that folder.

Lean config used: no map tiles, no route shapes, no railviz (our own map draws everything); geocoding on (home-stop search); `osr_footpath: true` (walking times along real OSM paths); GTFS-RT `https://realtime.gtfs.de/realtime-free.pb`, updated every 60 s.
Gotchas: the image runs as uid 100:101, so its data volume must be owned by that user; MOTIS memory-maps its data, so don't put `data` on a Windows bind mount.

## Keeping answers correct (freshness)

When a change reaches us depends on how early the operator publishes it:

| Operator changes it… | Arrives as | We see it |
|---|---|---|
| Weeks ahead (roadworks, new timetable year) | Timetable data | Next daily import |
| A few days ahead | Sometimes timetable data, often only live data / disruption notices | Daily import or live feed, depending on the operator |
| On the night (cancellation, delay) | Live data only | Within about a minute via GTFS-RT |

Rules:
1. **Never store an answer as final.** Compute when a page is opened (no server cache, see Caching), so every answer comes from the newest import.
2. **Daily check, import when the feed changed** (the free feed changes weekly). Each import gets a version id.
3. **Live feed always on** in MOTIS, so the night itself uses delays and cancellations.
4. **Re-check saved plans and reminders on the night:** reminders at 15:00 on the event day and 60, 30 and 10 min before you have to leave (see [Night reminder](#night-reminder-server)). Notify only if the answer changed.
5. **Dates beyond the feed's calendar** show "Fahrplan noch nicht veröffentlicht": `transit.home` answers `{ kind: 'unpublished', until }` (`until` = end of the last published day) when the night starts after the feed's last day. The range comes from MOTIS' own `timetable_metrics.json`, which `run.sh` copies into the MOTIS web folder after every import, so it is served at `TRANSIT_URL/timetable_metrics.json` on the same port (no extra service). Convex keeps it 10 min per warm isolate; if it can't be read, answers fall back to the planner alone.
6. **The event's own end time is an input.** If the venue moves or cancels the event, the answer is recomputed. Pages compute fresh anyway; the reminders of an event follow it at once (1.45): `eventChanged` (convex/changes.ts, called by every write to an event) hands the row before and after to `eventReminders` (convex/homeReminders.ts). **Cancelled:** its reminders are deleted and their live surfaces end (the cancellation itself is told by the "event changed" push, [SOCIAL.md](SOCIAL.md)). **Another start, end or place:** `after` becomes the new end, a reminder for "Zum Ende" moves to it, one for a picked time moves by as much as the start did, `from` becomes the new place, the schedule starts over and a re-check runs (step `moved`), which pushes only if the connection changed ("Früher los als gedacht" …). The venue's edit only schedules one job (`homeReminders.follow`): it handles 50 reminders per run until all are done and spreads the re-checks 0.5 s apart (500 reminders: about four minutes), so an edit never fails over reminders and the planner is never asked by all at once.

## Algorithm: "last connection home"

Input: venue location, home stop (or coarse home town), service date, earliest departure (= event end, or now; events without an end use a default duration).

**For a chosen moment** (`transit.way`, 1.45; `wayWindow` + `pickWay` in `convex/lib/transit.ts`): one MOTIS call from four hours before the moment (or now, whichever is later; far enough to find the last ride before it, short enough for the 3 s timeout) until 4 h after the night ends at 03:00. The moment is when the person leaves the venue, so the walk to the stop starts then: a ride fits only if leaving for it (departure minus the walk to its stop, the card's "Spätestens los") is at or after the moment, and never before now (fixed 2026-12-07: a picked 23:05 answered "22:57 Spätestens los"). The row is the first such ride (`next`, with `last` = the night's last one); none before 03:00: the last one before the moment and the first in the morning (`before`); nothing tonight at all: `gone` with the first in the morning; the planner knows no way: `none`; it does not answer: `down`. **A moment from 03:00 to before noon is morning** (a club night until 05:00, a picked 06:30, "Jetzt" at 04:00): the search runs four hours from it, nothing counts as tonight, and the answer is the next ride without a deadline line (never the next night's last connection). The steps below are the older answer (`transit.home`: the night's last connection after the event's end), kept for older builds and the plan cards' one line.

1. Ask MOTIS for journeys from the venue to the home stop, departing from the earliest departure until ~05:00 the next morning.
2. Take the **latest departure that still arrives** without waiting for the morning service (max total duration configurable, e.g. 2.5 h).
3. Return: departure time, departure stop, walking time to the stop, changes, arrival time, and whether live data was used.
4. Nothing found: "Keine Verbindung mehr. Erste Verbindung: 05:12".
5. **Home is a walk** ("Zu Fuß: 4 Min."): home within 400 m of the venue (straight line, `nextDoor`, no MOTIS call: next door the planner may find no trip at all), or MOTIS offers a walk of at most 45 min. MOTIS returns walk-only trips in `direct`, not `itineraries`, and skips transit when walking beats it, so `homeAnswer` reads both (2026-12-01: before that a home a few doors down showed "Keine Verbindung gefunden").

## Caching and ids

- **No server-side cache (2026-11-26):** a cached answer would store a person's home town on the server, which the privacy rule forbids, and MOTIS answers in 0.1–0.9 s. The device keeps answers for the session, and each night's last ride (stop, time, walk, the venue's position; never the home) for a start without reception ([SOCIAL.md](SOCIAL.md) "Without reception"); another home clears them. Revisit only if load requires it.
- **No stored stop ids:** the free feed uses short generated ids (`3h7x`) that can change per release. Venues route from their coordinates, the home stop is kept as name + coordinates, and MOTIS finds the stops itself (up to 30 min walking at either end).
- No precomputing: compute on demand. Re-checks run only for saved plans and active reminders.

## Privacy: where the home stop lives

- The home is an **address, a stop, a town or the current position** (owner, 2026-11-26: stops only was too hard to use). Optional and deletable. No MOTIS ids are stored (they change per import).
- **Stored on the device by default.** Each route request sends it to the proxy once; it's not stored or logged on the server.
- **Only when the person turns on the night reminder** is the home stored server-side (`homeReminders.home`), because the server has to run the re-checks and send the push: then **rounded to ~100 m** (3 decimals) and never with a name or address, since an address is more precise than the reminder needs. Turning the reminder off deletes it, and every reminder is deleted 3 h after its night ends anyway. Positions are never logged.

## Failure behaviour

If MOTIS is down or slow (>3 s timeout), the card says so and never claims there is no connection: "Bus & Bahn antwortet gerade nicht." with a retry and the maps app (`transit.way` answers `down`; see "What the user sees"). Never block the page. Builds before 1.45 read `transit.home`, whose `unknown` they show as "Keine Verbindung gefunden" with a taxi row: fixed only by updating.

**Rate limits** (every call holds one of the backend's action slots, and none needs an account): per account, else per IP hash with more room for a shared Wi-Fi (`allowed` in `convex/transit.ts`, see [SHARING.md](SHARING.md#rate-limit-caveat) for how the IP is read). `transit.home` and `transit.way` together 100 / 300 per 10 min (a card asks once per moment and keeps the answer 5 min), `search` + `here` together 60 / 200 per 10 min; a limited call answers like an unreachable MOTIS (`down`, "unknown", no results). `homeReminders.start` 20 / 60 a day, then `rate limited`. A failed night-of re-check sends nothing (better silent than wrong).

Night reminder: a failed re-check keeps the last good answer (and its `checkedAt`) and pushes nothing. A failed push is logged and not retried. `DeviceNotRegistered` from Expo deletes the reminder; APNs 410/`BadDeviceToken` forgets the Live Activity token. APNs env missing: iOS Live Activity updates are skipped (logged once), everything else works.

## Night reminder (server)

`convex/homeReminders.ts` (schedule, change rules, copy and live state are pure in `convex/lib/reminder.ts`, tested in `reminder.test.ts`). Works for **guests**: a reminder belongs to the device's push token (its own APNs/FCM token, or an Expo token from an older build), which every call must present.

| Function | Does |
|---|---|
| `start({ from, home, after, at?, title, target, pushToken, platform })` (action) | `at` (1.45): the moment the card shows ("Zum Ende": the event's end, or a picked time); the reminder is then for the first connection from it on (`toHome(wayAnswer)`), and its pushes say "Letzte Verbindung" only when it is the night's last (`more` on the stored answer). Without `at` (older builds): the night's last connection after `after`. Validates (area, finite time at most 14 days ahead, title ≤ 120, target `/e/<id>` or `/p/<id>`, push token), rounds `home`, computes the answer like `transit.home`, stores the reminder. Same device + same page replaces; max 3 per device (oldest goes). Returns `{ id, answer }` |
| `stop({ id, pushToken })` | Deletes it and its scheduled jobs |
| `attachLiveActivity({ id, pushToken, activityToken })` | iOS: the Live Activity's APNs update token (hex) |
| `get({ id, pushToken })` (query, reactive) | `{ answer, checkedAt, live, at? }` (`live` = the answer used live data; `at` = the moment it is for now, which follows a moved event: the device takes it over, so the card opens on it) or null |

**Schedule** (Europe/Berlin), anchored on *leave time* = departure − walk to the stop, so "In 30 Min. los" is literally true: re-check at **15:00 on the event day** (only if more than an hour before leaving; events ending after midnight belong to the evening before), **leave − 60, − 30, − 10 min**, **go** at leave time ("Jetzt los", no MOTIS call), then **end** at departure + 2 min (Live Activity end, no MOTIS call). Without a last connection the event's end stands in for leave time and only 15:00 and − 60 run. One job at a time: after each check the next step is recomputed from the new answer, so a moved departure reschedules itself; steps already overdue collapse into the latest one (a late opt-in or an earlier departure never fires a burst). At most 5 MOTIS calls per reminder (start + 4).

**Pushes** (`pushSend`, see MANAGE.md "Notifications"; `data: { url: target }` like `convex/notify.ts`, sound, high priority). One push per check at most:
- Planned, once, at − 30 (or − 10 if − 30 was skipped): "In 30 Min. los" / "Letzte Verbindung 23:35 ab Bf Mitte · 14 Min. zu Fuß" ("Jetzt los" when it's time; "Neue letzte Verbindung: …" if it also changed; "Verbindung …" / "Neue Verbindung: …" when later ones still run).
- **"Jetzt los" at leave time (1.45), only where no live surface says it, and only once:** a push that already came at the moment to leave (the planned one then reads "Jetzt los", e.g. the − 10 check found an earlier connection) marks `go` done, and a `go` that runs more than 2 min late says nothing. iOS gets it as a push when no Live Activity token is attached (Live Activities off, or never started). Android gets a data message with the copy (`go`), and the phone decides: its live notification is up (the alarm already switched it to "Jetzt los"): nothing more; not up (never started, swiped away): a plain notification. Limit: an iPhone whose Live Activity was swiped away still has its token attached, so it gets neither.
- A tapped push opens the page at "Wie komm ich heim?" (`data.url` = `<target>?heim=1`).
- Only on a real change (departure ≥ 2 min different, other stop, nothing left, or a way home again): "Früher los als gedacht" / "Du hast mehr Zeit" / "Anderer Abfahrtsort" with "Neue letzte Verbindung: 23:50 ab …"; "Heute fährt nichts mehr – Taxi?" / "Erste Verbindung am Morgen: 05:12 ab …"; "Doch noch ein Weg heim".
- Nothing changed, or the check failed: nothing.

**Live surfaces** on every changed check and always at − 60 and − 10 (so a phone that shows none yet can start one): Android gets an Expo **data-only** message `{ type: 'heimweg', state: HeimwegState, target }` (high priority; `target` = the reminder's page, `go` = the "Jetzt los" copy at leave time); iOS gets an **APNs Live Activity push** if an activity token is attached (`event: 'update'`, and `'end'` with `dismissal-date` = departure + 15 min). `HeimwegState = { departs, leaveAt, stop, lines (' › '), walkMin, status: 'ok' | 'changed' | 'gone', live }`; `changed` stays once the answer changed that night.

**APNs from Convex:** Expo's push service has no `liveactivity` push type (Expo docs: Live Activity updates go to APNs with the activity token), and APNs only speaks HTTP/2, so `convex/apns.ts` runs in the Node runtime (`'use node'`, `node:http2`) with token auth: ES256 JWT from the .p8 key via `node:crypto`, kept 50 min. Headers `apns-push-type: liveactivity`, `apns-topic: <APNS_BUNDLE_ID>.push-type.liveactivity`, `apns-priority: 10`; the body is built in one place, `liveActivityPayload()` in `lib/reminder.ts`. Env (all optional): `APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_KEY_P8` (PEM text, literal `
` allowed), `APNS_BUNDLE_ID`, `APNS_PRODUCTION` (`1` = production APNs; dev builds use the sandbox). The key: Apple Developer → Certificates, Identifiers & Profiles → Keys → new key with "Apple Push Notifications service (APNs)"; download the .p8 once, note its Key ID; Team ID is under Membership.

**Cleanup:** each reminder deletes itself 3 h after its night ends (`max(event end, 03:00)`), via the scheduler; no cron needed.

## Arrival nudge: "Gut heimgekommen?"

2026-12-01. With the reminder on and a real last connection, the device schedules one **local** notification at its arrival + 10 min (the walk from the stop): "Gut heimgekommen? Tipp, dann wissen Lena und Max Bescheid." The names come from `home.who`, asked for the arrival time (the rounds open then and the crew I'm out with, [SOCIAL.md](SOCIAL.md)); it is reactive, so the text follows who joins during the evening. With nobody in the app (or as a guest): "Sag's deiner Gruppe." Tapping it, or its *Bin daheim* action (notification category `home`, opens the app), says it (`home.say`, a toast names who knows); with nobody to tell it opens WhatsApp with "Bin gut daheim 🏠". Already said, or the reminder turned off: cancelled.

- No location is read and nothing about it reaches the server: the time comes from the answer the page already has. Walking home or no connection tonight: no time to know, no nudge.
- One per device (`mitda.homeNudge` in device storage: page and time); the newest reminder wins. `src/hooks/use-heimweg.ts` plans it, `src/live/home-nudge.tsx` (mounted inside the toast provider) schedules it and answers the tap; `src/utils/push.ts` leaves that tap alone.
- **Known limit:** it is a local notification, so a connection that changes while the app is closed moves the nudge only at the next start (`<HeimwegSync />` plans it at the root since 1.45, no page needed).

## First release

1. Last connection on event and place pages.
2. Home stop setting (device, server only with the reminder).
3. Last connection on plans.
4. Night reminder: push, plus a Live Activity on iOS.

**Credit** (checked on gtfs.de 2026-11-27; they prescribe no wording): section footer "Daten: DELFI e.V. über GTFS.DE (CC BY 4.0, Echtzeit CC BY-SA 4.0), © OpenStreetMap-Mitwirkende". We show answers, never pass the data on, so share-alike doesn't bite. Commercial use isn't mentioned; both licences allow it.

## Open

- Whether to pay for a more frequently updated gtfs.de/DELFI feed if weekly turns out too slow for short-notice changes (watch it first).
- Where the weekly import runs (VPS with ~4 GB, or CI copying the `data` folder).
- Default event duration when an event has no end time.

## Later

- Midpoint finder for groups from different home stops.
- Taxi/ride-sharing beyond the maps search (booking, prices).
- Push-to-start the Live Activity from the server (iOS 17.2+), so it appears without opening the app. The app reads no push-to-start token yet: add that to `src/live/heimweg.ios.ts` first.

## Live surface (native)

Built 2026-11-27. One running "Heimweg" at a time. **Without its page (1.45):** `<HeimwegSync />` (`src/live/heimweg-sync.tsx`, mounted at the root like the round's) reads the reminders this device set (`src/live/heimweg-refs.ts`: id, push token, and from the moment the reminder is set the title and home label the surface shows) and, for each, starts the surface once the departure is within 8 h, hands the activity's push token to the server, plans "Gut heimgekommen?", and forgets a reminder the server no longer has (ending its surface). A surface is started **once per reminder**: one the person swiped away stays away. On Android the push task also starts it from the server's data message when the app is closed (same rule, same kept title and label). **A tap** on the surface opens the reminder's page at "Wie komm ich heim?" (`mitda://e/<id>?heim=1`, `liveUrl`; the section scrolls itself into view): the page has the newest answer, the route in the maps app one tap further, and the taxi; a Live Activity can only open its own app, so the maps route itself is no option on iOS, and both platforms land in the same place. API: `src/live/heimweg.ts` (`heimwegSupported`, `startHeimweg`, `endHeimweg`, `activeHeimweg`, `onHeimwegPushToken`; changes reach a running one by server push, below). State type `HeimwegState` (times in **ms**). The device keeps `{ id, attrs, state }` under `mitda.heimweg` (the home label never leaves it). Strings: `src/i18n/live.ts`. Pure rules and tests: `src/live/heimweg-core.ts`. **Import `@/live/heimweg` from the root layout**, so the Android push task is defined when the app (or its headless JS) starts. Everything here needs a new dev build.

**iOS: Live Activity** (`expo-widgets`, layout `src/live/heimweg-activity.tsx`). Lock Screen and Dynamic Island show a SwiftUI timer to `leaveAt` (no per-second updates). `staleDate = leaveAt`, so at that moment the layout switches by itself to "Jetzt los · Fährt in" counting to `departs`; `gone` has no countdown. ActivityKit has no timeout, so ending after the departure needs the server's `end` push (or the app's next launch).

APNs update / end, sent to the per-activity token from `startHeimweg().pushToken` / `onHeimwegPushToken` (hex string; it can rotate):

- `POST https://api.push.apple.com/3/device/<token>` (sandbox `api.sandbox.push.apple.com` for dev builds), token-based auth (`.p8`).
- Headers: `apns-push-type: liveactivity`, `apns-topic: de.mitda.app.push-type.liveactivity`, `apns-priority: 10` for a changed connection (5 for silent refreshes; Apple throttles 10s without `frequentUpdates`), `apns-expiration` optional.
- Body (top-level dates are **seconds**; `props` is a **JSON string** of exactly `HeimwegState` with times in **ms**, optional `title`):

```json
{ "aps": {
  "timestamp": 1795556100, "event": "update",
  "content-state": { "name": "Heimweg", "props": "{\"departs\":1795559700000,\"leaveAt\":1795558860000,\"stop\":\"Bf Mitte\",\"lines\":\"RB30 › RB2\",\"walkMin\":14,\"status\":\"changed\",\"live\":true}" },
  "stale-date": 1795558860,
  "alert": { "title": "Neue Verbindung", "body": "23:35 ab Bf Mitte" }
} }
```

- Optional in `props` since 1.71.0 (older builds drop them): `final: true` for the night's last connection ("Letzte heute"), `was` (ms) for the departure shown before a change (the struck time; kept on the reminder row as `was`). `stop` comes without its leading town (`shortStop` in `convex/lib/reminder.ts`).
- Always send `stale-date` = `leaveAt` in seconds (omit for `gone`): it drives the "Jetzt los" switch. `alert` is optional (lights the screen).
- End: `"event": "end"`, the final `content-state`, `"dismissal-date": <departs/1000 + 120>`. Send it at the departure.
- Push-to-start (iOS 17.2+, not built: the app reads no push-to-start token yet, see Later): send to the push-to-start token with `"event": "start"`, `"attributes-type": "LiveActivityAttributes"`, `"attributes": { "url": "mitda://" }`, the same `content-state` (include `title`), and an `alert` (required for start). Add `"input-push-token": 1` on iOS 18+ to get an update token (it arrives in the app only once it runs). The strings come from the layout last registered on that device.

**Android: ongoing notification** (`modules/heimweg-live`, Kotlin). Title "23:35 ab Bf Mitte", text "RB30 › RB2 · 14 Min. zu Fuß · Echtzeit · Atomino", header "Los in" + a counting-down chronometer; at `leaveAt` an alarm swaps to "Jetzt los" + countdown to `departs`. Android 16+: promoted to a Live Update (status bar chip shows the countdown) unless the user turned that off. Removed by the system 2 min after the departure. `gone` is dismissible, without countdown.

Remote update: a **data-only** push (no `title`/`body`) to the device's push token, `data: { "type": "heimweg", "state": <HeimwegState, ms> }`, or `{ "type": "heimweg", "end": true }`; `priority: "high"`. The `expo-notifications` background task (`heimweg-push`) updates the notification in foreground, background and after the app was killed, and since 1.45 posts it when none is up yet (once per reminder, within 8 h of the departure, never for `gone`). Limits: FCM may delay or drop data messages in Doze or for apps the user force-stopped (force-stop blocks all delivery until the next launch), and OEM battery savers can kill headless JS; a notification the user dismissed is never re-posted; without the exact-alarm permission the `leaveAt` swap can come a few minutes late.
