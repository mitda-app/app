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
| **DELFI Germany-wide GTFS, cut to Saxony** (via gtfs.de / opendata-oepnv.de) | All networks incl. VMS buses/trams **and regional trains** (DB, MRB, Erzgebirgsbahn) | Check before launch, attribution required | Main timetable. Imported **daily** |
| **Germany-wide GTFS-RT** ([gtfs.de realtime](https://gtfs.de/de/realtime/)) | Delays, cancellations | CC BY-SA 4.0 (credit; anything we pass on under the same licence) | Live data on the night, read by MOTIS |
| VMS GTFS ([vms.de downloads](https://www.vms.de/vms/service/downloads/)) | VMS buses, trams, Chemnitz-Bahn | CC BY 4.0, "VMS GmbH" | Cross-check that DELFI covers every small-town bus; fallback |
| VMS live data (ITCS) | Live positions for almost all VMS buses | Not public | **Ask VMS for access** (fits P5 local relationships) |
| OpenStreetMap | Walking paths to stops | ODbL, attribution | Footpaths in MOTIS |

Checked 2026-11-26 in the VMS GTFS: 404 lines (387 bus, 11 tram, 1 cable car) from 12 operators, good small-town coverage (e.g. Annaberg 101 stops, Olbernhau 81, Oberwiesenthal 27). **But no regional trains except the Chemnitz-Bahn (C11–C15)**, so VMS alone misses the late train to Zwickau, Leipzig or Annaberg. Its calendar ended 2026-12-12 (timetable year change). No platform or wheelchair data.

## Engine: self-hosted MOTIS

| Option | Verdict |
|---|---|
| **MOTIS 2, self-hosted on our EU server (chosen)** | Reads GTFS + GTFS-RT + OSM, light on memory, open source, runs Transitous for all of Europe. Accuracy depends on the data, not the engine |
| Transitous public API | **Ruled out:** its usage policy forbids commercial use, requires open-source clients, asks for coordination above ~720 `/plan` calls a day, and may cut off any consumer. OK for a throwaway prototype only |
| OpenTripPlanner | Same data, so same accuracy, but heavier on RAM |
| VMS EFA endpoint | Unofficial and undocumented, **don't use** |

The client never calls MOTIS. A Convex action (`transit proxy`) calls it, applies the timeout and caches results, so the engine can be swapped by changing only the proxy.
Server size: measure with the real Saxony import before building. It may fit next to Convex, or need a small second VPS.

## Keeping answers correct (freshness)

When a change reaches us depends on how early the operator publishes it:

| Operator changes it… | Arrives as | We see it |
|---|---|---|
| Weeks ahead (roadworks, new timetable year) | Timetable data | Next daily import |
| A few days ahead | Sometimes timetable data, often only live data / disruption notices | Daily import or live feed, depending on the operator |
| On the night (cancellation, delay) | Live data only | Within about a minute via GTFS-RT |

Rules:
1. **Never store an answer as final.** Compute when a page is opened, cache the result **tagged with the timetable version** it came from. A new import makes every older cached answer invalid on its own; no change tracking needed.
2. **Daily import** at night (free). Each import gets a version id.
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

## Caching

- Key: `(origin_stop_cluster, home_stop_id, service_date, feed_version)`. Venues map to their nearest stops (`place.nearest_stop_ids`, computed once per import from GTFS stops).
- Cached answers are valid until the next import. Answers that use live data are short-lived (minutes) and only computed for the night-of checks.
- No blanket precomputing: compute on demand. Re-checks run only for saved plans and active reminders, which keeps server work small.
- Stored in `transit_cache` ([DATA_MODEL.md](DATA_MODEL.md)).

## Privacy: where the home stop lives

- The home location is a **stop or town**, never a street address. Optional and deletable.
- **Stored on the device by default.** Each route request sends it to the proxy once; it's not stored or logged on the server.
- **Only when the person turns on the night reminder** is the home stop stored server-side (`user_profile.home_stop_id`), because the server has to run the re-checks and send the push. Turning the reminder off deletes it there.

## Failure behaviour

If MOTIS is down or slow (>3 s timeout), hide the transit line and show only the deep link to VMS/DB. Never block the page. A failed night-of re-check sends nothing (better silent than wrong).

## First release

1. Last connection on event and place pages.
2. Home stop setting (device, server only with the reminder).
3. Last connection on plans.
4. Night reminder: push, plus a Live Activity on iOS.

## Open

- DELFI GTFS licence and update frequency; confirm DELFI includes every VMS small-town bus (compare against the VMS feed).
- Whether the gtfs.de live feed includes VMS buses; request VMS live data access.
- MOTIS memory/disk for the Saxony import (measure).
- Default event duration when an event has no end time.

## Later

- Midpoint finder for groups from different home stops.
- Taxi/ride-sharing hint when no connection exists (beyond the simple hint above).
