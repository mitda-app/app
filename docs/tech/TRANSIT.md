# Transit — "Wie komm ich heim?"

Product context: [../PRODUCT.md §3 P3](../PRODUCT.md#p3--wie-komm-ich-heim-getting-there-and-back).
Goal: for any event/place, show **the last public-transport connection home**, fully automated with no manual timetable work.

## What the user sees

- On event/place pages: "Letzte Verbindung nach **Zwickau**: 23:41 ab Zentralhaltestelle (12 min Fußweg)".
- In Überrasch mich: the evening plan ends before the last connection, or shows a warning ([SURPRISE_ME.md](SURPRISE_ME.md)).
- Disclaimer: "Laut Fahrplan, ohne Echtzeit", plus a deep link to the VMS/DB app for live data.
- With no home set, show a one-tap prompt: "Wo wohnst du? (Haltestelle oder Ort)".

## Data sources

| Source | Content | Licence | Update |
|---|---|---|---|
| **VMS GTFS** ([vms.de downloads](https://www.vms.de/vms/service/downloads/)) | All VMS tram/bus lines (incl. CVAG, night lines) + Chemnitz-Bahn | **CC BY 4.0**, attribution "VMS GmbH" required | Weekly, scheduled data only (no realtime) |
| **Germany-wide GTFS (DELFI, e.g. via gtfs.de / opendata-oepnv.de)** | Regional trains and other networks (Zwickau/VVV, Leipzig, Dresden) | Check the licence per feed | Weekly |
| Realtime | Not in MVP | — | Link out to the official apps |

Rides home to Zwickau or Leipzig cross network borders, so VMS alone isn't enough for the surrounding region. Combine VMS + national/regional feeds.

## Options

| Option | How | Pros | Cons |
|---|---|---|---|
| **A. Transitous API (recommended for MVP)** | Community-run public routing API on MOTIS with European GTFS data, including German feeds | Zero ops, ready now | Third-party service; **check its usage policy and fair-use limits before relying on it**; needs caching |
| **B. Self-hosted MOTIS** (or OpenTripPlanner) | Import VMS + DELFI GTFS weekly, run the routing server ourselves | Full control, no external limits | Server + RAM + ops work |
| C. VMS EFA endpoint | Unofficial journey-planner XML API | Has realtime | Undocumented and unofficial, could break any time → **don't use** |

**Recommendation:** start with A behind our own cache/proxy (Convex action `transit proxy`). The client never calls the routing API directly, so switching to B later only changes the proxy.

## Algorithm: "last connection home"

Input: `venue_location`, `home_stop_id` (or coarse home location), `service_date`, `earliest_departure` (= event end, or now).

1. Request journeys from the venue location to the home stop, departing in a window from `earliest_departure` until ~05:00 the next morning.
2. Take the **latest departure that still arrives** without needing a wait until the morning service (configurable: max total duration, e.g. 2.5 h).
3. Return: departure time, departure stop, walking time to the stop, number of changes, arrival time.
4. If nothing is found, show "Keine Verbindung mehr. Erste Verbindung: 05:12".

## Caching (essential: keeps load and cost low)

- Key: `(origin_stop_cluster, home_stop_id, service_date)`. Venues map to their nearest stops (`place.nearest_stop_ids`, computed once from GTFS stops).
- TTL: until the end of the service day. Timetables only change weekly.
- Precompute nightly for **popular combos** (top 50 venues × top 20 home stops). Everything else is on demand.
- Store results in `transit_cache` ([DATA_MODEL.md](DATA_MODEL.md)).

## Privacy

- The home location is a **stop or town**, never a street address. It's optional and deletable.
- Prefer storing it on-device. Only send it to the backend for the routing request, and don't log it.

## Failure behaviour

If the routing API is down or slow (>3 s timeout), hide the transit line and show only the deep link to VMS/DB. Never block the page.

## Later

- Midpoint finder for groups from different home stops.
- Realtime once an official realtime feed becomes available.
- Taxi/ride-sharing hint when no connection exists.
