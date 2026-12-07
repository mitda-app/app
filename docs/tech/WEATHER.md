# Weather-aware Suggestions

Product context: [../PRODUCT.md §7](../PRODUCT.md#7-feature-ideas--status-after-owner-review-2026-11-25).
Goal: rain → indoor ideas rank higher, sun → outdoor. Fully automated, **rule-based, no ML**.

## Data source

**Bright Sky** ([brightsky.dev](https://brightsky.dev/), [docs](https://brightsky.dev/docs/)): a free JSON API for open data from the Deutscher Wetterdienst (DWD). No API key, MIT-licensed, and self-hostable if the public instance ever goes away.
- Endpoints used: `/weather` (hourly forecast, MOSMIX) and `/alerts` (official warnings).
- **DWD terms of use apply → show attribution "Quelle: Deutscher Wetterdienst"** in the app's attribution screen.

## Pipeline

1. Job `weather-sync` (hourly, see [ARCHITECTURE.md](ARCHITECTURE.md)) fetches the next 72 h **per region** (every `cities` row, at its city's centre), all regions side by side, so a second region has its own forecast and a slow one holds up nobody. Not built: several points inside one region.
2. It stores hourly rows in `weather_forecast` ([DATA_MODEL.md](DATA_MODEL.md)).
3. The feed and Überrasch mich read **only from this table**. Clients never call the weather API.

## Classification per time window

For an event's time window, or for places the evening (18–24 h) of the day picked on the strip (`dayWindow`), aggregate the hourly rows:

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
- In `bad` weather the places' title becomes "Regenplan: drinnen heute" (indoor first); in `good` weather "Raus mit euch.".
- Outdoor events stay visible in bad weather because they may still happen. The organizer decides cancellation.

## Failure behaviour

If the weather data is older than 6 h or missing, skip all weather adjustments and badges silently.

## Implementation (v1, 2026-11-26)

- `convex/weather.ts`: `sync` (hourly cron, replaces the city's rows), `day` query (the feed's weather line and places title), `tonight` (builds before 1.45). Pure rules + tests: `convex/lib/weather.ts`.
- Alerts: only DWD severity `moderate` and up count as `bad`; minor ones (frost, light wind) would make every winter night "bad".
- Feed events stay in time order and only get the badge; the ranking multiplier applies to the "Places" section (`feed.places`, deal ×2 × weather) and to Überrasch mich.
- Attribution: "Wetter: Deutscher Wetterdienst" under the feed wherever weather shows: the weather line, the places' title or a card's badge (no attribution screen exists yet; move it there when it does).

## The day's weather in Entdecken (1.45, 2026-12-07)

Agreed design: `docs/design/mockups/v145-entdecken.html`.

- **Weather belongs to the picked day.** `weather.day({ citySlug, range, now })` and the places ranking (`feed.placePage`, `range`) use `dayWindow`: tonight's window for today, 18–24 h of a single day further out, and nothing for the weekend (one value for three days would be made up) or a day past the forecast's 72 h. Before, Saturday's page was ranked and titled by tonight's rain.
- **The context row** always carries the short value, "4°, Regen": the mean temperature and the sky in one word (`skyOf`: what most hours of the window look like; in `bad` weather the roughest hour speaks, so the word never contradicts the sentence). The word comes from Bright Sky's `icon` per hour (`weatherForecast.icon`, stored since 1.45; rows from before give only "4°").
- **A sentence** stands beside it only in `bad` or `good` weather ("Drinnen ist heute die bessere Idee."; on another day without "heute"). With a filter on it gives way to the filter labels below; the value stays.
- **Nothing shifts:** the row is there before the answer arrives wherever a forecast can reach the day, and is left out at once where it cannot (weekend, far days) unless the day is a public holiday, whose name it carries ([DATA_MODEL.md](DATA_MODEL.md#public-holidays)).
- **Titles:** "Regenplan: drinnen heute" today, "Regenplan: drinnen" on another day, "Raus mit euch." in good weather, else "Geht immer".

## Data requirement

`setting` must be filled for every place/event. Default to `indoor` for bars/clubs/cinemas and `outdoor` for parks/beer gardens/open-air events, based on category. The admin can override it.
