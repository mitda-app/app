# Weather-aware Suggestions

Product context: [../PRODUCT.md §7](../PRODUCT.md#7-feature-ideas--status-after-owner-review-2026-11-25).
Goal: rain → indoor ideas rank higher, sun → outdoor. Fully automated, **rule-based, no ML**.

## Data source

**Bright Sky** ([brightsky.dev](https://brightsky.dev/), [docs](https://brightsky.dev/docs/)): a free JSON API for open data from the Deutscher Wetterdienst (DWD). No API key, MIT-licensed, and self-hostable if the public instance ever goes away.
- Endpoints used: `/weather` (hourly forecast, MOSMIX) and `/alerts` (official warnings).
- **DWD terms of use apply → show attribution "Quelle: Deutscher Wetterdienst"** in the app's attribution screen.

## Pipeline

1. Job `weather-sync` (hourly, see [ARCHITECTURE.md](ARCHITECTURE.md)) fetches the next 72 h for each `city.center`, and later for a few regional points.
2. It stores hourly rows in `weather_forecast` ([DATA_MODEL.md](DATA_MODEL.md)).
3. The feed and Überrasch mich read **only from this table**. Clients never call the weather API.

## Classification per time window

For an event's time window (or "tonight 18–24 h" for places), aggregate the hourly rows:

| Class | Rule (initial values, tune with data) |
|---|---|
| `bad` | max precip_probability ≥ 60 % **or** max wind gust ≥ 60 km/h **or** an active DWD alert |
| `cold` | max temp < 5 °C |
| `good` | precip_probability < 20 % **and** temp ≥ 18 °C |
| `neutral` | everything else |

## Ranking effect

Items have `setting` = `indoor` / `outdoor` / `mixed` ([DATA_MODEL.md](DATA_MODEL.md)).

| Class | outdoor | indoor | mixed |
|---|---|---|---|
| bad | strong demote + badge "Regen erwartet" | boost | neutral |
| cold | demote | slight boost | neutral |
| good | boost + badge "Perfektes Wetter" | neutral | slight boost |
| neutral | — | — | — |

- It's a multiplier on the normal ranking score, so it **never hides** items completely.
- In `bad` weather, the feed gets a section "Regenplan: drinnen heute" with the top indoor items.
- Outdoor events stay visible in bad weather because they may still happen. The organizer decides cancellation.

## Failure behaviour

If the weather data is older than 6 h or missing, skip all weather adjustments and badges silently.

## Implementation (v1, 2026-11-26)

- `convex/weather.ts`: `sync` (hourly cron, replaces the city's rows), `tonight` query (feed's "Regenplan" title). Pure rules + tests: `convex/lib/weather.ts`.
- Alerts: only DWD severity `moderate` and up count as `bad`; minor ones (frost, light wind) would make every winter night "bad".
- Feed events stay in time order and only get the badge; the ranking multiplier applies to the "Places" section (`feed.places`, deal ×2 × weather) and to Überrasch mich.
- Attribution: "Wetter: Deutscher Wetterdienst" under the feed when weather data is in use (no attribution screen exists yet; move it there when it does).

## Data requirement

`setting` must be filled for every place/event. Default to `indoor` for bars/clubs/cinemas and `outdoor` for parks/beer gardens/open-air events, based on category. The admin can override it.
