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
5. **Getting home:** if the user has a home stop, the plan must end before the last connection ([TRANSIT.md](TRANSIT.md)). Otherwise show a warning on the last stop.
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
- No opening hours on places: every bar counts as open all evening.
- Not yet: start location, getting-home check (needs TRANSIT), "new to this user" and editorial bonus, swapping a single stop, "Das machen wir" (a plan is a vote on 2–5 events; evenings contain places).

## Failure behaviour

If fewer than 2 stops fit the constraints, relax them in order (walking distance → budget → vibe) and tell the user which constraint was relaxed. If nothing fits, show "Heute ist wenig los" with the top 3 single items from the feed.
