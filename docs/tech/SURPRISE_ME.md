# "Überrasch mich" — Evening Builder (+ Kneipentour preset)

Product context: [../PRODUCT.md §7](../PRODUCT.md#7-feature-ideas--status-after-owner-review-2026-11-25). Approved, high priority.
Goal: the group gives a few inputs, and the app returns a complete evening of 1–4 stops, with deals where possible. **Rule-based with some randomness, no ML.**

## Inputs

| Input | UI | Default |
|---|---|---|
| Group size | stepper | 4 |
| Budget per person | 3 chips (€ / €€ / €€€) | €€ |
| Vibe | chips: chill, party, kultur, aktiv, essen | none |
| Time window | "heute ab …" | now → 02:00 |
| Filters | alcohol-free, free only, indoor only | from user profile |
| Start | current location (coarse) or a stop | current location |

## Algorithm

1. **Candidates:** places open in the window + events within the window. Apply the filters, budget (`price_level`), age rules and city.
2. **Score** each candidate: vibe match + deal available for this group size (strong boost) + weather adjustment ([WEATHER.md](WEATHER.md)) + editorial picks + "new to this user" bonus + small random jitter (so "Neu mischen" gives a different result).
3. **Build sequences** by stop type, using templates:
   - `essen → bar`
   - `bar → event → bar`
   - `event → late food`
   - Kneipentour preset: `bar → bar → bar (→ bar)`
4. **Constraints between stops:** walking time ≤ 15 min (straight-line distance as an approximation, routed walking later), the stop is open when the group arrives, and time per stop is ~60–120 min, depending on type.
5. **Getting home** ([TRANSIT.md](TRANSIT.md), built 2026-11-27): with a home on the device, the app asks for the last connection from the evening's **last stop**, leaving after the group gets there (`useWayHome`; the home never goes to `surprise.build`). The stop's label gains its end ("Stopp 3 · ab 22:30 · bis 23:20") and one row sits under it:
   - fits (the evening ends before the walk to the stop + 10 min): "Letzte Bahn heim 23:35" · stop · walk.
   - too late: "Letzte Bahn 23:35 – danach wird's teuer" and the row **"Rechtzeitig heim"**, which rebuilds the evening with `endBy` = departure − walk − 10 min (the query's window ends then; offered only if at least an hour of evening is left). A cut evening offers "Bis zum Schluss bleiben" to drop it; it survives "Neu mischen", and an empty result offers the same way out.
   - nothing tonight anymore from there: "Von hier fährt heute nichts mehr heim" with the first morning time. Walking distance, no data or newer answer kinds: no row.
   - no home: one row "Wo wohnst du?" → the home sheet (`/home`).
   Pure rule: `src/screens/surprise/way-home.ts` (tested next to it); each stop carries `end` (cut at the end of the window) from the engine.
6. Return the **top 3 sequences**. The user can swap a single stop ("anderer Ort") or reroll everything ("Neu mischen").

Greedy search over a small candidate set (top ~30 per stop type) is fast enough. No solver is needed.

## Output → existing flows

- "Das machen wir": creates a `plan` with the evening as one option, or the 3 sequences as options → share via [SHARING.md](SHARING.md) (link first).
- Deals on each stop are shown with their redemption flow ([DATA_MODEL.md](DATA_MODEL.md#deal)).

## Kneipentour (not a prominent feature)

Product decision: Kneipentour is **the same engine with a preset**, surfaced subtly:
- a chip "Kneipentour" in Überrasch mich (sets vibe=party, template=bars only, 3–4 stops)
- a link "Mach eine Tour draus" on bar detail pages (starts the preset with this bar as stop 1)
- no tab, no main-navigation entry, no separate screen

## Reuse

The **Erstiwoche kit** uses this engine with a fixed "city starter" template: classic spots + student venues + deals for new groups. **Chemnitz-Pass themed sets** can be offered as preset routes later.

## Implementation (v1, 2026-11-26)

`convex/surprise.ts` (`build` query, client sends `seed`; a new seed = "Neu mischen") over the pure engine `convex/lib/surprise.ts` (tests next to it). Screen: `/surprise` (feed button; bar pages link `?tour=1&start=<id>`).
Known gaps, as shortcuts in the code:
- No food category in the data, so no `essen → …` templates and no "essen" vibe. Templates: `bar → event → bar`, `bar → event`, `event → bar`, `event → club`, `bar → club`.
- Opening hours ([DATA_MODEL.md](DATA_MODEL.md#opening-hours)): a place is only picked when it is open for its whole stop (cut at 02:00, the end of the evening). Places with **unknown hours are left out only when the places with known hours are enough to build a combined evening**; otherwise they count as open, as before. This keeps the feature alive until hours are imported everywhere; known-closed places never come back. The start bar of a tour is the guest's own pick and always stays.
- Not yet: start location, "new to this user" and editorial bonus, swapping a single stop, "Das machen wir" (a plan can hold places now, [SHARING.md](SHARING.md#places-in-a-plan-2026-11-27), but it is a vote between 2–5 options at one time; an evening is a sequence of stops at different times, so it needs an option that is a whole evening. Until then every stop, place or event, has its + and goes into the tray on its own).

## Failure behaviour

If fewer than 2 stops fit the constraints, relax them in order (walking distance → budget → vibe) and tell the user which constraint was relaxed. If nothing fits, show "Heute ist wenig los" with the top 3 single items from the feed.
