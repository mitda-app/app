# Ranking: what gets to whom

Product context: [../PRODUCT.md §3 P4](../PRODUCT.md) (complete *and* editorial). Owner decisions: 2026-11-26.
Goal: a 19-year-old and a 35-year-old open the same city and each sees what suits them first, and a place that is honestly not worth a visit is still in the app, just never recommended.

## Principle

**Ranking changes how prominent something is, never whether it exists.** Everything stays in the list, the map and search.

`score = quality × fit × context` (`convex/lib/rank.ts`, pure, shared by server and client, tests next to it).

| Part | Signal | Source | Effect |
|---|---|---|---|
| Quality | `tier`: `highlight` / `normal` / `listed` | Admin, per place (local knowledge). An event takes its place's tier unless an admin sets its own. | ×1.5 / ×1 / ×0.5. `listed` is never a pick. |
| Fit | Follows the place or the organizer | `follows` | ×1.6 for the place and its events, and for a followed organizer's events anywhere |
| Fit | Learned taste: category → 0..1 | What the person saves, plans, votes for and redeems (`convex/taste.ts`, weights as in [HYPE.md](HYPE.md); one save ≈ 0.17, six ≈ 1) | ×(1 + 0.7 × taste), up to ×1.7. From 0.3 on the category counts as "liked". |
| Fit | The viewer's chosen interests | `users.interests` (setup, account). "Everything" and guests = no preference. | Match ×1.5. The stronger of taste and interest counts; nothing matching while we know their taste ×0.8 |
| Fit | "Weniger davon": the categories the person turned down, the places and series they muted | `users.less`, chosen on a pick (account only, `convex/less.ts`) | Category ×0.5 (`LESS`), and it is never "liked" or the pick's reason; the item's other categories still count. A muted place or series keeps its score but is **never a pick**. Neither is ever the lead or "Mal was anderes". |
| Fit | Age prior: `fitAgeMin` / `fitAgeMax` on events ("suits best") | The model proposes it for every found event ([FINDS.md](FINDS.md) "Details"); the admin's value wins. Events entered by hand: admin only. | Inside ×1.2; outside −10 % per year, floor ×0.4. **Ignored when an interest matches.** |
| Context | Deal, crew signal, weather badge, free + viewer under 20 | Already in the feed rows | ×1.2, ×1.5, rain ×0.6 / sun ×1.2 / cold ×0.9, ×1.2 |
| Context | Distance | Measured on the device (`useNear`); the position is never sent | ≤ 1 km ×1.15, > 5 km ×0.9 |
| Time | Already running (started over 30 min ago) | The clock | ×0.6 |
| Fit | "Wie war's?" the morning after ([VISITS.md](VISITS.md)) | `visits.rating` via `convex/taste.ts` | "War super" adds to the taste of the item's categories like a redemption (5) and lifts *Seen* for that series or place (`taste.mine` → `again`): it should come up again. "Nicht meins" takes 5 away, never below 0. |
| Fatigue | Seen: opened on this device in an earlier session, or saved / planned on the account. A repeating event counts as one thing (its series). | `mitda.opened` on the device, `taste.mine` | ×0.5 |
| Quality | Hype: `proof` is `angesagt` / `beliebt` ([HYPE.md](HYPE.md)) | Hourly job | ×1.3 / ×1.15. Below an interest match on purpose. |

Outside the legal age ([AGE.md](AGE.md)) the score is 0; the card is greyed as before.

**Context is capped at ×2 in total**, so a deal plus the crew plus sun can't outweigh fit.

**A pick needs merit.** Score ≥ 1.2 is not enough: quality × fit must be above 1, or the crew has it on their radar. A deal or good weather alone is not a recommendation (the deals have their own rail).

**The ladder:** what the person does (follows, learned taste) > what they chose > the age prior. A 19-year-old who picked "Kultur" or keeps saving exhibitions gets the Mikwe exhibition on top; one who didn't finds it in the timeline only. Behaviour correcting the age prior *per age group* is not built yet.

`fitAge*` is soft and separate from `ageMin` / `ageMax`, which are legal limits shown as badges.

## Where it runs

The feed queries stay viewer-independent (one cached result for everyone): they return `tier` and `fitAge*`, and the **client** scores with the viewer's age (which may live only on the device) and interests. Only the places query uses the tier on the server, because it cuts to 30 rows; it puts the places that are open (or open later today) at the query's `now` first, so the cut drops the closed ones.

## What the user sees (Entdecken)

The front page (owner, 2026-11-26, replaces the "Nach Zeit / Für dich" switch and the compact rows):

