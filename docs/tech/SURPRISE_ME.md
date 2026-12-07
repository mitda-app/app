# "Überrasch mich" — Evening Builder (+ Kneipentour preset)

Product context: [../PRODUCT.md §7](../PRODUCT.md#7-feature-ideas--status-after-owner-review-2026-11-25). Approved, high priority.
Goal: the group gives a few inputs, and the app returns a complete evening of 1–4 stops, with deals where possible. **Rule-based with some randomness, no ML.**

> **v2 (decided 2026-11-28):** one evening instead of plans A/B/C, smart times, how to get from stop to stop (walk / ÖPNV / Auto per leg), saving and sharing (`/a/<token>`). See [v2](#v2-2026-11-28) below; where older text on this page differs, v2 wins.
>
> **v4 (1.45):** another day, "Das machen wir", age, "Weniger davon". See [v4](#v4-145) at the end; where older text differs, v4 wins.

## Inputs

| Input | UI | Default |
|---|---|---|
| Group size | stepper | 4 |
| Budget per person | 3 chips (€ / €€ / €€€) | €€ |
| Vibe | chips: chill, party, kultur, aktiv, essen | none |
| Time window | one pill: the day (Heute · Morgen · the next days), then "Wann geht's los?": Jetzt (tonight only), 18:00–23:00 | Jetzt from 18:00, else 19:00; ends 02:00 |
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
   - no home: one row "Heimweg einrichten" ("Zeigt dir die letzte Bahn nach Hause.") → the home sheet (`/home`).
   Pure rule: `src/screens/surprise/way-home.ts` (tested next to it); each stop carries `end` (cut at the end of the window) from the engine.
6. ~~Return the top 3 sequences.~~ (v2: one evening.) The user can swap a single stop ("anderer Ort") or reroll everything ("Neu mischen").

Greedy search over a small candidate set (top ~30 per stop type) is fast enough. No solver is needed.

## Output → existing flows

- "Das machen wir" (built in 1.45, see [v4](#v4-145)): `plans.createEvening` with the evening's stops makes a yes/no vote ([SHARING.md](SHARING.md#one-evening-yes-or-no)) → the share sheet (link first) → the vote page.
- Deals on each stop are shown with their redemption flow ([DATA_MODEL.md](DATA_MODEL.md#deal)).

## Kneipentour (not a prominent feature)

Product decision: Kneipentour is **the same engine with a preset**, surfaced subtly:
- a chip "Kneipentour" in Überrasch mich (sets vibe=party, template=bars only, 3–4 stops; a bar here is `isPub`: bar or beer garden, never a café)
- a link "Mach eine Tour draus" on bar detail pages (starts the preset with this bar as stop 1)
- no tab, no main-navigation entry, no separate screen

## Reuse

The **Erstiwoche kit** uses this engine with a fixed "city starter" template: classic spots + student venues + deals for new groups. **Chemnitz-Pass themed sets** can be offered as preset routes later.

## Implementation (v1, 2026-11-26)

`convex/surprise.ts` (`build` query, client sends `seed`; a new seed = "Neu mischen") over the pure engine `convex/lib/surprise.ts` (tests next to it). Screen: `/surprise` (feed button; bar pages link `?tour=1&start=<id>`).
Known gaps, as shortcuts in the code:
- Templates: `essen → event → bar`, `essen → event`, `essen → bar` (since 2026-11-29: places of the category `food`, dinner 17:30–22:30, 60–120 min, only ever first), `bar → event → bar`, `bar → event`, `event → bar`, `event → club`, `bar → club`. A place that is a bar and food counts as a bar. No "essen" vibe chip: food counts for chill and kultur.
- Opening hours ([DATA_MODEL.md](DATA_MODEL.md#opening-hours)): a place is only picked when it is open for its whole stop (cut at 02:00, the end of the evening). Places with **unknown hours are left out only when the places with known hours are enough to build a combined evening**; otherwise they count as open, as before. This keeps the feature alive until hours are imported everywhere; known-closed places never come back. The start bar of a tour is the guest's own pick and always stays.
- Not yet: start location, "new to this user" and editorial bonus, swapping a single stop.

## Failure behaviour

If fewer than 2 stops fit the constraints, relax them in order (walking distance → budget → vibe) and tell the user which constraint was relaxed. If nothing fits, show "Heute ist wenig los" ("Samstag ist wenig los." on another day) with the top 3 single items from the feed; there "Neu mischen" is a tonal button under them instead of the pinned bar, and right under the message a button names the next day ("Sonntag mischen").

## v2 (2026-11-28)

Owner review: the times read random ("ab 20:15 …, ab 21:55 …": stop 1 was always now rounded to 15 min, every place 90 min, walks rounded to 5), and people need to see how to get from A to B and how long it takes.

**One evening.** No plans A/B/C: what you want is set with the chips (group, budget, vibe, Kneipentour), what you don't like gets "Neu mischen". `buildEvening` returns the best evening or `null`; `surprise.build` returns one evening or `null` (nothing tonight).

**Smart times** (`convex/lib/surprise.ts`, tested):
- Start at max(now, "Wann geht's los?"). Type windows in wall-clock minutes since the night's midnight (before 06:00 that is the previous day's): bars and beer gardens from 17:00, clubs arrive from 22:30, cafés end by 20:00, beer gardens by 22:00.
- Flexible stays: bar 60–150 min (default 90), club to the end of the evening, events to their end (max 150 min). A place before an event fills the gap and arrives 15 min before it starts.
- Place starts on :00/:15/:30/:45; the leg fits in that buffer. A deal that begins in the possible start range pulls the start to it; a deal counts only when it is valid at the start and for half the stay.

**Legs between stops:** every stop after the first carries `leg: { mode, minutes }`. Walking minutes come from the `walks` table (routed on OSM paths by MOTIS one-to-many, refreshed daily, `convex/walks.ts`), else straight line × 1.3 at 80 m/min. Up to 15 min walk; beyond that ÖPNV (estimate 10 min + distance at 350 m/min), up to 30 min (45 when distance is relaxed, never unlimited). The engine never picks the car. On screen each leg row shows the live answer from `transit.leg` (MOTIS, arriving by the next stop's time: "8 Min. zu Fuß · los um 21:47", "Linie 4 ab Zentralhaltestelle · 21:42 · 12 Min.", "9 Min. mit dem Auto"), the estimate while it loads; the pill switches walk / ÖPNV / Auto, a tap opens the route in Apple/Google Maps with that mode. No leg from your location to stop 1.

**Smarter score:** route-level: stop scores minus 0.04 per leg minute (transit a bit more), minus 0.5 for two stops with the same categories (not in a Kneipentour), followed places (and events at them or by followed organizers) +0.75, hype (angesagt 1, beliebt 0.5) × 0.75, jitter 0–0.3 (only breaks near-ties). Each stop gets at most one quiet "why": deal ("Deal läuft bis 21:00"), followed, hype, near (≤ 5 min walk).

**Saving and sharing** (`convex/evenings.ts`, table `evenings`): "Merken" and "Teilen" under the timeline (not on "wenig los" picks). An evening is stored as references with the engine's times and the chosen leg modes, owned by the account or the device (`creatorGuest`, handed to the account on sign-in like plans). `/a/<token>` is public like a vote link: title with the saver's name, the timeline with live legs, share, "Gemerkt" for visitors (opening it remembers it on the device, like the vote page), mode switch and delete for the owner. Saved upcoming evenings are a rail "Eure Abende" in the Pläne tab. Deleted a day after the last stop (daily cron).

Known limits: live legs can say to leave before the previous stop ends (only the estimate is guaranteed to fit); no OG image for `/a` yet; the walk matrix refresh is one action for all cities (fine up to a few hundred places).

## v3 (2026-11-28)

Owner review of v2: the leg looked like plain text, the mode was not the smart one, the same venue came twice, the setup card was a form.

- **Setup as pills.** The evening is the screen: title "Euer Abend" (Kneipentour: its own title), under it one sideways-scrolling row of `MenuPill`s (not sticky: under the iOS glass bar it collided with the back button) (Leute, € pro Kopf, Jetzt / ab …, Lust auf incl. Kneipentour). A change swaps the cards in place.
- **One venue, one stop.** Candidates carry `venue` (a place's id, an event's place); the engine never takes it twice (no "Indie Disko at FPM-Club, then FPM-Club").
- **Behalten.** A pin on each stop label. Kept ids go to `surprise.build` (`keep`) with the next "Neu mischen" only (a tap never rebuilds under the thumb); the engine weights them over everything (`KEPT`), lets budget and vibe pass for them, and keeps only evenings that hold them; if none combine, it lets them go. Kept seats stay on the table while the rest is shuffled (`Dealt held`).
- **Legs on a rail.** `transit.legOptions` answers walk, ÖPNV and car in one call (one rate-limit hit), leaving after the stop before ends (`leaveAfter`: transit departs from then; on time = the one leaving latest, else the first late one) and with the street distance of walks and drives. The row: the mode as a node on a rail, "4 Min. zu Fuß · 300 m" / "Linie 4 ab Zentralhaltestelle · 12 Min.", then "los 22:41 → an 22:45 · 10 Min. Puffer", and a segmented control with each mode's minutes (Android and web: the minutes sit in a caption under each segment, because the M3 segments have no room for them on one line). `transit.leg` stays for older builds.
- **Smart mode** (`src/screens/surprise/legs.ts`, tested): walk up to 12 min; else walk vs ride by who is on time, walk when at most 5 min slower; walks over 30 min only alone; car when nothing else works. The guest's pick wins.
- **Re-timing:** a leg arriving after the next stop's time moves a place to the arrival (next 5 min, "Stopp 3 dann ab 22:05", the stop label follows); an event keeps its start and the leg turns red ("12 Min. zu spät", warning node). Display only: the saved evening keeps the engine's times and re-times itself the same way on `/a`.

## v4 (1.45)

Agreed design: `docs/design/mockups/v145-plaene-ueberrasch.html`, section B.

- **Another day.** The day lives in the pill that asks when it starts ("Sa. ab 19:00"): its menu lists the day first (Heute · Morgen · the next days by short weekday), then the time; only tonight has "Jetzt". The days are tonight plus up to six more, as far as the programme reaches (`surprise.horizon`: the start of the region's last published event, one cached answer per region; `src/screens/surprise/start.ts`, tested). The client sends that day's hour as `startAt`; `surprise.build` builds the night `startAt` belongs to: its events (one already running then is joined from the start of the evening), that weekday's opening hours, the deals valid on that day and hour, no hype (no "Gerade gefragt": that is about now). The last connection is asked for that night; beyond the published timetable the planner answers `unpublished` and the row is absent. A cut for the way home is dropped when the day changes. The pill row runs out softly towards a chevron where it hides more (`EdgeMask`, `ScrollHint`), as the day strip does.
- **A day with too little on:** "Samstag ist wenig los." and a tonal button with the next day's name ("Sonntag mischen"), which moves the pill there and shuffles. With nothing at all on another day: "Samstag steht nichts an." and the same button.
- **"Das machen wir".** The pinned bar (`ActionBar`, the event page's: glass capsule on iOS, FAB plus toolbar on Android, solid on web) holds the filled "Das machen wir" and "Neu mischen" beside it (tonal; on Android the shuffle icon in the toolbar). It is there only while an evening is built: not on "wenig los", not with nothing. The button calls `plans.createEvening` with the engine's times, the chosen leg modes, the planner's age and the device's guest token (guests can do it; the plan is bound to their device), remembers the plan and opens `/share/<token>`; when that sheet closes the screen moves on to `/v/<token>`. Pressing it again for the same evening opens the same plan. The end of the list keeps "Merken" only.
- **Age** ([AGE.md](AGE.md) rule 12; `placeAgeMin`, `dealCounts` in `convex/lib/surprise.ts`, tested). Unknown age: everything, as before. Known under 18: a club is never a stop, a bar or beer garden only from 16, events by their own rule; the evening ends at midnight; a deal counts (score, "Deal läuft bis …") only as far as it is theirs: the alcohol-free variant's tiers where there is one, nothing otherwise (the card picks the variant, as everywhere). No Kneipentour: the menu entry is absent, `tour` is ignored on the server, and a tour link from a bar page opens the ordinary evening. The plan made from the evening carries the planner's age.
- **"Weniger davon"** ([RANKING.md](RANKING.md)): a muted place is never a stop, nor an event at it or of a muted series. A turned-down category is left out first; only when no combined evening can be built without it does it come back (`Candidate.less`, tested). What the guest picked themselves (the tour's start bar, a kept stop) stays.
- **Every place can be a stop.** The engine read the first 200 published places in creation order. It now reads the region's published places up to 1000 (the limit of the feed's and the search's scan); in a region past that, the places the evening is asked to hold (the events' places, the tour's start, kept stops) are read by id. Past 1000 it needs an index by stop type.
- **Offline.** No answer and no connection for 8 s: the deck stops and the table shows the feed's error with "Noch mal versuchen" (`useOffline`, `OfflineMessage`); it recovers by itself when the connection is back.

Decisions of the build (Writers' Room, for the owner to overrule):
- A known under-18 sees the ordinary evening instead of the Kneipentour, without a notice: nothing to read, nothing that names what they may not have.
- Places have no age rule in the data, so the kind stands in (club 18, bar and beer garden 16) and every known under-18 evening ends at 24:00. Coarse on purpose; a venue's own rule would replace it.
- The day menu offers what the programme reaches, a week at most: the feed's seven nights, cut where no event is known yet.
- A failed "Das machen wir" says so in a toast: the bar is pinned and the list's status line may be scrolled away.
