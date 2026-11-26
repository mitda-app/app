# Transit — "Wie komm ich heim?"

Product context: [../PRODUCT.md §3 P3](../PRODUCT.md#p3--wie-komm-ich-heim-getting-there-and-back).
Goal: for any event/place, show **the last public-transport connection home**, fully automated with no manual timetable work, and kept correct when operators change their timetables.
Status: decided 2026-11-26, not built yet. Owner priority: best user experience first, then running cost (free where possible).

## What the user sees

- **Event and place pages:** "Letzte Verbindung nach **Zwickau**: 23:41 ab Zentralhaltestelle (12 min zu Fuß)". If it's already gone: "Keine Verbindung mehr. Erste Verbindung: 05:12".
- **Plans:** the last connection home for the chosen option, after the vote.
- **On the night (opt-in reminder):** a push about 30 min before the last departure, "Letzte Bahn in 30 min", and on iOS optionally a Live Activity counting down. If the connection changes or is cancelled, a push with the new answer ("Deine letzte Bahn fällt aus. Nächste: 00:41 ab …", with a taxi hint if nothing runs). **No push when nothing changed.**
- **Honest freshness text:** more than a day ahead, "Laut Fahrplan · wir prüfen am Abend nochmal". With live data, "Aktuell" or "+4 min". Always a deep link to the VMS/DB app for live times.
- **Beyond the published timetable:** "Fahrplan ab 13.12. noch nicht veröffentlicht", never "Keine Verbindung" (that would look like a real answer).
- **No home stop set:** a one-tap prompt, "Wo wohnst du? (Haltestelle oder Ort)".
- In Überrasch mich: the evening plan ends before the last connection, or shows a warning ([SURPRISE_ME.md](SURPRISE_ME.md)).

## Data

| Source | Content | Licence | Use |
|---|---|---|---|
| **DELFI Germany-wide GTFS, cut to Saxony** ([gtfs.de free feed](https://gtfs.de/de/feeds/de_full/)) | All networks incl. every VMS bus/tram **and regional trains** (DB, MRB, Erzgebirgsbahn) | Creative Commons 4.0 (per gtfs.de), attribution required | Main and only timetable. The free feed is refreshed **weekly** (last on a Saturday); we check daily and import when it changed |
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

The client never calls MOTIS. Convex actions in `convex/transit.ts` call it (`home`: last connection, `stops`: home-stop search) with a 3 s timeout, so the engine can be swapped by changing only that file. The rules live in `convex/lib/transit.ts` (tested in `transit.test.ts`). `TRANSIT_URL` points Convex at MOTIS; empty = transit lines hidden.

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
4. **Re-check saved plans and reminders on the night:** once in the afternoon and once about 30 min before the last departure. Notify only if the answer changed.
5. **Dates beyond the feed's calendar** show "Fahrplan noch nicht veröffentlicht".
6. **The event's own end time is an input.** If the venue moves or cancels the event, the answer is recomputed. A push to plan members about a cancelled event belongs to a separate "event changed" feature.

## Algorithm: "last connection home"

Input: venue location, home stop (or coarse home town), service date, earliest departure (= event end, or now; events without an end use a default duration).

1. Ask MOTIS for journeys from the venue to the home stop, departing from the earliest departure until ~05:00 the next morning.
2. Take the **latest departure that still arrives** without waiting for the morning service (max total duration configurable, e.g. 2.5 h).
3. Return: departure time, departure stop, walking time to the stop, changes, arrival time, and whether live data was used.
4. Nothing found: "Keine Verbindung mehr. Erste Verbindung: 05:12".

## Caching and ids

- **No server-side cache (2026-11-26):** a cached answer would store a person's home town on the server, which the privacy rule forbids, and MOTIS answers in 0.1–0.9 s. The device keeps answers for the session. Revisit only if load requires it.
- **No stored stop ids:** the free feed uses short generated ids (`3h7x`) that can change per release. Venues route from their coordinates, the home stop is kept as name + coordinates, and MOTIS finds the stops itself (up to 30 min walking at either end).
- No precomputing: compute on demand. Re-checks run only for saved plans and active reminders.

## Privacy: where the home stop lives

- The home location is a **stop or town**, never a street address. Optional and deletable.
- **Stored on the device by default.** Each route request sends it to the proxy once; it's not stored or logged on the server.
- **Only when the person turns on the night reminder** is the home stop stored server-side (`user_profile.home_stop`, name + coordinates), because the server has to run the re-checks and send the push. Turning the reminder off deletes it there.

## Failure behaviour

If MOTIS is down or slow (>3 s timeout), hide the transit line and show only the deep link to VMS/DB. Never block the page. A failed night-of re-check sends nothing (better silent than wrong).

## First release

1. Last connection on event and place pages.
2. Home stop setting (device, server only with the reminder).
3. Last connection on plans.
4. Night reminder: push, plus a Live Activity on iOS.

## Open

- Exact wording of the gtfs.de Creative Commons licence (BY vs BY-SA) for the timetable feed, and the attribution text to show.
- Whether to pay for a more frequently updated gtfs.de/DELFI feed if weekly turns out too slow for short-notice changes (watch it first).
- Where the weekly import runs (VPS with ~4 GB, or CI copying the `data` folder).
- Default event duration when an event has no end time.

## Later

- Midpoint finder for groups from different home stops.
- Taxi/ride-sharing hint when no connection exists (beyond the simple hint above).