- **The lead:** this week's Drop when there is one, otherwise the best-scoring pick as one big poster card.
- **"Für dich" rail:** up to 5 **picks** (score ≥ 1.2, not `listed`), each with its reason ("Folge ich" for a followed place or organizer, "Dein Ding" with the category as a tag, "Gerade angesagt", "Tipp der Redaktion", or the crew line). `pickRail` keeps it varied: one per place, two per main category. From three picks on, people whose taste we know get one card from outside it, "Mal was anderes": the best thing they would not have been shown, never a `listed` or seen one. Named **Empfohlen** when we know neither age nor interests, since then it is editorial, not personal. The age question is the rail's last card.
- **"Warum sehe ich das?" and "Weniger davon"** (owner, 2026-11-27; picks only: the lead and the "Für dich" cards, never the Drop or a timeline row): on iOS the card's long-press menu has the entry (owner, 2026-11-28: the reason line is no longer a button), and every event and place page has "Weniger davon" in its ··· menu (the sheet then skips the why sentence). It opens our sheet (`/why`, `src/screens/feed/why-sheet.tsx`): one sentence on why the pick is there, then the choices, which name what "davon" means: "Weniger {Kategorie}" (the item's two main categories), "Nichts mehr von {Ort}", "Diese Reihe nicht mehr" (a date of a series). A choice is saved on the account (`less.add`; a guest gets the sign-up sheet, trigger `less`), the sheet closes, the card fades out and the next pick slides into its place (the lead cross-fades), and the toast offers "Rückgängig". Turning down a category that was a chosen interest takes it out of the interests (the undo puts it back); picking it as an interest again takes it off the list. **Nothing leaves the timeline, the map or search.** To take it back later: Konto → Interessen lists what is turned down as picked chips (`LessList`). Lists are capped (20 categories, 50 places, 50 series; the oldest goes).
- **"Mit Gruppendeal" rail:** the day's events with a deal, from 2 on.
- **The timeline:** every event of the day by start time, as uniform rows. The score decides what gets a poster above, never how big a row is.
- **A day without events:** the note ("Diese Places gehen trotzdem.") is followed by places: the deal rail, then up to 10 place rows (open first, none that is on the rail) and "Alle Places" (the "Places" filter); then tomorrow's rail, the age question, Überrasch mich and the links.
- **The age question waits for the welcome card:** it shows once that card is gone, never both at once.

Venues never see a tier, and nothing in the app marks an entry as demoted.

## Several days

Owner, 2026-11-27: a festival is one event from Friday to Sunday and is in Entdecken on each of its days (`convex/lib/span.ts`, pure, tested).

- **Which:** an event with an end more than 24 hours after its start. A club night into the morning is not one.
- **Where:** every list of what's on reads through `eventsIn` (`convex/feed.ts`): the events starting in the window, plus those that started up to 7 days before it and are still on. Entdecken and the map (`feed.list`), search, and a place's "Demnächst hier".
- **What the card says** (`cardTime`): in a later day's list its `startsAt` is that day's first act from the programme ([DATA_MODEL.md](DATA_MODEL.md#programme)), and the deal and weather badge are checked for that time. Without an act that day, or while it is on right now, it is simply on: `runsUntil` is set, the card says "bis 23:00" / "bis So" instead of a time (`formatRun`), and `startsAt` is the start of the list, so it sorts first and never counts as "already running".
- **Not covered:** Überrasch mich, the Drop and the hype job still see an event by its start only. A run longer than 7 days drops out after a week (step 4 below).

## Admin

- Place form (Inhalte → Orte): **Einordnung** Highlight / Normal / Nur gelistet (`admin.updatePlace`).
- Event form, admins only: own tier or "Wie der Place", and "Passt am besten für" age from–to (`admin.rankEvent`, audited). Saved separately, so a venue's edit never changes it.

Money never buys a tier: deals count in *context*, the tier is editorial.

## Not built yet

| Step | What |
|---|---|
| 3 | LLM pass on publish for events entered by hand (found events have it: [FINDS.md](FINDS.md) "Details"), and "long-running"; admin override wins |
| 4 | Long-running exhibitions as "läuft noch bis …" instead of a daily event. Events over several days are built ([above](#several-days)), but only look back 7 days: an exhibition of months needs its own presentation and a by-end index |
| 5 | Behaviour per age group correcting the prior ("Weniger davon" is built, see above) |

## Measuring it

Anonymous counts per reason kind (shown once per session, every open): [CONVERSION.md](CONVERSION.md) "Pick counts", read with `npx convex run funnel:picks`. Compare kinds with each other; it is not a click-through rate.

The weights are first values: tune them in `rank.ts` once there is usage data.
